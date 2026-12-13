import React, { useEffect, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Pencil,
  Brush,
  Eraser,
  PaintBucket,
  Pipette,
  Type,
  Square,
  Circle,
  Undo2,
  Redo2,
  Grid,
  Download,
  Save,
  Layers,
  MessageSquare,
} from 'lucide-react';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import { useAuth } from '../context/AuthContext.tsx';

type DrawTool =
  | 'pencil'
  | 'brush'
  | 'pen'
  | 'eraser'
  | 'marker'
  | 'watercolor'
  | 'oil'
  | 'calligraphy'
  | 'bucket'
  | 'picker'
  | 'rect'
  | 'circle'
  | 'text'
  | 'bubble';

const PAPER_DIMENSIONS: Record<string, { w: number; h: number }> = {
  A0: { w: 1189, h: 841 },
  A1: { w: 841, h: 594 },
  A2: { w: 594, h: 420 },
  A3: { w: 840, h: 594 },
  A4: { w: 840, h: 594 },
  A5: { w: 700, h: 495 },
  A6: { w: 560, h: 396 },
  Square: { w: 680, h: 680 },
};

const STUDIO_MODES = [
  'Free Drawing',
  'Digital Painting',
  'Kaligrafi',
  'Comic Creator',
  'Manga Creator',
  'Cartoon Drawing',
  'Coloring Book',
  'Sketching',
  'Watercolor',
  'Oil Painting',
  'Pencil Drawing',
  'Vector Drawing',
];

const PALETTE = [
  '#071224',
  '#1D4ED8',
  '#2563EB',
  '#38BDF8',
  '#10B981',
  '#059669',
  '#F59E0B',
  '#EF4444',
  '#EC4899',
  '#FFFFFF',
  '#94A3B8',
];

