import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Eraser,
  Headphones,
  Mic,
  Moon,
  Pause,
  Play,
  Repeat,
  Search,
  Sun,
  Volume2,
} from 'lucide-react';
import type {
  MuslimAudioMediaItem,
  MuslimCategoryItem,
  MuslimNgajiLessonItem,
  MuslimUserPreferencesItem,
} from '../../types/ecosystem.ts';
import { HIJAIYAH_LETTERS, speakArabicOrId } from './MuslimVisuals.tsx';

interface SurahSummary {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

interface SurahAyah {
  globalNumber: number;
  numberInSurah: number;
  juz: number;
  page: number;
  arabicText: string;
  translationId: string;
  latinText: string;
  audioUrl: string;
  tafsirId: string;
}

interface SurahDetail {
  number: number;
  nameArabic: string;
  nameLatin: string;
  meaningEn: string;
  revelationType: string;
  numberOfAyahs: number;
  qariEdition: string;
  sourceAttribution: string;
  ayahs: SurahAyah[];
}

interface QuranAndLearningProps {
  section: 'quran' | 'ngaji' | 'tilawah' | 'ceramah';
  isLight: boolean;
  ngajiLessons: MuslimNgajiLessonItem[];
  categories: MuslimCategoryItem[];
  mediaList: MuslimAudioMediaItem[];
  prefs: Partial<MuslimUserPreferencesItem>;
  onUpdatePrefs: (patch: Partial<MuslimUserPreferencesItem>) => Promise<void>;
}

const QARI_OPTIONS = [
  { id: 'ar.alafasy', label: 'Syekh Mishary Rashid Alafasy' },
  { id: 'ar.husary', label: 'Syekh Mahmoud Khalil Al-Husary' },
  { id: 'ar.abdulbasitmurattal', label: 'Syekh Abdul Basit Abdus Samad' },
  { id: 'ar.minshawi', label: 'Syekh Muhammad Siddiq Al-Minshawi' },
];

const FEATURED_AYAHS = [
  { label: 'Al-Fatihah (Pembuka)', surah: 1, ayah: 1 },
  { label: 'Ayat Kursi (Al-Baqarah: 255)', surah: 2, ayah: 255 },
  { label: '2 Ayat Terakhir Al-Baqarah', surah: 2, ayah: 285 },
  { label: 'Surah Yasin', surah: 36, ayah: 1 },
  { label: 'Surah Ar-Rahman', surah: 55, ayah: 1 },
  { label: 'Surah Al-Mulk', surah: 67, ayah: 1 },
  { label: 'Surah Al-Kahfi', surah: 18, ayah: 1 },
  { label: '3 Qul (Al-Ikhlas)', surah: 112, ayah: 1 },
];

export const MuslimQuranAndLearning: React.FC<QuranAndLearningProps> = ({
  section,
  isLight,
  ngajiLessons,
  categories,
  mediaList,
  prefs,
  onUpdatePrefs,
}) => {
  const cardBg = isLight
    ? 'bg-white border-emerald-200/80 text-slate-900 shadow-sm'
    : 'bg-[#081A17] border-emerald-900/60 text-slate-100';
  const subCardBg = isLight
    ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
    : 'bg-[#0D2420] border-emerald-800/60 text-slate-200';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-400';

  // ==================== AL-QUR'AN STATE ====================
  const [quranMode, setQuranMode] = useState<'surah' | 'juz' | 'search'>('surah');
  const [surahs, setSurahs] = useState<SurahSummary[]>([]);
  const [surahFilter, setSurahFilter] = useState('');
  const [activeSurahNo, setActiveSurahNo] = useState<number>(prefs.lastReadSurah || 1);
  const [qari, setQari] = useState('ar.alafasy');
  const [surahDetail, setSurahDetail] = useState<SurahDetail | null>(null);
  const [quranLoading, setQuranLoading] = useState(false);
  const [quranError, setQuranError] = useState('');
  const [showLatin, setShowLatin] = useState(true);
  const [expandedTafsirAyah, setExpandedTafsirAyah] = useState<number | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [loopAyah, setLoopAyah] = useState(false);
  const [playingAyahNo, setPlayingAyahNo] = useState<number | null>(null);
  const ayahAudioRef = useRef<HTMLAudioElement | null>(null);

  // Juz view
  const [activeJuzNo, setActiveJuzNo] = useState(30);
  const [juzAyahs, setJuzAyahs] = useState<Array<{
    globalNumber: number;
    numberInSurah: number;
    surahNumber: number;
    surahArabic: string;
    surahLatin: string;
    arabicText: string;
    translationId: string;
  }>>([]);

  // Quran search
  const [quranQuery, setQuranQuery] = useState('');
  const [quranMatches, setQuranMatches] = useState<Array<{
    globalNumber: number;
    numberInSurah: number;
    translationId: string;
    surahNumber: number;
    surahArabic: string;
    surahLatin: string;
  }>>([]);

  // ==================== NGAJI STATE ====================
  const [ngajiLevelFilter, setNgajiLevelFilter] = useState('Semua');
  const [traceLetter, setTraceLetter] = useState('ا');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  // ==================== TILAWAH & CERAMAH STATE ====================
  const [activeMedia, setActiveMedia] = useState<MuslimAudioMediaItem | null>(null);
  const [ceramahCatFilter, setCeramahCatFilter] = useState('Semua');
  const [ceramahQuery, setCeramahQuery] = useState('');

  useEffect(() => {
    if (section !== 'quran') return;
    if (surahs.length === 0) {
      fetch('/api/muslim/quran/surahs')
        .then((r) => r.json())
        .then((json) => {
          if (Array.isArray(json.items)) setSurahs(json.items);
        })
        .catch(() => {});
    }
  }, [section]);

  useEffect(() => {
    if (section !== 'quran' || quranMode !== 'surah') return;
    let mounted = true;
    setQuranLoading(true);
    setQuranError('');
    fetch(`/api/muslim/quran/surah/${activeSurahNo}?qari=${encodeURIComponent(qari)}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || 'Gagal memuat surah.');
        return json;
      })
      .then((json) => {
        if (mounted && json.surah) setSurahDetail(json.surah);
      })
      .catch((err) => mounted && setQuranError(err instanceof Error ? err.message : 'Gagal memuat surah.'))
      .finally(() => mounted && setQuranLoading(false));
    return () => {
      mounted = false;
    };
  }, [section, quranMode, activeSurahNo, qari]);

  useEffect(() => {
    if (section !== 'quran' || quranMode !== 'juz') return;
    let mounted = true;
    setQuranLoading(true);
    fetch(`/api/muslim/quran/juz/${activeJuzNo}`)
      .then((r) => r.json())
      .then((json) => {
        if (mounted && json.juz?.ayahs) setJuzAyahs(json.juz.ayahs);
      })
      .catch(() => {})
      .finally(() => mounted && setQuranLoading(false));
    return () => {
      mounted = false;
    };
  }, [section, quranMode, activeJuzNo]);

  useEffect(() => {
    if (!ayahAudioRef.current) return;
    ayahAudioRef.current.playbackRate = playbackSpeed;
  }, [playbackSpeed]);

  const playAyahAudio = (ayah: SurahAyah) => {
    if (!ayahAudioRef.current) return;
    const audio = ayahAudioRef.current;
    if (playingAyahNo === ayah.numberInSurah && !audio.paused) {
      audio.pause();
      setPlayingAyahNo(null);
      return;
    }
    audio.src = ayah.audioUrl;
    audio.playbackRate = playbackSpeed;
    audio.loop = loopAyah;
    audio.play().catch(() => {});
    setPlayingAyahNo(ayah.numberInSurah);

    audio.onended = () => {
      if (loopAyah || !surahDetail) return;
      const next = surahDetail.ayahs.find((a) => a.numberInSurah === ayah.numberInSurah + 1);
      if (next) {
        playAyahAudio(next);
      } else {
        setPlayingAyahNo(null);
      }
    };
  };

  const handleQuranSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quranQuery.trim().length < 2) return;
    setQuranLoading(true);
    try {
      const r = await fetch(`/api/muslim/quran/search?q=${encodeURIComponent(quranQuery.trim())}`);
      const json = await r.json();
      setQuranMatches(json.matches || []);
    } finally {
      setQuranLoading(false);
    }
  };

  // Arabic Writing Canvas handlers
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isLight ? '#065F46' : '#34D399';
    isDrawingRef.current = true;
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endDraw = () => {
    isDrawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  // ==================== RENDER AL-QUR'AN ====================
  if (section === 'quran') {
    const filteredSurahs = surahs.filter(
      (s) =>
        s.englishName.toLowerCase().includes(surahFilter.toLowerCase()) ||
        String(s.number).includes(surahFilter) ||
        s.englishNameTranslation.toLowerCase().includes(surahFilter.toLowerCase())
    );
    const readNight = prefs.nightReadMode ?? true;
    const fontSize = prefs.fontSizePx ?? 26;

    return (
      <div className="space-y-5">
        <audio ref={ayahAudioRef} className="hidden" />
        <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-500" /> Pusat Al-Qur’an Digital (30 Juz & 114 Surah)
              </h2>
              <p className={`text-xs mt-1 ${mutedText}`}>
                Teks Utsmani terverifikasi, terjemahan Indonesia, tafsir Kemenag, audio multi-Qari, dan penanda terakhir dibaca.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'surah', label: '114 Surah' },
                { id: 'juz', label: '30 Juz' },
                { id: 'search', label: 'Cari Ayat' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setQuranMode(m.id as 'surah' | 'juz' | 'search')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    quranMode === m.id ? 'bg-emerald-600 text-white' : subCardBg
                  }`}
                >
                  {m.label}
                </button>
              ))}
              {prefs.lastReadSurah && (
                <button
                  onClick={() => {
                    setQuranMode('surah');
                    setActiveSurahNo(prefs.lastReadSurah || 1);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5" /> Lanjut QS {prefs.lastReadSurah}:{prefs.lastReadAyah || 1}
                </button>
              )}
            </div>
          </div>

          {/* Ayat Pilihan Shortcut */}
          <div className="flex flex-wrap gap-2">
            {FEATURED_AYAHS.map((fa) => (
              <button
                key={fa.label}
                onClick={() => {
                  setQuranMode('surah');
                  setActiveSurahNo(fa.surah);
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${subCardBg}`}
              >
                {fa.label}
              </button>
            ))}
          </div>

          {/* Reader Toolbar */}
          <div className={`rounded-xl border p-3.5 flex flex-wrap items-center gap-3 ${subCardBg}`}>
            <select
              value={qari}
              onChange={(e) => setQari(e.target.value)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${cardBg}`}
            >
              {QARI_OPTIONS.map((q) => (
                <option key={q.id} value={q.id}>{q.label}</option>
              ))}
            </select>
            <div className="flex items-center gap-1.5 text-xs">
              <span>Kecepatan:</span>
              {[0.75, 1, 1.25].map((sp) => (
                <button
                  key={sp}
                  onClick={() => setPlaybackSpeed(sp)}
                  className={`px-2 py-1 rounded-lg font-mono text-[11px] cursor-pointer ${
                    playbackSpeed === sp ? 'bg-emerald-600 text-white' : cardBg
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
            <button
              onClick={() => setLoopAyah(!loopAyah)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                loopAyah ? 'bg-amber-500 text-slate-950 border-amber-400' : cardBg
              }`}
            >
              <Repeat className="w-3.5 h-3.5" /> Ulangi Ayat
            </button>
            <button
              onClick={() => setShowLatin(!showLatin)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${cardBg}`}
            >
              Latin: {showLatin ? 'Tampil' : 'Sembunyi'}
            </button>
            <div className="flex items-center gap-1.5 text-xs">
              <span>Font Arab:</span>
              <button
                onClick={() => void onUpdatePrefs({ fontSizePx: Math.max(18, fontSize - 2) })}
                className={`px-2 py-1 rounded-lg border cursor-pointer ${cardBg}`}
              >
                A-
              </button>
              <span className="tabular-nums font-mono">{fontSize}px</span>
              <button
                onClick={() => void onUpdatePrefs({ fontSizePx: Math.min(42, fontSize + 2) })}
                className={`px-2 py-1 rounded-lg border cursor-pointer ${cardBg}`}
              >
                A+
              </button>
            </div>
            <button
              onClick={() => void onUpdatePrefs({ nightReadMode: !readNight })}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${cardBg}`}
            >
              {readNight ? <Moon className="w-3.5 h-3.5 text-amber-400" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
              Mode Mushaf {readNight ? 'Malam' : 'Terang'}
            </button>
          </div>
        </div>

        {quranMode === 'surah' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className={`lg:col-span-4 rounded-2xl border p-4 space-y-3 max-h-[75vh] overflow-y-auto ${cardBg}`}>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={surahFilter}
                  onChange={(e) => setSurahFilter(e.target.value)}
                  placeholder="Cari surah (contoh: Yasin, Al-Mulk, 18)..."
                  className={`w-full rounded-xl border pl-9 pr-3 py-2 text-xs ${subCardBg}`}
                />
              </div>
              <div className="space-y-1.5">
                {filteredSurahs.map((s) => (
                  <button
                    key={s.number}
                    onClick={() => setActiveSurahNo(s.number)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      activeSurahNo === s.number
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : subCardBg
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold">
                        {s.number}. {s.englishName}
                      </p>
                      <p className={`text-[11px] ${activeSurahNo === s.number ? 'text-emerald-100' : mutedText}`}>
                        {s.numberOfAyahs} Ayat · {s.revelationType === 'Meccan' ? 'Makkiyah' : 'Madaniyah'}
                      </p>
                    </div>
                    <span dir="rtl" className="text-base font-serif">{s.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`lg:col-span-8 rounded-2xl border p-5 space-y-4 ${
                readNight ? 'bg-[#051412] border-emerald-900 text-slate-100' : 'bg-[#FFFDF6] border-amber-200 text-slate-900'
              }`}
            >
              {quranLoading && <p className="text-sm text-emerald-500">Memuat teks Al-Qur’an & Tafsir Kemenag...</p>}
              {quranError && <p className="text-sm text-amber-500">{quranError}</p>}
              {!quranLoading && surahDetail && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-500/20 pb-4">
                    <div>
                      <h3 className="text-2xl font-bold">
                        {surahDetail.number}. {surahDetail.nameLatin} — <span dir="rtl" className="font-serif">{surahDetail.nameArabic}</span>
                      </h3>
                      <p className="text-xs opacity-75 mt-1">
                        {surahDetail.numberOfAyahs} Ayat · {surahDetail.revelationType} · Sumber: {surahDetail.sourceAttribution}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        if (surahDetail.ayahs[0]) playAyahAudio(surahDetail.ayahs[0]);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                    >
                      <Play className="w-4 h-4" /> Putar Murottal Surah Ini
                    </button>
                  </div>

                  <div className="space-y-4">
                    {surahDetail.ayahs.map((ayah) => {
                      const isPlaying = playingAyahNo === ayah.numberInSurah;
                      const isBookmarked =
                        prefs.lastReadSurah === surahDetail.number &&
                        prefs.lastReadAyah === ayah.numberInSurah;
                      return (
                        <div
                          key={ayah.globalNumber}
                          className={`rounded-xl border p-4 space-y-2.5 ${
                            isPlaying
                              ? 'border-amber-400 bg-amber-500/10'
                              : readNight
                              ? 'border-emerald-900/70 bg-[#081F1B]'
                              : 'border-amber-200/80 bg-white'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-emerald-500 tabular-nums">
                              QS {surahDetail.number}:{ayah.numberInSurah} · Juz {ayah.juz} · Hal {ayah.page}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => playAyahAudio(ayah)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 px-2.5 py-1 text-emerald-400 font-semibold cursor-pointer"
                              >
                                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                                {isPlaying ? 'Jeda' : 'Dengar'}
                              </button>
                              <button
                                onClick={() =>
                                  void onUpdatePrefs({
                                    lastReadSurah: surahDetail.number,
                                    lastReadAyah: ayah.numberInSurah,
                                  })
                                }
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                                  isBookmarked ? 'bg-amber-500 text-slate-950' : 'bg-emerald-500/10 text-amber-400'
                                }`}
                              >
                                <Bookmark className="w-3.5 h-3.5" />
                                {isBookmarked ? 'Terakhir Dibaca' : 'Tandai'}
                              </button>
                              {ayah.tafsirId && (
                                <button
                                  onClick={() =>
                                    setExpandedTafsirAyah(
                                      expandedTafsirAyah === ayah.numberInSurah ? null : ayah.numberInSurah
                                    )
                                  }
                                  className="rounded-lg border border-emerald-500/30 px-2.5 py-1 font-semibold cursor-pointer"
                                >
                                  Tafsir Kemenag
                                </button>
                              )}
                            </div>
                          </div>

                          <p
                            dir="rtl"
                            style={{ fontSize: `${fontSize}px`, lineHeight: 2.1 }}
                            className="text-right font-serif pt-1"
                          >
                            {ayah.arabicText}
                          </p>
                          {showLatin && (
                            <p className="text-xs italic text-emerald-500">{ayah.latinText}</p>
                          )}
                          <p className="text-sm leading-relaxed opacity-90">{ayah.translationId}</p>

                          {expandedTafsirAyah === ayah.numberInSurah && ayah.tafsirId && (
                            <div className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed">
                              <p className="font-bold text-amber-400 mb-1">Tafsir Ringkas Kemenag RI:</p>
                              <p>{ayah.tafsirId}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {quranMode === 'juz' && (
          <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: 30 }, (_, idx) => idx + 1).map((j) => (
                <button
                  key={j}
                  onClick={() => setActiveJuzNo(j)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                    activeJuzNo === j ? 'bg-emerald-600 text-white' : subCardBg
                  }`}
                >
                  Juz {j}
                </button>
              ))}
            </div>
            {quranLoading ? (
              <p className="text-sm text-emerald-500">Memuat Juz {activeJuzNo}...</p>
            ) : (
              <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
                {juzAyahs.slice(0, 80).map((a) => (
                  <div key={a.globalNumber} className={`rounded-xl border p-4 ${subCardBg}`}>
                    <p className="text-xs font-bold text-emerald-500">
                      QS. {a.surahLatin} ({a.surahNumber}:{a.numberInSurah})
                    </p>
                    <p dir="rtl" style={{ fontSize: `${fontSize}px`, lineHeight: 2 }} className="text-right font-serif my-1">
                      {a.arabicText}
                    </p>
                    <p className={`text-sm ${mutedText}`}>{a.translationId}</p>
                  </div>
                ))}
                {juzAyahs.length > 80 && (
                  <p className={`text-xs ${mutedText}`}>
                    Menampilkan 80 ayat pertama Juz {activeJuzNo}. Pilih Surah pada tab 114 Surah untuk audio per-ayat & tafsir lengkap.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {quranMode === 'search' && (
          <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
            <form onSubmit={handleQuranSearch} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={quranQuery}
                onChange={(e) => setQuranQuery(e.target.value)}
                placeholder="Cari kata kunci terjemahan Al-Qur’an (contoh: sabar, rahmat, sedekah, orang tua)..."
                className={`flex-1 min-w-[240px] rounded-xl border px-3 py-2 text-sm ${subCardBg}`}
              />
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Search className="w-4 h-4" /> Cari Ayat
              </button>
            </form>
            <div className="space-y-2.5">
              {quranMatches.map((m) => (
                <div key={m.globalNumber} className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${subCardBg}`}>
                  <div className="space-y-1 flex-1">
                    <p className="text-xs font-bold text-emerald-500">
                      QS. {m.surahLatin} ({m.surahNumber}:{m.numberInSurah}) — {m.surahArabic}
                    </p>
                    <p className="text-sm">{m.translationId}</p>
                  </div>
                  <button
                    onClick={() => {
                      setQuranMode('surah');
                      setActiveSurahNo(m.surahNumber);
                    }}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Buka Surah
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== NGAJI & BELAJAR ISLAM ====================
  if (section === 'ngaji') {
    const levels = ['Semua', ...Array.from(new Set(ngajiLessons.map((l) => l.levelGroup)))];
    const visibleLessons = ngajiLessons.filter(
      (l) => ngajiLevelFilter === 'Semua' || l.levelGroup === ngajiLevelFilter
    );

    return (
      <div className="space-y-5">
        {/* Interactive 28 Hijaiyah Soundboard */}
        <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Pusat Ngaji, Iqra 1–6, Tajwid & Belajar Huruf Arab</h2>
              <p className={`text-sm mt-1 ${mutedText}`}>
                Klik huruf Hijaiyah di bawah untuk mendengar pelafalan, atau berlatih menulis huruf Arab pada papan tulis interaktif.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-7 md:grid-cols-14 gap-2">
            {HIJAIYAH_LETTERS.map((h) => (
              <button
                key={h.ar}
                onClick={() => {
                  setTraceLetter(h.ar);
                  speakArabicOrId(h.ar, 'ar-SA');
                }}
                className={`rounded-xl border p-2.5 text-center cursor-pointer transition-colors ${
                  traceLetter === h.ar
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : subCardBg
                }`}
              >
                <span className="block text-2xl font-serif">{h.ar}</span>
                <span className="block text-[10px] font-bold mt-0.5">{h.name}</span>
              </button>
            ))}
          </div>

          {/* Interactive Writing Canvas */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className={`lg:col-span-5 rounded-xl border p-4 space-y-2 ${subCardBg}`}>
              <p className="text-xs font-bold uppercase text-emerald-500">Latihan Menulis Huruf Hijaiyah</p>
              <div className="flex items-center gap-4">
                <span className="text-6xl font-serif text-emerald-500">{traceLetter}</span>
                <div className="text-xs space-y-1">
                  <p className="font-bold text-sm">
                    Huruf Contoh: {HIJAIYAH_LETTERS.find((x) => x.ar === traceLetter)?.name}
                  </p>
                  <p className={mutedText}>Ikuti garis bayangan huruf di kanvas sebelah kanan menggunakan jari atau mouse (arah kanan ke kiri).</p>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => speakArabicOrId(traceLetter, 'ar-SA')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Bunyikan Huruf
                </button>
                <button
                  onClick={clearCanvas}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${cardBg}`}
                >
                  <Eraser className="w-3.5 h-3.5" /> Bersihkan Kanvas
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 relative rounded-xl border border-emerald-500/40 bg-emerald-950/20 overflow-hidden h-44">
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
                <span className="text-8xl font-serif opacity-15">{traceLetter}</span>
              </div>
              <canvas
                ref={canvasRef}
                width={640}
                height={180}
                onPointerDown={startDraw}
                onPointerMove={moveDraw}
                onPointerUp={endDraw}
                onPointerLeave={endDraw}
                className="w-full h-full touch-none cursor-crosshair relative z-10"
              />
            </div>
          </div>
        </div>

        {/* Progressive Modules */}
        <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div className="flex flex-wrap gap-2">
            {levels.map((lv) => (
              <button
                key={lv}
                onClick={() => setNgajiLevelFilter(lv)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  ngajiLevelFilter === lv ? 'bg-emerald-600 text-white border-emerald-500' : subCardBg
                }`}
              >
                {lv}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleLessons.map((lesson) => (
              <div key={lesson.id} className={`rounded-xl border p-4 space-y-2 ${subCardBg}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-500 uppercase">{lesson.levelGroup}</span>
                  <button
                    onClick={() => speakArabicOrId(lesson.arabicSample, 'ar-SA')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-500 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" /> Audio Contoh
                  </button>
                </div>
                <h3 className="text-base font-bold">{lesson.title}</h3>
                <p dir="rtl" className="text-2xl font-serif text-right py-1">{lesson.arabicSample}</p>
                <p className="text-xs font-semibold text-emerald-500">{lesson.latinSample}</p>
                <p className="text-xs leading-relaxed">
                  <strong>Cara Baca:</strong> {lesson.pronunciationTip}
                </p>
                <p className={`text-xs leading-relaxed ${mutedText}`}>{lesson.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ==================== TILAWAH & MUROTTAL / CERAMAH & DAKWAH ====================
  const isTilawah = section === 'tilawah';
  const relevantMedia = mediaList.filter((m) =>
    isTilawah ? m.mediaKind === 'tilawah' : m.mediaKind === 'ceramah'
  );
  const ceramahCats = categories.filter((c) => c.sectionGroup === 'ceramah');
  const filteredMedia = relevantMedia.filter((m) => {
    const matchCat = ceramahCatFilter === 'Semua' || m.categorySlug === ceramahCatFilter;
    const matchQuery =
      !ceramahQuery.trim() ||
      m.title.toLowerCase().includes(ceramahQuery.toLowerCase()) ||
      m.speakerOrQari.toLowerCase().includes(ceramahQuery.toLowerCase());
    return matchCat && matchQuery;
  });

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              {isTilawah ? <Headphones className="w-5 h-5 text-emerald-500" /> : <Mic className="w-5 h-5 text-emerald-500" />}
              {isTilawah ? 'Pusat Tilawah & Murottal Al-Qur’an' : 'Pusat Ceramah & Dakwah Islam (16+ Kategori)'}
            </h2>
            <p className={`text-xs mt-1 ${mutedText}`}>
              {isTilawah
                ? 'Koleksi murottal 30 juz, surah pilihan, tilawah merdu, dan bacaan penenang sebelum tidur.'
                : 'Kajian tematik lengkap dengan sumber dalil tercantum dan naskah transkrip.'}
            </p>
          </div>
          <input
            type="text"
            value={ceramahQuery}
            onChange={(e) => setCeramahQuery(e.target.value)}
            placeholder={isTilawah ? 'Cari surah atau Qari...' : 'Cari judul kajian atau penceramah...'}
            className={`w-64 rounded-xl border px-3 py-2 text-xs ${subCardBg}`}
          />
        </div>

        {!isTilawah && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setCeramahCatFilter('Semua')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                ceramahCatFilter === 'Semua' ? 'bg-emerald-600 text-white border-emerald-500' : subCardBg
              }`}
            >
              Semua ({relevantMedia.length})
            </button>
            {ceramahCats.map((cat) => (
              <button
                key={cat.slug}
                onClick={() => setCeramahCatFilter(cat.slug)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  ceramahCatFilter === cat.slug ? 'bg-emerald-600 text-white border-emerald-500' : subCardBg
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {activeMedia && (
        <div className={`rounded-2xl border p-5 space-y-3 border-amber-400/50 ${cardBg}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-amber-500 uppercase">
                {activeMedia.speakerOrQari} · {activeMedia.durationLabel}
              </span>
              <h3 className="text-lg font-bold mt-0.5">{activeMedia.title}</h3>
              <p className="text-xs text-emerald-500 mt-0.5">Sumber: {activeMedia.sourceAttribution}</p>
            </div>
            {!activeMedia.audioUrl && (
              <button
                onClick={() => speakArabicOrId(activeMedia.transcript || activeMedia.description, 'id-ID')}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Volume2 className="w-4 h-4" /> Bacakan Teks Kajian (Audio)
              </button>
            )}
          </div>
          {activeMedia.audioUrl && (
            <audio controls autoPlay src={activeMedia.audioUrl} className="w-full" />
          )}
          {activeMedia.videoUrl && (
            <video controls src={activeMedia.videoUrl} className="w-full max-h-80 rounded-xl bg-black" />
          )}
          <div className={`rounded-xl border p-4 text-sm leading-relaxed ${subCardBg}`}>
            <p className="text-xs font-bold uppercase text-emerald-500 mb-1">Naskah & Transkrip</p>
            <p>{activeMedia.transcript || activeMedia.description}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredMedia.map((m) => (
          <div key={m.id} className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${cardBg}`}>
            <div>
              <div className="flex items-center justify-between text-xs text-emerald-500 font-semibold">
                <span>{m.speakerOrQari}</span>
                <span className="tabular-nums">{m.durationLabel}</span>
              </div>
              <h3 className="text-sm font-bold mt-1">{m.title}</h3>
              <p className={`text-xs mt-1.5 line-clamp-2 ${mutedText}`}>{m.description}</p>
              <p className="text-[11px] text-amber-500 mt-2">
                <CheckCircle2 className="w-3 h-3 inline mr-1" />
                {m.sourceAttribution}
              </p>
            </div>
            <button
              onClick={() => setActiveMedia(m)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> {m.audioUrl ? 'Putar Audio & Baca' : 'Buka Materi & Dengarkan'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
