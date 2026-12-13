import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  FolderPlus,
  GraduationCap,
  Heart,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  futureApiFetch,
  type FutureCollectionBox,
  type FutureKnowledgeItem,
  type FutureOverviewResponse,
} from './future-types.ts';
import {
  FUTURE_COLLECTION_CATEGORIES,
  FUTURE_KNOWLEDGE_CATEGORIES,
  type FutureSkillTrack,
} from '../../lib/future-seed-data.ts';

interface Props {
  activeSection: 'knowledge' | 'skills' | 'collections';
  knowledge: FutureKnowledgeItem[];
  skillTracks: FutureSkillTrack[];
  overview: FutureOverviewResponse | null;
  customKnowledgeCategories: string[];
  customCollectionCategories: string[];
  userName: string;
  isAdmin: boolean;
  isAuthenticated: boolean;
  onRequireLogin: () => void;
  onRefresh: () => Promise<void>;
}

export const FutureKnowledgeSkillsAndCollections: React.FC<Props> = ({
  activeSection,
  knowledge,
  skillTracks,
  overview,
  customKnowledgeCategories,
  customCollectionCategories,
  userName,
  isAdmin,
  isAuthenticated,
  onRequireLogin,
  onRefresh,
}) => {
  const [notice, setNotice] = useState('');

  // === 6. KNOWLEDGE ===
  const allKnowCats = useMemo(
    () => Array.from(new Set([...FUTURE_KNOWLEDGE_CATEGORIES, ...customKnowledgeCategories])),
    [customKnowledgeCategories]
  );
  const [knowCat, setKnowCat] = useState('Semua');
  const [knowSearch, setKnowSearch] = useState('');
  const [knowTitle, setKnowTitle] = useState('');
  const [knowFormCat, setKnowFormCat] = useState('Motivasi sukses');
  const [knowSummary, setKnowSummary] = useState('');
  const [knowBody, setKnowBody] = useState('');
  const [knowMediaType, setKnowMediaType] = useState<'article' | 'image' | 'video' | 'audio'>('article');
  const [knowImageUrl, setKnowImageUrl] = useState('');
  const [knowMediaUrl, setKnowMediaUrl] = useState('');

  // === 11. SKILLS & CERTIFICATE ===
  const [selectedTrackSlug, setSelectedTrackSlug] = useState(skillTracks[0]?.slug || 'komputer');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizFeedback, setQuizFeedback] = useState('');

  // === 12. COLLECTIONS (UNLIMITED BOXES) ===
  const allColCats = useMemo(
    () => Array.from(new Set([...FUTURE_COLLECTION_CATEGORIES, ...customCollectionCategories])),
    [customCollectionCategories]
  );
  const [colSearch, setColSearch] = useState('');
  const [colCatFilter, setColCatFilter] = useState('Semua');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [selectedBoxId, setSelectedBoxId] = useState<number | null>(null);

  const [newBoxTitle, setNewBoxTitle] = useState('');
  const [newBoxCat, setNewBoxCat] = useState('Ide');
  const [newBoxDesc, setNewBoxDesc] = useState('');
  const [newBoxColor, setNewBoxColor] = useState('#1D4ED8');

  const [itemTitle, setItemTitle] = useState('');
  const [itemCat, setItemCat] = useState('Ide');
  const [itemContent, setItemContent] = useState('');
  const [itemImg, setItemImg] = useState('');
  const [itemDocUrl, setItemDocUrl] = useState('');
  const [itemDocName, setItemDocName] = useState('');

  const filteredKnowledge = useMemo(() => {
    const q = knowSearch.trim().toLowerCase();
    return knowledge.filter((k) => {
      if (knowCat !== 'Semua' && k.category !== knowCat) return false;
      if (!q) return true;
      return (
        k.title.toLowerCase().includes(q) ||
        k.summary.toLowerCase().includes(q) ||
        k.body.toLowerCase().includes(q)
      );
    });
  }, [knowledge, knowCat, knowSearch]);

  const publishKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setNotice('');
    try {
      await futureApiFetch('/knowledge', {
        method: 'POST',
        body: JSON.stringify({
          category: knowFormCat,
          title: knowTitle,
          summary: knowSummary,
          body: knowBody,
          mediaType: knowMediaType,
          imageUrl: knowImageUrl,
          mediaUrl: knowMediaUrl,
        }),
      });
      setKnowTitle('');
      setKnowSummary('');
      setKnowBody('');
      setKnowImageUrl('');
      setKnowMediaUrl('');
      setNotice('Materi pengetahuan baru berhasil diterbitkan.');
      await onRefresh();
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'Gagal menerbitkan materi.');
    }
  };

  const deleteKnowledge = async (id: number) => {
    if (!isAdmin) return;
    await futureApiFetch(`/knowledge/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  // --- SKILLS ---
  const activeTrack = skillTracks.find((t) => t.slug === selectedTrackSlug) || skillTracks[0];
  const activeSkillProgress = overview?.skills.find((s) => s.trackSlug === activeTrack?.slug);

  const toggleLesson = async (lessonId: string) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    if (!activeTrack) return;
    await futureApiFetch('/skills/lesson-toggle', {
      method: 'POST',
      body: JSON.stringify({ trackSlug: activeTrack.slug, lessonId }),
    });
    await onRefresh();
  };

  const submitQuiz = async () => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    if (!activeTrack) return;
    const res = await futureApiFetch<{ score: number; passed: boolean }>('/skills/submit-quiz', {
      method: 'POST',
      body: JSON.stringify({ trackSlug: activeTrack.slug, answers: quizAnswers }),
    });
    setQuizFeedback(
      res.passed
        ? `Selamat! Skor ujian Anda ${res.score}%. Sertifikat resmi PT GENVAR WORLD telah diterbitkan.`
        : `Skor Anda ${res.score}%. Minimum kelulusan adalah 70%, silakan pelajari ulang materi dan coba lagi.`
    );
    await onRefresh();
  };

  const downloadCertificateSvg = () => {
    if (!activeTrack || !activeSkillProgress?.certificateCode) return;
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="650" viewBox="0 0 1000 650">
  <rect width="1000" height="650" fill="#071224"/>
  <rect x="28" y="28" width="944" height="594" rx="20" fill="#0B1A33" stroke="#1D4ED8" stroke-width="6"/>
  <rect x="44" y="44" width="912" height="562" rx="14" fill="none" stroke="#10B981" stroke-width="2"/>
  <text x="500" y="110" text-anchor="middle" fill="#38BDF8" font-family="Arial, sans-serif" font-size="20" font-weight="bold">PT GENVAR WORLD — GENVAR FUTURE &amp; SUCCESS CENTER</text>
  <text x="500" y="175" text-anchor="middle" fill="#FFFFFF" font-family="Georgia, serif" font-size="44" font-weight="bold">SERTIFIKAT KOMPETENSI</text>
  <text x="500" y="245" text-anchor="middle" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="20">Diberikan secara resmi kepada:</text>
  <text x="500" y="310" text-anchor="middle" fill="#34D399" font-family="Georgia, serif" font-size="38" font-weight="bold">${(userName || 'Peserta GENVAR').replace(/[<>&]/g, '')}</text>
  <text x="500" y="370" text-anchor="middle" fill="#E2E8F0" font-family="Arial, sans-serif" font-size="20">Telah menyelesaikan program pembelajaran dan lulus evaluasi:</text>
  <text x="500" y="418" text-anchor="middle" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="28" font-weight="bold">${activeTrack.name.replace(/[<>&]/g, '')}</text>
  <text x="500" y="485" text-anchor="middle" fill="#94A3B8" font-family="monospace" font-size="18">Skor Evaluasi: ${activeSkillProgress.quizScore}% · Kode Verifikasi: ${activeSkillProgress.certificateCode}</text>
  <text x="500" y="555" text-anchor="middle" fill="#64748B" font-family="Arial, sans-serif" font-size="16">ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.</text>
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Sertifikat-${activeTrack.slug}-${activeSkillProgress.certificateCode}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- COLLECTIONS ---
  const boxes = overview?.boxes || [];
  const activeBox: FutureCollectionBox | null =
    boxes.find((b) => b.id === selectedBoxId) || boxes[0] || null;
  const boxItems = useMemo(() => {
    const q = colSearch.trim().toLowerCase();
    return (overview?.boxItems || []).filter((item) => {
      if (activeBox && item.boxId !== activeBox.id) return false;
      if (colCatFilter !== 'Semua' && item.category !== colCatFilter) return false;
      if (onlyFavorites && !item.isFavorite) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [overview?.boxItems, activeBox, colCatFilter, onlyFavorites, colSearch]);

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'image' | 'doc'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3_500_000) {
      setNotice('Ukuran berkas maksimal 3.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (kind === 'image') setItemImg(reader.result);
        else {
          setItemDocUrl(reader.result);
          setItemDocName(file.name);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const createBox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    if (!newBoxTitle.trim()) return;
    const res = await futureApiFetch<{ box: FutureCollectionBox }>('/collections/boxes', {
      method: 'POST',
      body: JSON.stringify({
        title: newBoxTitle,
        category: newBoxCat,
        description: newBoxDesc,
        color: newBoxColor,
      }),
    });
    setNewBoxTitle('');
    setNewBoxDesc('');
    setSelectedBoxId(res.box.id);
    setNotice('Kotak koleksi baru berhasil dibuat.');
    await onRefresh();
  };

  const deleteBox = async (id: number) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    await futureApiFetch(`/collections/boxes/${id}`, { method: 'DELETE' });
    setSelectedBoxId(null);
    await onRefresh();
  };

  const addItemToBox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    if (!activeBox || !itemTitle.trim()) return;
    await futureApiFetch('/collections/items', {
      method: 'POST',
      body: JSON.stringify({
        boxId: activeBox.id,
        title: itemTitle,
        category: itemCat,
        content: itemContent,
        imageUrl: itemImg,
        documentUrl: itemDocUrl,
        documentName: itemDocName,
      }),
    });
    setItemTitle('');
    setItemContent('');
    setItemImg('');
    setItemDocUrl('');
    setItemDocName('');
    setNotice('Isi koleksi berhasil ditambahkan.');
    await onRefresh();
  };

  const toggleItemFavorite = async (id: number, current: boolean) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    await futureApiFetch(`/collections/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isFavorite: !current }),
    });
    await onRefresh();
  };

  const deleteColItem = async (id: number) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    await futureApiFetch(`/collections/items/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="font-bold cursor-pointer">Tutup</button>
        </div>
      )}

      {/* 6. GENVAR KNOWLEDGE & INSPIRATION */}
      {activeSection === 'knowledge' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={knowSearch}
                onChange={(e) => setKnowSearch(e.target.value)}
                placeholder="Cari artikel motivasi, kisah pengusaha, ilmu bisnis, teknologi, pertanian..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-9 pr-3 py-2 text-xs text-white"
              />
            </div>
            <span className="text-xs text-slate-400">
              {filteredKnowledge.length} Materi Tersedia · 12 Kategori Resmi
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {['Semua', ...allKnowCats].map((c) => (
              <button
                key={c}
                onClick={() => setKnowCat(c)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                  knowCat === c
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#0B1A33] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {isAdmin && (
            <form
              onSubmit={publishKnowledge}
              className="rounded-2xl border border-blue-700/60 bg-[#0B1A33] p-5 space-y-3"
            >
              <h4 className="text-sm font-bold text-cyan-300">
                Panel Admin: Tambah Artikel / Gambar / Video / Audio Edukasi
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={knowFormCat}
                  onChange={(e) => setKnowFormCat(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  {allKnowCats.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={knowMediaType}
                  onChange={(e) => setKnowMediaType(e.target.value as typeof knowMediaType)}
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="article">Artikel Teks</option>
                  <option value="image">Galeri Gambar</option>
                  <option value="video">Video Pembelajaran</option>
                  <option value="audio">Audio / Podcast</option>
                </select>
                <input
                  value={knowTitle}
                  onChange={(e) => setKnowTitle(e.target.value)}
                  placeholder="Judul materi"
                  required
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  value={knowImageUrl}
                  onChange={(e) => setKnowImageUrl(e.target.value)}
                  placeholder="URL Gambar sampul (opsional)"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <input
                  value={knowMediaUrl}
                  onChange={(e) => setKnowMediaUrl(e.target.value)}
                  placeholder="URL Video / Audio (opsional)"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
              </div>
              <input
                value={knowSummary}
                onChange={(e) => setKnowSummary(e.target.value)}
                placeholder="Ringkasan singkat materi..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <textarea
                rows={3}
                value={knowBody}
                onChange={(e) => setKnowBody(e.target.value)}
                placeholder="Isi lengkap artikel atau panduan belajar..."
                required
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                + Terbitkan Materi Pengetahuan
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredKnowledge.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-emerald-400">{item.category}</span>
                    <span className="text-slate-400 uppercase">{item.mediaType}</span>
                  </div>
                  <h4 className="text-base font-bold text-white flex items-start gap-2">
                    <BookOpen className="w-4 h-4 text-blue-400 shrink-0 mt-1" />
                    <span>{item.title}</span>
                  </h4>
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-40 object-cover rounded-xl bg-slate-900"
                    />
                  )}
                  {item.mediaUrl && item.mediaType === 'video' && (
                    <video src={item.mediaUrl} controls className="w-full rounded-xl bg-black max-h-48" />
                  )}
                  {item.mediaUrl && item.mediaType === 'audio' && (
                    <audio src={item.mediaUrl} controls className="w-full" />
                  )}
                  {item.summary && <p className="text-xs text-blue-200 font-medium">{item.summary}</p>}
                  <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">{item.body}</p>
                </div>
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{item.authorName}</span>
                  {isAdmin && (
                    <button
                      onClick={() => deleteKnowledge(item.id)}
                      className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* 11. GENVAR SKILL DEVELOPMENT */}
      {activeSection === 'skills' && activeTrack && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-2">
              <GraduationCap className="w-4 h-4 text-emerald-400" />
              9 Jalur Pembelajaran Skill Masa Depan
            </h3>
            {skillTracks.map((t) => {
              const prog = overview?.skills.find((s) => s.trackSlug === t.slug);
              return (
                <button
                  key={t.slug}
                  onClick={() => {
                    setSelectedTrackSlug(t.slug);
                    setQuizFeedback('');
                  }}
                  className={`w-full text-left rounded-xl p-3 border cursor-pointer transition-colors ${
                    activeTrack.slug === t.slug
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-[#0B1A33] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{t.name}</span>
                    {prog?.passed && <Award className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {t.level} · {t.durationLabel}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-emerald-400">
                    {activeTrack.category} · {activeTrack.level}
                  </p>
                  <h3 className="text-xl font-bold text-white">{activeTrack.name}</h3>
                  <p className="text-xs text-slate-300 mt-1">{activeTrack.summary}</p>
                </div>
                {activeSkillProgress?.passed && activeSkillProgress.certificateCode && (
                  <button
                    onClick={downloadCertificateSvg}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    Unduh Sertifikat ({activeSkillProgress.certificateCode})
                  </button>
                )}
              </div>

              <div className="space-y-3 pt-2">
                {activeTrack.lessons.map((lesson, idx) => {
                  const done = activeSkillProgress?.completedLessonsJson.includes(lesson.id);
                  return (
                    <div
                      key={lesson.id}
                      className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-white">
                          Modul {idx + 1}: {lesson.title}
                        </h4>
                        <button
                          onClick={() => toggleLesson(lesson.id)}
                          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                            done
                              ? 'bg-emerald-600 text-white'
                              : 'border border-slate-700 text-slate-300 hover:border-blue-500'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {done ? 'Selesai' : 'Tandai Selesai'}
                        </button>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{lesson.content}</p>
                      <p className="text-[11px] text-blue-300">
                        <strong>Latihan Praktik:</strong> {lesson.exercise}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Panduan Video & Materi: {lesson.videoGuideNote} ({lesson.duration})
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <h4 className="text-base font-bold text-white">
                Ujian & Sertifikasi Resmi ({activeTrack.name})
              </h4>
              {quizFeedback && (
                <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 p-3 text-xs text-emerald-200">
                  {quizFeedback}
                </div>
              )}
              {activeTrack.quiz.map((q, qIdx) => (
                <div key={q.id} className="space-y-2">
                  <p className="text-xs font-semibold text-white">
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="space-y-1.5">
                    {q.options.map((opt, optIdx) => (
                      <label
                        key={opt}
                        className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#071224] px-3 py-2 text-xs text-slate-200 cursor-pointer hover:border-blue-500"
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={quizAnswers[q.id] === optIdx}
                          onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <button
                onClick={submitQuiz}
                className="rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                Kirim Jawaban Ujian & Klaim Sertifikat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 12. GENVAR FUTURE COLLECTION (UNLIMITED BOXES) */}
      {activeSection === 'collections' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4">
            <form
              onSubmit={createBox}
              className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3"
            >
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-blue-400" />
                Buat Kotak Koleksi Baru (Tanpa Batas)
              </h3>
              <input
                value={newBoxTitle}
                onChange={(e) => setNewBoxTitle(e.target.value)}
                placeholder="Nama kotak (mis. Blueprint Bisnis 2027)"
                required
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newBoxCat}
                  onChange={(e) => setNewBoxCat(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  {allColCats.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="color"
                  value={newBoxColor}
                  onChange={(e) => setNewBoxColor(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-700 bg-[#071224] px-1 cursor-pointer"
                  title="Warna Kotak"
                />
              </div>
              <input
                value={newBoxDesc}
                onChange={(e) => setNewBoxDesc(e.target.value)}
                placeholder="Deskripsi singkat kotak koleksi"
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 text-xs font-bold text-white cursor-pointer"
              >
                + Tambah Kotak Koleksi
              </button>
            </form>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
              <p className="text-xs font-bold text-slate-300">Kotak Koleksi Anda ({boxes.length})</p>
              {boxes.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada kotak koleksi. Buat kotak pertama Anda di atas.</p>
              ) : (
                boxes.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-2 cursor-pointer ${
                      activeBox?.id === b.id
                        ? 'border-blue-500 bg-blue-600/15'
                        : 'border-slate-800 bg-[#071224]'
                    }`}
                    onClick={() => setSelectedBoxId(b.id)}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-8 rounded-sm shrink-0"
                        style={{ backgroundColor: b.color }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{b.title}</p>
                        <p className="text-[10px] text-slate-400 truncate">{b.category}</p>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteBox(b.id);
                      }}
                      className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-8 space-y-4">
            {activeBox && (
              <form
                onSubmit={addItemToBox}
                className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-white">
                    Tambah Item ke Kotak: <span className="text-emerald-400">{activeBox.title}</span>
                  </h4>
                  <select
                    value={itemCat}
                    onChange={(e) => setItemCat(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1 text-xs text-white"
                  >
                    {allColCats.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <input
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  placeholder="Judul item (ide, dokumen, video, strategi, target...)"
                  required
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={2}
                  value={itemContent}
                  onChange={(e) => setItemContent(e.target.value)}
                  placeholder="Catatan isi koleksi atau tautan sumber..."
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-slate-200 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-blue-400" />
                    <span>{itemImg ? 'Gambar Siap' : 'Upload Gambar'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileUpload(e, 'image')}
                      className="hidden"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-slate-200 cursor-pointer">
                    <FileText className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{itemDocName || 'Upload Dokumen (PDF/TXT/CSV)'}</span>
                    <input
                      type="file"
                      accept=".pdf,.txt,.csv,.md,application/pdf,text/plain"
                      onChange={(e) => handleFileUpload(e, 'doc')}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="submit"
                    className="ml-auto rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 inline mr-1" /> Simpan Item
                  </button>
                </div>
              </form>
            )}

            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-wrap items-center gap-2">
              <input
                value={colSearch}
                onChange={(e) => setColSearch(e.target.value)}
                placeholder="Cari item koleksi..."
                className="flex-1 min-w-[180px] rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white"
              />
              <select
                value={colCatFilter}
                onChange={(e) => setColCatFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="Semua">Semua Kategori</option>
                {allColCats.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <button
                onClick={() => setOnlyFavorites((v) => !v)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                  onlyFavorites ? 'bg-rose-600 border-rose-500 text-white' : 'border-slate-700 text-slate-300'
                }`}
              >
                Favorit Saja
              </button>
            </div>

            {boxItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B1A33] p-8 text-center text-xs text-slate-400">
                Belum ada item di kotak koleksi ini.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {boxItems.map((it) => (
                  <div key={it.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden flex flex-col justify-between">
                    {it.imageUrl && (
                      <img src={it.imageUrl} alt={it.title} referrerPolicy="no-referrer" className="w-full h-36 object-cover" />
                    )}
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-blue-400">{it.category}</span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => toggleItemFavorite(it.id, it.isFavorite)}
                            className={`cursor-pointer ${it.isFavorite ? 'text-rose-400' : 'text-slate-500 hover:text-rose-400'}`}
                          >
                            <Heart className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteColItem(it.id)}
                            className="text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <h5 className="text-sm font-bold text-white">{it.title}</h5>
                      {it.content && <p className="text-xs text-slate-300 whitespace-pre-line">{it.content}</p>}
                      {it.documentUrl && (
                        <a
                          href={it.documentUrl}
                          download={it.documentName || `${it.title}.pdf`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:underline pt-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Unduh Dokumen: {it.documentName || 'Lampiran'}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
