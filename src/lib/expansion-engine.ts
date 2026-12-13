import { desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  expansionAppDirectory,
  expansionBuildingProjects,
  expansionDeveloperAssets,
  expansionGenbumiSnapshots,
  expansionGenlokerEntries,
  megaModuleConfigs,
} from '../db/schema.ts';
import {
  APP_DIRECTORY_SEED,
  BUILDING_SEED_PROJECTS,
  DEVELOPER_SEED_ASSETS,
  GENLOKER_SEED_ENTRIES,
} from './expansion-seed-data.ts';
import type {
  ExpansionGenbumiEarthquake,
  ExpansionGenbumiWeather,
  TrustRiskLevel,
} from '../types/ecosystem.ts';
import {
  hasGeminiConfigured,
  isValidEnvSecretValue,
  resolveFirstValidEnv,
  resolveGoogleMapsKey,
  resolveWhatsAppToken,
  syncApiCenterToDatabase,
} from './api-center-engine.ts';

let expansionBootstrapPromise: Promise<void> | null = null;

export async function ensureExpansionBootstrap(): Promise<void> {
  if (!expansionBootstrapPromise) {
    expansionBootstrapPromise = runExpansionBootstrap().catch((err) => {
      expansionBootstrapPromise = null;
      throw err;
    });
  }
  return expansionBootstrapPromise;
}

