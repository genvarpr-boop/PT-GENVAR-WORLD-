import { count } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  muslimAsmaulHusna,
  muslimAudioMedia,
  muslimCategories,
  muslimDuas,
  muslimHadiths,
  muslimHistory,
  muslimKidsQuizzes,
  muslimNgajiLessons,
  muslimPrayersGuide,
  muslimSiteSettings,
} from '../db/schema.ts';
import {
  SEED_ASMAUL_HUSNA,
  SEED_AUDIO_MEDIA,
  SEED_DUAS,
  SEED_HADITHS,
  SEED_HISTORY,
  SEED_KIDS_QUIZZES,
  SEED_MUSLIM_CATEGORIES,
  SEED_NGAJI_LESSONS,
  SEED_PRAYER_GUIDES,
} from './muslim-seed-data.ts';

let bootstrapPromise: Promise<void> | null = null;

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const apiCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = apiCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    apiCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T, ttlMs: number): T {
  apiCache.set(key, { expiresAt: Date.now() + ttlMs, data });
  return data;
}

export function validateSafeMuslimMediaUrl(
  rawUrl: string,
  options: { allowDataMedia?: boolean } = {}
): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  if (
    options.allowDataMedia &&
    /^data:(image\/(png|jpeg|jpg|webp|svg\+xml)|audio\/(mpeg|mp3|wav|ogg|webm));base64,/i.test(
      trimmed
    )
  ) {
    return trimmed;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Format URL media tidak valid.');
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error('Protokol URL harus HTTP atau HTTPS.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error('Host jaringan lokal/privat tidak diizinkan.');
  }
  return parsed.toString();
}

