import React, { useRef, useState } from 'react';
import {
  Camera,
  Eraser,
  Image as ImageIcon,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { MasterStudioConfigItem } from '../../types/ecosystem.ts';

interface LogoAndBgStudioPanelProps {
  section: 'logo' | 'background' | 'welcome';
  draft: MasterStudioConfigItem;
  onChange: (updater: (prev: MasterStudioConfigItem) => MasterStudioConfigItem) => void;
  onSaveMedia: (payload: {
    folder: string;
    title: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    mediaUrl: string;
    usedInSlots: string[];
  }) => Promise<void>;
}

export const LogoAndBgStudioPanel: React.FC<LogoAndBgStudioPanelProps> = ({
  section,
  draft,
  onChange,
  onSaveMedia,
}) => {
  const logo = draft.logoConfigJson;
  const bg = draft.backgroundConfigJson;
  const welcome = draft.welcomeConfigJson;

  const [bgRemoveTol, setBgRemoveTol] = useState(32);
  const [logoTargetSlot, setLogoTargetSlot] = useState<
    'mainLogoUrl' | 'dashboardLogoUrl' | 'loginLogoUrl' | 'loadingLogoUrl' | 'faviconUrl'
  >('mainLogoUrl');
  const [pageOverrideKey, setPageOverrideKey] = useState('Homepage');
  const [statusMsg, setStatusMsg] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleFileUpload = (
    file: File | undefined,
    acceptType: 'image' | 'video',
    onLoaded: (dataUrl: string, file: File) => void
  ) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setStatusMsg('Ukuran file maksimal 8 MB agar optimal di browser dan database.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded(reader.result, file);
      }
    };
    if (acceptType === 'image' || acceptType === 'video') {
      reader.readAsDataURL(file);
    }
  };

  // Client-side Canvas color-key background remover for uploaded logo
  const handleRemoveLogoBackground = () => {
    const src = logo[logoTargetSlot] || logo.mainLogoUrl;
    if (!src) {
      setStatusMsg('Unggah atau pilih logo terlebih dahulu sebelum menghapus latar.');
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = Math.min(512, img.width || 256);
      canvas.height = Math.min(512, img.height || 256);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      // Sample top-left pixel as backdrop key color
      const kr = d[0];
      const kg = d[1];
      const kb = d[2];
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.sqrt(
          (d[i] - kr) ** 2 + (d[i + 1] - kg) ** 2 + (d[i + 2] - kb) ** 2
        );
        if (dist <= bgRemoveTol) {
          d[i + 3] = 0;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      const transparentPng = canvas.toDataURL('image/png');
      onChange((prev) => ({
        ...prev,
        logoConfigJson: {
          ...prev.logoConfigJson,
          [logoTargetSlot]: transparentPng,
          previousLogos: [
            src,
            ...(prev.logoConfigJson.previousLogos || []).slice(0, 4),
          ],
        },
      }));
      setStatusMsg('Latar logo berhasil dibuat transparan (PNG Alpha).');
    };
    img.src = src;
  };

  if (section === 'logo') {
    const activeLogoPreview = logo[logoTargetSlot] || logo.mainLogoUrl;
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">1. Master Logo Editor PT GENVAR WORLD</h2>
            <p className="text-xs text-slate-400">
              Unggah dari galeri HP/komputer atau kamera, atur ukuran, posisi, animasi, 3D glow, & hapus background PNG.
            </p>
          </div>
          <select
            value={logoTargetSlot}
            onChange={(e) => setLogoTargetSlot(e.target.value as typeof logoTargetSlot)}
            className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-semibold text-white"
          >
            <option value="mainLogoUrl">Logo Utama Website</option>
            <option value="dashboardLogoUrl">Logo Dashboard</option>
            <option value="loginLogoUrl">Logo Halaman Login</option>
            <option value="loadingLogoUrl">Logo Loading / Welcome</option>
            <option value="faviconUrl">Favicon Website</option>
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#071224] p-5 flex flex-col items-center justify-center gap-4">
            <div
              className="w-40 h-40 rounded-2xl border border-slate-700 flex items-center justify-center overflow-hidden p-3"
              style={{
                backgroundColor: logo.backdropColor || '#0B1A33',
                boxShadow: logo.glow3dEnabled
                  ? `0 0 28px ${logo.glowColor || '#3B82F6'}66`
                  : undefined,
              }}
            >
              {activeLogoPreview ? (
                <img
                  src={activeLogoPreview}
                  alt="Logo Preview"
                  style={{
                    width: `${Math.min(120, Math.max(24, logo.sizePx || 48))}px`,
                    opacity: logo.opacity ?? 1,
                    filter: logo.shadowEnabled ? 'drop-shadow(0 6px 12px rgba(0,0,0,0.6))' : undefined,
                  }}
                  className="object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400 text-center">
                  Belum ada custom logo di slot ini (memakai emblem SVG resmi).
                </span>
              )}
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 text-xs font-bold text-white cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Galeri / PC
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) =>
                    handleFileUpload(e.target.files?.[0], 'image', async (dataUrl, file) => {
                      onChange((prev) => ({
                        ...prev,
                        logoConfigJson: {
                          ...prev.logoConfigJson,
                          previousLogos: prev.logoConfigJson[logoTargetSlot]
                            ? [
                                prev.logoConfigJson[logoTargetSlot],
                                ...(prev.logoConfigJson.previousLogos || []).slice(0, 4),
                              ]
                            : prev.logoConfigJson.previousLogos,
                          [logoTargetSlot]: dataUrl,
                        },
                      }));
                      await onSaveMedia({
                        folder: 'Logo',
                        title: `Logo ${logoTargetSlot}`,
                        fileName: file.name,
                        mimeType: file.type,
                        sizeBytes: file.size,
                        mediaUrl: dataUrl,
                        usedInSlots: [logoTargetSlot],
                      });
                      setStatusMsg(`Logo "${file.name}" diunggah ke ${logoTargetSlot}.`);
                    })
                  }
                />
              </label>

              <label className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-950/60 hover:bg-emerald-900/60 px-3 py-2 text-xs font-bold text-emerald-200 cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                Foto Kamera HP
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) =>
                    handleFileUpload(e.target.files?.[0], 'image', (dataUrl) => {
                      onChange((prev) => ({
                        ...prev,
                        logoConfigJson: {
                          ...prev.logoConfigJson,
                          [logoTargetSlot]: dataUrl,
                        },
                      }));
                      setStatusMsg('Foto kamera langsung diterapkan ke slot logo.');
                    })
                  }
                />
              </label>
            </div>

            <div className="w-full pt-2 border-t border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span>Hapus Background Logo (Toleransi: {bgRemoveTol})</span>
                <button
                  onClick={handleRemoveLogoBackground}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 cursor-pointer"
                >
                  <Eraser className="w-3 h-3" />
                  Hapus Latar Transparan
                </button>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                value={bgRemoveTol}
                onChange={(e) => setBgRemoveTol(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#071224] p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Ukuran Logo: {logo.sizePx}px
                </label>
                <input
                  type="range"
                  min={24}
                  max={72}
                  value={logo.sizePx || 36}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      logoConfigJson: { ...prev.logoConfigJson, sizePx: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Transparansi: {Math.round((logo.opacity ?? 1) * 100)}%
                </label>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={logo.opacity ?? 1}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      logoConfigJson: { ...prev.logoConfigJson, opacity: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Posisi Logo Header</label>
                <select
                  value={logo.position}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      logoConfigJson: {
                        ...prev.logoConfigJson,
                        position: e.target.value as 'left' | 'center' | 'right',
                      },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-white"
                >
                  <option value="left">Kiri (Standard)</option>
                  <option value="center">Tengah (Balanced)</option>
                  <option value="right">Kanan</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Animasi Logo</label>
                <select
                  value={logo.animation}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      logoConfigJson: {
                        ...prev.logoConfigJson,
                        animation: e.target.value as typeof logo.animation,
                      },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-white"
                >
                  <option value="none">Tanpa Animasi</option>
                  <option value="pulse_glow">Neon Glow Pulse</option>
                  <option value="float_3d">3D Floating Hover</option>
                  <option value="spin_slow">Slow Spin Emblem</option>
                  <option value="cyber_scan">Cyber Hologram Sheen</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Warna Glow 3D</label>
                <input
                  type="color"
                  value={logo.glowColor || '#3B82F6'}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      logoConfigJson: { ...prev.logoConfigJson, glowColor: e.target.value },
                    }))
                  }
                  className="w-full h-9 rounded-lg border border-slate-700 bg-[#0B1A33] cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Warna Backdrop Logo</label>
                <input
                  type="color"
                  value={logo.backdropColor || '#0B1A33'}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      logoConfigJson: { ...prev.logoConfigJson, backdropColor: e.target.value },
                    }))
                  }
                  className="w-full h-9 rounded-lg border border-slate-700 bg-[#0B1A33] cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-2">
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={logo.glow3dEnabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      logoConfigJson: { ...prev.logoConfigJson, glow3dEnabled: e.target.checked },
                    }))
                  }
                />
                Efek Cahaya / Neon 3D
              </label>
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={logo.shadowEnabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      logoConfigJson: { ...prev.logoConfigJson, shadowEnabled: e.target.checked },
                    }))
                  }
                />
                Bayangan Kedalaman (Drop Shadow)
              </label>
            </div>

            {(logo.previousLogos || []).length > 0 && (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <p className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                  Pulihkan Logo Lama (1-Klik Restore)
                </p>
                <div className="flex flex-wrap gap-2">
                  {logo.previousLogos.map((oldUrl, idx) => (
                    <button
                      key={idx}
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          logoConfigJson: { ...prev.logoConfigJson, [logoTargetSlot]: oldUrl },
                        }))
                      }
                      className="w-12 h-12 rounded-xl border border-slate-700 bg-slate-900 p-1 hover:border-blue-400 cursor-pointer"
                      title="Klik untuk pulihkan logo ini"
                    >
                      <img src={oldUrl} alt="Logo lama" className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {statusMsg && <p className="text-[11px] text-emerald-300">{statusMsg}</p>}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'background') {
    return (
      <div className="space-y-5 text-xs">
        <div>
          <h2 className="text-base font-bold text-white">2. Master Background Editor</h2>
          <p className="text-xs text-slate-400">
            Atur latar global atau per-halaman: Foto, Video MP4/WebM, Gradien, Starfield, 3D Futuristik, Blur, & Parallax.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
            <label className="block text-[11px] font-semibold text-slate-300">
              Mode Background Utama
            </label>
            <select
              value={bg.mode}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  backgroundConfigJson: {
                    ...prev.backgroundConfigJson,
                    mode: e.target.value as typeof bg.mode,
                  },
                }))
              }
              className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
            >
              <option value="3d_futuristic">3D Futuristic Glow Grid</option>
              <option value="starfield">Bintang & Galaksi</option>
              <option value="digital_tech">Teknologi Digital Matrix</option>
              <option value="abstract_neon">Abstrak Neon Royal</option>
              <option value="gradient">Warna Gradien Kustom</option>
              <option value="photo">Upload Foto Background</option>
              <option value="video">Upload Video Loop Background</option>
              <option value="solid">Solid Dark / Light Color</option>
              <option value="transparent">Transparan Bersih</option>
            </select>

            <div className="flex flex-wrap gap-2 pt-1">
              <label className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 font-bold text-white cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5" />
                Upload Foto BG
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleFileUpload(e.target.files?.[0], 'image', async (dataUrl, file) => {
                      onChange((prev) => ({
                        ...prev,
                        backgroundConfigJson: {
                          ...prev.backgroundConfigJson,
                          mode: 'photo',
                          globalImageUrl: dataUrl,
                        },
                      }));
                      await onSaveMedia({
                        folder: 'Background',
                        title: `Background ${file.name}`,
                        fileName: file.name,
                        mimeType: file.type,
                        sizeBytes: file.size,
                        mediaUrl: dataUrl,
                        usedInSlots: ['global_background'],
                      });
                      setStatusMsg('Foto background diterapkan.');
                    })
                  }
                />
              </label>

              <label className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-600 bg-cyan-950/60 hover:bg-cyan-900/60 px-3 py-2 font-bold text-cyan-200 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Video BG (MP4/WebM)
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) =>
                    handleFileUpload(e.target.files?.[0], 'video', (dataUrl) => {
                      onChange((prev) => ({
                        ...prev,
                        backgroundConfigJson: {
                          ...prev.backgroundConfigJson,
                          mode: 'video',
                          globalVideoUrl: dataUrl,
                        },
                      }));
                      setStatusMsg('Video loop background diterapkan.');
                    })
                  }
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-[11px] text-slate-400">
                  Opacity: {Math.round((bg.opacity ?? 0.92) * 100)}%
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={bg.opacity ?? 0.92}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      backgroundConfigJson: {
                        ...prev.backgroundConfigJson,
                        opacity: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">
                  Blur Latar: {bg.blurPx ?? 0}px
                </label>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={bg.blurPx ?? 0}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      backgroundConfigJson: {
                        ...prev.backgroundConfigJson,
                        blurPx: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">
                  Kecerahan: {bg.brightness ?? 100}%
                </label>
                <input
                  type="range"
                  min={40}
                  max={150}
                  value={bg.brightness ?? 100}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      backgroundConfigJson: {
                        ...prev.backgroundConfigJson,
                        brightness: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">
                  Kontras: {bg.contrast ?? 100}%
                </label>
                <input
                  type="range"
                  min={50}
                  max={160}
                  value={bg.contrast ?? 100}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      backgroundConfigJson: {
                        ...prev.backgroundConfigJson,
                        contrast: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-emerald-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bg.parallaxEnabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      backgroundConfigJson: {
                        ...prev.backgroundConfigJson,
                        parallaxEnabled: e.target.checked,
                      },
                    }))
                  }
                />
                Efek Parallax Scroll
              </label>
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bg.videoLoop}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      backgroundConfigJson: {
                        ...prev.backgroundConfigJson,
                        videoLoop: e.target.checked,
                      },
                    }))
                  }
                />
                Putar Video Otomatis & Loop
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
            <h3 className="font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Background Khusus Per-Halaman (Override)
            </h3>
            <p className="text-[11px] text-slate-400">
              Setiap halaman dapat memiliki background berbeda dari latar utama.
            </p>
            <select
              value={pageOverrideKey}
              onChange={(e) => setPageOverrideKey(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
            >
              {['Homepage', 'Dashboard', 'Drama & Movie', 'Engineering World', 'GENVAR CONNECT', 'GENVAR STUDIO'].map(
                (p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                )
              )}
            </select>
            <input
              type="text"
              placeholder="URL Foto atau CSS Linear Gradient khusus halaman ini..."
              value={bg.pageOverrides?.[pageOverrideKey]?.imageUrl || ''}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  backgroundConfigJson: {
                    ...prev.backgroundConfigJson,
                    pageOverrides: {
                      ...(prev.backgroundConfigJson.pageOverrides || {}),
                      [pageOverrideKey]: {
                        mode: 'photo',
                        imageUrl: e.target.value,
                      },
                    },
                  },
                }))
              }
              className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
            />
            {statusMsg && <p className="text-[11px] text-emerald-300">{statusMsg}</p>}
          </div>
        </div>
      </div>
    );
  }

  // welcome section
  return (
    <div className="space-y-4 text-xs">
      <div>
        <h2 className="text-base font-bold text-white">8. Welcome Page & Opening Motion Editor</h2>
        <p className="text-xs text-slate-400">
          Edit layar pembukaan PT GENVAR WORLD (Logo, Judul, Subjudul, Video/Foto BG, Animasi, Durasi & Tombol Skip).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Judul Utama Welcome</label>
            <input
              type="text"
              value={welcome.heading}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  welcomeConfigJson: { ...prev.welcomeConfigJson, heading: e.target.value },
                }))
              }
              className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Subjudul Besar</label>
            <input
              type="text"
              value={welcome.subtitle}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  welcomeConfigJson: { ...prev.welcomeConfigJson, subtitle: e.target.value },
                }))
              }
              className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Tagline Resmi</label>
            <input
              type="text"
              value={welcome.tagline}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  welcomeConfigJson: { ...prev.welcomeConfigJson, tagline: e.target.value },
                }))
              }
              className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Teks Tombol Masuk</label>
              <input
                type="text"
                value={welcome.buttonText}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    welcomeConfigJson: { ...prev.welcomeConfigJson, buttonText: e.target.value },
                  }))
                }
                className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Animasi Pembukaan</label>
              <select
                value={welcome.openingAnimation}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    welcomeConfigJson: {
                      ...prev.welcomeConfigJson,
                      openingAnimation: e.target.value as typeof welcome.openingAnimation,
                    },
                  }))
                }
                className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
              >
                <option value="cinematic">Cinematic Reveal</option>
                <option value="zoom_3d">3D Zoom Launch</option>
                <option value="fade_fast">Fast Fade</option>
                <option value="minimal">Minimalist</option>
              </select>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Background Welcome Page</label>
            <select
              value={welcome.bgMode}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  welcomeConfigJson: {
                    ...prev.welcomeConfigJson,
                    bgMode: e.target.value as typeof welcome.bgMode,
                  },
                }))
              }
              className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
            >
              <option value="dark_navy">Royal Navy Glow (Default)</option>
              <option value="photo">Foto Latar</option>
              <option value="video">Video Latar</option>
              <option value="gradient">Gradien Futuristik</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 font-bold text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Foto Welcome
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  handleFileUpload(e.target.files?.[0], 'image', (url) =>
                    onChange((prev) => ({
                      ...prev,
                      welcomeConfigJson: {
                        ...prev.welcomeConfigJson,
                        bgMode: 'photo',
                        bgPhotoUrl: url,
                      },
                    }))
                  )
                }
              />
            </label>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 font-bold text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Video Welcome
              <input
                type="file"
                accept="video/mp4,video/webm"
                className="hidden"
                onChange={(e) =>
                  handleFileUpload(e.target.files?.[0], 'video', (url) =>
                    onChange((prev) => ({
                      ...prev,
                      welcomeConfigJson: {
                        ...prev.welcomeConfigJson,
                        bgMode: 'video',
                        bgVideoUrl: url,
                      },
                    }))
                  )
                }
              />
            </label>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Durasi Animasi: {welcome.durationSec} detik
            </label>
            <input
              type="range"
              min={2}
              max={10}
              value={welcome.durationSec || 4}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  welcomeConfigJson: { ...prev.welcomeConfigJson, durationSec: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={welcome.soundEnabled}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    welcomeConfigJson: { ...prev.welcomeConfigJson, soundEnabled: e.target.checked },
                  }))
                }
              />
              Aktifkan Suara Chime Intro
            </label>
            <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={welcome.allowSkip}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    welcomeConfigJson: { ...prev.welcomeConfigJson, allowSkip: e.target.checked },
                  }))
                }
              />
              Tampilkan Tombol Lewati (Skip)
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