export const DrawingStudio: React.FC = () => {
  const { firebaseUser, authFetch } = useAuth();
  const [studioMode, setStudioMode] = useState(STUDIO_MODES[0]);
  const [paperSize, setPaperSize] = useState('A4');
  const [orientation, setOrientation] = useState<'landscape' | 'portrait' | 'square'>('landscape');
  const [tool, setTool] = useState<DrawTool>('brush');
  const [color, setColor] = useState('#1D4ED8');
  const [brushSize, setBrushSize] = useState(8);
  const [showGrid, setShowGrid] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [textInput, setTextInput] = useState('Dialog Komik GJTV!');
  const [projectTitle, setProjectTitle] = useState('Ilustrasi GJTV Studio');
  const [layers, setLayers] = useState<string[]>(['Layer 1 (Utama)', 'Layer 2 (Sketsa)']);
  const [activeLayer, setActiveLayer] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const redoRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);

  const getDims = () => {
    const base = PAPER_DIMENSIONS[paperSize] || PAPER_DIMENSIONS.A4;
    if (orientation === 'square') return { w: 660, h: 660 };
    if (orientation === 'portrait') return { w: Math.min(base.w, base.h), h: Math.max(base.w, base.h) };
    return { w: Math.max(base.w, base.h), h: Math.min(base.w, base.h) };
  };

  const resetCanvas = (withTemplate?: 'comic' | 'coloring') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = getDims();
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    if (withTemplate === 'comic') {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, w / 2 - 36, h / 2 - 36);
      ctx.strokeRect(w / 2 + 12, 24, w / 2 - 36, h / 2 - 36);
      ctx.strokeRect(24, h / 2 + 12, w - 48, h / 2 - 36);
    } else if (withTemplate === 'coloring') {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3;
      // Original Nusantara Mountain & Sun coloring line-art
      ctx.beginPath();
      ctx.arc(w * 0.78, h * 0.25, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(40, h * 0.78);
      ctx.lineTo(w * 0.32, h * 0.36);
      ctx.lineTo(w * 0.54, h * 0.65);
      ctx.lineTo(w * 0.75, h * 0.42);
      ctx.lineTo(w - 40, h * 0.78);
      ctx.closePath();
      ctx.stroke();
    }

    historyRef.current = [ctx.getImageData(0, 0, w, h)];
    redoRef.current = [];
  };

  useEffect(() => {
    resetCanvas(
      studioMode === 'Comic Creator' || studioMode === 'Manga Creator'
        ? 'comic'
        : studioMode === 'Coloring Book'
        ? 'coloring'
        : undefined
    );
  }, [paperSize, orientation, studioMode]);

  const pushHistory = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (historyRef.current.length > 25) historyRef.current.shift();
    redoRef.current = [];
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length <= 1) return;
    const current = historyRef.current.pop()!;
    redoRef.current.push(current);
    ctx.putImageData(historyRef.current[historyRef.current.length - 1], 0, 0);
  };

  const handleRedo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || redoRef.current.length === 0) return;
    const next = redoRef.current.pop()!;
    historyRef.current.push(next);
    ctx.putImageData(next, 0, 0);
  };

  const floodFill = (startX: number, startY: number, fillHex: string) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    const w = canvas.width;
    const h = canvas.height;

    const rNew = parseInt(fillHex.slice(1, 3), 16);
    const gNew = parseInt(fillHex.slice(3, 5), 16);
    const bNew = parseInt(fillHex.slice(5, 7), 16);

    const startIdx = (startY * w + startX) * 4;
    const r0 = d[startIdx],
      g0 = d[startIdx + 1],
      b0 = d[startIdx + 2];
    if (r0 === rNew && g0 === gNew && b0 === bNew) return;

    const stack = [[startX, startY]];
    const visited = new Uint8Array(w * h);
    while (stack.length > 0) {
      const [x, y] = stack.pop()!;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const pIdx = y * w + x;
      if (visited[pIdx]) continue;
      const i = pIdx * 4;
      if (
        Math.abs(d[i] - r0) < 28 &&
        Math.abs(d[i + 1] - g0) < 28 &&
        Math.abs(d[i + 2] - b0) < 28
      ) {
        visited[pIdx] = 1;
        d[i] = rNew;
        d[i + 1] = gNew;
        d[i + 2] = bNew;
        d[i + 3] = 255;
        stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }
    }
    ctx.putImageData(img, 0, 0);
  };

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * canvas.width),
      y: Math.round(((e.clientY - rect.top) / rect.height) * canvas.height),
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getCoords(e);

    if (tool === 'picker') {
      const p = ctx.getImageData(x, y, 1, 1).data;
      const hex = `#${[p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      setColor(hex);
      setTool('brush');
      return;
    }

    if (tool === 'bucket') {
      floodFill(x, y, color);
      pushHistory();
      return;
    }

    if (tool === 'text') {
      ctx.fillStyle = color;
      ctx.font = `bold ${Math.max(16, brushSize * 2)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(textInput, x, y);
      pushHistory();
      return;
    }

    if (tool === 'bubble') {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x - 90, y - 34, 180, 62, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 13px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(textInput, x, y + 2);
      ctx.textAlign = 'left';
      pushHistory();
      return;
    }

    drawingRef.current = true;
    startPtRef.current = { x, y };
    if (tool !== 'rect' && tool !== 'circle') {
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    if (tool === 'rect' || tool === 'circle') return;

    const { x, y } = getCoords(e);
    ctx.strokeStyle = tool === 'eraser' ? '#FFFFFF' : color;
    ctx.lineCap = tool === 'calligraphy' ? 'square' : 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = tool === 'watercolor' ? 0.25 : tool === 'marker' ? 0.6 : 1;
    ctx.lineWidth =
      tool === 'pencil'
        ? Math.max(1, brushSize * 0.4)
        : tool === 'oil'
        ? brushSize * 1.6
        : brushSize;
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getCoords(e);
    const start = startPtRef.current;

    if (start && (tool === 'rect' || tool === 'circle')) {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2, brushSize * 0.5);
      if (tool === 'rect') {
        ctx.strokeRect(start.x, start.y, x - start.x, y - start.y);
      } else {
        const r = Math.hypot(x - start.x, y - start.y);
        ctx.beginPath();
        ctx.arc(start.x, start.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    pushHistory();
  };

  const exportImage = (fmt: 'png' | 'jpeg') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL(`image/${fmt}`, 0.95);
    a.download = `${projectTitle.toLowerCase().replace(/\s+/g, '-')}.${fmt === 'jpeg' ? 'jpg' : 'png'}`;
    a.click();
  };

  const exportPdf = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pdf = new jsPDF({
      orientation: canvas.width >= canvas.height ? 'landscape' : 'portrait',
      unit: 'px',
      format: [canvas.width, canvas.height],
    });
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, canvas.width, canvas.height);
    pdf.save(`${projectTitle.toLowerCase().replace(/\s+/g, '-')}.pdf`);
  };

  const saveProject = async () => {
    if (!firebaseUser || !canvasRef.current) {
      setFeedback('Masuk dengan Google Sign-In untuk menyimpan karya lukis ke database.');
      return;
    }
    const res = await authFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        module: 'drawing',
        title: projectTitle,
        category: `${studioMode} (${paperSize})`,
        summary: `${orientation} · ${layers.length} layers`,
        thumbnailData: canvasRef.current.toDataURL('image/jpeg', 0.4),
      }),
    });
    if (res.ok) setFeedback('Karya ilustrasi disimpan ke PostgreSQL.');
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="GJTV DRAWING & PAINTING STUDIO"
        subtitle="Aplikasi menggambar digital, komik, manga, kaligrafi, mewarnai, dan ilustrasi lengkap dengan ekspor PNG, JPG, dan PDF."
        stepsId={[
          'Pilih mode karya (Free Drawing, Kaligrafi, Comic/Manga Creator, Coloring Book, Watercolor, Oil, dll).',
          'Atur ukuran kertas (A0–A6, Square) dan orientasi Landscape/Portrait.',
          'Gunakan kuas, ember cat (Fill Bucket), Pipette, Speech Bubble komik, Undo/Redo, serta Grid.',
          'Ekspor langsung dalam format PNG, JPG, atau PDF resolusi cetak.',
        ]}
        stepsEn={[
          'Pick a drawing discipline (Painting, Calligraphy, Comic/Manga, Coloring Book, Vector).',
          'Set paper format (A0–A6) and orientation.',
          'Draw with Pencil, Watercolor, Oil, Calligraphy, Flood-Fill Bucket, Comic Speech Bubbles, and Undo/Redo.',
          'Export directly to PNG, JPG, or print-ready PDF.',
        ]}
        onCreateClick={() => resetCanvas()}
        createLabel="Kanvas Baru"
      />

      {feedback && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200 flex justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {/* Top Studio Controls */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-wrap items-center gap-3 text-xs">
        <input
          value={projectTitle}
          onChange={(e) => setProjectTitle(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white font-semibold"
        />
        <select
          value={studioMode}
          onChange={(e) => setStudioMode(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
        >
          {STUDIO_MODES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={paperSize}
          onChange={(e) => setPaperSize(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
        >
          {Object.keys(PAPER_DIMENSIONS).map((s) => (
            <option key={s} value={s}>
              Kertas {s}
            </option>
          ))}
        </select>
        <select
          value={orientation}
          onChange={(e) =>
            setOrientation(e.target.value as 'landscape' | 'portrait' | 'square')
          }
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
        >
          <option value="landscape">Landscape</option>
          <option value="portrait">Portrait</option>
          <option value="square">Square</option>
        </select>

        <div className="flex-1" />
        <button
          onClick={() => exportImage('png')}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          PNG
        </button>
        <button
          onClick={() => exportImage('jpeg')}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          JPG
        </button>
        <button
          onClick={exportPdf}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> PDF
        </button>
        <button
          onClick={saveProject}
          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" /> Simpan
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Tools & Palette */}
        <div className="lg:col-span-3 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'pencil', label: 'Pencil', icon: Pencil },
                { id: 'brush', label: 'Brush', icon: Brush },
                { id: 'calligraphy', label: 'Kaligrafi', icon: Pencil },
                { id: 'watercolor', label: 'Water', icon: Brush },
                { id: 'oil', label: 'Oil', icon: Brush },
                { id: 'marker', label: 'Marker', icon: Pencil },
                { id: 'eraser', label: 'Eraser', icon: Eraser },
                { id: 'bucket', label: 'Fill', icon: PaintBucket },
                { id: 'picker', label: 'Picker', icon: Pipette },
                { id: 'rect', label: 'Kotak', icon: Square },
                { id: 'circle', label: 'Lingkar', icon: Circle },
                { id: 'text', label: 'Teks', icon: Type },
                { id: 'bubble', label: 'Balon', icon: MessageSquare },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTool(t.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-lg cursor-pointer ${
                    tool === t.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-900 text-slate-300 border border-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="text-[10px]">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="text-slate-400 block mb-1">Palet Warna</label>
            <div className="flex flex-wrap gap-1.5">
              {PALETTE.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-6 h-6 rounded-md border cursor-pointer ${
                    color === c ? 'border-white scale-110' : 'border-slate-700'
                  }`}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-7 h-6 rounded cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label className="text-slate-400 block mb-1">Ukuran Kuas ({brushSize}px)</label>
            <input
              type="range"
              min={1}
              max={48}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <label className="text-slate-400 block mb-1">Teks / Dialog Komik</label>
            <input
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleUndo}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 py-1.5 text-slate-200 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>
            <button
              onClick={handleRedo}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 py-1.5 text-slate-200 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" /> Redo
            </button>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              onClick={() => setShowGrid((g) => !g)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 cursor-pointer ${
                showGrid ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-300'
              }`}
            >
              <Grid className="w-3.5 h-3.5" /> Grid
            </button>
            <div className="flex items-center gap-1">
              <span>Zoom</span>
              <select
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="rounded bg-slate-900 border border-slate-700 px-1.5 py-1 text-white"
              >
                <option value={0.75}>75%</option>
                <option value={1}>100%</option>
                <option value={1.25}>125%</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-slate-300">
              <span className="inline-flex items-center gap-1 font-semibold">
                <Layers className="w-3.5 h-3.5 text-blue-400" /> Layers
              </span>
              <button
                onClick={() => setLayers((l) => [...l, `Layer ${l.length + 1}`])}
                className="text-blue-400 hover:underline cursor-pointer"
              >
                + Layer
              </button>
            </div>
            {layers.map((l, idx) => (
              <button
                key={idx}
                onClick={() => setActiveLayer(idx)}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg cursor-pointer ${
                  activeLayer === idx ? 'bg-blue-600/30 text-white' : 'text-slate-400'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* Canvas Viewport */}
        <div className="lg:col-span-9 rounded-2xl border border-slate-800 bg-[#071224] p-4 overflow-auto flex items-center justify-center min-h-[500px]">
          <div
            className="relative shadow-2xl"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              className="rounded-lg cursor-crosshair touch-none max-w-full h-auto block"
            />
            {showGrid && (
              <div
                className="absolute inset-0 pointer-events-none opacity-25"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, #3b82f6 1px, transparent 1px), linear-gradient(to bottom, #3b82f6 1px, transparent 1px)',
                  backgroundSize: '32px 32px',
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
