import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Flag,
  LayoutGrid,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import type {
  MuslimAudioMediaItem,
  MuslimCategoryItem,
  MuslimDuaItem,
  MuslimHadithItem,
  MuslimHistoryItem,
  MuslimIconKey,
  MuslimKidsQuizItem,
  MuslimNgajiLessonItem,
  MuslimReportItem,
  MuslimSiteSettingsItem,
  MuslimUserPreferencesItem,
} from '../../types/ecosystem.ts';
import { CALCULATION_METHODS, CITY_PRESETS } from './MuslimVisuals.tsx';

export type MuslimTabId =
  | 'home'
  | 'prayer_guide'
  | 'prayer_schedule'
  | 'adzan'
  | 'quran'
  | 'ngaji'
  | 'tilawah'
  | 'ceramah'
  | 'calendar'
  | 'dua'
  | 'tasbih'
  | 'history'
  | 'maulid'
  | 'hadith'
  | 'qibla'
  | 'ramadan'
  | 'zakat'
  | 'asmaul_husna'
  | 'mosques'
  | 'kids'
  | 'search'
  | 'settings'
  | 'admin';

interface SettingsAndAdminProps {
  section: 'search' | 'settings' | 'admin';
  isLight: boolean;
  onToggleTheme: () => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  userEmail: string;
  userName: string;
  prefs: Partial<MuslimUserPreferencesItem>;
  onUpdatePrefs: (patch: Partial<MuslimUserPreferencesItem>) => Promise<void>;
  onNavigateTab: (tab: MuslimTabId) => void;
  settings: MuslimSiteSettingsItem | null;
  categories: MuslimCategoryItem[];
  mediaList: MuslimAudioMediaItem[];
  duas: MuslimDuaItem[];
  hadiths: MuslimHadithItem[];
  history: MuslimHistoryItem[];
  ngajiLessons: MuslimNgajiLessonItem[];
  quizzes: MuslimKidsQuizItem[];
  authTokenFn: () => Promise<string | null>;
  onReloadAll: () => Promise<void>;
}

const ICON_KEYS: Array<{ key: MuslimIconKey; label: string }> = [
  { key: 'muslim_logo', label: 'Logo Utama' },
  { key: 'muslim_home', label: 'Beranda' },
  { key: 'muslim_prayer', label: 'Panduan Sholat' },
  { key: 'muslim_adzan', label: 'Adzan' },
  { key: 'muslim_quran', label: 'Al-Qur’an' },
  { key: 'muslim_ngaji', label: 'Ngaji & Iqra' },
  { key: 'muslim_tilawah', label: 'Tilawah' },
  { key: 'muslim_ceramah', label: 'Ceramah' },
  { key: 'muslim_calendar', label: 'Kalender' },
  { key: 'muslim_doa', label: 'Doa Harian' },
  { key: 'muslim_tasbih', label: 'Tasbih' },
  { key: 'muslim_history', label: 'Sejarah' },
  { key: 'muslim_hadith', label: 'Hadis' },
  { key: 'muslim_qibla', label: 'Kiblat' },
];

