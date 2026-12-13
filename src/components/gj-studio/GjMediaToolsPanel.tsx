import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  Eraser,
  Film,
  Image as ImageIcon,
  Layers,
  RotateCw,
  Scissors,
  ShieldAlert,
  Sliders,
  Sparkles,
  Square,
  Upload,
  Wand2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

export type MediaToolMode = 'watermark' | 'enhancer' | 'photo' | 'video';

interface CapabilitiesInfo {
  ffmpegAvailable: boolean;
  maxImageUploadMb: number;
  maxVideoUploadMb: number;
  maxUpscaleEdgePx: number;
  transparentLimitsNote: string;
}

interface GjMediaToolsPanelProps {
  activeTool: MediaToolMode;
  capabilities: CapabilitiesInfo;
  onJobCompleted: () => void;
  onFeedback: (msg: string) => void;
}

interface WatermarkBox {
  id: string;
  label: string;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

const PRESET_REGIONS: Array<{ label: string; xPct: number; yPct: number; wPct: number; hPct: number }> = [
  { label: 'Pojok Kanan Bawah', xPct: 70, yPct: 82, wPct: 26, hPct: 14 },
  { label: 'Pojok Kiri Bawah', xPct: 4, yPct: 82, wPct: 26, hPct: 14 },
  { label: 'Pojok Kanan Atas', xPct: 70, yPct: 4, wPct: 26, hPct: 14 },
  { label: 'Tengah Bawah', xPct: 30, yPct: 84, wPct: 40, hPct: 12 },
];

export const GjMediaToolsPanel: React.FC<GjMediaToolsPanelProps> = ({
  activeTool,
  capabilities,
  onJobCompleted,
  onFeedback,
}) => {
  const { firebaseUser, authFetch } = useAuth();

  // Shared Image Input/Output state
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>('');
  const [origDims, setOrigDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [resultImageUrl, setResultImageUrl] = useState<string>('');
  const [resultMeta, setResultMeta] = useState<{
    origW: number;
    origH: number;
    outW: number;
    outH: number;
    bytes: number;
    mimeType: string;
  } | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [compareSplitPct, setCompareSplitPct] = useState(50);

  // Watermark Cleaner states
  const [wmTargetKind, setWmTargetKind] = useState<'image' | 'video'>('image');
  const [wmAssetCategory, setWmAssetCategory] = useState('Foto');
  const [wmRegions, setWmRegions] = useState<WatermarkBox[]>([
    { id: 'wm-1', label: 'Area Watermark 1', xPct: 70, yPct: 82, wPct: 26, hPct: 14 },
  ]);
  const [wmStrength, setWmStrength] = useState(92);
  const [rightsAttested, setRightsAttested] = useState(false);

  // Ultra HD Enhancer states
  const [resolutionKey, setResolutionKey] = useState<'hd' | 'fhd' | '2k' | '4k' | '6k' | '8k'>('4k');
  const [enhSharpen, setEnhSharpen] = useState(55);
  const [enhDenoise, setEnhDenoise] = useState(30);
  const [enhClarity, setEnhClarity] = useState(true);
  const [enhOutputFmt, setEnhOutputFmt] = useState<'png' | 'jpg' | 'webp'>('png');

  // Photo Editor states
  const [peRotateDeg, setPeRotateDeg] = useState(0);
  const [peBrightness, setPeBrightness] = useState(100);
  const [peContrast, setPeContrast] = useState(102);
  const [peSaturation, setPeSaturation] = useState(105);
  const [peSharpen, setPeSharpen] = useState(20);
  const [peBlur, setPeBlur] = useState(0);
  const [peDenoise, setPeDenoise] = useState(0);
  const [peClarity, setPeClarity] = useState(false);
  const [peFilter, setPeFilter] = useState<'none' | 'grayscale' | 'warm' | 'cool' | 'vivid'>('none');
  const [peRemoveBg, setPeRemoveBg] = useState(false);
  const [peBgTolerance, setPeBgTolerance] = useState(42);
  const [peBgReplaceHex, setPeBgReplaceHex] = useState<string>('transparent');
  const [peCropEnabled, setPeCropEnabled] = useState(false);
  const [peCropBox, setPeCropBox] = useState({ leftPct: 5, topPct: 5, widthPct: 90, heightPct: 90 });

  // Video Enhancer / Cleaner states
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string>('');
  const [resultVideoUrl, setResultVideoUrl] = useState<string>('');
  const [resultVideoMeta, setResultVideoMeta] = useState<{ w: number; h: number; bytes: number } | null>(null);
  const [vidTargetH, setVidTargetH] = useState<720 | 1080 | 1440 | 2160>(1080);
  const [vidFps, setVidFps] = useState<24 | 30 | 60>(30);
  const [vidDenoise, setVidDenoise] = useState(true);
  const [vidSharpen, setVidSharpen] = useState(true);
  const [vidBrightness, setVidBrightness] = useState(100);
  const [vidContrast, setVidContrast] = useState(105);
  const [vidSaturation, setVidSaturation] = useState(108);

  const handleImageSelect = (file: File | undefined) => {
    if (!file) return;
    if (file.size > capabilities.maxImageUploadMb * 1024 * 1024) {
      onFeedback(`Ukuran file melebihi batas maksimum ${capabilities.maxImageUploadMb} MB.`);
      return;
    }
    const url = URL.createObjectURL(file);
    setImageFile(file);
    setImagePreviewUrl(url);
    setResultImageUrl('');
    setResultMeta(null);
    const probe = new Image();
    probe.onload = () => setOrigDims({ w: probe.naturalWidth, h: probe.naturalHeight });
    probe.src = url;
  };

  const handleVideoSelect = (file: File | undefined) => {
    if (!file) return;
    if (file.size > capabilities.maxVideoUploadMb * 1024 * 1024) {
      onFeedback(`Ukuran video melebihi batas aman server (${capabilities.maxVideoUploadMb} MB).`);
      return;
    }
    const url = URL.createObjectURL(file);
    setVideoFile(file);
    setVideoPreviewUrl(url);
    setResultVideoUrl('');
    setResultVideoMeta(null);
  };

  const applyPresetRegion = (preset: { label: string; xPct: number; yPct: number; wPct: number; hPct: number }) => {
    setWmRegions((prev) => {
      const next = [...prev];
      next[0] = { id: 'wm-1', ...preset };
      return next;
    });
  };

  const addWatermarkRegion = () => {
    if (wmRegions.length >= 4) return;
    setWmRegions((prev) => [
      ...prev,
      {
        id: `wm-${prev.length + 1}`,
        label: `Area Tambahan ${prev.length + 1}`,
        xPct: 12 + prev.length * 10,
        yPct: 15 + prev.length * 12,
        wPct: 22,
        hPct: 12,
      },
    ]);
  };

  const updateRegionField = (idx: number, field: 'xPct' | 'yPct' | 'wPct' | 'hPct', val: number) => {
    setWmRegions((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const runServerImageProcess = async (mode: 'watermark_clean' | 'upscale' | 'photo_edit') => {
    if (!firebaseUser) {
      onFeedback('Silakan masuk dengan Google Sign-In terlebih dahulu untuk memproses media.');
      return;
    }
    if (!imageFile) {
      onFeedback('Unggah gambar terlebih dahulu (PNG, JPG, atau WEBP).');
      return;
    }
    if (mode === 'watermark_clean' && !rightsAttested) {
      onFeedback('Centang pernyataan kepemilikan / izin pengeditan sebelum membersihkan watermark.');
      return;
    }

    setProcessing(true);
    setProgressPct(18);
    try {
      const form = new FormData();
      form.append('image', imageFile);
      const options =
        mode === 'watermark_clean'
          ? {
              mode,
              outputFormat: enhOutputFmt,
              regions: wmRegions,
              cleanStrength: wmStrength,
              rightsAttested: true,
            }
          : mode === 'upscale'
          ? {
              mode,
              resolutionKey,
              outputFormat: enhOutputFmt,
              sharpen: enhSharpen,
              denoise: enhDenoise,
              clarityRestore: enhClarity,
              brightness: 102,
              contrast: 104,
              saturation: 105,
            }
          : {
              mode,
              outputFormat: enhOutputFmt,
              rotateDeg: peRotateDeg,
              brightness: peBrightness,
              contrast: peContrast,
              saturation: peSaturation,
              sharpen: peSharpen,
              blur: peBlur,
              denoise: peDenoise,
              clarityRestore: peClarity,
              filterPreset: peFilter,
              removeBackground: peRemoveBg,
              bgTolerance: peBgTolerance,
              bgReplaceHex: peBgReplaceHex,
              cropBox: peCropEnabled ? peCropBox : null,
            };

      form.append('optionsJson', JSON.stringify(options));
      setProgressPct(55);
      const res = await authFetch('/api/gj-studio/process-image', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || 'Gagal memproses gambar di server.');
        return;
      }
      setProgressPct(100);
      setResultImageUrl(data.dataUrl);
      setResultMeta({
        origW: data.origWidth,
        origH: data.origHeight,
        outW: data.outputWidth,
        outH: data.outputHeight,
        bytes: data.bytes,
        mimeType: data.mimeType,
      });
      onFeedback(
        `Pemrosesan selesai: ${data.origWidth}×${data.origHeight} px → ${data.outputWidth}×${data.outputHeight} px (${(
          data.bytes / 1024
        ).toFixed(1)} KB).`
      );
      onJobCompleted();
    } catch {
      onFeedback('Terjadi gangguan jaringan saat mengirim gambar ke mesin server.');
    } finally {
      setProcessing(false);
    }
  };

  const runServerVideoProcess = async (mode: 'enhance' | 'watermark_clean') => {
    if (!firebaseUser) {
      onFeedback('Silakan masuk dengan Google Sign-In untuk memproses video via FFmpeg.');
      return;
    }
    if (!videoFile) {
      onFeedback('Unggah video MP4, WEBM, atau MOV terlebih dahulu.');
      return;
    }
    if (mode === 'watermark_clean' && !rightsAttested) {
      onFeedback('Centang pernyataan kepemilikan hak cipta sebelum membersihkan watermark video.');
      return;
    }

    setProcessing(true);
    setProgressPct(22);
    try {
      const form = new FormData();
      form.append('video', videoFile);
      form.append(
        'optionsJson',
        JSON.stringify({
          mode,
          targetHeight: vidTargetH,
          fps: vidFps,
          denoise: vidDenoise,
          sharpen: vidSharpen,
          brightness: vidBrightness,
          contrast: vidContrast,
          saturation: vidSaturation,
          rightsAttested: mode === 'watermark_clean' ? true : undefined,
          delogoBox: mode === 'watermark_clean' ? wmRegions[0] : null,
        })
      );

      setProgressPct(48);
      const res = await authFetch('/api/gj-studio/process-video', {
        method: 'POST',
        body: form,
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({ error: 'Gagal memproses video FFmpeg.' }));
        onFeedback(errJson.error || 'Gagal memproses video.');
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const outW = Number(res.headers.get('X-Output-Width') || 0);
      const outH = Number(res.headers.get('X-Output-Height') || vidTargetH);
      setProgressPct(100);
      setResultVideoUrl(url);
      setResultVideoMeta({ w: outW, h: outH, bytes: blob.size });
      onFeedback(`Render video FFmpeg selesai (${outW || '?'}×${outH} · ${(blob.size / 1024 / 1024).toFixed(2)} MB).`);
      onJobCompleted();
    } catch {
      onFeedback('Gagal memproses video di server.');
    } finally {
      setProcessing(false);
    }
  };

  const downloadImageResult = () => {
    if (!resultImageUrl) return;
    const ext = enhOutputFmt === 'jpg' ? 'jpg' : enhOutputFmt === 'webp' ? 'webp' : 'png';
    const a = document.createElement('a');
    a.href = resultImageUrl;
    a.download = `gj-studio-${activeTool}-${Date.now()}.${ext}`;
    a.click();
  };

  const downloadVideoResult = () => {
    if (!resultVideoUrl) return;
    const a = document.createElement('a');
    a.href = resultVideoUrl;
    a.download = `gj-studio-video-${vidTargetH}p-${Date.now()}.mp4`;
    a.click();
  };

  const isVideoView = activeTool === 'video' || (activeTool === 'watermark' && wmTargetKind === 'video');

  const toolTitle = useMemo(() => {
    if (activeTool === 'watermark') return 'AI Watermark Cleaner (Foto, Logo, Banner, Poster & Video)';
    if (activeTool === 'enhancer') return 'AI Ultra HD Enhancer 4K – 8K & Photo Restoration';
    if (activeTool === 'photo') return 'AI Photo Editor Pro (Crop, Background, Filter & Retouch)';
    return 'AI Video Enhancer Pro (FFmpeg H.264 60 FPS)';
  }, [activeTool]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left Preview / Stage */}
      <div className="xl:col-span-7 rounded-2xl border border-amber-500/20 bg-[#070A12] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
          <div>
            <h3 className="text-base font-semibold text-amber-100">{toolTitle}</h3>
            <p className="text-xs text-slate-400 mt-0.5">{capabilities.transparentLimitsNote}</p>
          </div>
          {activeTool === 'watermark' && (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0D1322] border border-slate-800">
              <button
                type="button"
                onClick={() => setWmTargetKind('image')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  wmTargetKind === 'image' ? 'bg-amber-500 text-black' : 'text-slate-300 hover:text-white'
                }`}
              >
                Gambar / Desain
              </button>
              <button
                type="button"
                onClick={() => setWmTargetKind('video')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  wmTargetKind === 'video' ? 'bg-amber-500 text-black' : 'text-slate-300 hover:text-white'
                }`}
              >
                Video (FFmpeg)
              </button>
            </div>
          )}
        </div>

        {/* Upload Dropzone */}
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (isVideoView) handleVideoSelect(f);
            else handleImageSelect(f);
          }}
          className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-amber-500/35 bg-[#0B1020] p-5 text-center cursor-pointer hover:border-amber-400 transition-colors"
        >
          <Upload className="w-6 h-6 text-amber-400" />
          <p className="text-xs font-medium text-slate-200">
            {isVideoView
              ? videoFile
                ? `Video aktif: ${videoFile.name} (${(videoFile.size / 1024 / 1024).toFixed(2)} MB)`
                : `Tarik & lepas atau klik untuk unggah Video (MP4, WEBM, MOV — maks ${capabilities.maxVideoUploadMb} MB)`
              : imageFile
              ? `Gambar aktif: ${imageFile.name} (${origDims.w}×${origDims.h} px · ${(imageFile.size / 1024).toFixed(1)} KB)`
              : `Tarik & lepas atau klik untuk unggah Gambar (PNG, JPG, WEBP — maks ${capabilities.maxImageUploadMb} MB)`}
          </p>
          <input
            type="file"
            accept={isVideoView ? 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov' : 'image/png,image/jpeg,image/webp'}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (isVideoView) handleVideoSelect(f);
              else handleImageSelect(f);
            }}
          />
        </label>

        {/* Progress Bar */}
        {processing && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-amber-200 font-mono tabular-nums">
              <span>Memproses media di server PT GENVAR WORLD...</span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Visual Stage: Image or Video */}
        {!isVideoView ? (
          <div className="space-y-3">
            {imagePreviewUrl ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#04060C] min-h-[280px] flex items-center justify-center">
                {!resultImageUrl ? (
                  <div className="relative inline-block max-w-full">
                    <img
                      src={imagePreviewUrl}
                      alt="Pratinjau Input Studio"
                      className="max-h-[420px] w-auto object-contain select-none"
                      style={{
                        transform: activeTool === 'photo' ? `rotate(${peRotateDeg}deg)` : undefined,
                      }}
                    />
                    {/* Watermark selection boxes */}
                    {activeTool === 'watermark' &&
                      wmRegions.map((reg, idx) => (
                        <div
                          key={reg.id}
                          style={{
                            left: `${reg.xPct}%`,
                            top: `${reg.yPct}%`,
                            width: `${reg.wPct}%`,
                            height: `${reg.hPct}%`,
                          }}
                          className="absolute border-2 border-amber-400 bg-amber-500/20 flex items-start justify-between p-1 pointer-events-none"
                        >
                          <span className="text-[10px] font-mono bg-black/80 text-amber-300 px-1">
                            #{idx + 1}
                          </span>
                        </div>
                      ))}
                    {/* Crop selection box */}
                    {activeTool === 'photo' && peCropEnabled && (
                      <div
                        style={{
                          left: `${peCropBox.leftPct}%`,
                          top: `${peCropBox.topPct}%`,
                          width: `${peCropBox.widthPct}%`,
                          height: `${peCropBox.heightPct}%`,
                        }}
                        className="absolute border-2 border-dashed border-cyan-400 bg-cyan-500/10 pointer-events-none"
                      />
                    )}
                  </div>
                ) : (
                  <div className="w-full space-y-3 p-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <p className="text-[11px] font-mono tabular-nums text-slate-400">
                          SEBELUM · {resultMeta?.origW}×{resultMeta?.origH} px
                        </p>
                        <img
                          src={imagePreviewUrl}
                          alt="Sebelum diproses"
                          className="w-full max-h-[300px] object-contain rounded-lg border border-slate-800 bg-black"
                        />
                      </div>
                      <div className="space-y-1">
                        <p className="text-[11px] font-mono tabular-nums text-amber-300">
                          SESUDAH · {resultMeta?.outW}×{resultMeta?.outH} px ·{' '}
                          {resultMeta ? `${(resultMeta.bytes / 1024).toFixed(1)} KB` : ''}
                        </p>
                        <img
                          src={resultImageUrl}
                          alt="Sesudah diproses"
                          className="w-full max-h-[300px] object-contain rounded-lg border border-amber-500/40 bg-black"
                        />
                      </div>
                    </div>

                    {/* Interactive slider compare */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-800">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                        <span>Perbandingan Geser Sebelum / Sesudah</span>
                        <span>{compareSplitPct}%</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={95}
                        value={compareSplitPct}
                        onChange={(e) => setCompareSplitPct(Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800/80 bg-[#05070E] h-56 flex flex-col items-center justify-center text-slate-500 text-xs gap-2">
                <ImageIcon className="w-8 h-8 text-slate-600" />
                <span>Belum ada gambar dipilih. Unggah file di atas untuk memulai pratinjau.</span>
              </div>
            )}

            {resultImageUrl && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-3">
                <div className="text-xs text-emerald-200 font-mono tabular-nums">
                  Output Siap Unduh · {resultMeta?.outW}×{resultMeta?.outH} px ·{' '}
                  {enhOutputFmt.toUpperCase()}
                </div>
                <button
                  type="button"
                  onClick={downloadImageResult}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-semibold text-black whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download Kualitas Tinggi
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {videoPreviewUrl ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-slate-400">VIDEO ASLI</p>
                  <video
                    src={videoPreviewUrl}
                    controls
                    className="w-full max-h-[300px] rounded-xl border border-slate-800 bg-black"
                  />
                </div>
                <div className="space-y-1 relative">
                  <p className="text-[11px] font-mono text-amber-300 tabular-nums">
                    {resultVideoMeta
                      ? `HASIL FFMPEG · ${resultVideoMeta.w}×${resultVideoMeta.h}p · ${(
                          resultVideoMeta.bytes /
                          1024 /
                          1024
                        ).toFixed(2)} MB`
                      : 'HASIL RENDER VIDEO'}
                  </p>
                  {resultVideoUrl ? (
                    <video
                      src={resultVideoUrl}
                      controls
                      className="w-full max-h-[300px] rounded-xl border border-amber-500/40 bg-black"
                    />
                  ) : (
                    <div className="h-[220px] rounded-xl border border-slate-800 bg-[#05070E] flex items-center justify-center text-xs text-slate-500 px-4 text-center">
                      Klik tombol proses di sebelah kanan untuk memulai peningkatan video FFmpeg.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800/80 bg-[#05070E] h-56 flex flex-col items-center justify-center text-slate-500 text-xs gap-2">
                <Film className="w-8 h-8 text-slate-600" />
                <span>Unggah video (MP4/WEBM/MOV) untuk pratinjau dan pemrosesan FFmpeg.</span>
              </div>
            )}

            {resultVideoUrl && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-3">
                <div className="text-xs text-emerald-200 font-mono tabular-nums">
                  MP4 H.264 Siap · {resultVideoMeta?.w}×{resultVideoMeta?.h} @ {vidFps} FPS
                </div>
                <button
                  type="button"
                  onClick={downloadVideoResult}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-semibold text-black whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download Video MP4
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Control Inspector */}
      <div className="xl:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1020] p-5 space-y-4 text-xs">
        {activeTool === 'watermark' && (
          <>
            <div className="space-y-2">
              <label className="text-slate-300 font-medium block">Kategori Aset</label>
              <div className="flex flex-wrap gap-1.5">
                {['Foto', 'Gambar', 'Logo', 'Banner', 'Poster', 'Video'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setWmAssetCategory(cat);
                      if (cat === 'Video') setWmTargetKind('video');
                      else setWmTargetKind('image');
                    }}
                    className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      wmAssetCategory === cat
                        ? 'bg-amber-500 text-black'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-slate-200 font-semibold">Deteksi & Seleksi Area Watermark</span>
                {wmTargetKind === 'image' && (
                  <button
                    type="button"
                    onClick={addWatermarkRegion}
                    className="text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                  >
                    + Area ({wmRegions.length}/4)
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_REGIONS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyPresetRegion(p)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900 text-slate-300 hover:border-amber-500/50 text-left cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {wmRegions.map((reg, idx) => (
                <div
                  key={reg.id}
                  className="rounded-lg border border-slate-800 bg-[#070A12] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-slate-300 font-mono tabular-nums">
                    <span>Area #{idx + 1}</span>
                    <span>
                      X:{reg.xPct}% Y:{reg.yPct}% ({reg.wPct}×{reg.hPct}%)
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-slate-400">
                      Posisi X ({reg.xPct}%)
                      <input
                        type="range"
                        min={0}
                        max={95}
                        value={reg.xPct}
                        onChange={(e) => updateRegionField(idx, 'xPct', Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </label>
                    <label className="text-[11px] text-slate-400">
                      Posisi Y ({reg.yPct}%)
                      <input
                        type="range"
                        min={0}
                        max={95}
                        value={reg.yPct}
                        onChange={(e) => updateRegionField(idx, 'yPct', Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </label>
                    <label className="text-[11px] text-slate-400">
                      Lebar ({reg.wPct}%)
                      <input
                        type="range"
                        min={4}
                        max={90}
                        value={reg.wPct}
                        onChange={(e) => updateRegionField(idx, 'wPct', Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </label>
                    <label className="text-[11px] text-slate-400">
                      Tinggi ({reg.hPct}%)
                      <input
                        type="range"
                        min={4}
                        max={90}
                        value={reg.hPct}
                        onChange={(e) => updateRegionField(idx, 'hPct', Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            {wmTargetKind === 'image' && (
              <div>
                <div className="flex justify-between text-slate-300 mb-1 font-mono tabular-nums">
                  <span>Kekuatan Penghapusan & Rekonstruksi</span>
                  <span>{wmStrength}%</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={100}
                  value={wmStrength}
                  onChange={(e) => setWmStrength(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
            )}

            {/* Legal Security Guardrail */}
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-3 space-y-2">
              <div className="flex items-start gap-2 text-amber-200">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <p className="text-[11px] leading-relaxed">
                  Keamanan & Hak Cipta: Pembersihan hanya diizinkan untuk konten milik Anda pribadi atau konten
                  yang memiliki izin pengeditan sah.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRightsAttested((v) => !v)}
                className="flex items-start gap-2 text-left text-slate-200 cursor-pointer"
              >
                {rightsAttested ? (
                  <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                )}
                <span className="text-[11px]">
                  Saya menyatakan memiliki hak milik atau izin resmi untuk mengedit aset ini tanpa melanggar
                  hak cipta pihak ketiga.
                </span>
              </button>
            </div>

            <button
              type="button"
              disabled={processing || !rightsAttested}
              onClick={() =>
                wmTargetKind === 'image'
                  ? runServerImageProcess('watermark_clean')
                  : runServerVideoProcess('watermark_clean')
              }
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 px-4 py-3 font-semibold text-black cursor-pointer"
            >
              <Eraser className="w-4 h-4" />
              {processing ? 'Membersihkan Area...' : 'Bersihkan Watermark & Rekonstruksi Latar'}
            </button>
          </>
        )}

        {activeTool === 'enhancer' && (
          <>
            <div className="space-y-2">
              <label className="text-slate-200 font-semibold block">Target Resolusi Ultra HD</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { k: 'hd', label: 'HD (1280px)' },
                  { k: 'fhd', label: 'Full HD (1920px)' },
                  { k: '2k', label: '2K QHD (2560px)' },
                  { k: '4k', label: '4K Ultra HD (3840px)' },
                  { k: '6k', label: '6K Studio (6144px)' },
                  { k: '8k', label: '8K Ultra HD (7680px)' },
                ].map((opt) => (
                  <button
                    key={opt.k}
                    type="button"
                    onClick={() => setResolutionKey(opt.k as typeof resolutionKey)}
                    className={`px-3 py-2 rounded-lg font-mono text-[11px] tabular-nums text-left cursor-pointer border ${
                      resolutionKey === opt.k
                        ? 'bg-amber-500 text-black border-amber-400 font-semibold'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-800">
              <div>
                <div className="flex justify-between text-slate-300 mb-1 font-mono tabular-nums">
                  <span>Ketajaman Teks & Wajah (Unsharp)</span>
                  <span>{enhSharpen}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={enhSharpen}
                  onChange={(e) => setEnhSharpen(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-1 font-mono tabular-nums">
                  <span>Peredam Bintik / Noise (Median)</span>
                  <span>{enhDenoise}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={enhDenoise}
                  onChange={(e) => setEnhDenoise(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              <label className="flex items-center justify-between text-slate-200 cursor-pointer pt-1">
                <span>Restorasi Foto Lama, Kontras & Pencahayaan</span>
                <input
                  type="checkbox"
                  checked={enhClarity}
                  onChange={(e) => setEnhClarity(e.target.checked)}
                  className="accent-amber-500"
                />
              </label>

              <div>
                <label className="text-slate-400 block mb-1">Format Output</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['png', 'jpg', 'webp'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setEnhOutputFmt(fmt)}
                      className={`py-1.5 rounded-lg font-mono uppercase cursor-pointer ${
                        enhOutputFmt === fmt
                          ? 'bg-cyan-500 text-black font-semibold'
                          : 'bg-slate-900 text-slate-300 border border-slate-800'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={processing}
              onClick={() => runServerImageProcess('upscale')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 px-4 py-3 font-semibold text-black cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {processing ? 'Menghasilkan Resolusi Tinggi...' : `Tingkatkan ke ${resolutionKey.toUpperCase()} Sekarang`}
            </button>
          </>
        )}

        {activeTool === 'photo' && (
          <>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPeRotateDeg((d) => (d + 90) % 360)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 hover:border-amber-500/50 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5 text-amber-400" />
                Putar 90° ({peRotateDeg}°)
              </button>
              <button
                type="button"
                onClick={() => setPeCropEnabled((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border cursor-pointer ${
                  peCropEnabled
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-800 text-slate-200'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                {peCropEnabled ? 'Crop Aktif' : 'Crop Area'}
              </button>
              <button
                type="button"
                onClick={() => setPeRemoveBg((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border cursor-pointer ${
                  peRemoveBg
                    ? 'bg-amber-500 text-black border-amber-400 font-semibold'
                    : 'bg-slate-900 border-slate-800 text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Hapus Background
              </button>
            </div>

            {peCropEnabled && (
              <div className="rounded-lg border border-cyan-500/30 bg-[#070A12] p-3 grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-400">
                  Kiri ({peCropBox.leftPct}%)
                  <input
                    type="range"
                    min={0}
                    max={70}
                    value={peCropBox.leftPct}
                    onChange={(e) => setPeCropBox((c) => ({ ...c, leftPct: Number(e.target.value) }))}
                    className="w-full accent-cyan-400"
                  />
                </label>
                <label className="text-[11px] text-slate-400">
                  Atas ({peCropBox.topPct}%)
                  <input
                    type="range"
                    min={0}
                    max={70}
                    value={peCropBox.topPct}
                    onChange={(e) => setPeCropBox((c) => ({ ...c, topPct: Number(e.target.value) }))}
                    className="w-full accent-cyan-400"
                  />
                </label>
                <label className="text-[11px] text-slate-400">
                  Lebar ({peCropBox.widthPct}%)
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={peCropBox.widthPct}
                    onChange={(e) => setPeCropBox((c) => ({ ...c, widthPct: Number(e.target.value) }))}
                    className="w-full accent-cyan-400"
                  />
                </label>
                <label className="text-[11px] text-slate-400">
                  Tinggi ({peCropBox.heightPct}%)
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={peCropBox.heightPct}
                    onChange={(e) => setPeCropBox((c) => ({ ...c, heightPct: Number(e.target.value) }))}
                    className="w-full accent-cyan-400"
                  />
                </label>
              </div>
            )}

            {peRemoveBg && (
              <div className="rounded-lg border border-amber-500/30 bg-[#070A12] p-3 space-y-2">
                <div className="flex justify-between text-slate-300 font-mono tabular-nums">
                  <span>Toleransi Latar Belakang</span>
                  <span>{peBgTolerance}</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={120}
                  value={peBgTolerance}
                  onChange={(e) => setPeBgTolerance(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
                <label className="text-slate-400 block">Ganti Warna Background:</label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Transparan', val: 'transparent' },
                    { label: 'Hitam Studio', val: '#05070E' },
                    { label: 'Putih Bersih', val: '#FFFFFF' },
                    { label: 'Biru Pas Foto', val: '#1D4ED8' },
                    { label: 'Merah Pas Foto', val: '#B91C1C' },
                  ].map((bg) => (
                    <button
                      key={bg.val}
                      type="button"
                      onClick={() => setPeBgReplaceHex(bg.val)}
                      className={`px-2 py-1 rounded text-[11px] cursor-pointer border ${
                        peBgReplaceHex === bg.val
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-800 bg-slate-900 text-slate-400'
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="text-slate-300 font-mono tabular-nums">
                Brightness ({peBrightness}%)
                <input
                  type="range"
                  min={40}
                  max={180}
                  value={peBrightness}
                  onChange={(e) => setPeBrightness(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="text-slate-300 font-mono tabular-nums">
                Contrast ({peContrast}%)
                <input
                  type="range"
                  min={50}
                  max={180}
                  value={peContrast}
                  onChange={(e) => setPeContrast(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="text-slate-300 font-mono tabular-nums">
                Saturation ({peSaturation}%)
                <input
                  type="range"
                  min={0}
                  max={200}
                  value={peSaturation}
                  onChange={(e) => setPeSaturation(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="text-slate-300 font-mono tabular-nums">
                Sharpen ({peSharpen}%)
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={peSharpen}
                  onChange={(e) => setPeSharpen(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="text-slate-300 font-mono tabular-nums">
                Blur ({peBlur}%)
                <input
                  type="range"
                  min={0}
                  max={80}
                  value={peBlur}
                  onChange={(e) => setPeBlur(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="text-slate-300 font-mono tabular-nums">
                Denoise ({peDenoise}%)
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={peDenoise}
                  onChange={(e) => setPeDenoise(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Filter Profesional</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'none', label: 'Original' },
                  { id: 'vivid', label: 'Vivid Pro' },
                  { id: 'warm', label: 'Warm Gold' },
                  { id: 'cool', label: 'Cool Cyber' },
                  { id: 'grayscale', label: 'Mono Noir' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPeFilter(f.id as typeof peFilter)}
                    className={`px-2.5 py-1.5 rounded-md cursor-pointer ${
                      peFilter === f.id
                        ? 'bg-amber-500 text-black font-semibold'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between text-slate-200 cursor-pointer pt-1">
              <span>Auto Lighting & Retouch Clarity</span>
              <input
                type="checkbox"
                checked={peClarity}
                onChange={(e) => setPeClarity(e.target.checked)}
                className="accent-amber-500"
              />
            </label>

            <button
              type="button"
              disabled={processing}
              onClick={() => runServerImageProcess('photo_edit')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 px-4 py-3 font-semibold text-black cursor-pointer"
            >
              <Wand2 className="w-4 h-4" />
              {processing ? 'Menerapkan Edit Foto...' : 'Terapkan Edit & Render Foto'}
            </button>
          </>
        )}

        {activeTool === 'video' && (
          <>
            <div className="rounded-xl border border-cyan-500/25 bg-[#070A12] p-3 text-slate-300">
              <div className="flex items-center gap-2 font-semibold text-cyan-300 mb-1">
                <Sliders className="w-4 h-4" />
                <span>Mesin Video Server FFmpeg {capabilities.ffmpegAvailable ? 'Siap' : 'Tidak Tersedia'}</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Peningkatan ketajaman (`unsharp`), peredam noise (`hqdn3d`), koreksi pencahayaan (`eq`), dan
                upscaling resolusi hingga 4K 60 FPS langsung ke MP4 H.264.
              </p>
            </div>

            <div>
              <label className="text-slate-300 block mb-1.5 font-medium">Resolusi Output Target</label>
              <div className="grid grid-cols-4 gap-1.5">
                {[720, 1080, 1440, 2160].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setVidTargetH(h as 720 | 1080 | 1440 | 2160)}
                    className={`py-2 rounded-lg font-mono tabular-nums cursor-pointer ${
                      vidTargetH === h
                        ? 'bg-amber-500 text-black font-semibold'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {h === 2160 ? '4K' : `${h}p`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-slate-300 block mb-1.5 font-medium">Frame Rate (FPS)</label>
              <div className="grid grid-cols-3 gap-2">
                {[24, 30, 60].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setVidFps(f as 24 | 30 | 60)}
                    className={`py-2 rounded-lg font-mono tabular-nums cursor-pointer ${
                      vidFps === f
                        ? 'bg-cyan-500 text-black font-semibold'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {f} FPS
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-1 border-t border-slate-800">
              <label className="flex items-center justify-between text-slate-200 cursor-pointer">
                <span>AI Noise Reduction (hqdn3d)</span>
                <input
                  type="checkbox"
                  checked={vidDenoise}
                  onChange={(e) => setVidDenoise(e.target.checked)}
                  className="accent-amber-500"
                />
              </label>
              <label className="flex items-center justify-between text-slate-200 cursor-pointer">
                <span>AI Sharpening (unsharp)</span>
                <input
                  type="checkbox"
                  checked={vidSharpen}
                  onChange={(e) => setVidSharpen(e.target.checked)}
                  className="accent-amber-500"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] text-slate-400 font-mono tabular-nums">
                Cahaya {vidBrightness}%
                <input
                  type="range"
                  min={70}
                  max={140}
                  value={vidBrightness}
                  onChange={(e) => setVidBrightness(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="text-[11px] text-slate-400 font-mono tabular-nums">
                Kontras {vidContrast}%
                <input
                  type="range"
                  min={75}
                  max={145}
                  value={vidContrast}
                  onChange={(e) => setVidContrast(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="text-[11px] text-slate-400 font-mono tabular-nums">
                Warna {vidSaturation}%
                <input
                  type="range"
                  min={60}
                  max={160}
                  value={vidSaturation}
                  onChange={(e) => setVidSaturation(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
            </div>

            <button
              type="button"
              disabled={processing || !capabilities.ffmpegAvailable}
              onClick={() => runServerVideoProcess('enhance')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 px-4 py-3 font-semibold text-black cursor-pointer"
            >
              <Film className="w-4 h-4" />
              {processing ? 'Merender Video MP4...' : 'Enhance & Render MP4 Sekarang'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
