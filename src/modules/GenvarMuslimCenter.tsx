import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Baby,
  BookOpen,
  Calculator,
  Calendar,
  Compass,
  Feather,
  Headphones,
  HeartHandshake,
  Home,
  MapPin,
  Mic,
  Moon,
  Radio,
  ScrollText,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Sun,
  Volume2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  MuslimAsmaulHusnaItem,
  MuslimAudioMediaItem,
  MuslimCategoryItem,
  MuslimDuaItem,
  MuslimHadithItem,
  MuslimHistoryItem,
  MuslimIconKey,
  MuslimKidsQuizItem,
  MuslimNgajiLessonItem,
  MuslimPrayerGuideItem,
  MuslimSiteSettingsItem,
  MuslimTasbihHistoryItem,
  MuslimUserPreferencesItem,
} from '../types/ecosystem.ts';
import {
  ISLAMIC_HOLIDAYS,
  MUSLIM_DAILY_QUOTES,
  MuslimCrescentCrest,
  MuslimCustomIcon,
  playAdzanSignal,
} from '../components/muslim/MuslimVisuals.tsx';
import {
  MuslimPrayerAndQibla,
  type PrayerTimingsPayload,
} from '../components/muslim/MuslimPrayerAndQibla.tsx';
import { MuslimQuranAndLearning } from '../components/muslim/MuslimQuranAndLearning.tsx';
import { MuslimSpiritualityAndHistory } from '../components/muslim/MuslimSpiritualityAndHistory.tsx';
import {
  MuslimSettingsAndAdmin,
  type MuslimTabId,
} from '../components/muslim/MuslimSettingsAndAdmin.tsx';

interface GenvarMuslimCenterProps {
  onBackHome: () => void;
}

const DEFAULT_PREFS: Partial<MuslimUserPreferencesItem> = {
  cityLabel: 'Jakarta, Indonesia',
  countryCode: 'ID',
  latitude: -6.2088,
  longitude: 106.8456,
  calculationMethod: 20,
  timeZone: 'Asia/Jakarta',
  tuneOffsets: '0,0,0,0,0,0,0,0,0',
  adzanEnabled: true,
  selectedMuadzin: 'adzan-mekah',
  silentMode: false,
  adzanVolume: 80,
  fontSizePx: 26,
  nightReadMode: true,
  lastReadSurah: 1,
  lastReadAyah: 1,
  favoritesJson: [],
  historyJson: [],
  notificationsEnabled: true,
  languageCode: 'id',
};