async function runExpansionBootstrap(): Promise<void> {
  // 1. Register the 8 Permanent Master Expansion modules inside mega_module_configs (no duplicate tables)
  const expansionModules = [
    {
      slug: 'genbumi',
      name: 'GENBUMI — GLOBAL EARTH INTELLIGENCE',
      tagline: 'Bola Bumi 3D, Gempa BMKG Real-Time, Cuaca Global, Satelit & NASA',
      description: 'Pusat pemantauan bumi digital PT GENVAR WORLD dengan globe 3D interaktif siang/malam, data gempa resmi BMKG, cuaca seluruh dunia Open-Meteo, serta posisi satelit ISS dan antariksa.',
      categoryGroup: 'Geospasial & Sains',
      iconKey: 'globe',
      bannerUrl: '/src/assets/images/expansion_control_center_1795590396906.jpg',
      primaryColor: '#1D4ED8',
      accentColor: '#059669',
      sortOrder: 21,
      subcategoriesJson: ['3D Earth Globe', 'Gempa Bumi BMKG', 'Cuaca Dunia', 'Satelit & Antariksa'],
    },
    {
      slug: 'genloker',
      name: 'GENLOKER — GLOBAL JOB CENTER',
      tagline: 'Lowongan Kerja Dunia, Pembuat CV, Wawancara AI, Gaji & Direktori Pemerintah',
      description: 'Pusat lowongan pekerjaan internasional (Indonesia, Malaysia, Singapura, Jepang, Korea Selatan, Arab Saudi, AS, Inggris, Australia), kalkulator konversi gaji, visa kerja, serta direktori pemerintahan dunia.',
      categoryGroup: 'Karier & Publik',
      iconKey: 'briefcase',
      bannerUrl: '/src/assets/images/expansion_genloker_hero_1795590395875.jpg',
      primaryColor: '#1D4ED8',
      accentColor: '#2563EB',
      sortOrder: 22,
      subcategoriesJson: ['Lowongan Dunia', 'Pembuat CV & Lamaran', 'Wawancara AI', 'Konversi Gaji', 'Pemerintah & Publik'],
    },
    {
      slug: 'genvar_building',
      name: 'GENVAR BUILDING — WORLD ARCHITECTURE',
      tagline: 'Desain Arsitektur 3D, Katalog Alat Berat, 11 Kalkulator Konstruksi & Konsep AI',
      description: 'Pusat teknologi bangunan internasional: preview arsitektur 3D interaktif, katalog mesin konstruksi, 11 kalkulator material & RAB, gaji pekerja konstruksi dunia, dan direktori kontraktor/arsitek.',
      categoryGroup: 'Arsitektur & Infrastruktur',
      iconKey: 'building_2',
      bannerUrl: '/src/assets/images/expansion_building_hero_1795590394956.jpg',
      primaryColor: '#1E40AF',
      accentColor: '#059669',
      sortOrder: 23,
      subcategoriesJson: ['Desain 3D', 'Alat Berat & Material', '11 Kalkulator RAB', 'Gaji Konstruksi', 'Direktori Kontraktor'],
    },
    {
      slug: 'genvar_verified',
      name: 'GENVAR VERIFIED — BLUE CHECK CENTER',
      tagline: 'Direktori Resmi Verifikasi Centang Biru Platform Media Sosial Dunia',
      description: 'Panduan lengkap persyaratan, tautan resmi pendaftaran, biaya, dan perlindungan identitas untuk Facebook, Instagram, TikTok, YouTube, X, WhatsApp, Telegram, LinkedIn, dan platform lainnya.',
      categoryGroup: 'Identitas & Verifikasi',
      iconKey: 'shield_check',
      bannerUrl: '/src/assets/images/expansion_control_center_1795590396906.jpg',
      primaryColor: '#2563EB',
      accentColor: '#38BDF8',
      sortOrder: 24,
      subcategoriesJson: ['Media Sosial', 'Bisnis & Organisasi', 'Kreator & Video', 'Developer'],
    },
    {
      slug: 'genvar_trust_center',
      name: 'GENVAR TRUST CENTER — ANTI PENIPUAN',
      tagline: 'Maskot AI 3D Interaktif & Analisis Indikator Keamanan Tautan/Akun',
      description: 'Pusat pemeriksaan keamanan digital dengan maskot AI 3D interaktif yang menganalisis indikator tautan mencurigakan, pola phishing, dan penyamaran identitas secara transparan.',
      categoryGroup: 'Keamanan Digital',
      iconKey: 'shield_check',
      bannerUrl: '/src/assets/images/expansion_control_center_1795590396906.jpg',
      primaryColor: '#1D4ED8',
      accentColor: '#059669',
      sortOrder: 25,
      subcategoriesJson: ['Pemeriksaan URL/Akun', 'Deteksi Pola Phishing', 'Langkah Perlindungan'],
    },
    {
      slug: 'genvar_account_health',
      name: 'GENVAR ACCOUNT HEALTH & SUCCESS',
      tagline: 'Audit Keamanan Akun, Kalender Konten, Grafik Pertumbuhan & Coach AI',
      description: 'Pusat kesehatan akun media sosial: pemeriksaan privasi & 2FA, kalender posting, grafik pertumbuhan pengikut & pendapatan kreator dari catatan resmi pengguna, tanpa pernah meminta password/PIN/OTP.',
      categoryGroup: 'Kreator & Keamanan',
      iconKey: 'users',
      bannerUrl: '/src/assets/images/expansion_genloker_hero_1795590395875.jpg',
      primaryColor: '#059669',
      accentColor: '#2563EB',
      sortOrder: 26,
      subcategoriesJson: ['Audit Privasi & 2FA', 'Kalender & Strategi', 'Grafik Penghasilan', 'AI Growth Coach'],
    },
    {
      slug: 'genvar_ai_3d',
      name: 'GENVAR AI ASSISTANT 3D',
      tagline: 'Karakter Asisten AI 3D Interaktif yang Dapat Dipilih & Multibahasa',
      description: 'Asisten AI 3D PT GENVAR WORLD yang menyambut pengguna, menjelaskan setiap modul ekosistem, membantu pencarian, dan merespons dalam bahasa Indonesia dan internasional.',
      categoryGroup: 'AI & Otomasi',
      iconKey: 'bot',
      bannerUrl: '/src/assets/images/expansion_control_center_1795590396906.jpg',
      primaryColor: '#2563EB',
      accentColor: '#059669',
      sortOrder: 27,
      subcategoriesJson: ['Karakter 3D', 'Panduan Ekosistem', 'Asisten Multibahasa'],
    },
    {
      slug: 'global_control_center',
      name: 'PT GENVAR WORLD GLOBAL CONTROL CENTER',
      tagline: 'Identitas Korporat, Seluruh 60+ Modul, Global Developer Center & App Directory',
      description: 'Halaman puncak ekosistem PT GENVAR WORLD: profil & sejarah perusahaan, kartu kontrol seluruh modul, Social Media Center, 16 fitur Global Developer Center, serta Direktori Aplikasi Dunia.',
      categoryGroup: 'Pusat Kendali Utama',
      iconKey: 'orbit',
      bannerUrl: '/src/assets/images/expansion_control_center_1795590396906.jpg',
      primaryColor: '#071224',
      accentColor: '#059669',
      sortOrder: 28,
      subcategoriesJson: ['Identitas Perusahaan', 'Seluruh Modul', 'Social Media Center', 'Global Developer Center', 'Global App Directory'],
    },
  ];

  for (const mod of expansionModules) {
    const existing = await db
      .select({ id: megaModuleConfigs.id })
      .from(megaModuleConfigs)
      .where(eq(megaModuleConfigs.slug, mod.slug))
      .limit(1);
    if (!existing.length) {
      await db.insert(megaModuleConfigs).values({
        ...mod,
        isEnabled: true,
        isCorePermanent: true,
        extraPagesJson: [],
        settingsJson: {},
        updatedByEmail: 'system@genvarworld.com',
      });
    }
  }

  // 2. Seed GENLOKER entries if empty
  const existingJobs = await db.select({ id: expansionGenlokerEntries.id }).from(expansionGenlokerEntries).limit(1);
  if (!existingJobs.length) {
    await db.insert(expansionGenlokerEntries).values(
      GENLOKER_SEED_ENTRIES.map((item) => ({
        ...item,
        isPrivate: false,
        metadataJson: {},
      }))
    );
  }

  // 3. Seed GENVAR BUILDING projects if empty
  const existingBuilding = await db.select({ id: expansionBuildingProjects.id }).from(expansionBuildingProjects).limit(1);
  if (!existingBuilding.length) {
    await db.insert(expansionBuildingProjects).values(
      BUILDING_SEED_PROJECTS.map((item) => ({
        ...item,
        currency: 'IDR',
        isPrivate: false,
        metadataJson: item.metadataJson || {},
      }))
    );
  }

  // 4. Seed DEVELOPER ASSETS (using centralized placeholder-safe resolver)
  for (const dev of DEVELOPER_SEED_ASSETS) {
    const existing = await db
      .select({ id: expansionDeveloperAssets.id })
      .from(expansionDeveloperAssets)
      .where(eq(expansionDeveloperAssets.slug, dev.slug))
      .limit(1);
    if (!existing.length) {
      let hasEnv = false;
      if (dev.envVarName === 'GEMINI_API_KEY') hasEnv = hasGeminiConfigured();
      else if (dev.envVarName === 'VITE_GOOGLE_MAPS_API_KEY') hasEnv = Boolean(resolveGoogleMapsKey());
      else if (dev.envVarName === 'WHATSAPP_CLOUD_API_TOKEN') hasEnv = Boolean(resolveWhatsAppToken());
      else if (dev.envVarName === 'PAYMENT_GATEWAY_SERVER_KEY') {
        hasEnv = Boolean(
          resolveFirstValidEnv([
            'PAYMENT_GATEWAY_SERVER_KEY',
            'MIDTRANS_SERVER_KEY',
            'XENDIT_SECRET_KEY',
            'STRIPE_SECRET_KEY',
          ])
        );
      } else if (dev.envVarName) {
        hasEnv = isValidEnvSecretValue(process.env[dev.envVarName]);
      }
      await db.insert(expansionDeveloperAssets).values({
        assetKind: dev.assetKind,
        slug: dev.slug,
        title: dev.title,
        category: dev.category,
        envVarName: dev.envVarName,
        connectionStatus:
          dev.connectionStatus || (hasEnv ? 'TERHUBUNG' : 'BELUM TERHUBUNG'),
        codeOrConfig: dev.codeOrConfig,
        isActive: true,
        metadataJson: {},
        updatedByEmail: 'system@genvarworld.com',
      });
    }
  }

  // Keep persisted developer assets synchronized with active Secrets
  await syncApiCenterToDatabase();

  // 5. Seed GLOBAL APP DIRECTORY
  for (const appItem of APP_DIRECTORY_SEED) {
    const existing = await db
      .select({ id: expansionAppDirectory.id })
      .from(expansionAppDirectory)
      .where(eq(expansionAppDirectory.slug, appItem.slug))
      .limit(1);
    if (!existing.length) {
      await db.insert(expansionAppDirectory).values({
        ...appItem,
        logoUrl: '',
        isActive: true,
      });
    }
  }
}

