import React, { useState } from 'react';
import {
  Layout,
  Monitor,
  Smartphone,
  ArrowUp,
  ArrowDown,
  Plus,
  Download,
  Save,
  Globe,
  Trash2,
} from 'lucide-react';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import { useAuth } from '../context/AuthContext.tsx';

interface WebSection {
  id: string;
  type: 'hero' | 'services' | 'gallery' | 'contact';
  title: string;
  body: string;
}

export const WebsiteBuilder: React.FC = () => {
  const { firebaseUser, authFetch } = useAuth();
  const [siteName, setSiteName] = useState('Portal Resmi GENVAR Digital');
  const [domainName, setDomainName] = useState('gjtv.genvarworld.id');
  const [accentColor, setAccentColor] = useState('#2563EB');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [sections, setSections] = useState<WebSection[]>([
    {
      id: 's1',
      type: 'hero',
      title: 'PT GENVAR WORLD — Solusi Media & Teknologi',
      body: 'Menghadirkan layanan penyiaran digital, produksi film, serta pengembangan aplikasi modern untuk pasar internasional.',
    },
    {
      id: 's2',
      type: 'services',
      title: 'Layanan Unggulan Kami',
      body: 'Produksi Film HD, Portal Redaksi Berita, Animasi Orisinal 2D/3D, dan Pemetaan Geospasial.',
    },
    {
      id: 's3',
      type: 'contact',
      title: 'Hubungi Tim Redaksi & Bisnis',
      body: 'Kantor Pusat Jakarta · Email resmi bisnis dan kemitraan tersedia melalui formulir kontak.',
    },
  ]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const moveSection = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setSections(copy);
  };

  const addSection = (type: WebSection['type']) => {
    setSections((prev) => [
      ...prev,
      {
        id: `s-${Date.now()}`,
        type,
        title: `Bagian ${type.toUpperCase()} Baru`,
        body: 'Sunting konten bagian ini sesuai kebutuhan situs Anda.',
      },
    ]);
  };

  const exportHtml = () => {
    const html = `<!doctype html>
<html lang="id">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${siteName}</title>
<style>body{margin:0;font-family:system-ui,sans-serif;background:#071224;color:#f8fafc}header{padding:20px 32px;border-bottom:1px solid #1e293b;display:flex;justify-content:space-between;align-items:center}section{max-width:960px;margin:32px auto;padding:28px;border:1px solid #1e293b;border-radius:16px;background:#0b1a33}h1,h2{color:${accentColor}}</style>
</head>
<body>
<header><strong>${siteName}</strong><span>${domainName}</span></header>
${sections.map((s) => `<section><h2>${s.title}</h2><p>${s.body}</p></section>`).join('\n')}
</body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${siteName.toLowerCase().replace(/\s+/g, '-')}.html`;
    a.click();
  };

  const handlePublish = async () => {
    if (!firebaseUser) {
      setFeedback('Masuk dengan Google Sign-In untuk mempublikasikan proyek website.');
      return;
    }
    const res = await authFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        module: 'website',
        title: siteName,
        category: domainName,
        summary: `${sections.length} sections · Custom Domain Ready`,
        dataJson: { siteName, domainName, accentColor, sections },
      }),
    });
    if (res.ok) setFeedback(`Website "${siteName}" berhasil dipublikasikan ke database Cloud SQL.`);
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="GJTV WEBSITE & APP BUILDER"
        subtitle="Bangun website responsif dengan susunan blok interaktif, pratinjau Desktop/Mobile, konfigurasi domain kustom, dan ekspor HTML."
        stepsId={[
          'Atur nama website, domain kustom, dan warna aksen merek.',
          'Tambahkan atau urutkan ulang blok (Hero, Layanan, Galeri, Kontak) dan ubah teks langsung.',
          'Uji tampilan pada mode Desktop maupun Mobile secara real-time.',
          'Klik Publish Website untuk menyimpan ke database atau Export HTML.',
        ]}
        stepsEn={[
          'Configure site title, custom domain mapping, and primary accent color.',
          'Add, reorder, and edit modular sections (Hero, Services, Gallery, Contact).',
          'Preview responsive behavior across Desktop and Mobile frames.',
          'Publish configuration to Cloud SQL or download standalone HTML.',
        ]}
        onCreateClick={() => addSection('services')}
        createLabel="Tambah Section"
      />

      {feedback && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200 flex justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">Nama Website</label>
              <input
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Custom Domain</label>
              <input
                value={domainName}
                onChange={(e) => setDomainName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-400">Warna Aksen Situs</span>
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="w-12 h-8 rounded bg-slate-900"
            />
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white">Struktur Section</span>
              <div className="flex gap-1">
                {(['hero', 'services', 'gallery', 'contact'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => addSection(t)}
                    className="rounded bg-slate-900 border border-slate-700 px-2 py-1 text-[10px] text-emerald-400 hover:bg-slate-800 cursor-pointer"
                  >
                    + {t}
                  </button>
                ))}
              </div>
            </div>

            {sections.map((sec, i) => (
              <div
                key={sec.id}
                className="rounded-xl border border-slate-800 bg-[#071224] p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-blue-400 uppercase">{sec.type}</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => moveSection(i, -1)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => moveSection(i, 1)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setSections((p) => p.filter((x) => x.id !== sec.id))}
                      className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <input
                  value={sec.title}
                  onChange={(e) => {
                    const next = [...sections];
                    next[i].title = e.target.value;
                    setSections(next);
                  }}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white font-semibold"
                />
                <textarea
                  value={sec.body}
                  onChange={(e) => {
                    const next = [...sections];
                    next[i].body = e.target.value;
                    setSections(next);
                  }}
                  rows={2}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-300"
                />
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2">
            <button
              onClick={handlePublish}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 py-2.5 font-semibold text-white cursor-pointer"
            >
              <Save className="w-4 h-4" /> Publish Website
            </button>
            <button
              onClick={exportHtml}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 font-semibold text-white cursor-pointer"
            >
              <Download className="w-4 h-4" /> HTML
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#071224] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-300 font-mono-tabular">
              <Globe className="w-3.5 h-3.5 text-emerald-400" /> https://{domainName}
            </span>
            <div className="flex gap-1.5">
              <button
                onClick={() => setPreviewMode('desktop')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
                  previewMode === 'desktop' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> Desktop
              </button>
              <button
                onClick={() => setPreviewMode('mobile')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
                  previewMode === 'mobile' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> Mobile
              </button>
            </div>
          </div>

          <div
            className={`mx-auto rounded-xl border border-slate-800 bg-[#0B1A33] overflow-hidden transition-all ${
              previewMode === 'mobile' ? 'max-w-[340px]' : 'w-full'
            }`}
          >
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <span className="font-bold text-sm text-white">{siteName}</span>
              <span className="text-[11px] text-slate-400 flex items-center gap-2">
                <Layout className="w-3.5 h-3.5" /> Menu
              </span>
            </div>
            <div className="p-5 space-y-4">
              {sections.map((sec) => (
                <div
                  key={sec.id}
                  className="rounded-xl border border-slate-800 bg-[#071224] p-5 space-y-2"
                >
                  <h4
                    className="text-base font-bold font-display"
                    style={{ color: accentColor }}
                  >
                    {sec.title}
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">{sec.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