function parseTimeToMinutes(hhmm: string | undefined): number | null {
  if (!hhmm) return null;
  const clean = hhmm.split(' ')[0];
  const [h, m] = clean.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

export const GenvarMuslimCenter: React.FC<GenvarMuslimCenterProps> = ({ onBackHome }) => {
  const { firebaseUser, dbUser, isOwner, isAdmin, signInWithGoogle } = useAuth();
  const hasAdminAccess = Boolean(isOwner || isAdmin);

  const [activeTab, setActiveTab] = useState<MuslimTabId>('home');
  const [isLight, setIsLight] = useState(false);
  const [loading, setLoading] = useState(true);

  const [settings, setSettings] = useState<MuslimSiteSettingsItem | null>(null);
  const [categories, setCategories] = useState<MuslimCategoryItem[]>([]);
  const [prayers, setPrayers] = useState<MuslimPrayerGuideItem[]>([]);
  const [ngajiLessons, setNgajiLessons] = useState<MuslimNgajiLessonItem[]>([]);
  const [mediaList, setMediaList] = useState<MuslimAudioMediaItem[]>([]);
  const [duas, setDuas] = useState<MuslimDuaItem[]>([]);
  const [hadiths, setHadiths] = useState<MuslimHadithItem[]>([]);
  const [history, setHistory] = useState<MuslimHistoryItem[]>([]);
  const [asmaulHusna, setAsmaulHusna] = useState<MuslimAsmaulHusnaItem[]>([]);
  const [quizzes, setQuizzes] = useState<MuslimKidsQuizItem[]>([]);
  const [tasbihHistory, setTasbihHistory] = useState<MuslimTasbihHistoryItem[]>([]);
  const [prefs, setPrefs] = useState<Partial<MuslimUserPreferencesItem>>(DEFAULT_PREFS);

  // Live clock & Aladhan Prayer Timings
  const [now, setNow] = useState<Date>(() => new Date());
  const [timingsData, setTimingsData] = useState<PrayerTimingsPayload | null>(null);
  const [timingsLoading, setTimingsLoading] = useState(false);
  const [timingsError, setTimingsError] = useState('');
  const [adzanUnlocked, setAdzanUnlocked] = useState(false);
  const triggeredMinuteRef = useRef<string>('');

  const getToken = useCallback(async () => {
    if (!firebaseUser) return null;
    try {
      return await firebaseUser.getIdToken();
    } catch {
      return null;
    }
  }, [firebaseUser]);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const resp = await fetch('/api/muslim/bootstrap', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error('Gagal memuat bootstrap');
      const json = await resp.json();
      setSettings(json.settings || null);
      setCategories(json.categories || []);
      setPrayers(json.prayers || []);
      setNgajiLessons(json.ngajiLessons || []);
      setMediaList(json.mediaList || []);
      setDuas(json.duas || []);
      setHadiths(json.hadiths || []);
      setHistory(json.history || []);
      setAsmaulHusna(json.asmaulHusna || []);
      setQuizzes(json.quizzes || []);
      if (json.userState?.preferences) {
        setPrefs({ ...DEFAULT_PREFS, ...json.userState.preferences });
      }
      if (json.userState?.tasbihHistory) {
        setTasbihHistory(json.userState.tasbihHistory);
      }
    } catch (e) {
      console.error('Load Muslim bootstrap failed:', e);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  const loadPrayerTimings = useCallback(async () => {
    setTimingsLoading(true);
    setTimingsError('');
    try {
      const qs = new URLSearchParams({
        lat: String(prefs.latitude ?? -6.2088),
        lng: String(prefs.longitude ?? 106.8456),
        method: String(prefs.calculationMethod ?? 20),
        tz: String(prefs.timeZone || 'Asia/Jakarta'),
        tune: String(prefs.tuneOffsets || '0,0,0,0,0,0,0,0,0'),
      });
      const resp = await fetch(`/api/muslim/prayer-times?${qs.toString()}`);
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Gagal memuat jadwal salat.');
      setTimingsData(json.data);
    } catch (e) {
      setTimingsError(e instanceof Error ? e.message : 'Gagal memuat jadwal salat.');
    } finally {
      setTimingsLoading(false);
    }
  }, [prefs.latitude, prefs.longitude, prefs.calculationMethod, prefs.timeZone, prefs.tuneOffsets]);

  useEffect(() => {
    void loadPrayerTimings();
  }, [loadPrayerTimings]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const { nextPrayerName, countdownText } = useMemo(() => {
    const t = timingsData?.timings;
    if (!t) return { nextPrayerName: 'Subuh', countdownText: '--:--:--' };
    const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const list = [
      { name: 'Subuh', mins: parseTimeToMinutes(t.Fajr) },
      { name: 'Zuhur', mins: parseTimeToMinutes(t.Dhuhr) },
      { name: 'Asar', mins: parseTimeToMinutes(t.Asr) },
      { name: 'Magrib', mins: parseTimeToMinutes(t.Maghrib) },
      { name: 'Isya', mins: parseTimeToMinutes(t.Isha) },
    ].filter((x): x is { name: string; mins: number } => x.mins !== null);

    let target = list.find((x) => x.mins * 60 > nowSec);
    let diffSec = 0;
    if (target) {
      diffSec = target.mins * 60 - nowSec;
    } else if (list[0]) {
      target = list[0];
      diffSec = 24 * 3600 - nowSec + target.mins * 60;
    }
    const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
    const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
    const ss = String(diffSec % 60).padStart(2, '0');
    return { nextPrayerName: target?.name || 'Subuh', countdownText: `${hh}:${mm}:${ss}` };
  }, [now, timingsData]);

  // Automatic Adzan trigger on matching HH:MM when unlocked
  useEffect(() => {
    if (!timingsData?.timings || !prefs.adzanEnabled || prefs.silentMode) return;
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const key = `${now.toDateString()}-${hhmm}`;
    if (triggeredMinuteRef.current === key) return;

    const slots = [
      { name: 'Subuh', time: timingsData.timings.Fajr?.split(' ')[0] },
      { name: 'Zuhur', time: timingsData.timings.Dhuhr?.split(' ')[0] },
      { name: 'Asar', time: timingsData.timings.Asr?.split(' ')[0] },
      { name: 'Magrib', time: timingsData.timings.Maghrib?.split(' ')[0] },
      { name: 'Isya', time: timingsData.timings.Isha?.split(' ')[0] },
    ];
    const matched = slots.find((s) => s.time === hhmm);
    if (matched) {
      triggeredMinuteRef.current = key;
      if (adzanUnlocked) {
        const preset = mediaList.find((m) => m.slug === prefs.selectedMuadzin);
        void playAdzanSignal(prefs.adzanVolume ?? 80, preset?.audioUrl || undefined);
      }
      if (prefs.notificationsEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(`Waktu Salat ${matched.name} (${prefs.cityLabel || 'Indonesia'})`, {
          body: `Telah masuk waktu salat ${matched.name}. Mari tunaikan salat tepat waktu.`,
        });
      }
    }
  }, [now, timingsData, prefs, adzanUnlocked, mediaList]);

  const handleUpdatePrefs = async (patch: Partial<MuslimUserPreferencesItem>) => {
    const nextPrefs = { ...prefs, ...patch };
    setPrefs(nextPrefs);
    const token = await getToken();
    if (!token) return;
    await fetch('/api/muslim/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    });
  };

  const handleDetectGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void handleUpdatePrefs({
          cityLabel: `Lokasi GPS (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      () => {},
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleUnlockAdzan = async () => {
    const res = await playAdzanSignal(prefs.adzanVolume ?? 80);
    if (res.ok) setAdzanUnlocked(true);
  };

  const handleToggleFavorite = async (key: string) => {
    const current = prefs.favoritesJson || [];
    const next = current.includes(key) ? current.filter((x) => x !== key) : [...current, key];
    await handleUpdatePrefs({ favoritesJson: next });
  };

  const handleSaveTasbih = async (payload: {
    dhikrLabel: string;
    arabicText: string;
    targetCount: number;
    completedCount: number;
  }) => {
    const token = await getToken();
    if (!token) return;
    const res = await fetch('/api/muslim/tasbih', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.entry) setTasbihHistory((prev) => [json.entry, ...prev]);
    }
  };

  const handleDeleteTasbih = async (id: number) => {
    const token = await getToken();
    if (!token) return;
    const res = await fetch(`/api/muslim/tasbih/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) setTasbihHistory((prev) => prev.filter((x) => x.id !== id));
  };

  const navTabs: Array<{ id: MuslimTabId; label: string; iconKey: MuslimIconKey; fallbackIcon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: 'Beranda', iconKey: 'muslim_home', fallbackIcon: Home },
    { id: 'prayer_guide', label: 'Pusat Sholat', iconKey: 'muslim_prayer', fallbackIcon: Compass },
    { id: 'prayer_schedule', label: 'Jadwal Salat', iconKey: 'muslim_prayer', fallbackIcon: Compass },
    { id: 'adzan', label: 'Adzan', iconKey: 'muslim_adzan', fallbackIcon: Volume2 },
    { id: 'quran', label: 'Al-Qur’an 30 Juz', iconKey: 'muslim_quran', fallbackIcon: BookOpen },
    { id: 'ngaji', label: 'Ngaji & Iqra', iconKey: 'muslim_ngaji', fallbackIcon: Feather },
    { id: 'tilawah', label: 'Tilawah Murottal', iconKey: 'muslim_tilawah', fallbackIcon: Headphones },
    { id: 'ceramah', label: 'Ceramah & Dakwah', iconKey: 'muslim_ceramah', fallbackIcon: Mic },
    { id: 'calendar', label: 'Kalender Hijriah', iconKey: 'muslim_calendar', fallbackIcon: Calendar },
    { id: 'dua', label: 'Doa Harian', iconKey: 'muslim_doa', fallbackIcon: HeartHandshake },
    { id: 'tasbih', label: 'Tasbih Digital', iconKey: 'muslim_tasbih', fallbackIcon: Sparkles },
    { id: 'history', label: 'Sejarah Islam', iconKey: 'muslim_history', fallbackIcon: ScrollText },
    { id: 'maulid', label: 'Maulid & Shalawat', iconKey: 'muslim_history', fallbackIcon: Sparkles },
    { id: 'hadith', label: 'Pusat Hadis', iconKey: 'muslim_hadith', fallbackIcon: Radio },
    { id: 'qibla', label: 'Kiblat Digital', iconKey: 'muslim_qibla', fallbackIcon: Compass },
    { id: 'ramadan', label: 'Puasa & Ramadan', iconKey: 'muslim_calendar', fallbackIcon: Moon },
    { id: 'zakat', label: 'Zakat & Sedekah', iconKey: 'muslim_doa', fallbackIcon: Calculator },
    { id: 'asmaul_husna', label: '99 Asmaul Husna', iconKey: 'muslim_quran', fallbackIcon: Sparkles },
    { id: 'mosques', label: 'Masjid Terdekat', iconKey: 'muslim_qibla', fallbackIcon: MapPin },
    { id: 'kids', label: 'Anak Muslim', iconKey: 'muslim_ngaji', fallbackIcon: Baby },
    { id: 'search', label: 'Pencarian', iconKey: 'muslim_home', fallbackIcon: Search },
    { id: 'settings', label: 'Pengaturan', iconKey: 'muslim_home', fallbackIcon: Settings },
    ...(hasAdminAccess ? [{ id: 'admin' as MuslimTabId, label: 'Admin Panel', iconKey: 'muslim_logo' as MuslimIconKey, fallbackIcon: Sliders }] : []),
  ];

  const shellClass = isLight
    ? 'bg-[#F8FAF7] text-slate-900 border-emerald-200'
    : 'bg-[#041210] text-slate-100 border-emerald-900/60';
  const cardBg = isLight
    ? 'bg-white border-emerald-200 text-slate-900 shadow-sm'
    : 'bg-[#081A17] border-emerald-900/60 text-slate-100';
  const subCardBg = isLight
    ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
    : 'bg-[#0D2420] border-emerald-800/60 text-slate-200';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-400';
  const dailyQuote = MUSLIM_DAILY_QUOTES[now.getDate() % MUSLIM_DAILY_QUOTES.length];

  return (
    <div className={`rounded-2xl border p-4 sm:p-6 space-y-5 transition-colors ${shellClass}`}>
      {/* Top Identity Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-500/20 pb-4">
        <div className="flex items-center gap-3.5">
          {settings?.logoUrl ? (
            <img src={settings.logoUrl} alt="Logo" className="w-11 h-11 rounded-xl object-cover border border-amber-400/40" />
          ) : (
            <MuslimCrescentCrest className="w-11 h-11 shrink-0" />
          )}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-500">
              {settings?.parentCompany || 'PT GENVAR WORLD'} · PUSAT IBADAH & ILMU ISLAM
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {settings?.brandName || 'GENVAR MUSLIM CENTER'}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsLight(!isLight)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${subCardBg}`}
          >
            {isLight ? <Moon className="w-3.5 h-3.5 text-emerald-700" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
            {isLight ? 'Mode Malam' : 'Mode Terang'}
          </button>
          {!firebaseUser && (
            <button
              onClick={() => void signInWithGoogle()}
              className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              Masuk Akun GENVAR
            </button>
          )}
          <button
            onClick={onBackHome}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer ${subCardBg}`}
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Portal Utama
          </button>
        </div>
      </div>

      {/* Dedicated Tab Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        {navTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow'
                  : subCardBg
              }`}
            >
              <MuslimCustomIcon iconKey={tab.iconKey} customIcons={settings?.customIconsJson} className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className={`rounded-2xl border p-10 text-center text-sm ${cardBg}`}>
          Menyiapkan pusat Al-Qur’an, jadwal salat, doa, dan sejarah Islam...
        </div>
      ) : (
        <>
          {/* ==================== BERANDA MUSLIM CENTER ==================== */}
          {activeTab === 'home' && (
            <div className="space-y-6">
              <div className="relative rounded-2xl border border-emerald-700/50 overflow-hidden bg-[#06211C] text-white">
                <img
                  src={settings?.heroBannerUrl || '/src/assets/images/muslim_hero_mosque_1795425286441.jpg'}
                  alt="GENVAR MUSLIM CENTER"
                  className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none"
                />
                <div className="relative z-10 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-7 space-y-3">
                    <p className="text-xl font-serif text-amber-300" dir="rtl">
                      بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ — السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                      Pusat Ibadah, Al-Qur’an & Khazanah Peradaban Islam
                    </h2>
                    <p className="text-sm text-emerald-100/90 leading-relaxed max-w-2xl">
                      {settings?.subtitle || 'Hadir menemani salat 5 waktu, membaca 30 juz Al-Qur’an, dzikir harian, kajian dakwah, serta mempelajari sejarah lengkap para Nabi dan peradaban Islam.'}
                    </p>
                    <div className="flex flex-wrap gap-2.5 pt-2">
                      <button onClick={() => setActiveTab('quran')} className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer">
                        Baca Al-Qur’an
                      </button>
                      <button onClick={() => setActiveTab('dua')} className="rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer">
                        Doa Harian
                      </button>
                      <button onClick={() => setActiveTab('tasbih')} className="rounded-xl border border-emerald-400/50 bg-emerald-950/60 px-4 py-2.5 text-xs font-bold text-white cursor-pointer">
                        Tasbih Digital
                      </button>
                      <button onClick={() => setActiveTab('ceramah')} className="rounded-xl border border-emerald-400/50 bg-emerald-950/60 px-4 py-2.5 text-xs font-bold text-white cursor-pointer">
                        Ceramah & Dakwah
                      </button>
                      <button onClick={() => setActiveTab('history')} className="rounded-xl border border-amber-400/50 bg-amber-950/50 px-4 py-2.5 text-xs font-bold text-amber-200 cursor-pointer">
                        Sejarah Islam
                      </button>
                    </div>
                  </div>

                  {/* Live Prayer & Date Panel */}
                  <div className="lg:col-span-5 rounded-2xl border border-emerald-500/40 bg-[#041814]/85 backdrop-blur p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs text-emerald-300">
                      <span>{prefs.cityLabel || 'Jakarta, Indonesia'}</span>
                      <span className="font-mono tabular-nums font-bold">
                        {now.toLocaleTimeString('id-ID', { hour12: false })}
                      </span>
                    </div>
                    <div className="text-xs text-amber-300 font-semibold">
                      {now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                      {timingsData?.date?.hijri && (
                        <> · {timingsData.date.hijri.day} {timingsData.date.hijri.month.en} {timingsData.date.hijri.year} H</>
                      )}
                    </div>
                    <div className="rounded-xl bg-emerald-950/80 border border-emerald-700/50 p-3 flex items-center justify-between">
                      <div>
                        <p className="text-[11px] uppercase text-amber-300 font-bold">Salat Berikutnya: {nextPrayerName}</p>
                        <p className="text-2xl font-extrabold font-mono tabular-nums text-white">{countdownText}</p>
                      </div>
                      <button
                        onClick={() => void handleUnlockAdzan()}
                        className="rounded-xl bg-amber-500 px-3 py-2 text-[11px] font-bold text-slate-950 cursor-pointer"
                      >
                        {adzanUnlocked ? 'Adzan Siap' : 'Aktifkan Adzan'}
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 text-center text-[11px]">
                      {[
                        { n: 'Subuh', t: timingsData?.timings.Fajr },
                        { n: 'Zuhur', t: timingsData?.timings.Dhuhr },
                        { n: 'Asar', t: timingsData?.timings.Asr },
                        { n: 'Magrib', t: timingsData?.timings.Maghrib },
                        { n: 'Isya', t: timingsData?.timings.Isha },
                      ].map((s) => (
                        <div key={s.n} className="rounded-lg bg-emerald-900/40 p-1.5">
                          <span className="block opacity-75">{s.n}</span>
                          <span className="font-mono font-bold tabular-nums text-emerald-300">
                            {s.t?.split(' ')[0] || '--:--'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Verified Quote + Holiday + Quick Hub Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className={`lg:col-span-7 rounded-2xl border p-5 space-y-2 ${cardBg}`}>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                    Kutipan Ayat / Hadis Pilihan Hari Ini
                  </p>
                  <p dir="rtl" className="text-right text-2xl font-serif text-amber-500 leading-loose">
                    {dailyQuote.arabic}
                  </p>
                  <p className="text-sm leading-relaxed">“{dailyQuote.translation}”</p>
                  <p className="text-xs font-bold text-emerald-500">Sumber: {dailyQuote.source}</p>
                </div>

                <div className={`lg:col-span-5 rounded-2xl border p-5 space-y-2 ${cardBg}`}>
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-500">
                    Informasi Hari Besar & Amalan Sunah
                  </p>
                  <div className="space-y-2">
                    {ISLAMIC_HOLIDAYS.slice(0, 3).map((h) => (
                      <div key={h.name} className={`rounded-xl border p-2.5 text-xs ${subCardBg}`}>
                        <span className="font-bold text-emerald-500">{h.hijriDate} · {h.name}</span>
                        <p className={`mt-0.5 ${mutedText}`}>{h.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Dedicated Feature Launch Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { tab: 'prayer_guide' as MuslimTabId, title: '14 Panduan Sholat', desc: 'Gerakan, bacaan Arab & latin' },
                  { tab: 'ngaji' as MuslimTabId, title: 'Ngaji, Iqra & Tajwid', desc: '28 Hijaiyah + papan tulis' },
                  { tab: 'tilawah' as MuslimTabId, title: 'Tilawah & Murottal', desc: 'Audio tartil 30 juz & tidur' },
                  { tab: 'qibla' as MuslimTabId, title: 'Kompas Kiblat', desc: 'Arah & jarak Ka’bah akurat' },
                  { tab: 'zakat' as MuslimTabId, title: 'Kalkulator Zakat', desc: 'Fitrah, Maal & Profesi BAZNAS' },
                  { tab: 'ramadan' as MuslimTabId, title: 'Puasa & Ramadan', desc: 'Imsak, buka & puasa sunah' },
                  { tab: 'maulid' as MuslimTabId, title: 'Maulid & Shalawat', desc: 'Barzanji, qasidah & pujian' },
                  { tab: 'asmaul_husna' as MuslimTabId, title: '99 Asmaul Husna', desc: 'Lengkap + audio pelafalan' },
                  { tab: 'mosques' as MuslimTabId, title: 'Masjid Terdekat', desc: 'Pemetaan OSM & arah jalan' },
                  { tab: 'kids' as MuslimTabId, title: 'Pusat Anak Muslim', desc: 'Kuis edukatif & doa anak' },
                ].map((c) => (
                  <button
                    key={c.tab}
                    onClick={() => setActiveTab(c.tab)}
                    className={`rounded-xl border p-4 text-left hover:border-emerald-500 transition-colors cursor-pointer ${cardBg}`}
                  >
                    <p className="text-sm font-bold">{c.title}</p>
                    <p className={`text-xs mt-1 ${mutedText}`}>{c.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ==================== WORSHIP, SCHEDULE, CALENDAR, QIBLA & MOSQUES ==================== */}
          {(activeTab === 'prayer_guide' ||
            activeTab === 'prayer_schedule' ||
            activeTab === 'adzan' ||
            activeTab === 'calendar' ||
            activeTab === 'ramadan' ||
            activeTab === 'zakat' ||
            activeTab === 'qibla' ||
            activeTab === 'mosques') && (
            <MuslimPrayerAndQibla
              section={activeTab}
              isLight={isLight}
              prayers={prayers}
              adzanMedia={mediaList.filter((m) => m.mediaKind === 'adzan')}
              prefs={prefs}
              timingsData={timingsData}
              timingsLoading={timingsLoading}
              timingsError={timingsError}
              countdownText={countdownText}
              nextPrayerName={nextPrayerName}
              onRefreshTimings={() => void loadPrayerTimings()}
              onUpdatePrefs={handleUpdatePrefs}
              onDetectGps={handleDetectGps}
              adzanUnlocked={adzanUnlocked}
              onUnlockAdzan={handleUnlockAdzan}
            />
          )}

          {/* ==================== QUR'AN, NGAJI, TILAWAH & CERAMAH ==================== */}
          {(activeTab === 'quran' ||
            activeTab === 'ngaji' ||
            activeTab === 'tilawah' ||
            activeTab === 'ceramah') && (
            <MuslimQuranAndLearning
              section={activeTab}
              isLight={isLight}
              ngajiLessons={ngajiLessons}
              categories={categories}
              mediaList={mediaList}
              prefs={prefs}
              onUpdatePrefs={handleUpdatePrefs}
            />
          )}

          {/* ==================== DOA, TASBIH, SEJARAH, MAULID, HADIS, ASMAUL HUSNA & ANAK ==================== */}
          {(activeTab === 'dua' ||
            activeTab === 'tasbih' ||
            activeTab === 'history' ||
            activeTab === 'maulid' ||
            activeTab === 'hadith' ||
            activeTab === 'asmaul_husna' ||
            activeTab === 'kids') && (
            <MuslimSpiritualityAndHistory
              section={activeTab}
              isLight={isLight}
              isAuthenticated={Boolean(firebaseUser)}
              duas={duas}
              hadiths={hadiths}
              history={history}
              shalawatMedia={mediaList.filter((m) => m.mediaKind === 'shalawat')}
              asmaulHusna={asmaulHusna}
              quizzes={quizzes}
              tasbihHistory={tasbihHistory}
              favorites={prefs.favoritesJson || []}
              onToggleFavorite={handleToggleFavorite}
              onSaveTasbih={handleSaveTasbih}
              onDeleteTasbih={handleDeleteTasbih}
            />
          )}

          {/* ==================== SEARCH, SETTINGS & ADMIN ==================== */}
          {(activeTab === 'search' || activeTab === 'settings' || activeTab === 'admin') && (
            <MuslimSettingsAndAdmin
              section={activeTab}
              isLight={isLight}
              onToggleTheme={() => setIsLight(!isLight)}
              isAuthenticated={Boolean(firebaseUser)}
              isAdmin={hasAdminAccess}
              userEmail={dbUser?.email || firebaseUser?.email || ''}
              userName={dbUser?.displayName || firebaseUser?.displayName || ''}
              prefs={prefs}
              onUpdatePrefs={handleUpdatePrefs}
              onNavigateTab={setActiveTab}
              settings={settings}
              categories={categories}
              mediaList={mediaList}
              duas={duas}
              hadiths={hadiths}
              history={history}
              ngajiLessons={ngajiLessons}
              quizzes={quizzes}
              authTokenFn={getToken}
              onReloadAll={loadBootstrap}
            />
          )}
        </>
      )}
    </div>
  );
};
