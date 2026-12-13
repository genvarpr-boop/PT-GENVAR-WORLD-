import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Brush,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Video,
} from 'lucide-react';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type { GfwSupportCreatorItem, ModuleId } from '../../types/ecosystem.ts';

interface GfwMediaAndCreatorStudioProps {
  isDark: boolean;
  lang: 'id' | 'en';
  isAuthenticated: boolean;
  aiConfigured: boolean;
  studioBannerUrl: string;
  creatorWorks: GfwSupportCreatorItem[];
  onRefreshBootstrap: () => void;
  onNavigateEcosystem: (mod: ModuleId) => void;
  onNotify: (msg: string) => void;
}

const TEMPLATES = [
  { key: 'poster', labelId: 'Poster Keuangan', labelEn: 'Financial Poster', accent: '#1D4ED8', bg: '#07142B' },
  { key: 'banner', labelId: 'Banner Bisnis Korporasi', labelEn: 'Corporate Banner', accent: '#10B981', bg: '#051E1D' },
  { key: 'logo', labelId: 'Logo Identitas Usaha', labelEn: 'Business Identity Logo', accent: '#3B82F6', bg: '#0A1936' },
  { key: 'infographic', labelId: 'Infografis Keuangan', labelEn: 'Financial Infographic', accent: '#059669', bg: '#0B1A33' },
  { key: 'chart', labelId: 'Kartu Grafik Finansial', labelEn: 'Financial Chart Card', accent: '#2563EB', bg: '#061228' },
  { key: 'template', labelId: 'Template Laporan Bisnis', labelEn: 'Business Report Cover', accent: '#10B981', bg: '#08182E' },
] as const;

