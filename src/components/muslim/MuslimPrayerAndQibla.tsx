import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Calculator,
  Calendar as CalendarIcon,
  CheckCircle2,
  Compass,
  ExternalLink,
  LocateFixed,
  MapPin,
  Moon,
  RefreshCw,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  MuslimAudioMediaItem,
  MuslimPrayerGuideItem,
  MuslimUserPreferencesItem,
} from '../../types/ecosystem.ts';
import {
  CALCULATION_METHODS,
  CITY_PRESETS,
  ISLAMIC_HOLIDAYS,
  playAdzanSignal,
  speakArabicOrId,
} from './MuslimVisuals.tsx';

export interface PrayerTimingsPayload {
  timings: Record<string, string>;
  date: {
    readable: string;
    gregorian: { date: string; weekday: { en: string }; month: { en: string }; year: string };
    hijri: {
      date: string;
      day: string;
      month: { number: number; en: string; ar: string };
      year: string;
      holidays?: string[];
    };
  };
  meta: {
    timezone: string;
    method: { id: number; name: string };
  };
}

interface PrayerAndQiblaProps {
  section: 'prayer_guide' | 'prayer_schedule' | 'adzan' | 'calendar' | 'ramadan' | 'zakat' | 'qibla' | 'mosques';
  isLight: boolean;
  prayers: MuslimPrayerGuideItem[];
  adzanMedia: MuslimAudioMediaItem[];
  prefs: Partial<MuslimUserPreferencesItem>;
  timingsData: PrayerTimingsPayload | null;
  timingsLoading: boolean;
  timingsError: string;
  countdownText: string;
  nextPrayerName: string;
  onRefreshTimings: () => void;
  onUpdatePrefs: (patch: Partial<MuslimUserPreferencesItem>) => Promise<void>;
  onDetectGps: () => void;
  adzanUnlocked: boolean;
  onUnlockAdzan: () => Promise<void>;
}

const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;