export async function ensureMuslimBootstrap(): Promise<void> {
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = (async () => {
    try {
      const [{ total: settingsCount }] = await db
        .select({ total: count() })
        .from(muslimSiteSettings);
      if (settingsCount === 0) {
        await db.insert(muslimSiteSettings).values({
          brandName: 'GENVAR MUSLIM CENTER',
          subtitle: 'Pusat Ibadah, Al-Qur\'an, Dakwah & Sejarah Peradaban Islam PT GENVAR WORLD',
          parentCompany: 'PT GENVAR WORLD',
          primaryColor: '#059669',
          accentColor: '#D97706',
          heroBannerUrl: '/src/assets/images/muslim_hero_mosque_1795425286441.jpg',
          logoUrl: '',
          customIconsJson: {},
        });
      }

      const [{ total: catCount }] = await db.select({ total: count() }).from(muslimCategories);
      if (catCount < SEED_MUSLIM_CATEGORIES.length) {
        await db
          .insert(muslimCategories)
          .values(SEED_MUSLIM_CATEGORIES)
          .onConflictDoNothing({ target: muslimCategories.slug });
      }

      const [{ total: prayerCount }] = await db.select({ total: count() }).from(muslimPrayersGuide);
      if (prayerCount < SEED_PRAYER_GUIDES.length) {
        await db
          .insert(muslimPrayersGuide)
          .values(SEED_PRAYER_GUIDES)
          .onConflictDoNothing({ target: muslimPrayersGuide.slug });
      }

      const [{ total: ngajiCount }] = await db.select({ total: count() }).from(muslimNgajiLessons);
      if (ngajiCount < SEED_NGAJI_LESSONS.length) {
        await db
          .insert(muslimNgajiLessons)
          .values(SEED_NGAJI_LESSONS)
          .onConflictDoNothing({ target: muslimNgajiLessons.slug });
      }

      const [{ total: mediaCount }] = await db.select({ total: count() }).from(muslimAudioMedia);
      if (mediaCount < SEED_AUDIO_MEDIA.length) {
        await db
          .insert(muslimAudioMedia)
          .values(SEED_AUDIO_MEDIA)
          .onConflictDoNothing({ target: muslimAudioMedia.slug });
      }

      const [{ total: duaCount }] = await db.select({ total: count() }).from(muslimDuas);
      if (duaCount < SEED_DUAS.length) {
        await db
          .insert(muslimDuas)
          .values(SEED_DUAS)
          .onConflictDoNothing({ target: muslimDuas.slug });
      }

      const [{ total: hadithCount }] = await db.select({ total: count() }).from(muslimHadiths);
      if (hadithCount < SEED_HADITHS.length) {
        await db
          .insert(muslimHadiths)
          .values(SEED_HADITHS)
          .onConflictDoNothing({ target: muslimHadiths.slug });
      }

      const [{ total: historyCount }] = await db.select({ total: count() }).from(muslimHistory);
      if (historyCount < SEED_HISTORY.length) {
        await db
          .insert(muslimHistory)
          .values(SEED_HISTORY)
          .onConflictDoNothing({ target: muslimHistory.slug });
      }

      const [{ total: asmaCount }] = await db.select({ total: count() }).from(muslimAsmaulHusna);
      if (asmaCount < SEED_ASMAUL_HUSNA.length) {
        await db
          .insert(muslimAsmaulHusna)
          .values(SEED_ASMAUL_HUSNA)
          .onConflictDoNothing({ target: muslimAsmaulHusna.number });
      }

      const [{ total: quizCount }] = await db.select({ total: count() }).from(muslimKidsQuizzes);
      if (quizCount < SEED_KIDS_QUIZZES.length) {
        await db
          .insert(muslimKidsQuizzes)
          .values(SEED_KIDS_QUIZZES)
          .onConflictDoNothing({ target: muslimKidsQuizzes.slug });
      }
    } finally {
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'PT-Genvar-World-MuslimCenter/1.0' },
    });
    if (!resp.ok) {
      throw new Error(`Layanan eksternal mengembalikan status ${resp.status}`);
    }
    return (await resp.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPrayerTimes(params: {
  lat: number;
  lng: number;
  method?: number;
  timeZone?: string;
  tune?: string;
  dateStr?: string; // DD-MM-YYYY
}) {
  const lat = Number.isFinite(params.lat) ? params.lat : -6.2088;
  const lng = Number.isFinite(params.lng) ? params.lng : 106.8456;
  const method = Number.isFinite(params.method) ? Number(params.method) : 20;
  const tz = params.timeZone || 'Asia/Jakarta';
  const tune = params.tune || '0,0,0,0,0,0,0,0,0';
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const datePart = params.dateStr || `${dd}-${mm}-${yyyy}`;

  const cacheKey = `prayer:${lat.toFixed(3)}:${lng.toFixed(3)}:${method}:${tz}:${tune}:${datePart}`;
  const cached = getCached<Record<string, unknown>>(cacheKey);
  if (cached) return cached;

  const qs = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    method: String(method),
    timezonestring: tz,
    tune,
  });
  const url = `https://api.aladhan.com/v1/timings/${datePart}?${qs.toString()}`;
  const payload = await fetchJsonWithTimeout<{ code: number; data: Record<string, unknown> }>(url);
  if (payload.code !== 200 || !payload.data) {
    throw new Error('Gagal memuat jadwal salat dari Aladhan API.');
  }
  return setCached(cacheKey, payload.data, 15 * 60 * 1000);
}

export async function fetchHijriCalendar(params: {
  lat: number;
  lng: number;
  method?: number;
  month: number;
  year: number;
}) {
  const lat = Number.isFinite(params.lat) ? params.lat : -6.2088;
  const lng = Number.isFinite(params.lng) ? params.lng : 106.8456;
  const method = Number.isFinite(params.method) ? Number(params.method) : 20;
  const month = Math.min(12, Math.max(1, params.month));
  const year = Math.min(2100, Math.max(1970, params.year));

  const cacheKey = `calendar:${lat.toFixed(2)}:${lng.toFixed(2)}:${method}:${year}-${month}`;
  const cached = getCached<unknown[]>(cacheKey);
  if (cached) return cached;

  const qs = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    method: String(method),
  });
  const url = `https://api.aladhan.com/v1/calendar/${year}/${month}?${qs.toString()}`;
  const payload = await fetchJsonWithTimeout<{ code: number; data: unknown[] }>(url);
  if (payload.code !== 200 || !Array.isArray(payload.data)) {
    throw new Error('Gagal memuat kalender Hijriah-Masehi.');
  }
  return setCached(cacheKey, payload.data, 60 * 60 * 1000);
}

