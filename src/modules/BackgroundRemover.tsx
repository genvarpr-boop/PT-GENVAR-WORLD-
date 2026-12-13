import React, { useEffect, useRef, useState } from 'react';
import { Upload, Eraser, Brush, Download, Wand2, RotateCcw } from 'lucide-react';
import { ModuleGuide } from '../components/ModuleGuide.tsx';

export const BackgroundRemover: React.FC = () => {
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [tolerance, setTolerance] = useState(42);
  const [tool, setTool] = useState<'erase' | 'restore'>('erase');
  const [brushSize, setBrushSize] = useState(24);
  const [bgMode, setBgMode] = useState<'transparent' | 'white' | 'custom'>('transparent');
  const [customBg, setCustomBg] = useState('#1D4ED8');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalDataRef = useRef<ImageData | null>(null);
  const isDrawingRef = useRef(false);

  const loadImageToCanvas = (img: HTMLImageElement) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const maxW = 720;
    const scale = Math.min(1, maxW / img.width);
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    originalDataRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
  };

  useEffect(() => {
    if (sourceImg) loadImageToCanvas(sourceImg);
  }, [sourceImg]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => setSourceImg(img);
  };

  const runAutoRemoveBackground = () => {
    const canvas = canvasRef.current;
    if (!canvas || !originalDataRef.current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const src = originalDataRef.current;
    const out = ctx.createImageData(src.width, src.height);
    const d = src.data;
    const o = out.data;

    // Sample 4 corners to estimate dominant backdrop color
    const corners = [
      0,
      (src.width - 1) * 4,
      (src.height - 1) * src.width * 4,
      (src.width * src.height - 1) * 4,
    ];
    let bgR = 0,
      bgG = 0,
      bgB = 0;
    corners.forEach((idx) => {
      bgR += d[idx];
      bgG += d[idx + 1];
      bgB += d[idx + 2];
    });
    bgR /= 4;
    bgG /= 4;
    bgB /= 4;

    for (let i = 0; i < d.length; i += 4) {
      const dr = d[i] - bgR;
      const dg = d[i + 1] - bgG;
      const db = d[i + 2] - bgB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      o[i] = d[i];
      o[i + 1] = d[i + 1];
      o[i + 2] = d[i + 2];
      if (dist < tolerance) {
        o[i + 3] = 0;
      } else if (dist < tolerance + 20) {
        o[i + 3] = Math.round(((dist - tolerance) / 20) * 255);
      } else {
        o[i + 3] = d[i + 3];
      }
    }
    ctx.putImageData(out, 0, 0);
  };

  const applyManualStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas || !originalDataRef.current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * canvas.height);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const orig = originalDataRef.current.data;
    const cur = imgData.data;
    const r = brushSize;

    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const px = x + dx;
        const py = y + dy;
        if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) continue;
        const idx = (py * canvas.width + px) * 4;
        if (tool === 'erase') {
          cur[idx + 3] = 0;
        } else {
          cur[idx] = orig[idx];
          cur[idx + 1] = orig[idx + 1];
          cur[idx + 2] = orig[idx + 2];
          cur[idx + 3] = orig[idx + 3];
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  };

  const handleExport = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const ectx = exportCanvas.getContext('2d');
    if (!ectx) return;

    if (bgMode === 'white') {
      ectx.fillStyle = '#FFFFFF';
      ectx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    } else if (bgMode === 'custom') {
      ectx.fillStyle = customBg;
      ectx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    }
    ectx.drawImage(canvas, 0, 0);

    const a = document.createElement('a');
    a.href = exportCanvas.toDataURL('image/png');
    a.download = `gjtv-bg-removed-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="BACKGROUND REMOVER HD"
        subtitle="Penghapus latar belakang foto berbasis pemrosesan piksel kanvas HD dengan kuas hapus/pulihkan manual dan ekspor PNG transparan."
        stepsId={[
          'Unggah gambar dari perangkat Anda.',
          'Atur sensitivitas (Tolerance) lalu klik Remove Background.',
          'Sempurnakan tepi objek dengan Manual Eraser atau Restore Brush.',
          'Pilih latar belakang Transparan, Putih, atau Warna Kustom lalu unduh HD PNG.',
        ]}
        stepsEn={[
          'Upload any portrait or product photo from your device.',
          'Adjust edge tolerance and click Remove Background.',
          'Refine edges cleanly with Manual Eraser and Restore Brush.',
          'Choose Transparent, White, or Custom backdrop and export HD PNG.',
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#071224] p-4 flex flex-col items-center justify-center min-h-[380px]">
          {!sourceImg ? (
            <label className="flex flex-col items-center gap-3 p-10 border-2 border-dashed border-slate-700 rounded-2xl cursor-pointer hover:border-blue-500 text-center">
              <Upload className="w-8 h-8 text-blue-400" />
              <span className="text-sm font-semibold text-white">
                Unggah Foto untuk Dihapus Latar Belakangnya
              </span>
              <span className="text-xs text-slate-400">Mendukung PNG, JPG, WebP</span>
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
          ) : (
            <div
              className="rounded-xl overflow-hidden border border-slate-700"
              style={{
                backgroundColor:
                  bgMode === 'white'
                    ? '#FFFFFF'
                    : bgMode === 'custom'
                    ? customBg
                    : undefined,
                backgroundImage:
                  bgMode === 'transparent'
                    ? 'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)'
                    : undefined,
                backgroundSize: bgMode === 'transparent' ? '20px 20px' : undefined,
                backgroundPosition: bgMode === 'transparent' ? '0 0, 0 10px, 10px -10px, -10px 0px' : undefined,
              }}
            >
              <canvas
                ref={canvasRef}
                onPointerDown={(e) => {
                  isDrawingRef.current = true;
                  applyManualStroke(e);
                }}
                onPointerMove={applyManualStroke}
                onPointerUp={() => (isDrawingRef.current = false)}
                onPointerLeave={() => (isDrawingRef.current = false)}
                className="max-w-full h-auto block cursor-crosshair touch-none"
              />
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4 text-xs">
          <label className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 py-2 text-slate-200 cursor-pointer hover:bg-slate-800">
            <Upload className="w-4 h-4 text-blue-400" />
            Ganti Gambar
            <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          </label>

          <div>
            <label className="text-slate-400 block mb-1">
              Sensitivitas Deteksi Latar ({tolerance})
            </label>
            <input
              type="range"
              min={10}
              max={140}
              value={tolerance}
              onChange={(e) => setTolerance(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <button
            onClick={runAutoRemoveBackground}
            disabled={!sourceImg}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            <Wand2 className="w-4 h-4" /> Remove Background
          </button>

          <div className="pt-2 border-t border-slate-800 space-y-2">
            <p className="font-semibold text-white">Kuas Manual Presisi</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTool('erase')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 cursor-pointer ${
                  tool === 'erase' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-slate-300'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" /> Manual Eraser
              </button>
              <button
                onClick={() => setTool('restore')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 cursor-pointer ${
                  tool === 'restore' ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-300'
                }`}
              >
                <Brush className="w-3.5 h-3.5" /> Restore Brush
              </button>
            </div>
            <label className="text-slate-400 block">Ukuran Kuas ({brushSize}px)</label>
            <input
              type="range"
              min={4}
              max={64}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-2">
            <p className="font-semibold text-white">Pilihan Latar Output</p>
            <div className="grid grid-cols-3 gap-1.5">
              {(['transparent', 'white', 'custom'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setBgMode(m)}
                  className={`py-1.5 rounded-lg capitalize cursor-pointer ${
                    bgMode === m ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            {bgMode === 'custom' && (
              <input
                type="color"
                value={customBg}
                onChange={(e) => setCustomBg(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-700 bg-slate-900"
              />
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <button
              onClick={() => sourceImg && loadImageToCanvas(sourceImg)}
              disabled={!sourceImg}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              onClick={handleExport}
              disabled={!sourceImg}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export HD PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
