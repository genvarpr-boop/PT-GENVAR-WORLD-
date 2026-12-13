import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
  Clapperboard,
  Users,
  MapPin,
  Sliders,
  Play,
  Pause,
  Download,
  Save,
  Plus,
  Upload,
} from 'lucide-react';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { StudioProjectItem } from '../types/ecosystem.ts';

const FILM_CATEGORIES = [
  'Film Pendek',
  'Film Panjang',
  'Sinetron',
  'FTV',
  'Drama',
  'Komedi',
  'Horor',
  'Dokumenter',
  'Film Keluarga',
  'Film Anak',
  'Serial Televisi',
  'Video Musik',
  'Iklan Komersial',
];

interface TimelineClip {
  id: string;
  track: 'video' | 'audio' | 'text';
  label: string;
  startSec: number;
  durationSec: number;
  color: string;
}

export const MovieStudio: React.FC = () => {
  const { firebaseUser, authFetch } = useAuth();
  const [activeTab, setActiveTab] = useState<'timeline' | 'script' | 'production'>('timeline');
  const [projectTitle, setProjectTitle] = useState('Senja di Kepulauan Nusantara');
  const [category, setCategory] = useState('Film Pendek');
  const [scriptText, setScriptText] = useState(
    'ADEGAN 1 - EXT. TELUK NUSANTARA - PAGI\n\nKamera drone menyapu perairan jernih di bawah cahaya fajar.\nNARATOR (V.O.): Di setiap pulau, tersimpan kisah ketangguhan manusia dan alam.'
  );
  const [castList, setCastList] = useState('Raka Pratama (Protagonis), Nadia Kusuma (Sutradara Lapangan)');
  const [locations, setLocations] = useState('Studio 1 GJTV Jakarta, Kepulauan Seribu');
  const [cameraSetup, setCameraSetup] = useState('A-Cam 4K 24fps · 35mm Prime · Color: Rec.709');
  const [subtitleOverlay, setSubtitleOverlay] = useState('GJTV MOVIE PRODUCTION — ORIGINAL');

  // Multi-track timeline & grading
  const [clips, setClips] = useState<TimelineClip[]>([
    { id: 'c1', track: 'video', label: 'Scene 01 · Establishing Shot', startSec: 0, durationSec: 5, color: '#2563EB' },
    { id: 'c2', track: 'video', label: 'Scene 02 · Dialogue Close-Up', startSec: 5, durationSec: 5, color: '#1D4ED8' },
    { id: 'c3', track: 'audio', label: 'Orchestral Score (Original)', startSec: 0, durationSec: 10, color: '#059669' },
    { id: 'c4', track: 'text', label: 'Opening Title & Subtitle', startSec: 1, durationSec: 7, color: '#0284C7' },
  ]);
  const [transitionType, setTransitionType] = useState<'fade' | 'wipe' | 'cut'>('fade');
  const [grading, setGrading] = useState<'natural' | 'cinema_teal' | 'noir' | 'warm_gold'>('natural');
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [uploadedVideoSrc, setUploadedVideoSrc] = useState('');
  const [savedProjects, setSavedProjects] = useState<StudioProjectItem[]>([]);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadProjects = async () => {
    const res = await authFetch('/api/projects?module=movie');
    if (res.ok) {
      const data = await res.json();
      setSavedProjects(data.projects || []);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const interval = setInterval(() => {
      setPlayhead((p) => (p >= 10 ? 0 : +(p + 0.1).toFixed(1)));
    }, 100);
    return () => clearInterval(interval);
  }, [playing]);

  // Draw live NLE preview canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Color grading background
    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (grading === 'cinema_teal') {
      grad.addColorStop(0, '#072235');
      grad.addColorStop(1, '#0F4C5C');
    } else if (grading === 'noir') {
      grad.addColorStop(0, '#09090B');
      grad.addColorStop(1, '#27272A');
    } else if (grading === 'warm_gold') {
      grad.addColorStop(0, '#1C1408');
      grad.addColorStop(1, '#4B3210');
    } else {
      grad.addColorStop(0, '#071224');
      grad.addColorStop(1, '#1E3A8A');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Active video clip visual
    const activeVideo = clips.find(
      (c) => c.track === 'video' && playhead >= c.startSec && playhead <= c.startSec + c.durationSec
    );
    const activeText = clips.find(
      (c) => c.track === 'text' && playhead >= c.startSec && playhead <= c.startSec + c.durationSec
    );

    // Animated cinema lens horizon
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 70 + Math.sin(playhead * 1.2) * 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(projectTitle, w / 2, h / 2 - 10);

    ctx.fillStyle = '#93C5FD';
    ctx.font = '13px "DM Sans", sans-serif';
    ctx.fillText(
      activeVideo ? `${activeVideo.label} · ${transitionType.toUpperCase()}` : 'Timeline Idle',
      w / 2,
      h / 2 + 18
    );

    if (activeText) {
      ctx.fillStyle = 'rgba(7, 18, 36, 0.78)';
      ctx.fillRect(w * 0.15, h - 54, w * 0.7, 32);
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 13px "DM Sans", sans-serif';
      ctx.fillText(subtitleOverlay, w / 2, h - 33);
    }

    // Timecode HUD
    ctx.fillStyle = '#10B981';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`00:00:${playhead.toFixed(1).padStart(4, '0')} · ${grading.toUpperCase()}`, w - 16, 26);
  }, [playhead, projectTitle, grading, transitionType, subtitleOverlay, clips]);

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setExporting(true);
    try {
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${projectTitle.toLowerCase().replace(/\s+/g, '-')}-gjtv.webm`;
        a.click();
        setExporting(false);
        setFeedback('Video film berhasil dirender & diunduh (.webm).');
      };
      recorder.start();
      setPlaying(true);
      setTimeout(() => {
        recorder.stop();
        setPlaying(false);
      }, 3000);
    } catch {
      setExporting(false);
      setFeedback('Peramban tidak mendukung perekaman kanvas video langsung.');
    }
  };

  const handleSaveProject = async () => {
    if (!firebaseUser) {
      setFeedback('Silakan masuk dengan Google Sign-In untuk menyimpan proyek film.');
      return;
    }
    const res = await authFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        module: 'movie',
        title: projectTitle,
        category,
        summary: `${clips.length} tracks · ${cameraSetup}`,
        dataJson: {
          scriptText,
          castList,
          locations,
          cameraSetup,
          clips,
          grading,
          transitionType,
          subtitleOverlay,
        },
      }),
    });
    if (res.ok) {
      setFeedback('Proyek film berhasil disimpan ke PostgreSQL.');
      loadProjects();
    }
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="GJTV MOVIE & FILM STUDIO"
        subtitle="Studio produksi film profesional PT GENVAR WORLD: penulisan skenario, manajemen produksi, dan editor timeline multi-track."
        stepsId={[
          'Pilih salah satu dari 13 genre/kategori film GJTV.',
          'Gunakan tab Timeline Editor untuk mengatur track Video, Audio, Text, Transisi, dan Color Grading.',
          'Gunakan tab Skenario & Produksi untuk mencatat naskah, daftar pemeran, lokasi syuting, dan setup kamera.',
          'Klik Ekspor Video untuk merender berkas video atau Simpan Proyek ke database.',
        ]}
        stepsEn={[
          'Select any of the 13 GJTV film & television categories.',
          'Edit Video, Audio, and Text tracks with transitions and color grading on the multi-track timeline.',
          'Author screenplays, cast profiles, shooting locations, and camera setups.',
          'Export rendered video or save your full film project to Cloud SQL.',
        ]}
        onCreateClick={() => {
          setProjectTitle('Proyek Film GJTV Baru');
          setActiveTab('timeline');
        }}
        createLabel="Proyek Film Baru"
      />

      {feedback && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {/* Project Header Controls */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <input
          value={projectTitle}
          onChange={(e) => setProjectTitle(e.target.value)}
          className="md:col-span-5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-semibold text-white"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="md:col-span-3 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          {FILM_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="md:col-span-4 flex flex-wrap justify-end gap-2">
          <button
            onClick={handleSaveProject}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Simpan
          </button>
          <button
            onClick={handleExportVideo}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Merender...' : 'Export Video'}
          </button>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'timeline', label: 'Multi-Track Video Editor', icon: Film },
          { id: 'script', label: 'Skenario & Storyboard', icon: Clapperboard },
          { id: 'production', label: 'Pemeran, Lokasi & Kamera', icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as 'timeline' | 'script' | 'production')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                activeTab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#0B1A33] text-slate-300 border border-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'timeline' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-black overflow-hidden">
              {uploadedVideoSrc ? (
                <video src={uploadedVideoSrc} controls className="w-full aspect-video" />
              ) : (
                <canvas
                  ref={canvasRef}
                  width={760}
                  height={380}
                  className="w-full h-auto block"
                />
              )}
              <div className="p-3 bg-[#0B1A33] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {playing ? 'Pause' : 'Play Timeline'}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={0.1}
                    value={playhead}
                    onChange={(e) => setPlayhead(Number(e.target.value))}
                    className="w-40"
                  />
                  <span className="font-mono-tabular text-xs text-slate-300">
                    {playhead.toFixed(1)}s / 10.0s
                  </span>
                </div>

                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 cursor-pointer hover:bg-slate-800">
                  <Upload className="w-3.5 h-3.5 text-emerald-400" />
                  Upload Footage
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setUploadedVideoSrc(URL.createObjectURL(f));
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Sliders className="w-4 h-4 text-blue-400" />
                Transisi, VFX & Color Grading
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Color Grading LUT</label>
                <select
                  value={grading}
                  onChange={(e) =>
                    setGrading(e.target.value as 'natural' | 'cinema_teal' | 'noir' | 'warm_gold')
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  <option value="natural">Natural Broadcast Rec.709</option>
                  <option value="cinema_teal">Cinema Teal & Blue</option>
                  <option value="warm_gold">Golden Nusantara</option>
                  <option value="noir">Monochrome Noir</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Transisi Adegan</label>
                <select
                  value={transitionType}
                  onChange={(e) => setTransitionType(e.target.value as 'fade' | 'wipe' | 'cut')}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  <option value="fade">Cross Dissolve / Fade</option>
                  <option value="wipe">Broadcast Wipe</option>
                  <option value="cut">Hard Cut</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Teks Subtitle Track</label>
                <input
                  value={subtitleOverlay}
                  onChange={(e) => setSubtitleOverlay(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                onClick={() =>
                  setClips((prev) => [
                    ...prev,
                    {
                      id: `c-${Date.now()}`,
                      track: 'video',
                      label: `Scene 0${prev.length + 1} · Cut`,
                      startSec: 2,
                      durationSec: 4,
                      color: '#3B82F6',
                    },
                  ])
                }
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Klip ke Timeline
              </button>
            </div>
          </div>

          {/* Multi-Track Visual Bars */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
            {(['video', 'audio', 'text'] as const).map((trackType) => (
              <div key={trackType} className="flex items-center gap-3">
                <span className="w-16 text-[11px] font-mono-tabular uppercase text-slate-400">
                  {trackType}
                </span>
                <div className="flex-1 h-9 rounded-lg bg-[#071224] border border-slate-800 relative overflow-hidden">
                  {clips
                    .filter((c) => c.track === trackType)
                    .map((c) => (
                      <div
                        key={c.id}
                        style={{
                          left: `${(c.startSec / 10) * 100}%`,
                          width: `${(c.durationSec / 10) * 100}%`,
                          backgroundColor: c.color,
                        }}
                        className="absolute top-1 bottom-1 rounded px-2 flex items-center text-[11px] font-medium text-white truncate"
                      >
                        {c.label}
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'script' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Penulisan Skenario Film</h3>
            <textarea
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              rows={12}
              className="w-full rounded-xl border border-slate-700 bg-[#071224] p-4 font-mono-tabular text-xs text-slate-200 leading-relaxed"
            />
          </div>
          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden">
            <img
              src="/src/assets/images/gjtv_cinema_set_1794926041182.jpg"
              alt="GJTV Cinema Production Stage"
              referrerPolicy="no-referrer"
              className="w-full h-44 object-cover"
            />
            <div className="p-4 space-y-2 text-xs text-slate-300">
              <p className="font-bold text-white">Storyboard & Kamera</p>
              <p>{cameraSetup}</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'production' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-white mb-2">
              <Users className="w-4 h-4 text-blue-400" /> Daftar Pemeran & Karakter
            </label>
            <textarea
              value={castList}
              onChange={(e) => setCastList(e.target.value)}
              rows={5}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs text-white"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-white mb-2">
              <MapPin className="w-4 h-4 text-emerald-400" /> Lokasi Syuting & Jadwal
            </label>
            <textarea
              value={locations}
              onChange={(e) => setLocations(e.target.value)}
              rows={5}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs text-white"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-white mb-2">
              <Film className="w-4 h-4 text-sky-400" /> Manajemen Kamera & Lensa
            </label>
            <textarea
              value={cameraSetup}
              onChange={(e) => setCameraSetup(e.target.value)}
              rows={5}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs text-white"
            />
          </div>
        </div>
      )}

      {savedProjects.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Proyek Film Tersimpan di Cloud SQL</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {savedProjects.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs">
                <p className="text-blue-400 font-semibold">{p.category}</p>
                <p className="text-white font-bold mt-0.5">{p.title}</p>
                <p className="text-slate-400 mt-1">{p.summary}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