export async function convertHijriGregorian(dateStr: string, direction: 'gToH' | 'hToG') {
  const safeDate = dateStr.replace(/[^0-9-]/g, '');
  if (!/^\d{1,2}-\d{1,2}-\d{4}$/.test(safeDate)) {
    throw new Error('Format tanggal harus DD-MM-YYYY.');
  }
  const cacheKey = `conv:${direction}:${safeDate}`;
  const cached = getCached<Record<string, unknown>>(cacheKey);
  if (cached) return cached;

  const endpoint = direction === 'hToG' ? 'hToG' : 'gToH';
  const payload = await fetchJsonWithTimeout<{ code: number; data: Record<string, unknown> }>(
    `https://api.aladhan.com/v1/${endpoint}/${safeDate}`
  );
  if (payload.code !== 200 || !payload.data) {
    throw new Error('Gagal mengonversi tanggal.');
  }
  return setCached(cacheKey, payload.data, 24 * 60 * 60 * 1000);
}

export async function fetchQuranSurahList() {
  const cacheKey = 'quran:surah-list';
  const cached = getCached<unknown[]>(cacheKey);
  if (cached) return cached;

  const payload = await fetchJsonWithTimeout<{ code: number; data: unknown[] }>(
    'https://api.alquran.cloud/v1/surah'
  );
  if (payload.code !== 200 || !Array.isArray(payload.data)) {
    throw new Error('Gagal memuat daftar 114 surah Al-Qur’an.');
  }
  return setCached(cacheKey, payload.data, 24 * 60 * 60 * 1000);
}

const ALLOWED_QARIS = new Set([
  'ar.alafasy',
  'ar.husary',
  'ar.abdulbasitmurattal',
  'ar.minshawi',
  'ar.ahmedajamy',
]);

export async function fetchQuranSurahDetail(surahNo: number, qariEdition = 'ar.alafasy') {
  const safeSurah = Math.min(114, Math.max(1, Math.floor(surahNo)));
  const safeQari = ALLOWED_QARIS.has(qariEdition) ? qariEdition : 'ar.alafasy';
  const cacheKey = `quran:surah:${safeSurah}:${safeQari}`;
  const cached = getCached<Record<string, unknown>>(cacheKey);
  if (cached) return cached;

  const editionsUrl = `https://api.alquran.cloud/v1/surah/${safeSurah}/editions/quran-uthmani,id.indonesian,en.transliteration,${safeQari}`;
  const [alquranPayload, tafsirPayload] = await Promise.all([
    fetchJsonWithTimeout<{
      code: number;
      data: Array<{
        number: number;
        name: string;
        englishName: string;
        englishNameTranslation: string;
        revelationType: string;
        numberOfAyahs: number;
        ayahs: Array<{
          number: number;
          numberInSurah: number;
          text: string;
          juz: number;
          page: number;
          audio?: string;
        }>;
      }>;
    }>(editionsUrl, 12000),
    fetchJsonWithTimeout<{
      code: number;
      data?: { tafsir?: Array<{ ayat: number; teks: string }> };
    }>(`https://equran.id/api/v2/tafsir/${safeSurah}`, 9000).catch(() => null),
  ]);

  if (alquranPayload.code !== 200 || !Array.isArray(alquranPayload.data) || alquranPayload.data.length < 3) {
    throw new Error('Gagal memuat ayat Al-Qur’an terverifikasi.');
  }

  const [uthmani, indonesian, translit, audioData] = alquranPayload.data;
  const tafsirMap = new Map<number, string>();
  if (tafsirPayload?.data?.tafsir) {
    for (const row of tafsirPayload.data.tafsir) {
      tafsirMap.set(row.ayat, row.teks);
    }
  }

  const ayahs = uthmani.ayahs.map((ayah, idx) => ({
    globalNumber: ayah.number,
    numberInSurah: ayah.numberInSurah,
    juz: ayah.juz,
    page: ayah.page,
    arabicText: ayah.text,
    translationId: indonesian.ayahs[idx]?.text || '',
    latinText: translit.ayahs[idx]?.text || '',
    audioUrl:
      audioData?.ayahs?.[idx]?.audio ||
      `https://cdn.islamic.network/quran/audio/128/${safeQari}/${ayah.number}.mp3`,
    tafsirId: tafsirMap.get(ayah.numberInSurah) || '',
  }));

  const result = {
    number: uthmani.number,
    nameArabic: uthmani.name,
    nameLatin: uthmani.englishName,
    meaningEn: uthmani.englishNameTranslation,
    revelationType: uthmani.revelationType === 'Meccan' ? 'Makkiyah' : 'Madaniyah',
    numberOfAyahs: uthmani.numberOfAyahs,
    qariEdition: safeQari,
    sourceAttribution: 'AlQuran.cloud (Teks Utsmani & Terjemahan Kemenag) + Equran.id Tafsir',
    ayahs,
  };

  return setCached(cacheKey, result, 12 * 60 * 60 * 1000);
}