function parseBmkgCoords(coordStr: string, lintangStr?: string, bujurStr?: string): { lat: number; lon: number } {
  const parts = (coordStr || '').split(',').map((s) => Number(s.trim()));
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return { lat: parts[0], lon: parts[1] };
  }
  const parseDir = (v?: string) => {
    if (!v) return 0;
    const num = parseFloat(v.replace(/[^\d.]/g, '')) || 0;
    return /LS|S|BB|W/i.test(v) ? -num : num;
  };
  return { lat: parseDir(lintangStr), lon: parseDir(bujurStr) };
}

export async function fetchBmkgEarthquakes(): Promise<{
  latest: ExpansionGenbumiEarthquake | null;
  history: ExpansionGenbumiEarthquake[];
  sourceStatus: 'LIVE_API_BMKG' | 'CACHE_DATABASE' | 'BELUM_TERHUBUNG';
  errorNote: string;
}> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    const [autoRes, recentRes] = await Promise.all([
      fetch('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json', {
        signal: controller.signal,
        headers: { 'User-Agent': 'PT-GENVAR-WORLD-GENBUMI/1.0' },
      }),
      fetch('https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json', {
        signal: controller.signal,
        headers: { 'User-Agent': 'PT-GENVAR-WORLD-GENBUMI/1.0' },
      }),
    ]);
    clearTimeout(timer);

    if (!autoRes.ok) throw new Error(`BMKG HTTP ${autoRes.status}`);
    const autoJson = (await autoRes.json()) as { Infogempa?: { gempa?: Record<string, string> } };
    const g0 = autoJson?.Infogempa?.gempa;

    const mapGempa = (g: Record<string, string>, idx: number): ExpansionGenbumiEarthquake => {
      const { lat, lon } = parseBmkgCoords(g.Coordinates, g.Lintang, g.Bujur);
      return {
        id: `bmkg-${g.DateTime || idx}-${g.Magnitude || '0'}`,
        occurredAt: `${g.Tanggal || ''} ${g.Jam || ''}`.trim() || g.DateTime || '',
        magnitude: parseFloat(g.Magnitude || '0') || 0,
        depthKm: g.Kedalaman || '-',
        region: g.Wilayah || 'Indonesia',
        coordinates: `${g.Lintang || ''}, ${g.Bujur || ''}`.trim(),
        latitude: lat,
        longitude: lon,
        potential: g.Potensi || 'Tidak ada keterangan potensi',
        felt: g.Dirasakan || '-',
        shakemapUrl: g.Shakemap ? `https://data.bmkg.go.id/DataMKG/TEWS/${g.Shakemap}` : '',
        sourceName: 'BMKG (Badan Meteorologi, Klimatologi, dan Geofisika)',
        dataKind: 'live',
      };
    };

    const latest = g0 ? mapGempa(g0, 0) : null;
    let history: ExpansionGenbumiEarthquake[] = [];
    if (recentRes.ok) {
      const recJson = (await recentRes.json()) as { Infogempa?: { gempa?: Array<Record<string, string>> } };
      const arr = recJson?.Infogempa?.gempa || [];
      history = arr.slice(0, 15).map((item, i) => mapGempa(item, i + 1));
    }

    if (latest) {
      await db.insert(expansionGenbumiSnapshots).values({
        snapshotKind: 'earthquake',
        sourceName: 'BMKG TEWS',
        dataKind: 'live',
        title: `M ${latest.magnitude} — ${latest.region}`,
        locationLabel: latest.region,
        latitude: latest.latitude,
        longitude: latest.longitude,
        payloadJson: { latest, history },
      });
    }

    return { latest, history, sourceStatus: 'LIVE_API_BMKG', errorNote: '' };
  } catch (err) {
    const cached = await db
      .select()
      .from(expansionGenbumiSnapshots)
      .where(eq(expansionGenbumiSnapshots.snapshotKind, 'earthquake'))
      .orderBy(desc(expansionGenbumiSnapshots.capturedAt))
      .limit(1);

    if (cached.length) {
      const p = cached[0].payloadJson as {
        latest?: ExpansionGenbumiEarthquake;
        history?: ExpansionGenbumiEarthquake[];
      };
      return {
        latest: p.latest ? { ...p.latest, dataKind: 'cached' } : null,
        history: (p.history || []).map((h) => ({ ...h, dataKind: 'cached' })),
        sourceStatus: 'CACHE_DATABASE',
        errorNote: `Koneksi langsung BMKG tertunda (${err instanceof Error ? err.message : 'network'}); menampilkan snapshot tersimpan.`,
      };
    }

    return {
      latest: null,
      history: [],
      sourceStatus: 'BELUM_TERHUBUNG',
      errorNote: `Gagal menjangkau API BMKG TEWS (${err instanceof Error ? err.message : 'offline'}).`,
    };
  }
}

