import React, { useState } from 'react';
import {
  Baby,
  CheckCircle2,
  Heart,
  History,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  ScrollText,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  MuslimAsmaulHusnaItem,
  MuslimAudioMediaItem,
  MuslimDuaItem,
  MuslimHadithItem,
  MuslimHistoryItem,
  MuslimKidsQuizItem,
  MuslimTasbihHistoryItem,
} from '../../types/ecosystem.ts';
import { speakArabicOrId } from './MuslimVisuals.tsx';

interface SpiritualityAndHistoryProps {
  section: 'dua' | 'tasbih' | 'history' | 'maulid' | 'hadith' | 'asmaul_husna' | 'kids';
  isLight: boolean;
  isAuthenticated: boolean;
  duas: MuslimDuaItem[];
  hadiths: MuslimHadithItem[];
  history: MuslimHistoryItem[];
  shalawatMedia: MuslimAudioMediaItem[];
  asmaulHusna: MuslimAsmaulHusnaItem[];
  quizzes: MuslimKidsQuizItem[];
  tasbihHistory: MuslimTasbihHistoryItem[];
  favorites: string[];
  onToggleFavorite: (key: string) => Promise<void>;
  onSaveTasbih: (payload: {
    dhikrLabel: string;
    arabicText: string;
    targetCount: number;
    completedCount: number;
  }) => Promise<void>;
  onDeleteTasbih: (id: number) => Promise<void>;
}