export async function fetchQuranJuz(juzNo: number) {
  const safeJuz = Math.min(30, Math.max(1, Math.floor(juzNo)));
  const cacheKey = `quran:juz:${safeJuz}`;
  const cached = getCached<Record<string, unknown>>(cacheKey);
  if (cached) return cached;

  const [arRes, idRes] = await Promise.all([
    fetchJsonWithTimeout<{
      code: number;
      data: {
        number: number;
        ayahs: Array<{
          number: number;
          numberInSurah: number;
          text: string;
          surah: { number: number; name: string; englishName: string };
        }>;
      };
    }>(`https://api.alquran.cloud/v1/juz/${safeJuz}/quran-uthmani`, 12000),
    fetchJsonWithTimeout<{
      code: number;
      data: { ayahs: Array<{ text: string }> };
    }>(`https://api.alquran.cloud/v1/juz/${safeJuz}/id.indonesian`, 12000),
  ]);

  if (arRes.code !== 200 || !arRes.data?.ayahs) {
    throw new Error(`Gagal memuat Juz ${safeJuz}.`);
  }

  const result = {
    juzNumber: safeJuz,
    totalAyahs: arRes.data.ayahs.length,
    ayahs: arRes.data.ayahs.map((a, idx) => ({
      globalNumber: a.number,
      numberInSurah: a.numberInSurah,
      surahNumber: a.surah.number,
      surahArabic: a.surah.name,
      surahLatin: a.surah.englishName,
      arabicText: a.text,
      translationId: idRes.data?.ayahs?.[idx]?.text || '',
    })),
  };

  return setCached(cacheKey, result, 12 * 60 * 60 * 1000);
}