export function describeWmoWeather(code: number): { label: string; extremeAlert: string } {
  if (code === 0) return { label: 'Cerah (Clear Sky)', extremeAlert: '' };
  if (code <= 3) return { label: 'Cerah Berawan / Mendung', extremeAlert: '' };
  if (code === 45 || code === 48) return { label: 'Berkabut (Fog)', extremeAlert: '' };
  if (code >= 51 && code <= 67) return { label: 'Hujan Ringan – Sedang', extremeAlert: '' };
  if (code >= 71 && code <= 77) return { label: 'Salju', extremeAlert: '' };
  if (code >= 80 && code <= 82) return { label: 'Hujan Lebat (Rain Showers)', extremeAlert: 'Waspada hujan lebat dan jarak pandang terbatas.' };
  if (code >= 95) return { label: 'Badai Petir / Cuaca Ekstrem', extremeAlert: 'PERINGATAN CUACA EKSTREM: Badai petir terdeteksi di wilayah ini.' };
  return { label: 'Berawan', extremeAlert: '' };
}

export async function fetchOpenMeteoWeather(
  lat: number,
  lon: number,
  locationName: string,
  country: string
): Promise<ExpansionGenbumiWeather> {
  const safeLat = Math.max(-90, Math.min(90, Number(lat) || -6.2088));
  const safeLon = Math.max(-180, Math.min(180, Number(lon) || 106.8456));
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${safeLat}&longitude=${safeLon}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const data = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        precipitation?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
      daily?: {
        time?: string[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_sum?: number[];
        weather_code?: number[];
      };
    };

    const code = Number(data.current?.weather_code ?? 0);
    const cond = describeWmoWeather(code);
    const wind = Number(data.current?.wind_speed_10m ?? 0);
    const extremeAlert =
      cond.extremeAlert || (wind >= 50 ? `Peringatan Angin Kencang (${wind} km/j)` : '');

    const days = data.daily?.time || [];
    const dailyForecast = days.slice(0, 7).map((date, idx) => ({
      date,
      tempMaxC: Number(data.daily?.temperature_2m_max?.[idx] ?? 0),
      tempMinC: Number(data.daily?.temperature_2m_min?.[idx] ?? 0),
      precipMm: Number(data.daily?.precipitation_sum?.[idx] ?? 0),
      conditionLabel: describeWmoWeather(Number(data.daily?.weather_code?.[idx] ?? 0)).label,
    }));

    return {
      locationName: locationName || 'Jakarta',
      country: country || 'Indonesia',
      latitude: safeLat,
      longitude: safeLon,
      temperatureC: Number(data.current?.temperature_2m ?? 0),
      humidityPct: Number(data.current?.relative_humidity_2m ?? 0),
      windSpeedKmh: wind,
      precipitationMm: Number(data.current?.precipitation ?? 0),
      weatherCode: code,
      conditionLabel: cond.label,
      extremeAlert,
      dailyForecast,
      sourceName: 'Open-Meteo Global Weather API (Data Langsung)',
      dataKind: 'live',
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return {
      locationName: locationName || 'Jakarta',
      country: country || 'Indonesia',
      latitude: safeLat,
      longitude: safeLon,
      temperatureC: 0,
      humidityPct: 0,
      windSpeedKmh: 0,
      precipitationMm: 0,
      weatherCode: -1,
      conditionLabel: 'API Cuaca Belum Terhubung / Gangguan Jaringan',
      extremeAlert: '',
      dailyForecast: [],
      sourceName: 'Open-Meteo Global Weather API',
      dataKind: 'unconnected',
      fetchedAt: new Date().toISOString(),
    };
  }
}

