import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Download, Volume2, Save, Upload } from 'lucide-react';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import { useAuth } from '../context/AuthContext.tsx';

const OPENING_TEMPLATES = [
  'GJTV NEWS OPENING',
  'GJTV BREAKING NEWS',
  'GJTV NATIONAL NEWS',
  'GJTV MOVIE OPENING',
  'GJTV SINETRON OPENING',
  'GJTV FTV OPENING',
  'GJTV CARTOON OPENING',
  'GJTV SPORTS OPENING',
  'GJTV DOCUMENTARY OPENING',
  'GJTV SPECIAL PROGRAM',
  'GJTV CHANNEL IDENT',
  'GJTV STATION ID',
  'GJTV COMMERCIAL BREAK',
  'GJTV CLOSING BROADCAST',
];

export const OpeningTVStudio: React.FC = () => {
  const { firebaseUser, authFetch } = useAuth();
  const [template, setTemplate] = useState(OPENING_TEMPLATES[0]);
  const [headline, setHeadline] = useState('GJTV TELEVISIÓN HD');
  const [tagline, setTagline] = useState('YOUR WORLD, YOUR STORY, YOUR TELEVISION.');
  const [primaryColor, setPrimaryColor] = useState('#1D4ED8');
  const [accentColor, setAccentColor] = useState('#10B981');
  const [fontStyle, setFontStyle] = useState<'Plus Jakarta Sans' | 'Playfair Display' | 'JetBrains Mono'>('Plus Jakarta Sans');
  const [durationSec, setDurationSec] = useState(8);
  const [playing, setPlaying] = useState(true);
  const [logoImgUrl, setLogoImgUrl] = useState('');
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!logoImgUrl) {
      logoImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = logoImgUrl;
    img.onload = () => {
      logoImgRef.current = img;
    };
  }, [logoImgUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let start = performance.now();

    const draw = (now: number) => {
      const elapsed = playing ? ((now - start) / 1000) % durationSec : 2.5;
      const progress = elapsed / durationSec;
      const w = canvas.width;
      const h = canvas.height;

      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#071224');
      bg.addColorStop(0.55, primaryColor);
      bg.addColorStop(1, '#020617');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 3D Orbital Broadcast Rings
      ctx.save();
      ctx.translate(w / 2, h / 2);
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate(elapsed * (0.4 + i * 0.25));
        ctx.strokeStyle = i === 1 ? accentColor : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 140 + i * 42, 55 + i * 18, 0.3 * i, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Sweep Bar
      const sweepX = progress * (w + 300) - 150;
      const sweepGrad = ctx.createLinearGradient(sweepX - 80, 0, sweepX + 80, 0);
      sweepGrad.addColorStop(0, 'transparent');
      sweepGrad.addColorStop(0.5, 'rgba(255,255,255,0.16)');
      sweepGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = sweepGrad;
      ctx.fillRect(0, 0, w, h);

      // Optional Uploaded Logo
      if (logoImgRef.current) {
        ctx.drawImage(logoImgRef.current, w / 2 - 42, 42, 84, 84);
      }

      // Template Kicker
      ctx.fillStyle = accentColor;
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(template, w / 2, logoImgRef.current ? 156 : 138);

      // Main Broadcast Title
      const scaleIn = Math.min(1, elapsed / 0.8);
      ctx.save();
      ctx.translate(w / 2, h / 2 + 12);
      ctx.scale(0.88 + scaleIn * 0.12, 0.88 + scaleIn * 0.12);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 38px "${fontStyle}", sans-serif`;
      ctx.fillText(headline, 0, 0);
      ctx.restore();

      // Tagline
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '500 14px "DM Sans", sans-serif';
      ctx.fillText(tagline, w / 2, h / 2 + 52);

      // Footer Brand Lockup
      ctx.fillStyle = 'rgba(226,232,240,0.75)';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('PT GENVAR WORLD INTERNATIONAL · BROADCAST MASTER', w / 2, h - 24);

      if (playing) {
        animId = requestAnimationFrame(draw);
      }
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [template, headline, tagline, primaryColor, accentColor, fontStyle, durationSec, playing]);

  const playBroadcastChime = () => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + idx * 0.16 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.16 + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.16);
      osc.stop(ctx.currentTime + idx * 0.16 + 0.75);
    });
  };

  const handleExportOpening = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setExporting(true);
    const stream = canvas.captureStream(30);
    const mr = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks: Blob[] = [];
    mr.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    mr.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${template.toLowerCase().replace(/\s+/g, '-')}.webm`;
      a.click();
      setExporting(false);
      setFeedback('Opening TV berhasil diekspor (.webm).');
    };
    mr.start();
    setTimeout(() => mr.stop(), 3500);
  };

  const handleSaveTemplate = async () => {
    if (!firebaseUser) {
      setFeedback('Masuk dengan Google Sign-In untuk menyimpan template Opening TV.');
      return;
    }
    const res = await authFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        module: 'opening_tv',
        title: `${template} — ${headline}`,
        category: template,
        summary: `${durationSec}s · ${fontStyle}`,
        dataJson: { template, headline, tagline, primaryColor, accentColor, fontStyle, durationSec },
      }),
    });
    if (res.ok) setFeedback('Template Opening TV disimpan ke Cloud SQL.');
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="GJTV OPENING TELEVISION STUDIO"
        subtitle="Pusat pembuatan opening, bumper, channel ident, dan station ID televisi profesional dengan 14 template resmi."
        stepsId={[
          'Pilih salah satu dari 14 template siaran (News, Breaking News, Movie, Sinetron, Cartoon, Sports, Closing).',
          'Unggah logo GJTV atau ubah teks judul, warna identitas, font, serta durasi tayangan.',
          'Klik Putar Fanfare Broadcast untuk menguji audio ident televisi dan Export Video untuk mengunduh.',
        ]}
        stepsEn={[
          'Choose from 14 broadcast-grade television opening and station ID templates.',
          'Upload a custom logo, adjust typography, brand colors, and animation duration.',
          'Preview the 3D orbital motion with synthesized broadcast chime and export video.',
        ]}
        onCreateClick={() => setHeadline('PROGRAM SPESIAL GJTV')}
        createLabel="Template Baru"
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
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-black overflow-hidden">
            <canvas ref={canvasRef} width={760} height={410} className="w-full h-auto block" />
            <div className="p-4 bg-[#0B1A33] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  onClick={playBroadcastChime}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  Audio Ident
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleSaveTemplate}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Simpan
                </button>
                <button
                  onClick={handleExportOpening}
                  disabled={exporting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exporting ? 'Merender...' : 'Export Video'}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1">14 Kategori Template Siaran</label>
            <select
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            >
              {OPENING_TEMPLATES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Judul Utama Opening</label>
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Subjudul / Tagline</label>
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">Warna Utama</label>
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-700 bg-slate-900"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Warna Aksen</label>
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-700 bg-slate-900"
              />
            </div>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Tipografi</label>
            <select
              value={fontStyle}
              onChange={(e) =>
                setFontStyle(
                  e.target.value as 'Plus Jakarta Sans' | 'Playfair Display' | 'JetBrains Mono'
                )
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            >
              <option value="Plus Jakarta Sans">Plus Jakarta Sans (Modern)</option>
              <option value="Playfair Display">Playfair Display (Editorial)</option>
              <option value="JetBrains Mono">JetBrains Mono (Newsroom)</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Durasi ({durationSec} detik)</label>
            <input
              type="range"
              min={3}
              max={20}
              value={durationSec}
              onChange={(e) => setDurationSec(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div>
            <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-700 bg-slate-900 py-2.5 text-slate-300 cursor-pointer hover:border-blue-500">
              <Upload className="w-4 h-4 text-blue-400" />
              Upload Logo GJTV / Program
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setLogoImgUrl(URL.createObjectURL(f));
                }}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
