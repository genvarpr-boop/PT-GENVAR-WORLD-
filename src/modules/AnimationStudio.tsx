import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Download,
  Save,
  Sparkles,
  User,
  Mic,
  Square,
  Plus,
} from 'lucide-react';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import { useAuth } from '../context/AuthContext.tsx';

const ANIMATION_CATEGORIES = [
  'A. CARTOON 2D',
  'B. CARTOON 3D',
  'C. ANIME STYLE ORIGINAL',
  'D. CHILDREN ANIMATION',
  'E. EDUCATIONAL ANIMATION',
  'F. ANIMAL CARTOON',
  'G. COMEDY CARTOON',
  'H. ADVENTURE CARTOON',
  'I. CHARACTER ANIMATION',
];

type MotionPreset = 'idle' | 'walk' | 'run' | 'jump' | 'talk' | 'lip_sync';

interface OriginalCharacter {
  name: string;
  headShape: 'round' | 'oval' | 'square';
  eyeStyle: 'bright' | 'anime' | 'visor';
  mouthStyle: 'smile' | 'open' | 'calm';
  hairStyle: 'spiky' | 'wave' | 'cap' | 'crest';
  outfitColor: string;
  skinColor: string;
  accessory: 'none' | 'glasses' | 'headset' | 'cape';
  expression: 'happy' | 'excited' | 'focused';
}