export async function fetchSpaceTelemetry() {
  const now = new Date();
  // Exact real-time solar subsolar longitude from UTC
  const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
  const subsolarLon = ((12 - utcHours) * 15 + 540) % 360 - 180;
  const dayOfYear = Math.floor(
    (now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86400000
  );
  const subsolarLat = Number((23.44 * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81))).toFixed(2));

  // Lunar phase calculation based on known New Moon epoch (2000-01-06 18:14 UTC)
  const synodicMonth = 29.53058867;
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
  const daysSince = (now.getTime() - knownNewMoon) / 86400000;
  const lunarCycle = ((daysSince % synodicMonth) + synodicMonth) % synodicMonth;
  const lunarAgeRatio = lunarCycle / synodicMonth;
  const illuminationPct = Math.round(((1 - Math.cos(2 * Math.PI * lunarAgeRatio)) / 2) * 100);
  const moonPhaseName =
    lunarAgeRatio < 0.03 || lunarAgeRatio > 0.97
      ? 'Bulan Baru (New Moon)'
      : lunarAgeRatio < 0.22
      ? 'Sabit Awal (Waxing Crescent)'
      : lunarAgeRatio < 0.28
      ? 'Kuartal Pertama (First Quarter)'
      : lunarAgeRatio < 0.47
      ? 'Cembung Awal (Waxing Gibbous)'
      : lunarAgeRatio < 0.53
      ? 'Bulan Purnama (Full Moon)'
      : lunarAgeRatio < 0.72
      ? 'Cembung Akhir (Waning Gibbous)'
      : lunarAgeRatio < 0.78
      ? 'Kuartal Akhir (Last Quarter)'
      : 'Sabit Akhir (Waning Crescent)';

  let iss: {
    status: 'LIVE' | 'BELUM_TERHUBUNG';
    latitude: number;
    longitude: number;
    altitudeKm: number;
    velocityKmh: number;
    visibility: string;
    timestamp: string;
  } = {
    status: 'BELUM_TERHUBUNG',
    latitude: 0,
    longitude: 0,
    altitudeKm: 0,
    velocityKmh: 0,
    visibility: 'Unavailable',
    timestamp: now.toISOString(),
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://api.wheretheiss.at/v1/satellites/25544', {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const d = (await res.json()) as {
        latitude: number;
        longitude: number;
        altitude: number;
        velocity: number;
        visibility: string;
      };
      iss = {
        status: 'LIVE',
        latitude: Number(d.latitude.toFixed(3)),
        longitude: Number(d.longitude.toFixed(3)),
        altitudeKm: Number(d.altitude.toFixed(1)),
        velocityKmh: Math.round(d.velocity),
        visibility: d.visibility || 'daylight',
        timestamp: now.toISOString(),
      };
    }
  } catch {
    // keep honest BELUM_TERHUBUNG
  }

  let nasaApod: {
    status: 'LIVE' | 'BELUM_TERHUBUNG';
    title: string;
    date: string;
    explanation: string;
    imageUrl: string;
    copyright: string;
  } = {
    status: 'BELUM_TERHUBUNG',
    title: 'NASA API Belum Terhubung',
    date: now.toISOString().slice(0, 10),
    explanation: 'Tambahkan NASA_API_KEY di panel Secrets server untuk mengaktifkan unduhan foto harian resmi NASA APOD tanpa batas rate-limit DEMO_KEY.',
    imageUrl: '',
    copyright: 'NASA Open APIs',
  };

  const nasaKey = process.env.NASA_API_KEY?.trim();
  if (nasaKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(
        `https://api.nasa.gov/planetary/apod?api_key=${encodeURIComponent(nasaKey)}`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (res.ok) {
        const apod = (await res.json()) as {
          title?: string;
          date?: string;
          explanation?: string;
          url?: string;
          media_type?: string;
          copyright?: string;
        };
        nasaApod = {
          status: 'LIVE',
          title: apod.title || 'NASA Astronomy Picture of the Day',
          date: apod.date || now.toISOString().slice(0, 10),
          explanation: apod.explanation || '',
          imageUrl: apod.media_type === 'image' ? apod.url || '' : '',
          copyright: apod.copyright || 'NASA / Public Domain',
        };
      }
    } catch {
      // keep BELUM_TERHUBUNG
    }
  }

  return {
    solar: {
      subsolarLat,
      subsolarLon: Number(subsolarLon.toFixed(2)),
      utcIso: now.toISOString(),
      dataKind: 'KALKULASI_ASTRONOMI',
    },
    lunar: {
      phaseName: moonPhaseName,
      illuminationPct,
      cycleDay: Number(lunarCycle.toFixed(1)),
      dataKind: 'KALKULASI_ASTRONOMI',
    },
    iss,
    nasaApod,
    satellitesCatalog: [
      {
        name: 'ISS (Zarya / NORAD 25544)',
        agency: 'NASA / Roscosmos / ESA / JAXA / CSA',
        orbit: 'LEO ~408 km',
        status: iss.status === 'LIVE' ? 'DATA LANGSUNG' : 'BELUM TERHUBUNG',
      },
      {
        name: 'Himawari-9',
        agency: 'JMA (Meteorologi Asia-Pasifik & Indonesia)',
        orbit: 'GEO 140.7° BT (35.786 km)',
        status: 'REFERENSI KATALOG',
      },
      {
        name: 'SATRIA-1 (Nusantara Tiga)',
        agency: 'BAKTI Komdigi Indonesia',
        orbit: 'GEO 146° BT (35.786 km)',
        status: 'REFERENSI KATALOG',
      },
      {
        name: 'NOAA-20 / JPSS-1',
        agency: 'NOAA / NASA',
        orbit: 'Sun-Synchronous ~824 km',
        status: 'REFERENSI KATALOG',
      },
    ],
  };
}