export async function searchQuranText(query: string) {
  const clean = query.trim().slice(0, 80);
  if (clean.length < 2) return [];
  const cacheKey = `quran:search:${clean.toLowerCase()}`;
  const cached = getCached<unknown[]>(cacheKey);
  if (cached) return cached;

  const encoded = encodeURIComponent(clean);
  const payload = await fetchJsonWithTimeout<{
    code: number;
    data?: {
      count: number;
      matches: Array<{
        number: number;
        numberInSurah: number;
        text: string;
        surah: { number: number; name: string; englishName: string };
      }>;
    };
  }>(`https://api.alquran.cloud/v1/search/${encoded}/all/id.indonesian`, 10000).catch(() => null);

  const matches = (payload?.data?.matches || []).slice(0, 35).map((m) => ({
    globalNumber: m.number,
    numberInSurah: m.numberInSurah,
    translationId: m.text,
    surahNumber: m.surah.number,
    surahArabic: m.surah.name,
    surahLatin: m.surah.englishName,
  }));

  return setCached(cacheKey, matches, 60 * 60 * 1000);
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function fetchNearbyMosques(lat: number, lng: number, radiusMeters = 5000) {
  const safeLat = Number.isFinite(lat) ? lat : -6.2088;
  const safeLng = Number.isFinite(lng) ? lng : 106.8456;
  const safeRadius = Math.min(15000, Math.max(500, Math.floor(radiusMeters)));
  const cacheKey = `mosques:${safeLat.toFixed(3)}:${safeLng.toFixed(3)}:${safeRadius}`;
  const cached = getCached<unknown[]>(cacheKey);
  if (cached) return cached;

  const query = `[out:json][timeout:6];(node["amenity"="place_of_worship"]["religion"="muslim"](around:${safeRadius},${safeLat},${safeLng});way["amenity"="place_of_worship"]["religion"="muslim"](around:${safeRadius},${safeLat},${safeLng}););out center 25;`;
  const overpassMirrors = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  for (const endpoint of overpassMirrors) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'PT-Genvar-World-MuslimCenter/1.0',
        },
        body: new URLSearchParams({ data: query }).toString(),
      });
      if (!resp.ok) continue;
      const json = (await resp.json()) as {
        elements?: Array<{
          id: number;
          type: string;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };
      const items = (json.elements || [])
        .map((el) => {
          const elLat = el.lat ?? el.center?.lat;
          const elLng = el.lon ?? el.center?.lon;
          if (typeof elLat !== 'number' || typeof elLng !== 'number') return null;
          const tags = el.tags || {};
          const name = tags.name || tags['name:id'] || 'Masjid / Mushola Terdekat';
          const addressParts = [
            tags['addr:street'],
            tags['addr:housenumber'],
            tags['addr:suburb'] || tags['addr:village'],
            tags['addr:city'],
          ].filter(Boolean);
          return {
            id: `${el.type}-${el.id}`,
            name,
            lat: elLat,
            lng: elLng,
            distanceKm: Number(haversineKm(safeLat, safeLng, elLat, elLng).toFixed(2)),
            address: addressParts.join(', ') || 'Lokasi terpetakan OpenStreetMap',
            openingHours: tags.opening_hours || 'Jam salat 5 waktu (cek langsung di lokasi)',
            website: tags.website || '',
            directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${elLat},${elLng}`,
            osmUrl: `https://www.openstreetmap.org/?mlat=${elLat}&mlon=${elLng}#map=18/${elLat}/${elLng}`,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 25);

      if (items.length > 0) {
        return setCached(cacheKey, items, 30 * 60 * 1000);
      }
    } catch {
      // Try next mirror or Nominatim fallback
    } finally {
      clearTimeout(timer);
    }
  }

  // Fallback to Nominatim reverse city + masjid/mosque search
  let areaHint = '';
  try {
    const rev = await fetchJsonWithTimeout<{
      address?: { city?: string; town?: string; county?: string; state?: string; country?: string };
    }>(
      `https://nominatim.openstreetmap.org/reverse?lat=${safeLat}&lon=${safeLng}&format=jsonv2`,
      6000
    );
    areaHint =
      rev.address?.city ||
      rev.address?.town ||
      rev.address?.county ||
      rev.address?.state ||
      rev.address?.country ||
      '';
  } catch {
    areaHint = '';
  }

  const deg = Math.max(0.08, safeRadius / 111000);
  const viewbox = `${(safeLng - deg).toFixed(4)},${(safeLat + deg).toFixed(4)},${(safeLng + deg).toFixed(4)},${(safeLat - deg).toFixed(4)}`;
  const searchTerm = areaHint ? `masjid ${areaHint}` : 'masjid';
  const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchTerm)}&format=jsonv2&viewbox=${viewbox}&bounded=1&limit=20`;
  let nomRows = await fetchJsonWithTimeout<Array<{
    place_id: number;
    lat: string;
    lon: string;
    name?: string;
    display_name: string;
  }>>(nomUrl, 9000);

  if (!nomRows.length && areaHint) {
    nomRows = await fetchJsonWithTimeout<Array<{
      place_id: number;
      lat: string;
      lon: string;
      name?: string;
      display_name: string;
    }>>(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`mosque ${areaHint}`)}&format=jsonv2&limit=20`,
      9000
    );
  }

  const items = nomRows
    .map((r) => {
      const elLat = Number(r.lat);
      const elLng = Number(r.lon);
      if (!Number.isFinite(elLat) || !Number.isFinite(elLng)) return null;
      return {
        id: `osm-${r.place_id}`,
        name: r.name || r.display_name.split(',')[0] || 'Masjid Terdekat',
        lat: elLat,
        lng: elLng,
        distanceKm: Number(haversineKm(safeLat, safeLng, elLat, elLng).toFixed(2)),
        address: r.display_name,
        openingHours: 'Jam salat 5 waktu (cek langsung di lokasi)',
        website: '',
        directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${elLat},${elLng}`,
        osmUrl: `https://www.openstreetmap.org/?mlat=${elLat}&mlon=${elLng}#map=18/${elLat}/${elLng}`,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 20);

  return setCached(cacheKey, items, 30 * 60 * 1000);
}