export const AnimationStudio: React.FC = () => {
  const { firebaseUser, authFetch } = useAuth();
  const [category, setCategory] = useState(ANIMATION_CATEGORIES[0]);
  const [mode, setMode] = useState<'template' | 'manual'>('template');
  const [motion, setMotion] = useState<MotionPreset>('walk');
  const [sceneBg, setSceneBg] = useState<'studio' | 'nusantara' | 'space' | 'city'>('nusantara');
  const [cameraPan, setCameraPan] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [frameIndex, setFrameIndex] = useState(0);
  const [totalFrames, setTotalFrames] = useState(24);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Voice recording for character lip-sync
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);

  const [character, setCharacter] = useState<OriginalCharacter>({
    name: 'Raja Nusantara (Original IP)',
    headShape: 'round',
    eyeStyle: 'bright',
    mouthStyle: 'smile',
    hairStyle: 'spiky',
    outfitColor: '#2563EB',
    skinColor: '#F3C69F',
    accessory: 'headset',
    expression: 'happy',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setFrameIndex((f) => (f + 1) % totalFrames);
    }, 65);
    return () => clearInterval(timer);
  }, [playing, totalFrames]);

  // Render original 2D/3D-shaded rigged character onto HTML5 Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Background Creator
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (sceneBg === 'nusantara') {
      grad.addColorStop(0, '#0C4A6E');
      grad.addColorStop(0.6, '#10B981');
      grad.addColorStop(1, '#064E3B');
    } else if (sceneBg === 'space') {
      grad.addColorStop(0, '#020617');
      grad.addColorStop(1, '#1E1B4B');
    } else if (sceneBg === 'city') {
      grad.addColorStop(0, '#0F172A');
      grad.addColorStop(1, '#1E3A8A');
    } else {
      grad.addColorStop(0, '#0B1A33');
      grad.addColorStop(1, '#1E293B');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Floor horizon
    ctx.fillStyle = 'rgba(7, 18, 36, 0.55)';
    ctx.fillRect(0, h - 76, w, 76);

    const t = (frameIndex / totalFrames) * Math.PI * 2;
    const speedMult = motion === 'run' ? 2 : 1;
    const walkSwing =
      motion === 'walk' || motion === 'run' ? Math.sin(t * speedMult) * 0.65 : 0;
    const jumpOffset = motion === 'jump' ? Math.abs(Math.sin(t)) * 55 : 0;
    const bob =
      motion === 'walk' || motion === 'run' ? Math.abs(Math.sin(t * speedMult)) * 8 : 0;

    const cx = w / 2 + cameraPan * 3;
    const cy = h - 140 - jumpOffset - bob;

    ctx.save();
    ctx.translate(cx, cy);

    // Optional Cape
    if (character.accessory === 'cape') {
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.moveTo(-26, -32);
      ctx.lineTo(-56 - Math.sin(t) * 10, 52);
      ctx.lineTo(26, 46);
      ctx.closePath();
      ctx.fill();
    }

    // Skeleton Rig: Legs
    const drawLimb = (x: number, y: number, angle: number, len: number, color: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, len);
      ctx.stroke();
      ctx.restore();
    };

    drawLimb(-14, 24, walkSwing, 44, '#1E293B');
    drawLimb(14, 24, -walkSwing, 44, '#1E293B');

    // Arms
    drawLimb(-32, -26, -walkSwing * 0.8 + (motion === 'talk' ? -0.4 : 0), 38, character.skinColor);
    drawLimb(32, -26, walkSwing * 0.8 + (motion === 'talk' ? Math.sin(t * 2) * 0.4 - 0.5 : 0), 38, character.skinColor);

    // Body / Outfit
    ctx.fillStyle = character.outfitColor;
    ctx.beginPath();
    ctx.roundRect(-28, -36, 56, 66, 16);
    ctx.fill();

    // GJTV Emblem on chest
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GJTV', 0, -2);

    // Head
    ctx.fillStyle = character.skinColor;
    ctx.beginPath();
    if (character.headShape === 'square') {
      ctx.roundRect(-34, -104, 68, 66, 16);
    } else if (character.headShape === 'oval') {
      ctx.ellipse(0, -72, 30, 38, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(0, -72, 34, 0, Math.PI * 2);
    }
    ctx.fill();

    // Hair / Crest
    ctx.fillStyle = '#0F172A';
    if (character.hairStyle === 'spiky') {
      ctx.beginPath();
      ctx.moveTo(-34, -82);
      ctx.lineTo(-22, -114);
      ctx.lineTo(-4, -98);
      ctx.lineTo(10, -118);
      ctx.lineTo(24, -98);
      ctx.lineTo(34, -82);
      ctx.closePath();
      ctx.fill();
    } else if (character.hairStyle === 'cap') {
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(0, -82, 35, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(0, -86, 46, 8);
    } else if (character.hairStyle === 'crest') {
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(0, -104, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, -84, 34, Math.PI, 0);
      ctx.fill();
    }

    // Eyes
    ctx.fillStyle = '#071224';
    if (character.eyeStyle === 'visor') {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-24, -80, 48, 12);
    } else if (character.eyeStyle === 'anime') {
      ctx.fillRect(-19, -82, 10, 14);
      ctx.fillRect(9, -82, 10, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-17, -80, 4, 4);
      ctx.fillRect(11, -80, 4, 4);
    } else {
      ctx.beginPath();
      ctx.arc(-13, -74, 5, 0, Math.PI * 2);
      ctx.arc(13, -74, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mouth / Lip Sync
    ctx.fillStyle = '#9F1239';
    if (motion === 'talk' || motion === 'lip_sync' || character.mouthStyle === 'open') {
      const openH = motion === 'talk' || motion === 'lip_sync' ? 5 + Math.abs(Math.sin(t * 4)) * 9 : 9;
      ctx.beginPath();
      ctx.ellipse(0, -54, 9, openH, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -56, 10, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    // Accessories
    if (character.accessory === 'glasses') {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-24, -82, 19, 14);
      ctx.strokeRect(5, -82, 19, 14);
      ctx.beginPath();
      ctx.moveTo(-5, -75);
      ctx.lineTo(5, -75);
      ctx.stroke();
    } else if (character.accessory === 'headset') {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -72, 38, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }

    ctx.restore();

    // Scene Label HUD
    ctx.fillStyle = 'rgba(7, 18, 36, 0.75)';
    ctx.fillRect(14, 14, 290, 28);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${category} · Frame ${frameIndex + 1}/${totalFrames}`, 24, 32);
  }, [character, motion, sceneBg, cameraPan, frameIndex, totalFrames, category]);

  const handleExportAnimation = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setExporting(true);
    try {
      const stream = canvas.captureStream(24);
      const mr = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `gjtv-animation-${Date.now()}.webm`;
        a.click();
        setExporting(false);
        setFeedback('Animasi berhasil diekspor (.webm).');
      };
      mr.start();
      setTimeout(() => mr.stop(), 2500);
    } catch {
      setExporting(false);
    }
  };

  const handleExportPngFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `gjtv-frame-${frameIndex + 1}.png`;
    a.click();
  };

  const toggleVoiceRec = async () => {
    if (recordingVoice) {
      voiceRecorderRef.current?.stop();
      setRecordingVoice(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => chunks.push(e.data);
      mr.onstop = () => {
        setVoiceUrl(URL.createObjectURL(new Blob(chunks, { type: 'audio/webm' })));
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      voiceRecorderRef.current = mr;
      setRecordingVoice(true);
      setMotion('lip_sync');
    } catch {
      alert('Izin mikrofon diperlukan untuk merekam suara karakter.');
    }
  };

  const handleSaveProject = async () => {
    if (!firebaseUser) {
      setFeedback('Masuk dengan Google Sign-In untuk menyimpan proyek animasi.');
      return;
    }
    const res = await authFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        module: 'animation',
        title: character.name,
        category,
        summary: `${motion.toUpperCase()} · ${sceneBg} · ${totalFrames} frames`,
        dataJson: { character, motion, sceneBg, totalFrames },
      }),
    });
    if (res.ok) setFeedback('Karakter & animasi orisinal GJTV berhasil disimpan ke database.');
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="GJTV ANIMATION STUDIO (2D & 3D ORIGINAL IP)"
        subtitle="Bangun karakter kartun orisinal PT GENVAR WORLD, atur rigging kerangka, ekspresi, lip-sync, dan ekspor video animasi."
        stepsId={[
          'Pilih salah satu dari 9 kategori animasi (Cartoon 2D, 3D, Anime Original, Children, Educational, dll).',
          'Kustomisasi Kepala, Mata, Mulut, Rambut, Pakaian, Warna Kulit Fiksi, dan Aksesori karakter orisinal Anda.',
          'Pilih Mode Template Otomatis (Walk, Run, Jump, Talk, Lip Sync) atau Mode Frame-by-Frame Manual.',
          'Rekam suara pengisi karakter untuk lip-sync dan ekspor hasil animasi.',
        ]}
        stepsEn={[
          'Select from 9 dedicated animation production categories.',
          'Customize your 100% original GJTV character rig (head, eyes, hair, outfit, accessories).',
          'Switch between Automated Motion Presets and Frame-by-Frame Timeline control.',
          'Record character dialogue for lip-sync and export animation frames or video.',
        ]}
        onCreateClick={() =>
          setCharacter((c) => ({ ...c, name: 'Karakter Orisinal GJTV Baru' }))
        }
        createLabel="Karakter Baru"
      />

      {feedback && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200 flex justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {/* 9 Categories */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        {ANIMATION_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
                ? 'bg-emerald-600 text-white'
                : 'bg-[#0B1A33] text-slate-300 border border-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Stage & Timeline */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#071224] overflow-hidden">
            <canvas ref={canvasRef} width={680} height={380} className="w-full h-auto block" />
            <div className="p-4 bg-[#0B1A33] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  onClick={() => setMode(mode === 'template' ? 'manual' : 'template')}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 cursor-pointer"
                >
                  Mode: {mode === 'template' ? 'Template Otomatis' : 'Manual Frame'}
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleExportPngFrame}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  Frame PNG
                </button>
                <button
                  onClick={handleExportAnimation}
                  disabled={exporting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exporting ? 'Merender...' : 'Export Video'}
                </button>
                <button
                  onClick={handleSaveProject}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Simpan
                </button>
              </div>
            </div>
          </div>

          {/* Frame-by-frame scrubber & Camera */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Timeline Frame-by-Frame</span>
              <span className="font-mono-tabular">
                Frame {frameIndex + 1} / {totalFrames}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={totalFrames - 1}
              value={frameIndex}
              onChange={(e) => {
                setPlaying(false);
                setFrameIndex(Number(e.target.value));
              }}
              className="w-full"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {(['walk', 'run', 'jump', 'talk', 'lip_sync', 'idle'] as MotionPreset[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setMotion(m)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                    motion === m
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-900 text-slate-300 border border-slate-800'
                  }`}
                >
                  {m.replace('_', ' ')}
                </button>
              ))}
              <button
                onClick={() => setTotalFrames((f) => f + 12)}
                className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-emerald-400 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> +12 Frame
              </button>
            </div>
          </div>
        </div>

        {/* Character & Scene Creator */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <User className="w-4 h-4 text-blue-400" />
              Character Creator (Original GJTV IP)
            </h3>
            <span className="text-[11px] text-emerald-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Bebas Hak Cipta
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Nama Karakter</label>
              <input
                value={character.name}
                onChange={(e) => setCharacter({ ...character, name: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Bentuk Kepala</label>
                <select
                  value={character.headShape}
                  onChange={(e) =>
                    setCharacter({
                      ...character,
                      headShape: e.target.value as 'round' | 'oval' | 'square',
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
                >
                  <option value="round">Bulat Ramah</option>
                  <option value="oval">Oval Hero</option>
                  <option value="square">Kotak Robotik</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Gaya Mata</label>
                <select
                  value={character.eyeStyle}
                  onChange={(e) =>
                    setCharacter({
                      ...character,
                      eyeStyle: e.target.value as 'bright' | 'anime' | 'visor',
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
                >
                  <option value="bright">Kartun Cerah</option>
                  <option value="anime">Anime Original</option>
                  <option value="visor">Visor Futuristik</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Rambut / Mahkota</label>
                <select
                  value={character.hairStyle}
                  onChange={(e) =>
                    setCharacter({
                      ...character,
                      hairStyle: e.target.value as 'spiky' | 'wave' | 'cap' | 'crest',
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
                >
                  <option value="spiky">Spiky Dinamis</option>
                  <option value="wave">Gelombang Klasik</option>
                  <option value="cap">Topi Sutradara</option>
                  <option value="crest">Node Nusantara</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Aksesori</label>
                <select
                  value={character.accessory}
                  onChange={(e) =>
                    setCharacter({
                      ...character,
                      accessory: e.target.value as 'none' | 'glasses' | 'headset' | 'cape',
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
                >
                  <option value="headset">Broadcast Headset</option>
                  <option value="glasses">Kacamata Studio</option>
                  <option value="cape">Jubah Pahlawan</option>
                  <option value="none">Tanpa Aksesori</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Warna Kostum</label>
                <input
                  type="color"
                  value={character.outfitColor}
                  onChange={(e) => setCharacter({ ...character, outfitColor: e.target.value })}
                  className="w-full h-9 rounded-lg border border-slate-700 bg-slate-900 cursor-pointer"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Warna Kulit Fiksi</label>
                <input
                  type="color"
                  value={character.skinColor}
                  onChange={(e) => setCharacter({ ...character, skinColor: e.target.value })}
                  className="w-full h-9 rounded-lg border border-slate-700 bg-slate-900 cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="text-slate-400 block mb-1">Background Scene</label>
                <select
                  value={sceneBg}
                  onChange={(e) =>
                    setSceneBg(e.target.value as 'studio' | 'nusantara' | 'space' | 'city')
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
                >
                  <option value="nusantara">Alam Nusantara</option>
                  <option value="studio">Studio GJTV</option>
                  <option value="city">Kota Masa Depan</option>
                  <option value="space">Antariksa</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Camera Pan</label>
                <input
                  type="range"
                  min={-40}
                  max={40}
                  value={cameraPan}
                  onChange={(e) => setCameraPan(Number(e.target.value))}
                  className="w-full mt-2"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-2">
              <button
                onClick={toggleVoiceRec}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                  recordingVoice
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {recordingVoice ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-emerald-400" />}
                {recordingVoice ? 'Hentikan Rekaman Suara' : 'Rekam Suara & Lip-Sync Karakter'}
              </button>
              {voiceUrl && <audio src={voiceUrl} controls className="w-full h-8" />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