function computeQiblaBearing(lat: number, lng: number): number {
  const phi1 = (lat * Math.PI) / 180;
  const phi2 = (KAABA_LAT * Math.PI) / 180;
  const dLambda = ((KAABA_LNG - lng) * Math.PI) / 180;
  const y = Math.sin(dLambda);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(dLambda);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

function computeDistanceKm(lat: number, lng: number): number {
  const R = 6371;
  const dLat = ((KAABA_LAT - lat) * Math.PI) / 180;
  const dLon = ((KAABA_LNG - lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat * Math.PI) / 180) *
      Math.cos((KAABA_LAT * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const MuslimPrayerAndQibla: React.FC<PrayerAndQiblaProps> = ({
  section,
  isLight,
  prayers,
  adzanMedia,
  prefs,
  timingsData,
  timingsLoading,
  timingsError,
  countdownText,
  nextPrayerName,
  onRefreshTimings,
  onUpdatePrefs,
  onDetectGps,
  adzanUnlocked,
  onUnlockAdzan,
}) => {
  const cardBg = isLight
    ? 'bg-white border-emerald-200/80 text-slate-900 shadow-sm'
    : 'bg-[#081A17] border-emerald-900/60 text-slate-100';
  const subCardBg = isLight
    ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
    : 'bg-[#0D2420] border-emerald-800/60 text-slate-200';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-400';

  const [selectedPrayerSlug, setSelectedPrayerSlug] = useState<string>(prayers[0]?.slug || 'salat-subuh');
  const activePrayer = prayers.find((p) => p.slug === selectedPrayerSlug) || prayers[0];

  // Calendar state
  const nowDate = new Date();
  const [calMonth, setCalMonth] = useState(nowDate.getMonth() + 1);
  const [calYear, setCalYear] = useState(nowDate.getFullYear());
  const [calDays, setCalDays] = useState<Array<{
    date: {
      gregorian: { day: string; month: { en: string }; year: string; weekday: { en: string } };
      hijri: { day: string; month: { en: string; ar: string }; year: string; holidays?: string[] };
    };
  }>>([]);
  const [calLoading, setCalLoading] = useState(false);
  const [convInput, setConvInput] = useState('17-03-2026');
  const [convDirection, setConvDirection] = useState<'gToH' | 'hToG'>('gToH');
  const [convResult, setConvResult] = useState('');

  // Zakat state
  const [zakatTab, setZakatTab] = useState<'fitrah' | 'maal' | 'penghasilan' | 'perdagangan' | 'pertanian' | 'emas'>('penghasilan');
  const [goldPricePerGram, setGoldPricePerGram] = useState(1450000);
  const [fitrahPeople, setFitrahPeople] = useState(4);
  const [ricePriceKg, setRicePriceKg] = useState(16000);
  const [monthlyIncome, setMonthlyIncome] = useState(10000000);
  const [otherIncome, setOtherIncome] = useState(0);
  const [monthlyDebt, setMonthlyDebt] = useState(0);
  const [maalSavings, setMaalSavings] = useState(150000000);
  const [tradeCapital, setTradeCapital] = useState(180000000);
  const [tradeDebt, setTradeDebt] = useState(20000000);
  const [harvestValue, setHarvestValue] = useState(25000000);
  const [isIrrigated, setIsIrrigated] = useState(true);
  const [goldGrams, setGoldGrams] = useState(90);

  // Qibla state
  const [deviceHeading, setDeviceHeading] = useState<number>(0);
  const [compassActive, setCompassActive] = useState(false);
  const [compassNote, setCompassNote] = useState('Tekan Aktifkan Sensor Kompas pada HP atau geser pengatur manual di komputer.');

  // Mosques state
  const [mosques, setMosques] = useState<Array<{
    id: string;
    name: string;
    lat: number;
    lng: number;
    distanceKm: number;
    address: string;
    openingHours: string;
    directionsUrl: string;
    osmUrl: string;
  }>>([]);
  const [mosqueRadius, setMosqueRadius] = useState(5000);
  const [mosquesLoading, setMosquesLoading] = useState(false);
  const [mosquesError, setMosquesError] = useState('');

  // Adzan test status
  const [adzanMsg, setAdzanMsg] = useState('');

  const lat = Number(prefs.latitude ?? -6.2088);
  const lng = Number(prefs.longitude ?? 106.8456);
  const qiblaBearing = useMemo(() => computeQiblaBearing(lat, lng), [lat, lng]);
  const distanceKm = useMemo(() => computeDistanceKm(lat, lng), [lat, lng]);

  useEffect(() => {
    if (section !== 'calendar') return;
    let mounted = true;
    setCalLoading(true);
    fetch(`/api/muslim/calendar?lat=${lat}&lng=${lng}&method=${prefs.calculationMethod || 20}&month=${calMonth}&year=${calYear}`)
      .then((r) => r.json())
      .then((json) => {
        if (mounted && Array.isArray(json.days)) setCalDays(json.days);
      })
      .catch(() => {})
      .finally(() => mounted && setCalLoading(false));
    return () => {
      mounted = false;
    };
  }, [section, calMonth, calYear, lat, lng, prefs.calculationMethod]);

  const loadMosques = async () => {
    setMosquesLoading(true);
    setMosquesError('');
    try {
      const resp = await fetch(`/api/muslim/mosques?lat=${lat}&lng=${lng}&radius=${mosqueRadius}`);
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Gagal memuat daftar masjid.');
      setMosques(json.items || []);
    } catch (e) {
      setMosquesError(e instanceof Error ? e.message : 'Gagal memuat masjid.');
    } finally {
      setMosquesLoading(false);
    }
  };

  useEffect(() => {
    if (section === 'mosques' && mosques.length === 0) {
      void loadMosques();
    }
  }, [section]);

  const handleEnableCompass = async () => {
    const devOrient = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof devOrient?.requestPermission === 'function') {
      try {
        const perm = await devOrient.requestPermission();
        if (perm !== 'granted') {
          setCompassNote('Izin sensor kompas ditolak; gunakan putaran manual atau peta arah kiblat.');
          return;
        }
      } catch {
        setCompassNote('Sensor tidak tersedia pada browser ini; gunakan putaran manual.');
        return;
      }
    }
    const listener = (ev: DeviceOrientationEvent) => {
      const webkitHeading = (ev as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkitHeading === 'number') {
        setDeviceHeading(Math.round(webkitHeading));
      } else if (typeof ev.alpha === 'number') {
        setDeviceHeading(Math.round((360 - ev.alpha) % 360));
      }
    };
    window.addEventListener('deviceorientation', listener, true);
    setCompassActive(true);
    setCompassNote('Sensor arah aktif (jauhkan HP dari magnet atau casing logam lalu gerak angka 8).');
  };

  if (section === 'prayer_guide') {
    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-5 ${cardBg}`}>
          <h2 className="text-xl font-bold tracking-tight">Pusat Panduan Salat Lengkap (14 Jenis Salat)</h2>
          <p className={`text-sm mt-1 ${mutedText}`}>
            Pilih salat wajib maupun sunah untuk melihat langkah gerakan, bacaan Arab, transliterasi Latin, terjemahan Indonesia, jumlah rakaat, audio panduan, dan tips pemula.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {prayers.map((p) => (
              <button
                key={p.slug}
                onClick={() => setSelectedPrayerSlug(p.slug)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  activePrayer?.slug === p.slug
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : isLight
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-[#0C211D] text-slate-200 border-emerald-800/60 hover:bg-emerald-950'
                }`}
              >
                {p.title}
              </button>
            ))}
          </div>
        </div>

        {activePrayer && (
          <div className={`rounded-2xl border p-6 space-y-5 ${cardBg}`}>
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-emerald-500/20 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-500">
                  {activePrayer.categoryType} · {activePrayer.rakaatInfo}
                </p>
                <h3 className="text-2xl font-bold mt-1">{activePrayer.title}</h3>
                <p className={`text-sm mt-1.5 ${mutedText}`}>{activePrayer.summary}</p>
              </div>
              <button
                onClick={() => speakArabicOrId(activePrayer.stepsJson[0]?.arabic || activePrayer.title, 'ar-SA')}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Putar Panduan Audio Niat
              </button>
            </div>

            <div className={`rounded-xl border p-4 ${subCardBg}`}>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-500">
                Panduan Ringkas Pemula
              </p>
              <p className="text-sm mt-1 leading-relaxed">{activePrayer.beginnerGuide}</p>
            </div>

            <div className="space-y-3">
              {activePrayer.stepsJson.map((step) => (
                <div key={step.stepNo} className={`rounded-xl border p-4 ${subCardBg}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                      Langkah {step.stepNo} · {step.movement}
                    </span>
                    <button
                      onClick={() => speakArabicOrId(step.arabic, 'ar-SA')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-500 hover:underline cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Dengarkan Bacaan
                    </button>
                  </div>
                  <p dir="rtl" className="text-right text-xl sm:text-2xl leading-loose font-serif py-2">
                    {step.arabic}
                  </p>
                  <p className="text-sm font-medium text-emerald-500 mt-1">{step.latin}</p>
                  <p className={`text-sm mt-1 leading-relaxed ${mutedText}`}>{step.translation}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (section === 'prayer_schedule') {
    const t = timingsData?.timings || {};
    const scheduleRows = [
      { key: 'Imsak', label: 'Imsak', time: t.Imsak || '--:--', note: 'Batas persiapan sahur' },
      { key: 'Fajr', label: 'Subuh', time: t.Fajr || '--:--', note: '2 Rakaat Fardu' },
      { key: 'Sunrise', label: 'Terbit / Syuruq', time: t.Sunrise || '--:--', note: 'Matahari terbit' },
      { key: 'Dhuhr', label: 'Zuhur', time: t.Dhuhr || '--:--', note: '4 Rakaat (atau Jumat)' },
      { key: 'Asr', label: 'Asar', time: t.Asr || '--:--', note: '4 Rakaat Fardu' },
      { key: 'Maghrib', label: 'Magrib', time: t.Maghrib || '--:--', note: '3 Rakaat · Berbuka Puasa' },
      { key: 'Isha', label: 'Isya', time: t.Isha || '--:--', note: '4 Rakaat Fardu' },
    ];

    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-6 ${cardBg}`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-500">
                Jadwal Salat Akurat (Aladhan API)
              </p>
              <h2 className="text-2xl font-bold mt-1">
                {prefs.cityLabel || 'Jakarta, Indonesia'}
              </h2>
              <p className={`text-xs mt-1 ${mutedText}`}>
                {timingsData
                  ? `${timingsData.date.readable} · ${timingsData.date.hijri.day} ${timingsData.date.hijri.month.en} ${timingsData.date.hijri.year} H · Metode: ${timingsData.meta.method.name}`
                  : 'Memuat data kalender...'}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs font-semibold text-amber-500 uppercase">Menuju {nextPrayerName}</p>
              <p className="text-3xl font-extrabold font-mono tabular-nums text-emerald-500">
                {countdownText}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Pilih Kota / Negara</label>
              <select
                value={prefs.cityLabel || 'Jakarta, Indonesia'}
                onChange={(e) => {
                  const found = CITY_PRESETS.find((c) => c.label === e.target.value);
                  if (found) {
                    void onUpdatePrefs({
                      cityLabel: found.label,
                      countryCode: found.countryCode,
                      latitude: found.lat,
                      longitude: found.lng,
                      timeZone: found.tz,
                    });
                  }
                }}
                className={`w-full rounded-xl border px-3 py-2 text-sm ${subCardBg}`}
              >
                {CITY_PRESETS.map((c) => (
                  <option key={c.label} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Metode Hisab / Perhitungan</label>
              <select
                value={prefs.calculationMethod ?? 20}
                onChange={(e) => void onUpdatePrefs({ calculationMethod: Number(e.target.value) })}
                className={`w-full rounded-xl border px-3 py-2 text-sm ${subCardBg}`}
              >
                {CALCULATION_METHODS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end gap-2">
              <button
                onClick={onDetectGps}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer whitespace-nowrap"
              >
                <LocateFixed className="w-4 h-4" /> Deteksi GPS
              </button>
              <button
                onClick={onRefreshTimings}
                disabled={timingsLoading}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${subCardBg}`}
              >
                <RefreshCw className={`w-4 h-4 ${timingsLoading ? 'animate-spin' : ''}`} /> Segarkan
              </button>
            </div>
          </div>

          {timingsError && (
            <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-400">
              {timingsError}
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {scheduleRows.map((row) => {
              const isNext = nextPrayerName.toLowerCase() === row.label.toLowerCase();
              return (
                <div
                  key={row.key}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isNext
                      ? 'border-amber-400 bg-amber-500/10'
                      : subCardBg
                  }`}
                >
                  <p className="text-xs font-semibold uppercase tracking-wider opacity-80">{row.label}</p>
                  <p className="text-2xl font-extrabold font-mono tabular-nums mt-1 text-emerald-500">
                    {row.time.split(' ')[0]}
                  </p>
                  <p className={`text-[11px] mt-1 ${mutedText}`}>{row.note}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'adzan') {
    const selectedPreset = adzanMedia.find((m) => m.slug === (prefs.selectedMuadzin || 'adzan-mekah')) || adzanMedia[0];
    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-6 space-y-4 ${cardBg}`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">Sistem Adzan & Pengingat Waktu Salat</h2>
              <p className={`text-sm mt-1 ${mutedText}`}>
                Atur suara adzan 5 waktu, mode hening, volume, serta aktifkan izin notifikasi browser.
              </p>
            </div>
            <button
              onClick={() => void onUnlockAdzan()}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                adzanUnlocked
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
            >
              {adzanUnlocked ? <CheckCircle2 className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {adzanUnlocked ? 'Suara Adzan Aktif di Sesi Ini' : 'Aktifkan Izin Suara Adzan'}
            </button>
          </div>

          <div className={`rounded-xl border p-4 text-xs leading-relaxed ${subCardBg}`}>
            <strong>Keterangan Teknis Browser & Perangkat:</strong> Browser modern (Chrome, Safari, Android WebView) memblokir pemutaran audio otomatis sebelum ada interaksi tombol dari pengguna. Klik <em>Aktifkan Izin Suara Adzan</em> sekali di atas agar pengingat bunyi berjalan normal saat tab terbuka, serta izinkan notifikasi browser sebagai cadangan.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`rounded-xl border p-4 space-y-3 ${subCardBg}`}>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm font-semibold">Aktifkan Adzan Otomatis 5 Waktu</span>
                <input
                  type="checkbox"
                  checked={prefs.adzanEnabled ?? true}
                  onChange={(e) => void onUpdatePrefs({ adzanEnabled: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm font-semibold">Mode Senyap / Hening Sementara</span>
                <input
                  type="checkbox"
                  checked={prefs.silentMode ?? false}
                  onChange={(e) => void onUpdatePrefs({ silentMode: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600"
                />
              </label>
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span>Volume Suara Adzan</span>
                  <span className="tabular-nums">{prefs.adzanVolume ?? 80}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={prefs.adzanVolume ?? 80}
                  onChange={(e) => void onUpdatePrefs({ adzanVolume: Number(e.target.value) })}
                  className="w-full accent-emerald-600"
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={async () => {
                    const res = await playAdzanSignal(prefs.adzanVolume ?? 80, selectedPreset?.audioUrl || undefined);
                    setAdzanMsg(res.ok ? 'Uji nada & lafal adzan berhasil diputar.' : res.reason || 'Audio diblokir browser.');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" /> Tes Suara Adzan Sekarang
                </button>
                <button
                  onClick={async () => {
                    if (typeof Notification !== 'undefined') {
                      const p = await Notification.requestPermission();
                      await onUpdatePrefs({ notificationsEnabled: p === 'granted' });
                      setAdzanMsg(p === 'granted' ? 'Notifikasi browser diaktifkan.' : 'Izin notifikasi ditolak browser.');
                    }
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer ${cardBg}`}
                >
                  {prefs.notificationsEnabled ? <Bell className="w-4 h-4 text-emerald-500" /> : <BellOff className="w-4 h-4" />}
                  Izin Notifikasi Desktop/HP
                </button>
              </div>
              {adzanMsg && <p className="text-xs text-amber-500 font-medium">{adzanMsg}</p>}
            </div>

            <div className={`rounded-xl border p-4 space-y-3 ${subCardBg}`}>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">Pilih Muadzin & Mode Adzan</p>
              <div className="space-y-2">
                {adzanMedia.map((preset) => (
                  <label
                    key={preset.slug}
                    className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer ${
                      (prefs.selectedMuadzin || 'adzan-mekah') === preset.slug
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-emerald-500/20'
                    }`}
                  >
                    <input
                      type="radio"
                      name="muadzin"
                      checked={(prefs.selectedMuadzin || 'adzan-mekah') === preset.slug}
                      onChange={() => void onUpdatePrefs({ selectedMuadzin: preset.slug })}
                      className="mt-1 accent-emerald-600"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-sm">{preset.title}</p>
                      <p className={mutedText}>{preset.speakerOrQari} · {preset.sourceAttribution}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {selectedPreset && (
            <div className={`rounded-xl border p-4 ${subCardBg}`}>
              <p className="text-xs font-bold text-emerald-500 uppercase">Lafal Lengkap {selectedPreset.title}</p>
              <p className="text-sm mt-2 leading-relaxed">{selectedPreset.transcript}</p>
              {selectedPreset.audioUrl && (
                <audio controls src={selectedPreset.audioUrl} className="w-full mt-3" />
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'calendar') {
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const handleConvert = async () => {
      try {
        const res = await fetch(`/api/muslim/calendar/convert?date=${encodeURIComponent(convInput)}&direction=${convDirection}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        const d = json.data;
        setConvResult(
          convDirection === 'gToH'
            ? `${d.hijri.day} ${d.hijri.month.en} ${d.hijri.year} H (${d.hijri.weekday.ar})`
            : `${d.gregorian.day} ${d.gregorian.month.en} ${d.gregorian.year} M (${d.gregorian.weekday.en})`
        );
      } catch (e) {
        setConvResult(e instanceof Error ? e.message : 'Format tanggal harus DD-MM-YYYY.');
      }
    };

    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-6 space-y-5 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">Kalender Islam Hijriah & Masehi Sepanjang Tahun</h2>
              <p className={`text-sm mt-1 ${mutedText}`}>
                Tersinkron otomatis dengan perhitungan kalender Aladhan dan daftar hari besar Islam.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={calMonth}
                onChange={(e) => setCalMonth(Number(e.target.value))}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${subCardBg}`}
              >
                {months.map((m, idx) => (
                  <option key={m} value={idx + 1}>{m}</option>
                ))}
              </select>
              <input
                type="number"
                value={calYear}
                onChange={(e) => setCalYear(Math.max(1980, Math.min(2099, Number(e.target.value) || 2026)))}
                className={`w-24 rounded-xl border px-3 py-2 text-xs font-semibold tabular-nums ${subCardBg}`}
              />
            </div>
          </div>

          {/* Konversi Hijriah <-> Masehi */}
          <div className={`rounded-xl border p-4 flex flex-wrap items-center gap-3 ${subCardBg}`}>
            <CalendarIcon className="w-4 h-4 text-emerald-500 shrink-0" />
            <span className="text-xs font-bold">Konverter Tanggal:</span>
            <select
              value={convDirection}
              onChange={(e) => setConvDirection(e.target.value as 'gToH' | 'hToG')}
              className={`rounded-lg border px-2.5 py-1.5 text-xs ${cardBg}`}
            >
              <option value="gToH">Masehi → Hijriah</option>
              <option value="hToG">Hijriah → Masehi</option>
            </select>
            <input
              type="text"
              value={convInput}
              onChange={(e) => setConvInput(e.target.value)}
              placeholder="DD-MM-YYYY"
              className={`w-32 rounded-lg border px-2.5 py-1.5 text-xs tabular-nums ${cardBg}`}
            />
            <button
              onClick={handleConvert}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
            >
              Konversi
            </button>
            {convResult && <span className="text-xs font-bold text-amber-500">{convResult}</span>}
          </div>

          {calLoading ? (
            <p className={`text-sm ${mutedText}`}>Memuat kalender bulan {months[calMonth - 1]} {calYear}...</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
              {calDays.map((item, idx) => {
                const isSunnahAyyamulBidh = ['13', '14', '15'].includes(item.date.hijri.day);
                const hasHoliday = (item.date.hijri.holidays || []).length > 0;
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-2.5 text-xs ${
                      hasHoliday
                        ? 'border-amber-400 bg-amber-500/15'
                        : isSunnahAyyamulBidh
                        ? 'border-emerald-500/60 bg-emerald-500/10'
                        : subCardBg
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="tabular-nums">{item.date.gregorian.day}</span>
                      <span className="text-emerald-500 tabular-nums">{item.date.hijri.day}</span>
                    </div>
                    <p className={`text-[10px] mt-1 truncate ${mutedText}`}>
                      {item.date.hijri.month.en} {item.date.hijri.year}
                    </p>
                    {hasHoliday && (
                      <p className="text-[10px] font-bold text-amber-500 mt-1 leading-tight">
                        {item.date.hijri.holidays?.join(', ')}
                      </p>
                    )}
                    {!hasHoliday && isSunnahAyyamulBidh && (
                      <p className="text-[10px] text-emerald-500 mt-1">Puasa Ayyamul Bidh</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className={`rounded-2xl border p-6 ${cardBg}`}>
          <h3 className="text-lg font-bold mb-3">Kalender Hari Besar Islam & Puasa Sunah</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {ISLAMIC_HOLIDAYS.map((h) => (
              <div key={h.name} className={`rounded-xl border p-3.5 ${subCardBg}`}>
                <p className="text-xs font-bold text-amber-500">{h.hijriDate}</p>
                <p className="text-sm font-bold mt-0.5">{h.name}</p>
                <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>{h.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'ramadan') {
    const t = timingsData?.timings || {};
    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-6 space-y-4 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">Pusat Puasa, Imsakiyah & Ramadan</h2>
              <p className={`text-sm mt-1 ${mutedText}`}>
                Waktu Imsak & Berbuka (Magrib) otomatis mengikuti lokasi Anda: <strong>{prefs.cityLabel}</strong>.
              </p>
            </div>
            <div className="flex gap-3">
              <div className={`rounded-xl border px-4 py-2 text-center ${subCardBg}`}>
                <p className="text-[11px] font-semibold uppercase text-emerald-500">Imsak Hari Ini</p>
                <p className="text-xl font-extrabold font-mono tabular-nums">{t.Imsak?.split(' ')[0] || '--:--'}</p>
              </div>
              <div className={`rounded-xl border px-4 py-2 text-center border-amber-500/40 bg-amber-500/10`}>
                <p className="text-[11px] font-semibold uppercase text-amber-500">Berbuka (Magrib)</p>
                <p className="text-xl font-extrabold font-mono tabular-nums">{t.Maghrib?.split(' ')[0] || '--:--'}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`rounded-xl border p-4 space-y-2 ${subCardBg}`}>
              <h3 className="text-sm font-bold text-emerald-500">Niat Puasa Ramadan</h3>
              <p dir="rtl" className="text-lg font-serif text-right">نَوَيْتُ صَوْمَ غَدٍ عَنْ أَدَاءِ فَرْضِ شَهْرِ رَمَضَانَ هَٰذِهِ السَّنَةِ لِلَّهِ تَعَالَى</p>
              <p className="text-xs italic">Nawaitu shauma ghadin ‘an adaa’i fardhi syahri Ramadhaana haadzihis-sanati lillaahi ta‘aalaa.</p>
              <p className={`text-xs ${mutedText}`}>Aku niat berpuasa esok hari untuk menunaikan kewajiban bulan Ramadan tahun ini karena Allah Ta’ala.</p>
            </div>
            <div className={`rounded-xl border p-4 space-y-2 ${subCardBg}`}>
              <h3 className="text-sm font-bold text-amber-500">Doa Berbuka Puasa (HR. Abu Dawud No. 2357)</h3>
              <p dir="rtl" className="text-lg font-serif text-right">ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ</p>
              <p className="text-xs italic">Dzahabazh-zhama’u wabtallatil-‘uruuqu wa tsabatal-ajru in syaa’allaah.</p>
              <p className={`text-xs ${mutedText}`}>Telah hilang dahaga, telah basah urat-urat, dan telah tetap pahala insya Allah.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { title: 'Puasa Wajib Ramadan & Qadha', desc: 'Dilaksanakan sebulan penuh di bulan Ramadan serta mengganti (qadha) hari yang ditinggalkan karena uzur syar’i.' },
              { title: 'Puasa Sunah Senin & Kamis', desc: 'Hari diangkatnya catatan amal manusia; disunahkan menjaga rutin setiap pekan.' },
              { title: 'Puasa Ayyamul Bidh (13, 14, 15 Hijriah)', desc: 'Berpuasa 3 hari setiap pertengahan bulan Hijriah setara pahala puasa sepanjang tahun.' },
              { title: 'Puasa Arafah (9 Dzulhijjah)', desc: 'Menghapus dosa setahun yang lalu dan setahun yang akan datang bagi yang tidak menunaikan haji (HR. Muslim).' },
              { title: 'Puasa Asyura (9 & 10 Muharram)', desc: 'Menghapus dosa setahun sebelumnya (HR. Muslim).' },
              { title: 'Puasa 6 Hari Bulan Syawal', desc: 'Menyempurnakan puasa Ramadan sehingga bernilai seperti berpuasa setahun penuh.' },
            ].map((item) => (
              <div key={item.title} className={`rounded-xl border p-3.5 ${subCardBg}`}>
                <p className="text-sm font-bold">{item.title}</p>
                <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'zakat') {
    const nisab85g = 85 * goldPricePerGram;
    const monthlyNisab = nisab85g / 12;
    const netIncome = Math.max(0, monthlyIncome + otherIncome - monthlyDebt);
    const netTrade = Math.max(0, tradeCapital - tradeDebt);
    const idr = (val: number) => `Rp ${Math.round(val).toLocaleString('id-ID')}`;

    let zakatDue = 0;
    let statusNote = '';
    if (zakatTab === 'fitrah') {
      zakatDue = fitrahPeople * 2.5 * ricePriceKg;
      statusNote = `${fitrahPeople} jiwa × 2,5 kg (atau 3,5 liter) beras pokok setempat.`;
    } else if (zakatTab === 'penghasilan') {
      zakatDue = netIncome >= monthlyNisab ? netIncome * 0.025 : 0;
      statusNote = netIncome >= monthlyNisab ? `Wajib Zakat 2,5% (Melampaui nisab bulanan ${idr(monthlyNisab)}).` : `Belum mencapai nisab bulanan (${idr(monthlyNisab)}), dianjurkan infak/sedekah.`;
    } else if (zakatTab === 'maal') {
      zakatDue = maalSavings >= nisab85g ? maalSavings * 0.025 : 0;
      statusNote = maalSavings >= nisab85g ? `Wajib Zakat Maal 2,5% jika haul genap 1 tahun Hijriah.` : `Belum mencapai nisab 85g emas (${idr(nisab85g)}).`;
    } else if (zakatTab === 'perdagangan') {
      zakatDue = netTrade >= nisab85g ? netTrade * 0.025 : 0;
      statusNote = netTrade >= nisab85g ? `Wajib Zakat Perdagangan 2,5% atas aset lancar bersih.` : `Belum mencapai nisab ${idr(nisab85g)}.`;
    } else if (zakatTab === 'pertanian') {
      const rate = isIrrigated ? 0.05 : 0.1;
      zakatDue = harvestValue * rate;
      statusNote = isIrrigated ? '5% karena menggunakan biaya pengairan / irigasi.' : '10% karena diairi hujan atau aliran alami tanpa biaya irigasi.';
    } else if (zakatTab === 'emas') {
      zakatDue = goldGrams >= 85 ? goldGrams * goldPricePerGram * 0.025 : 0;
      statusNote = goldGrams >= 85 ? 'Wajib Zakat 2,5% karena mencapai nisab 85 gram emas.' : 'Belum mencapai nisab 85 gram emas.';
    }

    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-6 space-y-5 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Calculator className="w-5 h-5 text-emerald-500" /> Kalkulator Zakat & Panduan Sedekah (Standar BAZNAS)
              </h2>
              <p className={`text-sm mt-1 ${mutedText}`}>
                Hitung zakat fitrah, maal, penghasilan, perdagangan, pertanian, dan emas secara akurat.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span>Harga Emas / gram (Rp):</span>
              <input
                type="number"
                value={goldPricePerGram}
                onChange={(e) => setGoldPricePerGram(Math.max(100000, Number(e.target.value) || 1450000))}
                className={`w-32 rounded-lg border px-2.5 py-1.5 font-mono tabular-nums ${subCardBg}`}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'penghasilan', label: 'Zakat Penghasilan' },
              { id: 'fitrah', label: 'Zakat Fitrah' },
              { id: 'maal', label: 'Zakat Maal' },
              { id: 'perdagangan', label: 'Zakat Perdagangan' },
              { id: 'pertanian', label: 'Zakat Pertanian' },
              { id: 'emas', label: 'Zakat Emas & Perak' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setZakatTab(t.id as typeof zakatTab)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                  zakatTab === t.id ? 'bg-emerald-600 text-white border-emerald-500' : subCardBg
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className={`lg:col-span-7 rounded-xl border p-4 space-y-3 ${subCardBg}`}>
              {zakatTab === 'fitrah' && (
                <>
                  <label className="block text-xs font-semibold">
                    Jumlah Jiwa dalam Keluarga
                    <input type="number" min={1} value={fitrahPeople} onChange={(e) => setFitrahPeople(Math.max(1, Number(e.target.value)))} className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`} />
                  </label>
                  <label className="block text-xs font-semibold">
                    Harga Beras per kg (Rp)
                    <input type="number" value={ricePriceKg} onChange={(e) => setRicePriceKg(Math.max(1000, Number(e.target.value)))} className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`} />
                  </label>
                </>
              )}
              {zakatTab === 'penghasilan' && (
                <>
                  <label className="block text-xs font-semibold">
                    Penghasilan / Gaji per Bulan (Rp)
                    <input type="number" value={monthlyIncome} onChange={(e) => setMonthlyIncome(Number(e.target.value) || 0)} className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`} />
                  </label>
                  <label className="block text-xs font-semibold">
                    Bonus / Pendapatan Lain (Rp)
                    <input type="number" value={otherIncome} onChange={(e) => setOtherIncome(Number(e.target.value) || 0)} className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`} />
                  </label>
                  <label className="block text-xs font-semibold">
                    Cicilan Kebutuhan Pokok Jatuh Tempo (Rp)
                    <input type="number" value={monthlyDebt} onChange={(e) => setMonthlyDebt(Number(e.target.value) || 0)} className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`} />
                  </label>
                </>
              )}
              {zakatTab === 'maal' && (
                <label className="block text-xs font-semibold">
                  Total Tabungan / Deposito / Aset Simpanan Genap 1 Tahun (Rp)
                  <input type="number" value={maalSavings} onChange={(e) => setMaalSavings(Number(e.target.value) || 0)} className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`} />
                </label>
              )}
              {zakatTab === 'perdagangan' && (
                <>
                  <label className="block text-xs font-semibold">
                    Modal Diputar + Stok Barang + Piutang Lancar (Rp)
                    <input type="number" value={tradeCapital} onChange={(e) => setTradeCapital(Number(e.target.value) || 0)} className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`} />
                  </label>
                  <label className="block text-xs font-semibold">
                    Utang Usaha Jatuh Tempo (Rp)
                    <input type="number" value={tradeDebt} onChange={(e) => setTradeDebt(Number(e.target.value) || 0)} className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`} />
                  </label>
                </>
              )}
              {zakatTab === 'pertanian' && (
                <>
                  <label className="block text-xs font-semibold">
                    Nilai Hasil Panen Bersih (Rp)
                    <input type="number" value={harvestValue} onChange={(e) => setHarvestValue(Number(e.target.value) || 0)} className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`} />
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input type="checkbox" checked={isIrrigated} onChange={(e) => setIsIrrigated(e.target.checked)} className="w-4 h-4 accent-emerald-600" />
                    Menggunakan sistem irigasi berbiaya / pompa (Kadar 5%)
                  </label>
                </>
              )}
              {zakatTab === 'emas' && (
                <label className="block text-xs font-semibold">
                  Berat Emas Simpanan Murni (gram, Nisab 85g)
                  <input type="number" value={goldGrams} onChange={(e) => setGoldGrams(Number(e.target.value) || 0)} className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`} />
                </label>
              )}
            </div>

            <div className="lg:col-span-5 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-5 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Estimasi Zakat yang Dikeluarkan</p>
                <p className="text-3xl font-extrabold font-mono tabular-nums text-amber-400 mt-2">
                  {idr(zakatDue)}
                </p>
                <p className="text-xs mt-2 leading-relaxed text-slate-300">{statusNote}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-emerald-700/40 text-[11px] text-slate-300">
                Salurkan melalui lembaga amil zakat resmi (BAZNAS / LAZ terverifikasi) kepada 8 golongan penerima (fakir, miskin, amil, mualaf, riqab, gharimin, fisabilillah, ibnu sabil — QS. At-Taubah: 60).
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'qibla') {
    const relativeAngle = (qiblaBearing - deviceHeading + 360) % 360;
    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-6 space-y-5 ${cardBg}`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Compass className="w-5 h-5 text-emerald-500" /> Kompas Kiblat Digital Presisi
              </h2>
              <p className={`text-sm mt-1 ${mutedText}`}>
                Menghitung sudut arah Ka’bah (21.4225° N, 39.8262° E) berdasarkan koordinat lokasi Anda saat ini.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={onDetectGps}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <LocateFixed className="w-4 h-4" /> Perbarui Koordinat GPS
              </button>
              <button
                onClick={() => void handleEnableCompass()}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                <Compass className="w-4 h-4" /> {compassActive ? 'Sensor Kompas Aktif' : 'Aktifkan Sensor Kompas HP'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 flex flex-col items-center">
              <div className="relative w-60 h-60 rounded-full border-4 border-emerald-500/50 bg-[#061513] flex items-center justify-center shadow-2xl">
                <span className="absolute top-2 text-xs font-bold text-slate-300">U (0°)</span>
                <span className="absolute right-3 text-xs font-bold text-slate-400">T</span>
                <span className="absolute bottom-2 text-xs font-bold text-slate-400">S</span>
                <span className="absolute left-3 text-xs font-bold text-slate-400">B</span>

                <div
                  className="w-44 h-44 flex items-center justify-center transition-transform duration-300"
                  style={{ transform: `rotate(${relativeAngle}deg)` }}
                >
                  <div className="flex flex-col items-center">
                    <div className="w-4 h-4 bg-amber-400 rotate-45 mb-1 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
                    <div className="w-1.5 h-16 bg-gradient-to-b from-amber-400 to-emerald-500 rounded-full" />
                    <span className="text-[10px] font-bold text-amber-300 mt-1">KA’BAH</span>
                  </div>
                </div>
              </div>
              <p className={`text-xs text-center mt-3 max-w-xs ${mutedText}`}>{compassNote}</p>
            </div>

            <div className={`md:col-span-7 rounded-xl border p-5 space-y-3 ${subCardBg}`}>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className={`text-xs ${mutedText}`}>Lokasi Aktif</p>
                  <p className="text-sm font-bold">{prefs.cityLabel || 'Jakarta, Indonesia'}</p>
                </div>
                <div>
                  <p className={`text-xs ${mutedText}`}>Derajat Kiblat (dari Utara Sejati)</p>
                  <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-500">
                    {qiblaBearing.toFixed(1)}°
                  </p>
                </div>
                <div>
                  <p className={`text-xs ${mutedText}`}>Jarak ke Masjidil Haram</p>
                  <p className="text-lg font-bold tabular-nums">{Math.round(distanceKm).toLocaleString('id-ID')} km</p>
                </div>
                <div>
                  <p className={`text-xs ${mutedText}`}>Koordinat Anda</p>
                  <p className="text-xs font-mono tabular-nums">{lat.toFixed(4)}, {lng.toFixed(4)}</p>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span>Simulasi Arah Hadap HP / Pengguna (Komputer)</span>
                  <span className="tabular-nums">{deviceHeading}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={359}
                  value={deviceHeading}
                  onChange={(e) => setDeviceHeading(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              <p className={`text-xs leading-relaxed ${mutedText}`}>
                <strong>Cara Kalibrasi:</strong> Untuk akurasi terbaik, jauhkan perangkat dari benda bermagnet kuat (speaker/casing magnet) lalu gerakkan ponsel membentuk angka 8 di udara selama beberapa detik.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // section === 'mosques'
  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-6 space-y-4 ${cardBg}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-500" /> Masjid & Tempat Ibadah Terdekat
            </h2>
            <p className={`text-sm mt-1 ${mutedText}`}>
              Data nyata lokasi masjid/mushola sekitar <strong>{prefs.cityLabel}</strong> melalui OpenStreetMap Overpass.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={mosqueRadius}
              onChange={(e) => setMosqueRadius(Number(e.target.value))}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${subCardBg}`}
            >
              <option value={2000}>Radius 2 km</option>
              <option value={5000}>Radius 5 km</option>
              <option value={10000}>Radius 10 km</option>
            </select>
            <button
              onClick={onDetectGps}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 px-3 py-2 text-xs font-semibold cursor-pointer"
            >
              <LocateFixed className="w-4 h-4 text-emerald-500" /> GPS Saya
            </button>
            <button
              onClick={() => void loadMosques()}
              disabled={mosquesLoading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${mosquesLoading ? 'animate-spin' : ''}`} /> Cari Masjid
            </button>
          </div>
        </div>

        {mosquesError && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-400">
            {mosquesError}
          </div>
        )}

        {mosquesLoading ? (
          <p className={`text-sm ${mutedText}`}>Menghubungi pemetaan masjid sekitar lokasi Anda...</p>
        ) : mosques.length === 0 ? (
          <p className={`text-sm ${mutedText}`}>Belum ada data masjid tercatat dalam radius ini. Coba perbesar radius pencarian ke 10 km.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {mosques.map((m) => (
              <div key={m.id} className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${subCardBg}`}>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-500 tabular-nums">{m.distanceKm} km</span>
                    <span className={`text-[11px] ${mutedText}`}>{m.lat.toFixed(4)}, {m.lng.toFixed(4)}</span>
                  </div>
                  <h3 className="text-sm font-bold mt-1">{m.name}</h3>
                  <p className={`text-xs mt-1 ${mutedText}`}>{m.address}</p>
                  <p className={`text-[11px] mt-1 ${mutedText}`}>Info: {m.openingHours}</p>
                </div>
                <div className="flex gap-2 pt-2 border-t border-emerald-500/20">
                  <a
                    href={m.directionsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    Petunjuk Arah <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={m.osmUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${cardBg}`}
                  >
                    Peta OSM
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