export const GfwMediaAndCreatorStudio: React.FC<GfwMediaAndCreatorStudioProps> = ({
  isDark,
  lang,
  isAuthenticated,
  aiConfigured,
  studioBannerUrl,
  creatorWorks,
  onRefreshBootstrap,
  onNavigateEcosystem,
  onNotify,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [templateKey, setTemplateKey] = useState<string>('poster');
  const [headline, setHeadline] = useState('LAPORAN PERTUMBUHAN FINANSIAL 2026');
  const [subline, setSubline] = useState('GENVAR FINANCE WORLD · PT GENVAR WORLD');
  const [metricValue, setMetricValue] = useState('Rp 1.250.000.000');
  const [subtitleOverlay, setSubtitleOverlay] = useState('Transparansi Arus Kas & Tata Kelola Bisnis');
  const [barsCsv, setBarsCsv] = useState('35,52,48,68,82,94');

  // Video & AI Creative Brief Generator
  const [videoKind, setVideoKind] = useState('Video Edukasi Keuangan');
  const [videoTopic, setVideoTopic] = useState('Strategi Diversifikasi Portofolio & Arus Kas UMKM');
  const [aiScript, setAiScript] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  // Creator Article / Report Publisher
  const [workCategory, setWorkCategory] = useState('Artikel Keuangan');
  const [workTitle, setWorkTitle] = useState('');
  const [workBody, setWorkBody] = useState('');
  const [savingWork, setSavingWork] = useState(false);

  // Render live Canvas artwork whenever design inputs change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tpl = TEMPLATES.find((t) => t.key === templateKey) || TEMPLATES[0];
    const W = canvas.width;
    const H = canvas.height;

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, tpl.bg);
    bgGrad.addColorStop(1, '#0F2952');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Accent bar
    ctx.fillStyle = tpl.accent;
    ctx.fillRect(42, 42, 10, H - 84);

    // Brand badge text
    ctx.fillStyle = '#34D399';
    ctx.font = 'bold 16px Inter, system-ui, sans-serif';
    ctx.fillText(subline.toUpperCase().slice(0, 56), 72, 72);

    // Headline
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px Inter, system-ui, sans-serif';
    ctx.fillText(headline.slice(0, 38), 72, 126);

    // Metric highlight box
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = tpl.accent;
    ctx.lineWidth = 2;
    ctx.fillRect(72, 155, 420, 96);
    ctx.strokeRect(72, 155, 420, 96);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 14px Inter, system-ui, sans-serif';
    ctx.fillText(templateKey === 'logo' ? 'IDENTITAS MEREK RESMI' : 'INDIKATOR UTAMA / METRIK', 92, 186);

    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(metricValue.slice(0, 26), 92, 228);

    // Dynamic bar chart on right side
    const vals = barsCsv
      .split(',')
      .map((s) => Math.max(5, Math.min(100, Number(s.trim()) || 10)))
      .slice(0, 8);
    if (vals.length > 0) {
      const startX = 540;
      const baseY = 310;
      const barW = Math.min(34, Math.floor(320 / vals.length) - 10);
      vals.forEach((v, idx) => {
        const bh = Math.round((v / 100) * 140);
        ctx.fillStyle = idx % 2 === 0 ? '#2563EB' : '#10B981';
        ctx.fillRect(startX + idx * (barW + 12), baseY - bh, barW, bh);
      });
    }

    // Subtitle / Caption footer
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '500 17px Inter, system-ui, sans-serif';
    ctx.fillText(subtitleOverlay.slice(0, 72), 72, 345);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '400 12px Inter, system-ui, sans-serif';
    ctx.fillText('Generated in GENVAR FINANCIAL MEDIA STUDIO · PT GENVAR WORLD', 72, 392);
  }, [templateKey, headline, subline, metricValue, subtitleOverlay, barsCsv]);

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `gfw-studio-${templateKey}-${Date.now()}.png`;
    a.click();
    onNotify(lang === 'id' ? 'Desain finansial resolusi tinggi berhasil diunduh (PNG).' : 'High-res financial design downloaded (PNG).');
  };

  const handleGenerateVideoBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onNotify(lang === 'id' ? 'Harap login untuk memakai AI Media Studio.' : 'Please sign in to use AI Media Studio.');
      return;
    }
    setAiBusy(true);
    try {
      const res = await megaApiFetch<{ text: string }>('/api/finance-world/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'media_studio',
          lang,
          prompt: `Buat rancangan lengkap ${videoKind} dengan topik "${videoTopic}". Sertakan: 1) Durasi & struktur scene storyboard (untuk Video Timeline / Animasi 3D), 2) Naskah Voice-Over/Subtitle profesional, 3) Saran grafik/infografis pendukung yang patuh regulasi keuangan.`,
        }),
      });
      setAiScript(res.text || '');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membuat naskah studio AI.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveCreatorWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onNotify(lang === 'id' ? 'Harap login untuk menyimpan karya kreator.' : 'Please sign in to save creator works.');
      return;
    }
    if (!workTitle.trim()) return;
    setSavingWork(true);
    try {
      await megaApiFetch('/api/finance-world/support-creator', {
        method: 'POST',
        body: JSON.stringify({
          itemKind: 'creator_work',
          category: workCategory,
          title: workTitle.trim(),
          body: workBody.trim(),
          metaJson: { templateKey, metricValue, barsCsv },
        }),
      });
      setWorkTitle('');
      setWorkBody('');
      onNotify(lang === 'id' ? 'Karya Keuangan berhasil disimpan ke portofolio Anda.' : 'Financial creator work saved.');
      onRefreshBootstrap();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan karya.');
    } finally {
      setSavingWork(false);
    }
  };

  const handleDeleteWork = async (id: number) => {
    try {
      await megaApiFetch(`/api/finance-world/support-creator/${id}`, { method: 'DELETE' });
      onRefreshBootstrap();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus karya.');
    }
  };

  const cardClass = isDark
    ? 'border-slate-800 bg-[#0B1A33] text-slate-100'
    : 'border-slate-200 bg-white text-slate-900 shadow-sm';
  const inputClass = isDark
    ? 'border-slate-700 bg-slate-950 text-white'
    : 'border-slate-300 bg-slate-50 text-slate-900';

  return (
    <div className="space-y-6">
      {/* Banner & Ecosystem Studio Suite Bridges */}
      <div className={`rounded-2xl border overflow-hidden ${cardClass}`}>
        <div className="relative h-44 sm:h-52">
          <img
            src={studioBannerUrl}
            alt="GENVAR Financial Media Studio"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#061024]/95 via-[#061024]/75 to-transparent p-6 flex flex-col justify-center">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
              GENVAR FINANCIAL MEDIA STUDIO & CREATOR
            </p>
            <h2 className="text-2xl font-extrabold text-white mt-1">
              {lang === 'id'
                ? 'Studio Desain Gambar, Video Ekonomi, Editing & Konten Kreator Keuangan'
                : 'Financial Image Design, Economic Video Storyboard, Editing & Creator Studio'}
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              {lang === 'id'
                ? 'Buat poster keuangan, banner bisnis, logo, infografis, grafik PNG resolusi tinggi, naskah video berita ekonomi AI, serta buka workspace lengkap GJ Studio, Movie Editor, Animation Studio & BG Remover.'
                : 'Design high-res financial posters, corporate banners, logos, infographics, charts, AI video scripts, and launch full GJ Studio, Movie, Animation & BG Remover workspaces.'}
            </p>
          </div>
        </div>

        {/* Direct Deep Links to GENVAR Studio Suite */}
        <div className="p-4 flex flex-wrap gap-2 border-t border-slate-700/30">
          {[
            { mod: 'design_center' as ModuleId, label: 'GJ Studio — Photo & Print Editor', icon: Brush },
            { mod: 'movie' as ModuleId, label: 'Video Timeline & Movie Studio', icon: Film },
            { mod: 'animation' as ModuleId, label: 'Animasi 3D & Motion Studio', icon: Sparkles },
            { mod: 'bg_remover' as ModuleId, label: 'Background Remover Studio', icon: Layers },
            { mod: 'creator' as ModuleId, label: 'Creator & Portofolio Hub', icon: ExternalLink },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.mod}
                type="button"
                onClick={() => onNavigateEcosystem(tool.mod)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600/90 hover:bg-blue-500 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer transition"
              >
                <Icon className="w-3.5 h-3.5" />
                {tool.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Canvas Designer for Image, Poster, Banner, Logo, Infographic, Chart */}
      <div className={`rounded-2xl border p-5 space-y-4 ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-emerald-500" />
            <h3 className="text-base font-extrabold">
              {lang === 'id' ? 'Generator Desain Grafis & Infografis Keuangan (PNG Resolusi Tinggi)' : 'High-Res Financial Graphic & Infographic Designer'}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {lang === 'id' ? 'Unduh PNG (960x420)' : 'Download PNG (960x420)'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTemplateKey(t.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                templateKey === t.key
                  ? 'bg-blue-600 text-white'
                  : isDark
                  ? 'bg-slate-900 text-slate-300 border border-slate-700'
                  : 'bg-slate-100 text-slate-700 border border-slate-300'
              }`}
            >
              {lang === 'id' ? t.labelId : t.labelEn}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-3 text-xs">
            <div>
              <label className="font-semibold block mb-1">Sub-Label / Brand</label>
              <input
                value={subline}
                onChange={(e) => setSubline(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Judul Utama Poster / Banner / Logo</label>
              <input
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Angka / Indikator Utama</label>
              <input
                value={metricValue}
                onChange={(e) => setMetricValue(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 font-mono ${inputClass}`}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Data Grafik Batang (pisahkan koma 0–100)</label>
              <input
                value={barsCsv}
                onChange={(e) => setBarsCsv(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 font-mono ${inputClass}`}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Teks & Subtitle Tambahan</label>
              <input
                value={subtitleOverlay}
                onChange={(e) => setSubtitleOverlay(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
              />
            </div>
          </div>

          <div className="lg:col-span-7">
            <canvas
              ref={canvasRef}
              width={960}
              height={420}
              className="w-full rounded-2xl border border-slate-700/60 shadow-lg"
            />
          </div>
        </div>
      </div>

      {/* Video & Presentation AI Generator + Creator Portfolio Publisher */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={`rounded-2xl border p-5 space-y-4 ${cardClass}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Video className="w-5 h-5 text-blue-500" />
              <h3 className="text-base font-extrabold">
                {lang === 'id' ? 'AI Video & Presentasi Investasi Studio' : 'AI Video & Investment Presentation Studio'}
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-emerald-500">
              {aiConfigured ? 'Gemini Server Active' : 'Butuh GEMINI_API_KEY'}
            </span>
          </div>

          <form onSubmit={handleGenerateVideoBrief} className="space-y-3 text-xs">
            <select
              value={videoKind}
              onChange={(e) => setVideoKind(e.target.value)}
              className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
            >
              <option>Video Berita Ekonomi</option>
              <option>Video Edukasi Keuangan</option>
              <option>Video Promosi Bisnis</option>
              <option>Presentasi Investasi</option>
              <option>Storyboard Animasi 3D Keuangan</option>
            </select>
            <input
              value={videoTopic}
              onChange={(e) => setVideoTopic(e.target.value)}
              placeholder="Topik video / naskah subtitle / konsep audio..."
              className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
            />
            <button
              type="submit"
              disabled={aiBusy}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 font-bold cursor-pointer disabled:opacity-60"
            >
              <Bot className="w-4 h-4" />
              {aiBusy ? 'Menyusun Naskah & Storyboard...' : 'Buat Naskah Video & Subtitle AI'}
            </button>
          </form>

          {aiScript && (
            <div className={`rounded-xl border p-3.5 text-xs whitespace-pre-wrap max-h-72 overflow-y-auto ${inputClass}`}>
              {aiScript}
            </div>
          )}
        </div>

        <div className={`rounded-2xl border p-5 space-y-4 ${cardClass}`}>
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-emerald-500" />
            <h3 className="text-base font-extrabold">
              {lang === 'id' ? 'GENVAR Financial Creator & Portofolio' : 'GENVAR Financial Creator & Portfolio'}
            </h3>
          </div>
          <form onSubmit={handleSaveCreatorWork} className="space-y-3 text-xs">
            <select
              value={workCategory}
              onChange={(e) => setWorkCategory(e.target.value)}
              className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
            >
              <option>Artikel Keuangan</option>
              <option>Video Edukasi</option>
              <option>Desain Bisnis & Presentasi</option>
              <option>Laporan Keuangan</option>
              <option>Grafik Data Keuangan</option>
            </select>
            <input
              value={workTitle}
              onChange={(e) => setWorkTitle(e.target.value)}
              placeholder="Judul karya / artikel / laporan finansial..."
              required
              className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
            />
            <textarea
              rows={3}
              value={workBody}
              onChange={(e) => setWorkBody(e.target.value)}
              placeholder="Isi analisis, ringkasan laporan, atau tautan presentasi..."
              className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
            />
            <button
              type="submit"
              disabled={savingWork}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 font-bold cursor-pointer"
            >
              {savingWork ? 'Menyimpan...' : 'Simpan ke Portofolio Kreator'}
            </button>
          </form>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {creatorWorks.length === 0 ? (
              <p className="text-xs opacity-65">Belum ada karya tersimpan.</p>
            ) : (
              creatorWorks.map((w) => (
                <div
                  key={w.id}
                  className={`rounded-xl border p-3 flex items-start justify-between gap-3 text-xs ${inputClass}`}
                >
                  <div>
                    <p className="text-[11px] font-bold text-emerald-500">{w.category}</p>
                    <p className="font-bold mt-0.5">{w.title}</p>
                    {w.body && <p className="opacity-75 mt-1 line-clamp-2">{w.body}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteWork(w.id)}
                    className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                    title="Hapus"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