export const MuslimSettingsAndAdmin: React.FC<SettingsAndAdminProps> = ({
  section,
  isLight,
  onToggleTheme,
  isAuthenticated,
  isAdmin,
  userEmail,
  userName,
  prefs,
  onUpdatePrefs,
  onNavigateTab,
  settings,
  categories,
  mediaList,
  duas,
  hadiths,
  history,
  ngajiLessons,
  quizzes,
  authTokenFn,
  onReloadAll,
}) => {
  const cardBg = isLight
    ? 'bg-white border-emerald-200/80 text-slate-900 shadow-sm'
    : 'bg-[#081A17] border-emerald-900/60 text-slate-100';
  const subCardBg = isLight
    ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
    : 'bg-[#0D2420] border-emerald-800/60 text-slate-200';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-400';

  // ==================== UNIVERSAL SEARCH ====================
  const [searchQuery, setSearchQuery] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    duas: MuslimDuaItem[];
    hadiths: MuslimHadithItem[];
    media: MuslimAudioMediaItem[];
    history: MuslimHistoryItem[];
    prayers: Array<{ id: number; title: string; summary: string }>;
    ngaji: MuslimNgajiLessonItem[];
    asmaulHusna: Array<{ number: number; latin: string; meaningId: string }>;
    quranMatches: Array<{ surahNumber: number; numberInSurah: number; surahLatin: string; translationId: string }>;
  } | null>(null);

  const runUniversalSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearchBusy(true);
    try {
      const [dbRes, qRes] = await Promise.all([
        fetch(`/api/muslim/search?q=${encodeURIComponent(searchQuery.trim())}`).then((r) => r.json()),
        fetch(`/api/muslim/quran/search?q=${encodeURIComponent(searchQuery.trim())}`).then((r) => r.json()),
      ]);
      setSearchResults({
        duas: dbRes.duas || [],
        hadiths: dbRes.hadiths || [],
        media: dbRes.media || [],
        history: dbRes.history || [],
        prayers: dbRes.prayers || [],
        ngaji: dbRes.ngaji || [],
        asmaulHusna: dbRes.asmaulHusna || [],
        quranMatches: qRes.matches || [],
      });
    } finally {
      setSearchBusy(false);
    }
  };

  // ==================== USER REPORT FORM ====================
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportStatus, setReportStatus] = useState('');

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    const token = await authTokenFn();
    if (!token) {
      setReportStatus('Silakan masuk akun PT GENVAR WORLD untuk mengirim masukan.');
      return;
    }
    const res = await fetch('/api/muslim/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ targetType: 'general', targetId: 0, reason: reportReason, details: reportDetails }),
    });
    if (res.ok) {
      setReportReason('');
      setReportDetails('');
      setReportStatus('Laporan / koreksi terkirim ke tim pengelola PT GENVAR WORLD.');
    }
  };

  // ==================== ADMIN STATE ====================
  const [adminTab, setAdminTab] = useState<'overview' | 'branding' | 'categories' | 'media' | 'content' | 'reports'>('overview');
  const [adminStats, setAdminStats] = useState<Record<string, number> | null>(null);
  const [adminReports, setAdminReports] = useState<MuslimReportItem[]>([]);
  const [adminMsg, setAdminMsg] = useState('');

  // Branding fields
  const [brandName, setBrandName] = useState(settings?.brandName || 'GENVAR MUSLIM CENTER');
  const [subtitle, setSubtitle] = useState(settings?.subtitle || '');
  const [primaryColor, setPrimaryColor] = useState(settings?.primaryColor || '#059669');
  const [accentColor, setAccentColor] = useState(settings?.accentColor || '#D97706');
  const [heroBannerUrl, setHeroBannerUrl] = useState(settings?.heroBannerUrl || '');
  const [logoUrl, setLogoUrl] = useState(settings?.logoUrl || '');
  const [customIconsJson, setCustomIconsJson] = useState<Record<string, string>>(settings?.customIconsJson || {});

  // Add Category
  const [newCatName, setNewCatName] = useState('');
  const [newCatGroup, setNewCatGroup] = useState('ceramah');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Add Media
  const [newMediaKind, setNewMediaKind] = useState<'ceramah' | 'tilawah' | 'adzan' | 'shalawat'>('ceramah');
  const [newMediaCat, setNewMediaCat] = useState('ceramah-harian');
  const [newMediaTitle, setNewMediaTitle] = useState('');
  const [newMediaSpeaker, setNewMediaSpeaker] = useState('');
  const [newMediaSource, setNewMediaSource] = useState('');
  const [newMediaAudioUrl, setNewMediaAudioUrl] = useState('');
  const [newMediaVideoUrl, setNewMediaVideoUrl] = useState('');
  const [newMediaTranscript, setNewMediaTranscript] = useState('');

  // Add Dua / History
  const [contentType, setContentType] = useState<'dua' | 'history'>('dua');
  const [newDuaTitle, setNewDuaTitle] = useState('');
  const [newDuaCat, setNewDuaCat] = useState('Doa Harian');
  const [newDuaArab, setNewDuaArab] = useState('');
  const [newDuaLatin, setNewDuaLatin] = useState('');
  const [newDuaTrans, setNewDuaTrans] = useState('');
  const [newDuaSrc, setNewDuaSrc] = useState('');

  const [newHistTitle, setNewHistTitle] = useState('');
  const [newHistEra, setNewHistEra] = useState<'para_nabi' | 'sirah_nabi' | 'peradaban_islam'>('peradaban_islam');
  const [newHistPeriod, setNewHistPeriod] = useState('');
  const [newHistFigures, setNewHistFigures] = useState('');
  const [newHistSummary, setNewHistSummary] = useState('');
  const [newHistRef, setNewHistRef] = useState('');

  const loadAdminOverview = async () => {
    if (!isAdmin) return;
    const token = await authTokenFn();
    if (!token) return;
    const res = await fetch('/api/muslim/admin/overview', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const json = await res.json();
      setAdminStats(json.stats || null);
      setAdminReports(json.reports || []);
    }
  };

  useEffect(() => {
    if (section === 'admin' && isAdmin) {
      void loadAdminOverview();
    }
  }, [section, isAdmin]);

  const adminRequest = async (url: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown) => {
    const token = await authTokenFn();
    if (!token) return;
    setAdminMsg('');
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setAdminMsg(json.error || 'Aksi admin gagal.');
      return false;
    }
    setAdminMsg('Perubahan berhasil disimpan ke database.');
    await onReloadAll();
    await loadAdminOverview();
    return true;
  };

  // ==================== RENDER UNIVERSAL SEARCH ====================
  if (section === 'search') {
    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-6 space-y-4 ${cardBg}`}>
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Search className="w-5 h-5 text-emerald-500" /> Pencarian Universal GENVAR MUSLIM CENTER
            </h2>
            <p className={`text-xs mt-1 ${mutedText}`}>
              Cari ayat Al-Qur’an, doa harian, hadis, ceramah, murottal, sejarah Islam, panduan salat, hingga 99 Asmaul Husna dalam satu kolom pencarian.
            </p>
          </div>

          <form onSubmit={runUniversalSearch} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ketik kata kunci (contoh: sabar, Subuh, Bukhari, Ibrahim, sedekah, Ar-Rahman)..."
              className={`flex-1 min-w-[240px] rounded-xl border px-4 py-2.5 text-sm ${subCardBg}`}
            />
            <button
              type="submit"
              disabled={searchBusy}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
            >
              {searchBusy ? 'Mencari...' : 'Cari Semua Konten'}
            </button>
          </form>
        </div>

        {searchResults && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`rounded-2xl border p-5 space-y-2 ${cardBg}`}>
              <h3 className="text-sm font-bold text-emerald-500">Ayat Al-Qur’an ({searchResults.quranMatches.length})</h3>
              {searchResults.quranMatches.slice(0, 6).map((q, i) => (
                <div key={i} className={`rounded-xl border p-3 text-xs ${subCardBg}`}>
                  <p className="font-bold">QS {q.surahLatin} ({q.surahNumber}:{q.numberInSurah})</p>
                  <p className={mutedText}>{q.translationId}</p>
                </div>
              ))}
              <button onClick={() => onNavigateTab('quran')} className="text-xs font-bold text-amber-500 cursor-pointer">
                Buka Pusat Al-Qur’an →
              </button>
            </div>

            <div className={`rounded-2xl border p-5 space-y-2 ${cardBg}`}>
              <h3 className="text-sm font-bold text-emerald-500">Doa & Hadis ({searchResults.duas.length + searchResults.hadiths.length})</h3>
              {searchResults.duas.slice(0, 4).map((d) => (
                <div key={d.id} className={`rounded-xl border p-3 text-xs ${subCardBg}`}>
                  <p className="font-bold">{d.title} ({d.categoryName})</p>
                  <p className={mutedText}>{d.translationId}</p>
                </div>
              ))}
              {searchResults.hadiths.slice(0, 3).map((h) => (
                <div key={h.id} className={`rounded-xl border p-3 text-xs ${subCardBg}`}>
                  <p className="font-bold">{h.collectionName} · {h.hadithNumber}</p>
                  <p className={mutedText}>{h.translationId}</p>
                </div>
              ))}
              <div className="flex gap-3">
                <button onClick={() => onNavigateTab('dua')} className="text-xs font-bold text-amber-500 cursor-pointer">Buka Pusat Doa →</button>
                <button onClick={() => onNavigateTab('hadith')} className="text-xs font-bold text-amber-500 cursor-pointer">Buka Pusat Hadis →</button>
              </div>
            </div>

            <div className={`rounded-2xl border p-5 space-y-2 ${cardBg}`}>
              <h3 className="text-sm font-bold text-emerald-500">Ceramah & Tilawah ({searchResults.media.length})</h3>
              {searchResults.media.slice(0, 5).map((m) => (
                <div key={m.id} className={`rounded-xl border p-3 text-xs ${subCardBg}`}>
                  <p className="font-bold">{m.title}</p>
                  <p className={mutedText}>{m.speakerOrQari} · {m.mediaKind}</p>
                </div>
              ))}
              <button onClick={() => onNavigateTab('ceramah')} className="text-xs font-bold text-amber-500 cursor-pointer">
                Buka Ceramah & Dakwah →
              </button>
            </div>

            <div className={`rounded-2xl border p-5 space-y-2 ${cardBg}`}>
              <h3 className="text-sm font-bold text-emerald-500">Sejarah, Salat, Ngaji & Asmaul Husna</h3>
              {searchResults.history.slice(0, 4).map((h) => (
                <div key={h.id} className={`rounded-xl border p-3 text-xs ${subCardBg}`}>
                  <p className="font-bold">{h.title}</p>
                  <p className={mutedText}>{h.summary.slice(0, 120)}...</p>
                </div>
              ))}
              {searchResults.asmaulHusna.slice(0, 3).map((a) => (
                <div key={a.number} className={`rounded-xl border p-3 text-xs ${subCardBg}`}>
                  <p className="font-bold">#{a.number} {a.latin} — {a.meaningId}</p>
                </div>
              ))}
              <button onClick={() => onNavigateTab('history')} className="text-xs font-bold text-amber-500 cursor-pointer">
                Buka Sejarah Islam →
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== RENDER USER SETTINGS ====================
  if (section === 'settings') {
    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-6 space-y-5 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Settings className="w-5 h-5 text-emerald-500" /> Pengaturan Pengguna & Preferensi Ibadah
              </h2>
              <p className={`text-xs mt-1 ${mutedText}`}>
                Terhubung langsung dengan akun resmi PT GENVAR WORLD ({isAuthenticated ? userEmail : 'Mode Tamu — Masuk untuk sinkronisasi lintas perangkat'}).
              </p>
            </div>
            <button
              onClick={onToggleTheme}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Tema: {isLight ? 'Mode Terang Islami' : 'Mode Gelap Zamrud'} (Ubah)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`rounded-xl border p-4 space-y-3 ${subCardBg}`}>
              <p className="text-xs font-bold uppercase text-emerald-500">Profil & Bahasa</p>
              <p className="text-sm font-bold">{userName || 'Pengguna PT GENVAR WORLD'}</p>
              <p className={`text-xs ${mutedText}`}>{userEmail || 'Belum masuk dengan GENVAR ACCOUNT'}</p>
              <label className="block text-xs font-semibold">
                Bahasa Tampilan
                <select
                  value={prefs.languageCode || 'id'}
                  onChange={(e) => void onUpdatePrefs({ languageCode: e.target.value })}
                  className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`}
                >
                  <option value="id">Bahasa Indonesia (Utama)</option>
                  <option value="en">English (International)</option>
                  <option value="ar">العربية (Arabic)</option>
                </select>
              </label>
              <label className="block text-xs font-semibold">
                Kota Jadwal Salat Default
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
                  className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`}
                >
                  {CITY_PRESETS.map((c) => <option key={c.label} value={c.label}>{c.label}</option>)}
                </select>
              </label>
              <label className="block text-xs font-semibold">
                Metode Perhitungan Hisab
                <select
                  value={prefs.calculationMethod ?? 20}
                  onChange={(e) => void onUpdatePrefs({ calculationMethod: Number(e.target.value) })}
                  className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${cardBg}`}
                >
                  {CALCULATION_METHODS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </label>
            </div>

            <div className={`rounded-xl border p-4 space-y-3 ${subCardBg}`}>
              <p className="text-xs font-bold uppercase text-emerald-500">Item Favorit & Penanda Bacaan</p>
              <p className="text-xs">
                Terakhir membaca Al-Qur’an: <strong>Surah {prefs.lastReadSurah || 1}, Ayat {prefs.lastReadAyah || 1}</strong>
              </p>
              <p className="text-xs">
                Daftar Favorit Tersimpan ({(prefs.favoritesJson || []).length}):
              </p>
              <div className="max-h-36 overflow-y-auto space-y-1">
                {(prefs.favoritesJson || []).length === 0 ? (
                  <p className={`text-xs ${mutedText}`}>Belum ada doa atau konten favorit tersimpan.</p>
                ) : (
                  (prefs.favoritesJson || []).map((fav) => (
                    <div key={fav} className={`rounded-lg border px-2.5 py-1.5 text-xs ${cardBg}`}>
                      {fav}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmitReport} className={`rounded-xl border p-4 space-y-3 ${subCardBg}`}>
            <p className="text-xs font-bold uppercase text-amber-500 flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5" /> Kirim Koreksi / Masukan Konten ke Admin
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Judul masukan (contoh: Koreksi jadwal/audio/doa)"
                className={`rounded-xl border px-3 py-2 text-xs ${cardBg}`}
              />
              <input
                type="text"
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Detail koreksi atau rujukan..."
                className={`rounded-xl border px-3 py-2 text-xs ${cardBg}`}
              />
            </div>
            <button type="submit" className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer">
              Kirim Masukan
            </button>
            {reportStatus && <p className="text-xs text-emerald-500 font-semibold">{reportStatus}</p>}
          </form>
        </div>
      </div>
    );
  }

  // ==================== RENDER ADMIN PANEL ====================
  if (!isAdmin) {
    return (
      <div className={`rounded-2xl border p-6 text-center space-y-2 ${cardBg}`}>
        <ShieldCheck className="w-8 h-8 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold">Panel Admin Khusus Pengelola PT GENVAR WORLD</h2>
        <p className={`text-xs ${mutedText}`}>
          Silakan masuk menggunakan akun Owner / Admin resmi PT GENVAR WORLD untuk mengelola kategori, media, konten sejarah, banner, dan laporan pengguna.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Sliders className="w-5 h-5 text-amber-400" /> Panel Admin GENVAR MUSLIM CENTER
            </h2>
            <p className={`text-xs mt-1 ${mutedText}`}>
              Kelola branding, ikon kustom, kategori dakwah tanpa batas, audio/video murottal & ceramah, doa, sejarah Islam, dan laporan.
            </p>
          </div>
          {adminMsg && (
            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> {adminMsg}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Statistik Penggunaan' },
            { id: 'branding', label: 'Banner, Logo & 14 Ikon' },
            { id: 'categories', label: 'Kategori Tanpa Batas' },
            { id: 'media', label: 'Audio & Video Media' },
            { id: 'content', label: 'Doa & Sejarah Islam' },
            { id: 'reports', label: `Laporan (${adminReports.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setAdminTab(t.id as typeof adminTab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                adminTab === t.id ? 'bg-amber-500 text-slate-950 border-amber-400' : subCardBg
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {adminTab === 'overview' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total Kategori', val: adminStats?.totalCategories ?? categories.length },
            { label: 'Media Audio/Video', val: adminStats?.totalMedia ?? mediaList.length },
            { label: 'Koleksi Doa', val: adminStats?.totalDuas ?? duas.length },
            { label: 'Artikel Sejarah', val: adminStats?.totalHistory ?? history.length },
            { label: 'Koleksi Hadis', val: adminStats?.totalHadiths ?? hadiths.length },
            { label: 'Materi Ngaji', val: ngajiLessons.length },
            { label: 'Kuis Anak', val: adminStats?.totalQuizzes ?? quizzes.length },
            { label: 'Sesi Tasbih Pengguna', val: adminStats?.totalTasbihSessions ?? 0 },
          ].map((st) => (
            <div key={st.label} className={`rounded-xl border p-4 ${cardBg}`}>
              <p className={`text-xs ${mutedText}`}>{st.label}</p>
              <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-500 mt-1">{st.val}</p>
            </div>
          ))}
        </div>
      )}

      {adminTab === 'branding' && (
        <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <label className="font-semibold">
              Nama Modul
              <input value={brandName} onChange={(e) => setBrandName(e.target.value)} className={`mt-1 w-full rounded-xl border px-3 py-2 ${subCardBg}`} />
            </label>
            <label className="font-semibold">
              Subjudul
              <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className={`mt-1 w-full rounded-xl border px-3 py-2 ${subCardBg}`} />
            </label>
            <label className="font-semibold">
              URL Hero Banner Masjid
              <input value={heroBannerUrl} onChange={(e) => setHeroBannerUrl(e.target.value)} className={`mt-1 w-full rounded-xl border px-3 py-2 ${subCardBg}`} />
            </label>
            <label className="font-semibold">
              URL Logo Kustom (opsional)
              <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://..." className={`mt-1 w-full rounded-xl border px-3 py-2 ${subCardBg}`} />
            </label>
            <label className="font-semibold">
              Warna Primer
              <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="mt-1 block h-9 w-24 rounded cursor-pointer" />
            </label>
            <label className="font-semibold">
              Warna Aksen Emas
              <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="mt-1 block h-9 w-24 rounded cursor-pointer" />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {ICON_KEYS.map((ic) => (
              <label key={ic.key} className="font-semibold">
                Ikon {ic.label} (URL opsional)
                <input
                  value={customIconsJson[ic.key] || ''}
                  onChange={(e) => setCustomIconsJson((prev) => ({ ...prev, [ic.key]: e.target.value }))}
                  placeholder="Kosongkan untuk ikon default"
                  className={`mt-1 w-full rounded-lg border px-2.5 py-1.5 ${subCardBg}`}
                />
              </label>
            ))}
          </div>
          <button
            onClick={() =>
              void adminRequest('/api/muslim/admin/settings', 'PUT', {
                brandName,
                subtitle,
                primaryColor,
                accentColor,
                heroBannerUrl,
                logoUrl,
                customIconsJson,
              })
            }
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            Simpan Tampilan & Ikon
          </button>
        </div>
      )}

      {adminTab === 'categories' && (
        <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="Nama Kategori Baru..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
            <select value={newCatGroup} onChange={(e) => setNewCatGroup(e.target.value)} className={`rounded-xl border px-3 py-2 ${subCardBg}`}>
              <option value="ceramah">Ceramah & Dakwah</option>
              <option value="tilawah">Tilawah & Murottal</option>
              <option value="shalawat">Maulid & Shalawat</option>
            </select>
            <input value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} placeholder="Deskripsi singkat..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
            <button
              onClick={async () => {
                const ok = await adminRequest('/api/muslim/admin/categories', 'POST', { name: newCatName, sectionGroup: newCatGroup, description: newCatDesc });
                if (ok) { setNewCatName(''); setNewCatDesc(''); }
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Tambah Kategori
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {categories.map((c) => (
              <div key={c.id} className={`rounded-xl border p-3 flex items-center justify-between gap-2 text-xs ${subCardBg}`}>
                <div>
                  <p className="font-bold">{c.name}</p>
                  <p className={mutedText}>{c.sectionGroup}</p>
                </div>
                <button onClick={() => void adminRequest(`/api/muslim/admin/categories/${c.id}`, 'DELETE')} className="p-1.5 text-rose-400 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {adminTab === 'media' && (
        <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <select value={newMediaKind} onChange={(e) => setNewMediaKind(e.target.value as typeof newMediaKind)} className={`rounded-xl border px-3 py-2 ${subCardBg}`}>
              <option value="ceramah">Ceramah / Dakwah</option>
              <option value="tilawah">Tilawah / Murottal</option>
              <option value="adzan">Suara Adzan</option>
              <option value="shalawat">Maulid & Shalawat</option>
            </select>
            <input value={newMediaCat} onChange={(e) => setNewMediaCat(e.target.value)} placeholder="Slug Kategori (mis: ceramah-harian)" className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
            <input value={newMediaTitle} onChange={(e) => setNewMediaTitle(e.target.value)} placeholder="Judul Media..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
            <input value={newMediaSpeaker} onChange={(e) => setNewMediaSpeaker(e.target.value)} placeholder="Penceramah / Qari..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
            <input value={newMediaSource} onChange={(e) => setNewMediaSource(e.target.value)} placeholder="Sumber Dalil / Lisensi..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
            <input value={newMediaAudioUrl} onChange={(e) => setNewMediaAudioUrl(e.target.value)} placeholder="URL Audio MP3 HTTPS (opsional)" className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
            <input value={newMediaVideoUrl} onChange={(e) => setNewMediaVideoUrl(e.target.value)} placeholder="URL Video MP4 HTTPS (opsional)" className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
            <input value={newMediaTranscript} onChange={(e) => setNewMediaTranscript(e.target.value)} placeholder="Transkrip / Naskah Ringkas..." className={`md:col-span-2 rounded-xl border px-3 py-2 ${subCardBg}`} />
          </div>
          <button
            onClick={async () => {
              const ok = await adminRequest('/api/muslim/admin/media', 'POST', {
                mediaKind: newMediaKind,
                categorySlug: newMediaCat,
                title: newMediaTitle,
                speakerOrQari: newMediaSpeaker,
                sourceAttribution: newMediaSource,
                audioUrl: newMediaAudioUrl,
                videoUrl: newMediaVideoUrl,
                transcript: newMediaTranscript,
              });
              if (ok) { setNewMediaTitle(''); setNewMediaTranscript(''); }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tambah Audio/Video Media
          </button>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {mediaList.map((m) => (
              <div key={m.id} className={`rounded-xl border p-3 flex items-center justify-between gap-2 text-xs ${subCardBg}`}>
                <div>
                  <p className="font-bold">[{m.mediaKind}] {m.title}</p>
                  <p className={mutedText}>{m.speakerOrQari} · {m.sourceAttribution}</p>
                </div>
                <button onClick={() => void adminRequest(`/api/muslim/admin/media/${m.id}`, 'DELETE')} className="p-1.5 text-rose-400 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {adminTab === 'content' && (
        <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div className="flex gap-2">
            <button onClick={() => setContentType('dua')} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${contentType === 'dua' ? 'bg-emerald-600 text-white' : subCardBg}`}>
              Kelola Doa ({duas.length})
            </button>
            <button onClick={() => setContentType('history')} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${contentType === 'history' ? 'bg-emerald-600 text-white' : subCardBg}`}>
              Kelola Sejarah Islam ({history.length})
            </button>
          </div>

          {contentType === 'dua' ? (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input value={newDuaTitle} onChange={(e) => setNewDuaTitle(e.target.value)} placeholder="Judul Doa..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
                <input value={newDuaCat} onChange={(e) => setNewDuaCat(e.target.value)} placeholder="Kategori..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
                <input value={newDuaArab} onChange={(e) => setNewDuaArab(e.target.value)} placeholder="Teks Arab..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
                <input value={newDuaLatin} onChange={(e) => setNewDuaLatin(e.target.value)} placeholder="Teks Latin..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
                <input value={newDuaTrans} onChange={(e) => setNewDuaTrans(e.target.value)} placeholder="Terjemahan Indonesia..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
                <input value={newDuaSrc} onChange={(e) => setNewDuaSrc(e.target.value)} placeholder="Sumber Dalil (HR / QS)..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
              </div>
              <button
                onClick={async () => {
                  const ok = await adminRequest('/api/muslim/admin/duas', 'POST', {
                    title: newDuaTitle,
                    categoryName: newDuaCat,
                    arabicText: newDuaArab,
                    latinText: newDuaLatin,
                    translationId: newDuaTrans,
                    sourceRef: newDuaSrc,
                  });
                  if (ok) { setNewDuaTitle(''); setNewDuaArab(''); setNewDuaTrans(''); }
                }}
                className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white cursor-pointer"
              >
                Simpan Doa Baru
              </button>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input value={newHistTitle} onChange={(e) => setNewHistTitle(e.target.value)} placeholder="Judul Peristiwa / Tokoh..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
                <select value={newHistEra} onChange={(e) => setNewHistEra(e.target.value as typeof newHistEra)} className={`rounded-xl border px-3 py-2 ${subCardBg}`}>
                  <option value="para_nabi">25 Nabi</option>
                  <option value="sirah_nabi">Sirah Nabi SAW</option>
                  <option value="peradaban_islam">Peradaban & Nusantara</option>
                </select>
                <input value={newHistPeriod} onChange={(e) => setNewHistPeriod(e.target.value)} placeholder="Periode Waktu..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
                <input value={newHistFigures} onChange={(e) => setNewHistFigures(e.target.value)} placeholder="Tokoh Utama..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
                <input value={newHistSummary} onChange={(e) => setNewHistSummary(e.target.value)} placeholder="Ringkasan Sejarah..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
                <input value={newHistRef} onChange={(e) => setNewHistRef(e.target.value)} placeholder="Referensi Kitab Sejarah..." className={`rounded-xl border px-3 py-2 ${subCardBg}`} />
              </div>
              <button
                onClick={async () => {
                  const ok = await adminRequest('/api/muslim/admin/history', 'POST', {
                    title: newHistTitle,
                    eraGroup: newHistEra,
                    periodLabel: newHistPeriod,
                    keyFigures: newHistFigures,
                    summary: newHistSummary,
                    historicalReference: newHistRef,
                  });
                  if (ok) { setNewHistTitle(''); setNewHistSummary(''); }
                }}
                className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white cursor-pointer"
              >
                Simpan Artikel Sejarah
              </button>
            </div>
          )}
        </div>
      )}

      {adminTab === 'reports' && (
        <div className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
          {adminReports.length === 0 ? (
            <p className={`text-xs ${mutedText}`}>Belum ada laporan koreksi pengguna.</p>
          ) : (
            adminReports.map((rep) => (
              <div key={rep.id} className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs ${subCardBg}`}>
                <div>
                  <p className="font-bold">{rep.reason} · Status: <span className="text-amber-500">{rep.status}</span></p>
                  <p className={mutedText}>{rep.details}</p>
                </div>
                <button
                  onClick={() => void adminRequest(`/api/muslim/admin/reports/${rep.id}`, 'PATCH', { status: 'resolved' })}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                >
                  Tandai Selesai
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