let fxCache: { fetchedAt: number; rates: Record<string, number>; isLive: boolean } | null = null;

export async function fetchExchangeRates(): Promise<{
  base: string;
  rates: Record<string, number>;
  isLive: boolean;
  sourceLabel: string;
}> {
  if (fxCache && Date.now() - fxCache.fetchedAt < 3600_000) {
    return {
      base: 'USD',
      rates: fxCache.rates,
      isLive: fxCache.isLive,
      sourceLabel: fxCache.isLive ? 'LIVE FX (Frankfurter / ECB)' : 'BELUM TERHUBUNG (Kurs Referensi Statis)',
    };
  }
  const fallbackRates: Record<string, number> = {
    USD: 1,
    IDR: 15850,
    MYR: 4.45,
    SGD: 1.34,
    JPY: 154,
    KRW: 1390,
    SAR: 3.75,
    GBP: 0.79,
    AUD: 1.53,
    EUR: 0.94,
  };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      'https://api.frankfurter.app/latest?from=USD&to=IDR,MYR,SGD,JPY,KRW,GBP,AUD,EUR',
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) throw new Error('FX unavailable');
    const json = (await res.json()) as { rates?: Record<string, number> };
    const merged = {
      USD: 1,
      SAR: 3.75, // SAR officially pegged to USD
      ...(json.rates || {}),
    };
    fxCache = { fetchedAt: Date.now(), rates: merged, isLive: true };
    return {
      base: 'USD',
      rates: merged,
      isLive: true,
      sourceLabel: 'LIVE FX (Frankfurter / European Central Bank)',
    };
  } catch {
    return {
      base: 'USD',
      rates: fallbackRates,
      isLive: false,
      sourceLabel: 'BELUM TERHUBUNG (Menggunakan kurs estimasi referensi)',
    };
  }
}

