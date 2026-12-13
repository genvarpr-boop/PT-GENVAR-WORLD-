import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Archive,
  Eye,
  Upload,
} from 'lucide-react';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { NewsArticleItem } from '../types/ecosystem.ts';

const NEWS_CATEGORIES = [
  'Semua',
  'Berita Nasional',
  'Berita Internasional',
  'Politik dan Pemerintahan',
  'Ekonomi dan Bisnis',
  'Teknologi',
  'Pendidikan',
  'Olahraga',
  'Hiburan',
  'Film dan Musik',
  'Budaya Nusantara',
  'Pariwisata',
  'Lingkungan',
  'Investigasi',
  'Berita Daerah',
];

interface CommentItem {
  id: number;
  authorName: string;
  content: string;
  moderationStatus: string;
  createdAt: string;
}

export const NewsPortal: React.FC = () => {
  const { firebaseUser, authFetch, signInWithGoogle } = useAuth();
  const [articles, setArticles] = useState<NewsArticleItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState<'published' | 'all'>('published');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeArticle, setActiveArticle] = useState<NewsArticleItem | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentText, setCommentText] = useState('');
  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [seoConfig, setSeoConfig] = useState({
    gscVerification: 'google-site-verification=GJTV-OFFICIAL-PORTAL',
    gaMeasurementId: 'G-GJTVNEWS01',
  });

  // Editor form state
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState('Berita Nasional');
  const [body, setBody] = useState('');
  const [journalistName, setJournalistName] = useState('');
  const [sourceInfo, setSourceInfo] = useState('');
  const [tags, setTags] = useState('');
  const [mediaImageUrl, setMediaImageUrl] = useState('');
  const [mediaVideoUrl, setMediaVideoUrl] = useState('');
  const [status, setStatus] = useState<'draft' | 'scheduled' | 'published' | 'archived'>('published');
  const [factChecked, setFactChecked] = useState(true);
  const [scheduledFor, setScheduledFor] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadArticles = async () => {
    const res = await authFetch(
      `/api/news?status=${statusFilter}&category=${encodeURIComponent(selectedCategory)}`
    );
    if (res.ok) {
      const data = await res.json();
      setArticles(data.articles || []);
    }
  };

  useEffect(() => {
    loadArticles();
  }, [selectedCategory, statusFilter]);

  const loadComments = async (articleId: number) => {
    const res = await fetch(`/api/news/${articleId}/comments`);
    if (res.ok) {
      const data = await res.json();
      setComments(data.comments || []);
    }
  };

  const handleOpenArticle = (article: NewsArticleItem) => {
    setActiveArticle(article);
    loadComments(article.id);
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setMediaImageUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      setFeedback('Silakan masuk dengan Google Sign-In untuk menerbitkan atau menyunting berita.');
      return;
    }
    const payload = {
      title,
      subtitle,
      category,
      body,
      journalistName,
      sourceInfo,
      tags,
      mediaImageUrl,
      mediaVideoUrl,
      status,
      factChecked,
      scheduledFor,
    };
    const url = editingId ? `/api/news/${editingId}` : '/api/news';
    const method = editingId ? 'PUT' : 'POST';
    const res = await authFetch(url, { method, body: JSON.stringify(payload) });
    if (res.ok) {
      setFeedback('Berita redaksi GJTV berhasil disimpan.');
      setShowEditor(false);
      setEditingId(null);
      setTitle('');
      setSubtitle('');
      setBody('');
      setSourceInfo('');
      setTags('');
      setMediaImageUrl('');
      setMediaVideoUrl('');
      await loadArticles();
    } else {
      const err = await res.json();
      setFeedback(err.error || 'Gagal menyimpan berita.');
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeArticle || !commentAuthor.trim() || !commentText.trim()) return;
    const res = await fetch(`/api/news/${activeArticle.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorName: commentAuthor, content: commentText }),
    });
    if (res.ok) {
      setCommentText('');
      loadComments(activeArticle.id);
    }
  };

  const moderateComment = async (commentId: number, moderationStatus: string) => {
    if (!firebaseUser || !activeArticle) return;
    await authFetch(`/api/news/comments/${commentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ moderationStatus }),
    });
    loadComments(activeArticle.id);
  };

  const filteredArticles = articles.filter((a) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      a.title.toLowerCase().includes(q) ||
      a.body.toLowerCase().includes(q) ||
      a.journalistName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="GJTV NEWS — PORTAL BERITA REDAKSI"
        subtitle="Portal berita nasional & internasional independen PT GENVAR WORLD dengan verifikasi fakta, identitas wartawan, dan XML News Sitemap."
        stepsId={[
          'Pilih salah satu dari 14 kategori berita di bilah filter.',
          'Klik + Buat Berita Baru untuk membuka editor redaksi (wajib mencantumkan nama wartawan & sumber informasi).',
          'Atur status Draft, Preview, Jadwalkan Publikasi, Publish, atau Arsip.',
          'Akses /sitemap.xml dan /news-sitemap.xml untuk integrasi Google Search Console.',
        ]}
        stepsEn={[
          'Filter journalism across 14 dedicated national, international, and regional news desks.',
          'Click + Buat Berita Baru to open the newsroom editor with required journalist & source verification.',
          'Manage Draft, Preview, Schedule, Publish, Revisions, and Moderated Comments.',
          'Connect /sitemap.xml and /news-sitemap.xml directly with Google Search Console.',
        ]}
        onCreateClick={() => {
          setEditingId(null);
          setShowEditor((v) => !v);
        }}
        createLabel="Buat Berita Baru"
      />

      {feedback && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {/* Editorial Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari berita, topik, atau nama wartawan..."
            className="w-full rounded-xl border border-slate-800 bg-[#0B1A33] pl-9 pr-4 py-2 text-xs text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setStatusFilter('published')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              statusFilter === 'published'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-900 text-slate-300 border border-slate-800'
            }`}
          >
            Terbit
          </button>
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-900 text-slate-300 border border-slate-800'
            }`}
          >
            Semua (Draft & Arsip)
          </button>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-emerald-400 border border-slate-800 hover:bg-slate-800"
          >
            sitemap.xml
          </a>
          <a
            href="/news-sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-blue-300 border border-slate-800 hover:bg-slate-800"
          >
            news-sitemap.xml
          </a>
        </div>
      </div>

      {/* 14 Categories Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        {NEWS_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategory === cat
                ? 'bg-blue-600 text-white'
                : 'bg-[#0B1A33] text-slate-300 border border-slate-800 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Professional News Editor */}
      {showEditor && (
        <form
          onSubmit={handleSaveArticle}
          className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold font-display text-white">
              {editingId ? 'Revisi Artikel Redaksi GJTV' : 'Editor Berita Profesional GJTV'}
            </h3>
            {!firebaseUser && (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                Login Redaksi (Google)
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Judul Berita</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="Judul berita orisinal redaksi GJTV"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Subjudul / Deck</label>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Ringkasan utama berita"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                {NEWS_CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Nama Wartawan / Penulis</label>
              <input
                value={journalistName}
                onChange={(e) => setJournalistName(e.target.value)}
                required
                placeholder="Nama lengkap jurnalis GJTV"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Sumber Informasi & Verifikasi</label>
              <input
                value={sourceInfo}
                onChange={(e) => setSourceInfo(e.target.value)}
                required
                placeholder="Sumber primer / wawancara lapangan / rilis resmi"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Tag (pisahkan dengan koma)</label>
              <input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="Nasional, Ekonomi, GJTV"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Isi Berita Lengkap</label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              rows={6}
              placeholder="Tulis laporan jurnalistik orisinal redaksi GJTV..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Upload Foto Berita</label>
              <label className="flex items-center gap-2 rounded-lg border border-dashed border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 cursor-pointer hover:border-blue-500">
                <Upload className="w-4 h-4 text-blue-400" />
                <span>{mediaImageUrl ? 'Foto terlampir' : 'Pilih berkas gambar...'}</span>
                <input type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
              </label>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">URL Video Berita (MP4/Stream)</label>
              <input
                value={mediaVideoUrl}
                onChange={(e) => setMediaVideoUrl(e.target.value)}
                placeholder="https://... (opsional)"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Status & Jadwal Publikasi</label>
              <div className="flex gap-2">
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as 'draft' | 'scheduled' | 'published' | 'archived')
                  }
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white"
                >
                  <option value="published">Publish</option>
                  <option value="draft">Draft</option>
                  <option value="scheduled">Jadwalkan</option>
                  <option value="archived">Arsip</option>
                </select>
                {status === 'scheduled' && (
                  <input
                    type="datetime-local"
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-white"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="inline-flex items-center gap-2 text-xs text-emerald-300 cursor-pointer">
              <input
                type="checkbox"
                checked={factChecked}
                onChange={(e) => setFactChecked(e.target.checked)}
              />
              <ShieldCheck className="w-4 h-4" />
              Verifikasi Fakta & Kode Etik Redaksi GJTV Terpenuhi
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" /> Preview
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Simpan Artikel
              </button>
            </div>
          </div>

          {showPreview && (
            <div className="mt-4 rounded-xl border border-slate-700 bg-[#071224] p-5 space-y-2">
              <p className="text-xs text-blue-400 font-semibold">{category}</p>
              <h4 className="text-xl font-bold font-display text-white">{title || 'Pratinjau Judul'}</h4>
              <p className="text-sm text-slate-300">{subtitle}</p>
              <p className="text-xs text-slate-400">
                Wartawan: {journalistName || '-'} · Sumber: {sourceInfo || '-'}
              </p>
              <div className="text-sm text-slate-200 whitespace-pre-line pt-2">{body}</div>
            </div>
          )}
        </form>
      )}

      {/* Main Broadsheet Grid + Article Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          {filteredArticles.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-8 text-center text-xs text-slate-400">
              Belum ada artikel berita pada filter ini. Klik &ldquo;Buat Berita Baru&rdquo; untuk menerbitkan laporan.
            </div>
          ) : (
            filteredArticles.map((art, index) => (
              <article
                key={art.id}
                className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden hover:border-blue-500/50 transition-colors"
              >
                {index === 0 && (
                  <div className="relative h-48 bg-slate-900">
                    <img
                      src={art.mediaImageUrl || '/src/assets/images/gjtv_news_anchor_1794926041313.jpg'}
                      alt={art.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1A33] via-transparent to-transparent" />
                  </div>
                )}
                <div className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="text-blue-400 font-semibold">{art.category}</span>
                    <span>·</span>
                    <span>{art.journalistName}</span>
                    <span>·</span>
                    <span className="font-mono-tabular">
                      {new Date(art.publishedAt).toLocaleDateString('id-ID')}
                    </span>
                    {art.factChecked && (
                      <>
                        <span>·</span>
                        <span className="text-emerald-400 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Terverifikasi
                        </span>
                      </>
                    )}
                    {art.status !== 'published' && (
                      <>
                        <span>·</span>
                        <span className="text-amber-400 uppercase">{art.status}</span>
                      </>
                    )}
                  </div>

                  <button
                    onClick={() => handleOpenArticle(art)}
                    className="text-left block cursor-pointer"
                  >
                    <h3 className="text-lg font-bold font-display text-white hover:text-blue-300 transition-colors">
                      {art.title}
                    </h3>
                  </button>
                  <p className="text-xs text-slate-300 line-clamp-2">{art.subtitle || art.body}</p>

                  <div className="flex items-center justify-between pt-2 text-xs">
                    <button
                      onClick={() => handleOpenArticle(art)}
                      className="text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
                    >
                      Baca Selengkapnya →
                    </button>
                    <div className="flex items-center gap-3 text-slate-400">
                      <span>Revisi #{art.revisionCount}</span>
                      <button
                        onClick={() => {
                          setEditingId(art.id);
                          setTitle(art.title);
                          setSubtitle(art.subtitle);
                          setCategory(art.category);
                          setBody(art.body);
                          setJournalistName(art.journalistName);
                          setSourceInfo(art.sourceInfo);
                          setTags(art.tags);
                          setStatus(art.status);
                          setFactChecked(art.factChecked);
                          setShowEditor(true);
                        }}
                        className="hover:text-white cursor-pointer"
                      >
                        Revisi
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>

        {/* Reader & Search Console / Analytics Panel */}
        <div className="lg:col-span-5 space-y-4">
          {activeArticle ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="text-xs text-slate-400 flex items-center justify-between">
                <span className="text-blue-400 font-semibold">{activeArticle.category}</span>
                <span>Revisi #{activeArticle.revisionCount}</span>
              </div>
              <h3 className="text-xl font-bold font-display text-white">
                {activeArticle.title}
              </h3>
              <p className="text-xs text-slate-300 italic">{activeArticle.subtitle}</p>
              <div className="rounded-xl bg-[#071224] border border-slate-800 p-3 text-xs text-slate-300 space-y-1">
                <p>
                  <strong>Wartawan:</strong> {activeArticle.journalistName}
                </p>
                <p>
                  <strong>Sumber:</strong> {activeArticle.sourceInfo}
                </p>
                {activeArticle.tags && (
                  <p>
                    <strong>Tag:</strong> {activeArticle.tags}
                  </p>
                )}
              </div>
              {activeArticle.mediaVideoUrl && (
                <video
                  src={activeArticle.mediaVideoUrl}
                  controls
                  className="w-full rounded-xl bg-black"
                />
              )}
              <div className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">
                {activeArticle.body}
              </div>

              {/* Moderated Comments */}
              <div className="pt-4 border-t border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-blue-400" />
                  Komentar Pembaca (Dimoderasi Redaksi)
                </h4>
                <form onSubmit={handleSubmitComment} className="space-y-2">
                  <input
                    value={commentAuthor}
                    onChange={(e) => setCommentAuthor(e.target.value)}
                    placeholder="Nama Anda"
                    required
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                  <div className="flex gap-2">
                    <input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Tulis komentar konstruktif..."
                      required
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Kirim
                    </button>
                  </div>
                </form>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-slate-800 bg-[#071224] p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="font-semibold text-white">{c.authorName}</span>
                        <span
                          className={
                            c.moderationStatus === 'approved'
                              ? 'text-emerald-400'
                              : c.moderationStatus === 'rejected'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                          }
                        >
                          {c.moderationStatus}
                        </span>
                      </div>
                      <p className="text-slate-300">{c.content}</p>
                      {firebaseUser && (
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => moderateComment(c.id, 'approved')}
                            className="text-[11px] text-emerald-400 hover:underline cursor-pointer"
                          >
                            Setujui
                          </button>
                          <button
                            onClick={() => moderateComment(c.id, 'rejected')}
                            className="text-[11px] text-rose-400 hover:underline cursor-pointer"
                          >
                            Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <FileText className="w-4 h-4 text-blue-400" />
                Integrasi Google Search Console & Analytics
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Portal GJTV NEWS menyediakan feed XML Sitemap dan Google News Sitemap otomatis dari database artikel yang berstatus <strong>Terbit</strong>.
              </p>
              <div className="space-y-2 text-xs">
                <div>
                  <label className="text-slate-400 block mb-1">Google Search Console Meta Tag</label>
                  <input
                    value={seoConfig.gscVerification}
                    onChange={(e) =>
                      setSeoConfig((p) => ({ ...p, gscVerification: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono-tabular text-xs text-slate-200"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Google Analytics 4 ID</label>
                  <input
                    value={seoConfig.gaMeasurementId}
                    onChange={(e) =>
                      setSeoConfig((p) => ({ ...p, gaMeasurementId: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono-tabular text-xs text-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                  <p className="text-slate-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-blue-400" /> Artikel Terbit
                  </p>
                  <p className="text-lg font-bold font-mono-tabular text-white mt-1">
                    {articles.filter((a) => a.status === 'published').length}
                  </p>
                </div>
                <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                  <p className="text-slate-400 flex items-center gap-1">
                    <Archive className="w-3.5 h-3.5 text-emerald-400" /> Total Arsip
                  </p>
                  <p className="text-lg font-bold font-mono-tabular text-white mt-1">
                    {articles.length}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