const TASBIH_PRESETS = [
  { label: 'Subhanallah', arabic: 'سُبْحَانَ اللَّهِ', defaultTarget: 33 },
  { label: 'Alhamdulillah', arabic: 'الْحَمْدُ لِلَّهِ', defaultTarget: 33 },
  { label: 'Allahu Akbar', arabic: 'اللَّهُ أَكْبَرُ', defaultTarget: 33 },
  { label: 'Astaghfirullah al-Azhim', arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ', defaultTarget: 100 },
  { label: 'La ilaha illallah', arabic: 'لَا إِلَهَ إِلَّا اللَّهُ', defaultTarget: 100 },
  { label: 'Shalawat Nabi SAW', arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', defaultTarget: 99 },
  { label: 'Dzikir Pagi & Petang (Hasbiyallah)', arabic: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ', defaultTarget: 7 },
  { label: 'Dzikir Setelah Salat (Subhanallah-Alhamdulillah-Allahu Akbar)', arabic: 'سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَاللَّهُ أَكْبَرُ', defaultTarget: 99 },
];

export const MuslimSpiritualityAndHistory: React.FC<SpiritualityAndHistoryProps> = ({
  section,
  isLight,
  isAuthenticated,
  duas,
  hadiths,
  history,
  shalawatMedia,
  asmaulHusna,
  quizzes,
  tasbihHistory,
  favorites,
  onToggleFavorite,
  onSaveTasbih,
  onDeleteTasbih,
}) => {
  const cardBg = isLight
    ? 'bg-white border-emerald-200/80 text-slate-900 shadow-sm'
    : 'bg-[#081A17] border-emerald-900/60 text-slate-100';
  const subCardBg = isLight
    ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
    : 'bg-[#0D2420] border-emerald-800/60 text-slate-200';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-400';

  // Dua filter
  const [duaCat, setDuaCat] = useState('Semua');
  const [duaSearch, setDuaSearch] = useState('');

  // Tasbih state
  const [presetIdx, setPresetIdx] = useState(0);
  const [tapCount, setTapCount] = useState(0);
  const [targetCount, setTargetCount] = useState(33);
  const [tasbihFullscreen, setTasbihFullscreen] = useState(false);
  const [tasbihSavedMsg, setTasbihSavedMsg] = useState('');

  // History filter
  const [historyEra, setHistoryEra] = useState<'para_nabi' | 'sirah_nabi' | 'peradaban_islam'>('para_nabi');

  // Hadith filter
  const [hadithCollection, setHadithCollection] = useState('Semua');
  const [hadithTopic, setHadithTopic] = useState('Semua');

  // Asmaul Husna search
  const [asmaSearch, setAsmaSearch] = useState('');

  // Kids quizzes state
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  // ==================== PUSAT DOA ISLAM ====================
  if (section === 'dua') {
    const categories = ['Semua', ...Array.from(new Set(duas.map((d) => d.categoryName)))];
    const filtered = duas.filter((d) => {
      const mCat = duaCat === 'Semua' || d.categoryName === duaCat;
      const mQ =
        !duaSearch.trim() ||
        d.title.toLowerCase().includes(duaSearch.toLowerCase()) ||
        d.translationId.toLowerCase().includes(duaSearch.toLowerCase());
      return mCat && mQ;
    });

    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Pusat Doa Harian Muslim (19+ Kategori)</h2>
              <p className={`text-xs mt-1 ${mutedText}`}>
                Teks Arab, Latin, terjemahan Indonesia, audio pelafalan, dan sumber dalil Al-Qur’an / Hadis.
              </p>
            </div>
            <input
              type="text"
              value={duaSearch}
              onChange={(e) => setDuaSearch(e.target.value)}
              placeholder="Cari doa (tidur, makan, orang tua, rezeki)..."
              className={`w-64 rounded-xl border px-3 py-2 text-xs ${subCardBg}`}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setDuaCat(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  duaCat === cat ? 'bg-emerald-600 text-white border-emerald-500' : subCardBg
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((d) => {
            const favKey = `dua:${d.slug}`;
            const isFav = favorites.includes(favKey);
            return (
              <div key={d.id} className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-emerald-500 uppercase">{d.categoryName}</span>
                    <h3 className="text-base font-bold">{d.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => speakArabicOrId(d.arabicText, 'ar-SA')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 px-2.5 py-1.5 text-xs font-bold text-emerald-400 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Dengar
                    </button>
                    <button
                      onClick={() => void onToggleFavorite(favKey)}
                      className={`p-1.5 rounded-lg border cursor-pointer ${isFav ? 'text-amber-400 border-amber-400' : subCardBg}`}
                      title="Simpan ke Favorit"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>
                </div>
                <p dir="rtl" className="text-right text-2xl font-serif leading-loose">{d.arabicText}</p>
                <p className="text-xs font-semibold text-emerald-500 italic">{d.latinText}</p>
                <p className={`text-sm leading-relaxed ${mutedText}`}>{d.translationId}</p>
                <p className="text-[11px] font-bold text-amber-500">Sumber: {d.sourceRef}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ==================== TASBIH DIGITAL ONLINE ====================
  if (section === 'tasbih') {
    const preset = TASBIH_PRESETS[presetIdx] || TASBIH_PRESETS[0];
    const progressPct = Math.min(100, Math.round((tapCount / Math.max(1, targetCount)) * 100));

    const handleTap = () => {
      const next = tapCount + 1;
      setTapCount(next);
      setTasbihSavedMsg('');
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(next === targetCount ? [60, 40, 80] : 18);
      }
    };

    const handleSave = async () => {
      if (tapCount <= 0) return;
      await onSaveTasbih({
        dhikrLabel: preset.label,
        arabicText: preset.arabic,
        targetCount,
        completedCount: tapCount,
      });
      setTasbihSavedMsg('Sesi dzikir tersimpan ke riwayat akun Anda.');
      setTapCount(0);
    };

    return (
      <div className={tasbihFullscreen ? 'fixed inset-0 z-50 bg-[#041210] text-white p-6 overflow-y-auto flex flex-col justify-center' : 'space-y-5'}>
        <div className={`rounded-2xl border p-6 space-y-5 max-w-4xl mx-auto w-full ${tasbihFullscreen ? 'bg-[#071B18] border-emerald-700' : cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" /> Tasbih Digital Online
              </h2>
              <p className={`text-xs mt-1 ${mutedText}`}>Ketuk tombol besar untuk berdzikir, pilih target 33 / 99 / 100 / kustom, dan simpan ke riwayat.</p>
            </div>
            <button
              onClick={() => setTasbihFullscreen(!tasbihFullscreen)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${subCardBg}`}
            >
              {tasbihFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              {tasbihFullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Penuh'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Pilih Bacaan Dzikir</label>
              <select
                value={presetIdx}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setPresetIdx(idx);
                  setTargetCount(TASBIH_PRESETS[idx]?.defaultTarget || 33);
                  setTapCount(0);
                }}
                className={`w-full rounded-xl border px-3 py-2 text-sm ${subCardBg}`}
              >
                {TASBIH_PRESETS.map((p, idx) => (
                  <option key={p.label} value={idx}>{p.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Target Hitungan</label>
              <div className="flex items-center gap-2">
                {[33, 99, 100].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTargetCount(t)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold tabular-nums cursor-pointer ${
                      targetCount === t ? 'bg-emerald-600 text-white' : subCardBg
                    }`}
                  >
                    {t}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  value={targetCount}
                  onChange={(e) => setTargetCount(Math.max(1, Number(e.target.value) || 33))}
                  className={`w-24 rounded-xl border px-3 py-2 text-xs font-mono tabular-nums ${subCardBg}`}
                />
              </div>
            </div>
          </div>

          <div className={`rounded-2xl border p-6 text-center space-y-4 ${subCardBg}`}>
            <p dir="rtl" className="text-3xl font-serif text-amber-400">{preset.arabic}</p>
            <p className="text-sm font-bold">{preset.label}</p>

            <button
              onClick={handleTap}
              className="mx-auto w-48 h-48 rounded-full border-4 border-amber-400 bg-gradient-to-br from-emerald-600 to-emerald-900 text-white shadow-2xl active:scale-95 transition-transform flex flex-col items-center justify-center cursor-pointer select-none"
            >
              <span className="text-5xl font-extrabold font-mono tabular-nums">{tapCount}</span>
              <span className="text-xs text-emerald-100 mt-1 tabular-nums">Target {targetCount} ({progressPct}%)</span>
              <span className="text-[11px] font-bold text-amber-300 mt-2 uppercase">Ketuk Dzikir</span>
            </button>

            <div className="flex flex-wrap justify-center gap-2">
              <button
                onClick={() => setTapCount(0)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer ${cardBg}`}
              >
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
              <button
                onClick={() => void handleSave()}
                disabled={tapCount === 0 || !isAuthenticated}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-40 cursor-pointer"
              >
                Simpan Riwayat Dzikir
              </button>
            </div>
            {!isAuthenticated && (
              <p className="text-xs text-amber-400">Masuk dengan akun PT GENVAR WORLD untuk menyimpan riwayat dzikir ke database.</p>
            )}
            {tasbihSavedMsg && <p className="text-xs text-emerald-400 font-semibold">{tasbihSavedMsg}</p>}
          </div>

          {tasbihHistory.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-emerald-500 flex items-center gap-1.5">
                <History className="w-4 h-4" /> Riwayat Dzikir Tersimpan
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {tasbihHistory.map((item) => (
                  <div key={item.id} className={`rounded-xl border p-3 flex items-center justify-between gap-2 text-xs ${subCardBg}`}>
                    <div>
                      <p className="font-bold">{item.dhikrLabel}</p>
                      <p className={mutedText}>
                        {item.completedCount} / {item.targetCount} hitungan · {new Date(item.recordedAt).toLocaleDateString('id-ID')}
                      </p>
                    </div>
                    <button
                      onClick={() => void onDeleteTasbih(item.id)}
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== SEJARAH ISLAM LENGKAP ====================
  if (section === 'history') {
    const items = history
      .filter((h) => h.eraGroup === historyEra)
      .sort((a, b) => a.chronologyOrder - b.chronologyOrder);

    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <ScrollText className="w-5 h-5 text-emerald-500" /> Sejarah Islam Lengkap (25 Nabi · Sirah Nabawiyah · Peradaban Dunia & Nusantara)
            </h2>
            <p className={`text-xs mt-1 ${mutedText}`}>
              Disusun kronologis dengan sumber rujukan Al-Qur’an, Kitab Hadis/Sirah, serta keterangan derajat riwayat sejarah.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'para_nabi', label: 'A. Sejarah Lengkap 25 Nabi (Adam AS – Muhammad SAW)' },
              { id: 'sirah_nabi', label: 'B. Sirah Nabi Muhammad SAW (13 Tonggak)' },
              { id: 'peradaban_islam', label: 'C. Peradaban Islam, Nusantara & Zaman Modern' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setHistoryEra(tab.id as typeof historyEra)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  historyEra === tab.id ? 'bg-emerald-600 text-white border-emerald-500' : subCardBg
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className={`rounded-2xl border p-5 space-y-2 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-500">
                  {item.periodLabel} · {item.locationLabel}
                </span>
                <span className="text-[11px] font-semibold text-emerald-500">
                  <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                  {item.authenticityNote}
                </span>
              </div>
              <h3 className="text-lg font-bold">{item.title}</h3>
              <p className="text-xs font-semibold text-emerald-400">Tokoh Utama: {item.keyFigures}</p>
              <p className="text-sm leading-relaxed">{item.summary}</p>
              <p className={`text-xs pt-1 border-t border-emerald-500/20 ${mutedText}`}>
                <strong>Sumber Rujukan:</strong> {item.historicalReference}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== MAULID NABI & SHALAWAT ====================
  if (section === 'maulid') {
    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-6 space-y-3 ${cardBg}`}>
          <h2 className="text-xl font-bold">Pusat Maulid Nabi Muhammad SAW, Shalawat & Qasidah</h2>
          <p className={`text-sm leading-relaxed ${mutedText}`}>
            Mengenal sejarah kelahiran Nabi Agung Muhammad SAW (12 Rabiulawal Tahun Gajah di Mekah), bacaan shalawat sahih (Shalawat Ibrahimiyah), untaian pujian Barzanji/Simtudduror, qasidah Thala‘al Badru ‘Alaina, serta panduan kegiatan Maulid yang bermanfaat dan penuh adab.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shalawatMedia.map((item) => (
            <div key={item.id} className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-amber-500">{item.speakerOrQari}</span>
                  <h3 className="text-base font-bold">{item.title}</h3>
                  <p className="text-[11px] text-emerald-500">{item.sourceAttribution}</p>
                </div>
                <button
                  onClick={() => speakArabicOrId(item.transcript, 'ar-SA')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer shrink-0"
                >
                  <Play className="w-3.5 h-3.5" /> Dengar
                </button>
              </div>
              <p className="text-sm leading-relaxed">{item.description}</p>
              <div className={`rounded-xl border p-3.5 text-sm leading-loose ${subCardBg}`}>
                {item.transcript}
              </div>
              {item.audioUrl && <audio controls src={item.audioUrl} className="w-full" />}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== PUSAT HADIS ====================
  if (section === 'hadith') {
    const collections = ['Semua', ...Array.from(new Set(hadiths.map((h) => h.collectionName)))];
    const topics = ['Semua', ...Array.from(new Set(hadiths.map((h) => h.topicCategory)))];
    const filtered = hadiths.filter(
      (h) =>
        (hadithCollection === 'Semua' || h.collectionName === hadithCollection) &&
        (hadithTopic === 'Semua' || h.topicCategory === hadithTopic)
    );

    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div>
            <h2 className="text-xl font-bold">Pusat Hadis Nabawi (Kutubus Sittah & Tematik)</h2>
            <p className={`text-xs mt-1 ${mutedText}`}>
              Menampilkan kitab rujukan, nomor hadis, perawi, terjemahan Indonesia, serta status derajat keabsahan hadis.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <select
              value={hadithCollection}
              onChange={(e) => setHadithCollection(e.target.value)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${subCardBg}`}
            >
              {collections.map((c) => <option key={c} value={c}>Kitab: {c}</option>)}
            </select>
            <select
              value={hadithTopic}
              onChange={(e) => setHadithTopic(e.target.value)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${subCardBg}`}
            >
              {topics.map((t) => <option key={t} value={t}>Topik: {t}</option>)}
            </select>
          </div>
        </div>

        <div className="space-y-4">
          {filtered.map((h) => (
            <div key={h.id} className={`rounded-2xl border p-5 space-y-2.5 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-emerald-500">
                  {h.collectionName} · {h.hadithNumber} · Tema {h.topicCategory}
                </span>
                <span className="font-bold text-amber-500">Derajat: {h.gradeStatus}</span>
              </div>
              <p dir="rtl" className="text-right text-2xl font-serif leading-loose">{h.arabicText}</p>
              <p className="text-sm leading-relaxed">{h.translationId}</p>
              <p className={`text-xs ${mutedText}`}>
                <strong>Perawi & Catatan:</strong> {h.narratorInfo} {h.notes}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== 99 ASMAUL HUSNA ====================
  if (section === 'asmaul_husna') {
    const filtered = asmaulHusna.filter(
      (a) =>
        !asmaSearch.trim() ||
        a.latin.toLowerCase().includes(asmaSearch.toLowerCase()) ||
        a.meaningId.toLowerCase().includes(asmaSearch.toLowerCase()) ||
        String(a.number) === asmaSearch.trim()
    );

    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-3 ${cardBg}`}>
          <div>
            <h2 className="text-xl font-bold">99 Asmaul Husna Lengkap</h2>
            <p className={`text-xs mt-1 ${mutedText}`}>Klik tombol suara pada setiap nama Allah yang mulia untuk mendengar lafal Arab dan tadabbur maknanya.</p>
          </div>
          <input
            type="text"
            value={asmaSearch}
            onChange={(e) => setAsmaSearch(e.target.value)}
            placeholder="Cari nomor, nama Latin, atau arti..."
            className={`w-64 rounded-xl border px-3 py-2 text-xs ${subCardBg}`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((a) => (
            <div key={a.number} className={`rounded-xl border p-4 space-y-2 ${cardBg}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-500 tabular-nums">#{a.number}</span>
                <button
                  onClick={() => speakArabicOrId(a.arabic, 'ar-SA')}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 px-2.5 py-1 text-[11px] font-bold text-emerald-400 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Dengar
                </button>
              </div>
              <p dir="rtl" className="text-right text-3xl font-serif text-emerald-400">{a.arabic}</p>
              <p className="text-base font-bold">{a.latin}</p>
              <p className="text-xs font-semibold text-amber-400">{a.meaningId}</p>
              <p className={`text-xs leading-relaxed ${mutedText}`}>{a.explanation}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== PUSAT ANAK MUSLIM ====================
  const totalCorrect = quizzes.reduce(
    (acc, q) => acc + (quizAnswers[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-6 space-y-3 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Baby className="w-5 h-5 text-amber-400" /> Pusat Anak Muslim Ceria & Edukatif
            </h2>
            <p className={`text-xs mt-1 ${mutedText}`}>
              Kuis interaktif Islami, doa hafalan pendek anak, pengenalan rukun Islam, dan kisah teladan.
            </p>
          </div>
          <div className={`rounded-xl border px-4 py-2 text-xs font-bold ${subCardBg}`}>
            Skor Kuis: <span className="text-emerald-500 tabular-nums">{totalCorrect} / {quizzes.length}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {quizzes.map((q) => {
          const picked = quizAnswers[q.id];
          const answered = typeof picked === 'number';
          return (
            <div key={q.id} className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
              <span className="text-xs font-bold text-amber-500 uppercase">{q.categoryName}</span>
              <h3 className="text-base font-bold">{q.question}</h3>
              <div className="space-y-2">
                {q.optionsJson.map((opt, idx) => {
                  const isCorrect = idx === q.correctIndex;
                  const isPicked = picked === idx;
                  let btnStyle = subCardBg;
                  if (answered) {
                    if (isCorrect) btnStyle = 'bg-emerald-600 text-white border-emerald-500';
                    else if (isPicked) btnStyle = 'bg-rose-600 text-white border-rose-500';
                  }
                  return (
                    <button
                      key={idx}
                      onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                      className={`w-full text-left rounded-xl border px-3.5 py-2.5 text-xs font-semibold cursor-pointer ${btnStyle}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {answered && (
                <p className="text-xs text-emerald-400 leading-relaxed pt-1">
                  <strong>Penjelasan:</strong> {q.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