export function analyzeTrustRisk(input: {
  targetName?: string;
  username?: string;
  profileUrl?: string;
  websiteUrl?: string;
  phoneInput?: string;
  messageText?: string;
}): {
  riskLevel: TrustRiskLevel;
  riskScore: number;
  reasons: string[];
  indicators: string[];
  protectionSteps: string[];
  sourceLabel: string;
  limitationNote: string;
} {
  let score = 0;
  const reasons: string[] = [];
  const indicators: string[] = [];

  const urlsToInspect = [input.profileUrl, input.websiteUrl].filter(
    (u): u is string => Boolean(u && u.trim())
  );

  for (const rawUrl of urlsToInspect) {
    const trimmed = rawUrl.trim();
    try {
      const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
      const host = parsed.hostname.toLowerCase();

      if (parsed.protocol === 'http:') {
        score += 18;
        indicators.push(`Protokol HTTP tidak terenkripsi (${host})`);
        reasons.push('Situs/tautan tidak menggunakan enkripsi HTTPS standar.');
      }

      if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host)) {
        score += 45;
        indicators.push(`Menggunakan alamat IP mentah (${host})`);
        reasons.push('Tautan mengarah langsung ke alamat IP alih-alih nama domain resmi.');
      }

      if (host.includes('xn--')) {
        score += 40;
        indicators.push(`Domain Punycode / IDN Homoglyph (${host})`);
        reasons.push('Terdeteksi karakter domain homoglyph yang sering meniru domain resmi.');
      }

      const shorteners = ['bit.ly', 'tinyurl.com', 's.id', 'shorturl.at', 'cutt.ly', 'rb.gy'];
      if (shorteners.includes(host)) {
        score += 22;
        indicators.push(`Pemendek tautan (${host})`);
        reasons.push('Tautan menggunakan pemendek URL yang menyembunyikan domain tujuan akhir.');
      }

      const suspiciousTlds = ['.xyz', '.top', '.buzz', '.click', '.tk', '.ml', '.gq', '.cf'];
      if (suspiciousTlds.some((tld) => host.endsWith(tld))) {
        score += 20;
        indicators.push(`Ekstensi domain berisiko tinggi (${host})`);
        reasons.push('Domain menggunakan TLD murah yang sering dipakai dalam kampanye phishing.');
      }

      const impersonatedBrands = ['whatsapp', 'bri', 'bca', 'mandiri', 'bni', 'dana', 'ovo', 'gopay', 'kominfo', 'kemdikbud', 'instagram', 'meta', 'paypal', 'google', 'apple', 'genvar'];
      const officialDomains = ['whatsapp.com', 'web.whatsapp.com', 'bri.co.id', 'bca.co.id', 'bankmandiri.co.id', 'bni.co.id', 'dana.id', 'ovo.id', 'gojek.com', 'komdigi.go.id', 'instagram.com', 'meta.com', 'facebook.com', 'paypal.com', 'google.com', 'accounts.google.com', 'apple.com', 'youtube.com', 'tiktok.com', 'x.com', 'linkedin.com', 'genvarworld.com'];
      const isKnownOfficial = officialDomains.some((d) => host === d || host.endsWith(`.${d}`));

      if (!isKnownOfficial) {
        const matchedBrand = impersonatedBrands.find((b) => host.includes(b));
        if (matchedBrand) {
          score += 45;
          indicators.push(`Indikasi penyamaran merek "${matchedBrand}" pada domain tidak resmi (${host})`);
          reasons.push(`Domain mengandung kata "${matchedBrand}" tetapi bukan domain resmi pemilik merek tersebut.`);
        }
      } else {
        indicators.push(`Domain terdaftar sesuai domain resmi (${host})`);
      }
    } catch {
      score += 25;
      indicators.push(`Format URL tidak valid (${trimmed})`);
      reasons.push('Format tautan tidak sesuai standar URL web yang sah.');
    }
  }

  const msg = (input.messageText || '').toLowerCase();
  if (msg) {
    const otpAsk = /(otp|kode verifikasi|pin|password|kata sandi|cvv|kode rahasia|recovery code)/i.test(msg);
    const urgencyOrPrize = /(menang undian|hadiah gratis|dana kaget|blokir akun|terblokir|segera klik|transfer biaya admin|biaya aktivasi|dalam 24 jam)/i.test(msg);
    const apkFile = /(\.apk|undangan\.apk|paket\.apk|resi\.apk|instal aplikasi)/i.test(msg);

    if (apkFile) {
      score += 55;
      indicators.push('Pola berbahaya: ajakan instalasi berkas APK (.apk) lewat pesan');
      reasons.push('Pesan mengarah pada instalasi berkas .apk dari sumber tidak resmi (indikator kuat malware pencuri OTP).');
    }
    if (otpAsk) {
      score += 45;
      indicators.push('Indikator: permintaan kode OTP / PIN / kata sandi / kode pemulihan');
      reasons.push('Pihak resmi tidak pernah meminta kode OTP, PIN, atau kata sandi melalui chat.');
    }
    if (urgencyOrPrize) {
      score += 28;
      indicators.push('Pola tekanan psikologis (ancaman blokir / iming-iming hadiah / transfer biaya)');
      reasons.push('Pesan menggunakan pola urgensi atau imbalan tidak wajar khas rekayasa sosial.');
    }
  }

  const uname = (input.username || '').trim();
  if (uname && /(official_cs|admin_verif|helpdesk_wa|cs_resmi|hadiah|giveaway_official)/i.test(uname)) {
    score += 18;
    indicators.push(`Pola username berisiko penyamaran layanan pelanggan (${uname})`);
    reasons.push('Username memakai kata bantuan/resmi yang perlu diverifikasi langsung ke situs utama.');
  }

  const phone = (input.phoneInput || '').trim();
  if (phone && !/^\+?[0-9\-\s]{7,18}$/.test(phone)) {
    score += 12;
    indicators.push('Format nomor telepon tidak standar E.164');
  }

  const boundedScore = Math.min(100, score);
  let riskLevel: TrustRiskLevel = 'Risiko rendah';
  if (boundedScore >= 70) {
    riskLevel = 'Terindikasi penipuan berdasarkan bukti yang ditemukan';
  } else if (boundedScore >= 40) {
    riskLevel = 'Risiko tinggi';
  } else if (boundedScore >= 15) {
    riskLevel = 'Perlu pemeriksaan lebih lanjut';
  }

  if (reasons.length === 0) {
    reasons.push('Tidak ditemukan indikator domain berbahaya atau pola phishing yang jelas pada data yang dimasukkan.');
  }
  if (indicators.length === 0) {
    indicators.push('Pemeriksaan sintaks URL, kesesuaian domain, dan pola teks pesan bersih.');
  }

  return {
    riskLevel,
    riskScore: boundedScore,
    reasons,
    indicators,
    protectionSteps: [
      'Jangan pernah membagikan kata sandi, PIN, OTP, atau berkas .apk kepada siapa pun.',
      'Verifikasi ulang tautan atau kontak melalui situs resmi (.go.id / domain resmi perusahaan).',
      'Aktifkan Autentikasi Dua Faktor (2FA) berbasis aplikasi autentikator pada seluruh akun.',
      'Jika terlanjur berinteraksi dengan tautan mencurigakan, segera ganti kata sandi dari aplikasi resmi.',
    ],
    sourceLabel: 'GENVAR Trust Analyzer (Analisis Sintaks Domain, Pola Phishing & Keterkaitan Merek Resmi)',
    limitationNote:
      'Hasil ini menunjukkan indikasi risiko berdasarkan data & tautan yang Anda kirimkan saat pemeriksaan. Pemeriksaan ini tidak memvonis identitas hukum seseorang dan tidak mengakses sistem privat platform eksternal.',
  };
}

const SECRET_SUBMISSION_PATTERN = /(password|kata\s*sandi|kode\s*otp|pin\s*atm|recovery\s*code|kode\s*pemulihan|seed\s*phrase|private\s*key)/i;

export function containsProhibitedCredentialText(text: string): boolean {
  return SECRET_SUBMISSION_PATTERN.test(text || '');
}
