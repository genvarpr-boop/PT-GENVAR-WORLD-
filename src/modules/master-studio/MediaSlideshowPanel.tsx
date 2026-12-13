import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  Download,
  Edit3,
  FolderOpen,
  Image as ImageIcon,
  Plus,
  RotateCw,
  Scissors,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import type {
  MasterStudioConfigItem,
  MasterStudioMediaItem,
  MasterStudioSlideItem,
  MasterStudioSlideshowRecord,
} from '../../types/ecosystem.ts';

interface MediaSlideshowPanelProps {
  section: 'gallery' | 'video' | 'slideshow' | 'media_library';
  draft: MasterStudioConfigItem;
  onChange: (updater: (prev: MasterStudioConfigItem) => MasterStudioConfigItem) => void;
  mediaItems: MasterStudioMediaItem[];
  totalMediaBytes: number;
  slideshows: MasterStudioSlideshowRecord[];
  onUploadMedia: (payload: {
    folder: string;
    title: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    mediaUrl: string;
    usedInSlots: string[];
  }) => Promise<void>;
  onRenameMedia: (id: number, title: string, folder: string) => Promise<void>;
  onDeleteMedia: (id: number, confirmInUse?: boolean) => Promise<{ inUseWarning?: boolean; usedInSlots?: string[] }>;
  onSaveSlideshow: (payload: {
    id?: number;
    name: string;
    targetSlot: string;
    slidesJson: MasterStudioSlideItem[];
    audioUrl: string;
    isActive: boolean;
  }) => Promise<void>;
  onDeleteSlideshow: (id: number) => Promise<void>;
}

const FOLDERS: Array<MasterStudioMediaItem['folder']> = [
  'Foto',
  'Video',
  'Logo',
  'Background',
  'Banner',
  'Slideshow',
  'Desain',
  'Lainnya',
];

export const MediaSlideshowPanel: React.FC<MediaSlideshowPanelProps> = ({
  section,
  draft,
  onChange,
  mediaItems,
  totalMediaBytes,
  slideshows,
  onUploadMedia,
  onRenameMedia,
  onDeleteMedia,
  onSaveSlideshow,
  onDeleteSlideshow,
}) => {
  // Gallery & Camera state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [recording, setRecording] = useState(false);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [photoRotateDeg, setPhotoRotateDeg] = useState(0);
  const [photoQuality, setPhotoQuality] = useState(0.9);
  const [statusMsg, setStatusMsg] = useState('');

  // Media Library state
  const [selectedFolder, setSelectedFolder] = useState<string>('ALL');
  const [mediaSearch, setMediaSearch] = useState('');
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameText, setRenameText] = useState('');
  const [pendingDeleteItem, setPendingDeleteItem] = useState<{
    item: MasterStudioMediaItem;
    slots: string[];
  } | null>(null);

  // Slideshow state
  const [ssName, setSsName] = useState('Slideshow Utama PT GENVAR WORLD');
  const [ssSlot, setSsSlot] = useState<'homepage' | 'welcome' | 'banner' | 'promo' | 'services' | 'company_profile'>('homepage');
  const [ssSlides, setSsSlides] = useState<MasterStudioSlideItem[]>(
    slideshows[0]?.slidesJson || [
      {
        id: 's1',
        mediaUrl: '/src/assets/images/gjtv_studio_hero_1794926039434.jpg',
        mediaKind: 'image',
        title: 'PT GENVAR WORLD — GJTV HD',
        subtitle: 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
        ctaLabel: 'Jelajahi Studio',
        ctaTarget: 'design_center',
        durationSec: 5,
        transition: 'cinematic_3d',
      },
    ]
  );

  // Video Editor state
  const videoCfg = (draft.videoEditorJson || {}) as {
    videoUrl?: string;
    trimStartSec?: number;
    trimEndSec?: number;
    playbackRate?: number;
    volume?: number;
    loop?: boolean;
    autoplay?: boolean;
    filterPreset?: string;
  };
  const editorVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    return () => {
      cameraStream?.getTracks().forEach((t) => t.stop());
    };
  }, [cameraStream]);

  const startLiveCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setCameraStream(stream);
      setCameraOpen(true);
      setTimeout(() => {
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setStatusMsg('Izin kamera ditolak atau kamera tidak tersedia di perangkat ini.');
    }
  };

  const stopLiveCamera = () => {
    cameraStream?.getTracks().forEach((t) => t.stop());
    setCameraStream(null);
    setCameraOpen(false);
    setRecording(false);
  };

  const captureCameraPhoto = async () => {
    const v = videoPreviewRef.current;
    if (!v) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth || 640;
    canvas.height = v.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setEditPhotoUrl(dataUrl);
    await onUploadMedia({
      folder: 'Foto',
      title: `Camera Capture ${new Date().toLocaleTimeString('id-ID')}`,
      fileName: `cam-${Date.now()}.jpg`,
      mimeType: 'image/jpeg',
      sizeBytes: dataUrl.length,
      mediaUrl: dataUrl,
      usedInSlots: [],
    });
    setStatusMsg('Foto dari kamera disimpan ke Media Library (Folder Foto).');
  };

  const toggleRecordVideo = () => {
    if (!cameraStream) return;
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    const chunks: BlobPart[] = [];
    const rec = new MediaRecorder(cameraStream);
    rec.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result === 'string') {
          await onUploadMedia({
            folder: 'Video',
            title: `Rekaman Kamera ${new Date().toLocaleTimeString('id-ID')}`,
            fileName: `rec-${Date.now()}.webm`,
            mimeType: 'video/webm',
            sizeBytes: blob.size,
            mediaUrl: reader.result,
            usedInSlots: [],
          });
          setStatusMsg('Rekaman video kamera disimpan ke folder Video.');
        }
      };
      reader.readAsDataURL(blob);
    };
    mediaRecorderRef.current = rec;
    rec.start();
    setRecording(true);
  };

  const handleApplyPhotoTransform = async () => {
    if (!editPhotoUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      const canvas = document.createElement('canvas');
      const swap = photoRotateDeg % 180 !== 0;
      canvas.width = swap ? img.height : img.width;
      canvas.height = swap ? img.width : img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((photoRotateDeg * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      const outUrl = canvas.toDataURL('image/jpeg', photoQuality);
      setEditPhotoUrl(outUrl);
      await onUploadMedia({
        folder: 'Desain',
        title: `Edited Photo (${photoRotateDeg}°)`,
        fileName: `edited-${Date.now()}.jpg`,
        mimeType: 'image/jpeg',
        sizeBytes: outUrl.length,
        mediaUrl: outUrl,
        usedInSlots: [],
      });
      setStatusMsg('Foto hasil rotasi & optimasi kualitas disimpan ke Media Library.');
    };
    img.src = editPhotoUrl;
  };

  const handleBatchUpload = (files: FileList | null, targetFolder: MasterStudioMediaItem['folder']) => {
    if (!files) return;
    Array.from(files)
      .slice(0, 6)
      .forEach((file) => {
        if (file.size > 9 * 1024 * 1024) {
          setStatusMsg(`File ${file.name} terlalu besar (> 9 MB).`);
          return;
        }
        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result === 'string') {
            await onUploadMedia({
              folder: targetFolder,
              title: file.name.replace(/\.[^.]+$/, ''),
              fileName: file.name,
              mimeType: file.type || 'application/octet-stream',
              sizeBytes: file.size,
              mediaUrl: reader.result,
              usedInSlots: [],
            });
            if (file.type.startsWith('image/') && !editPhotoUrl) {
              setEditPhotoUrl(reader.result);
            }
            setStatusMsg(`Berhasil mengimpor "${file.name}" ke folder ${targetFolder}.`);
          }
        };
        reader.readAsDataURL(file);
      });
  };

  if (section === 'gallery') {
    return (
      <div className="space-y-5 text-xs">
        <div>
          <h2 className="text-base font-bold text-white">5. Gallery Import & Kamera Langsung</h2>
          <p className="text-xs text-slate-400">
            Impor banyak foto/video/dokumen dari perangkat Android, iPhone, Tablet, atau PC, putar & optimasi kualitas, atau ambil langsung dengan kamera.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
            <h3 className="font-bold text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-blue-400" />
              Import Multi-File (Foto, Video, SVG, GIF, PDF, Audio)
            </h3>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 font-bold text-white cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5" />
                Pilih Banyak Foto
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
                  className="hidden"
                  onChange={(e) => handleBatchUpload(e.target.files, 'Foto')}
                />
              </label>
              <label className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 font-bold text-white cursor-pointer">
                <Video className="w-3.5 h-3.5" />
                Impor Video (MP4/WebM)
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => handleBatchUpload(e.target.files, 'Video')}
                />
              </label>
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 font-bold text-white cursor-pointer">
                <FolderOpen className="w-3.5 h-3.5" />
                Impor PDF / Audio
                <input
                  type="file"
                  accept="application/pdf,audio/*"
                  className="hidden"
                  onChange={(e) => handleBatchUpload(e.target.files, 'Lainnya')}
                />
              </label>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-2">
              <p className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-emerald-400" />
                Ambil Foto & Video Langsung (Memerlukan Izin Kamera Resmi)
              </p>
              {!cameraOpen ? (
                <button
                  onClick={startLiveCamera}
                  className="rounded-xl border border-emerald-600 bg-emerald-950/60 px-3 py-2 font-bold text-emerald-200 cursor-pointer"
                >
                  Aktifkan Kamera Perangkat
                </button>
              ) : (
                <div className="space-y-2">
                  <video
                    ref={videoPreviewRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-48 rounded-xl bg-black object-cover border border-slate-700"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={captureCameraPhoto}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                    >
                      Ambil Foto
                    </button>
                    <button
                      onClick={toggleRecordVideo}
                      className={`rounded-lg px-3 py-1.5 font-bold text-white cursor-pointer ${
                        recording ? 'bg-red-600' : 'bg-emerald-600'
                      }`}
                    >
                      {recording ? 'Stop Rekam Video' : 'Mulai Rekam Video'}
                    </button>
                    <button
                      onClick={stopLiveCamera}
                      className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300 cursor-pointer"
                    >
                      Tutup Kamera
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
            <h3 className="font-bold text-white flex items-center gap-2">
              <RotateCw className="w-4 h-4 text-cyan-400" />
              Editor Cepat Foto (Putar & Kompresi Kualitas)
            </h3>
            {editPhotoUrl ? (
              <div className="space-y-3">
                <div className="h-44 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden p-2">
                  <img
                    src={editPhotoUrl}
                    alt="Edit preview"
                    style={{ transform: `rotate(${photoRotateDeg}deg)` }}
                    className="max-h-full max-w-full object-contain transition-transform"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setPhotoRotateDeg((d) => (d + 90) % 360)}
                    className="rounded-lg border border-slate-700 bg-slate-900 py-1.5 font-semibold text-white cursor-pointer"
                  >
                    Putar +90° ({photoRotateDeg}°)
                  </button>
                  <div>
                    <label className="block text-[10px] text-slate-400">
                      Kualitas JPEG: {Math.round(photoQuality * 100)}%
                    </label>
                    <input
                      type="range"
                      min={0.3}
                      max={1}
                      step={0.05}
                      value={photoQuality}
                      onChange={(e) => setPhotoQuality(Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>
                <button
                  onClick={handleApplyPhotoTransform}
                  className="w-full rounded-xl bg-cyan-600 hover:bg-cyan-500 py-2 font-bold text-white cursor-pointer"
                >
                  Render & Simpan Foto Hasil Edit ke Library
                </button>
              </div>
            ) : (
              <p className="text-slate-400">
                Unggah foto atau ambil dari kamera di sebelah kiri untuk mengedit rotasi & kualitasnya.
              </p>
            )}
          </div>
        </div>
        {statusMsg && <p className="text-emerald-300 font-medium">{statusMsg}</p>}
      </div>
    );
  }

  if (section === 'video') {
    const videoMedia = mediaItems.filter((m) => m.mediaKind === 'video');
    return (
      <div className="space-y-4 text-xs">
        <div>
          <h2 className="text-base font-bold text-white">6. Video Editor & Background Video Control</h2>
          <p className="text-xs text-slate-400">
            Pilih video dari library atau perangkat Anda, atur kecepatan putar, volume, loop, dan filter visual untuk background atau slideshow.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
            {videoCfg.videoUrl ? (
              <video
                ref={editorVideoRef}
                src={videoCfg.videoUrl}
                controls
                loop={videoCfg.loop !== false}
                muted={(videoCfg.volume ?? 0) === 0}
                style={{ filter: videoCfg.filterPreset || 'none' }}
                className="w-full h-52 rounded-xl bg-black object-cover border border-slate-700"
              />
            ) : (
              <div className="h-52 rounded-xl border border-dashed border-slate-700 flex flex-col items-center justify-center text-slate-400 gap-2">
                <Video className="w-8 h-8 text-slate-500" />
                <span>Unggah atau pilih video dari Library</span>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 font-bold text-white cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Video MP4/WebM
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => handleBatchUpload(e.target.files, 'Video')}
                />
              </label>
              {videoMedia.map((vm) => (
                <button
                  key={vm.id}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      videoEditorJson: { ...prev.videoEditorJson, videoUrl: vm.mediaUrl },
                    }))
                  }
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-slate-200 hover:border-blue-400 cursor-pointer"
                >
                  Pakai: {vm.title}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400">
                  Kecepatan Putar: {videoCfg.playbackRate ?? 1}x
                </label>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.25}
                  value={videoCfg.playbackRate ?? 1}
                  onChange={(e) => {
                    const rate = Number(e.target.value);
                    if (editorVideoRef.current) editorVideoRef.current.playbackRate = rate;
                    onChange((prev) => ({
                      ...prev,
                      videoEditorJson: { ...prev.videoEditorJson, playbackRate: rate },
                    }));
                  }}
                  className="w-full accent-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">
                  Volume: {Math.round((videoCfg.volume ?? 0) * 100)}%
                </label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={videoCfg.volume ?? 0}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      videoEditorJson: { ...prev.videoEditorJson, volume: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Trim Awal (detik)</label>
                <input
                  type="number"
                  min={0}
                  value={videoCfg.trimStartSec ?? 0}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      videoEditorJson: { ...prev.videoEditorJson, trimStartSec: Number(e.target.value) },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Filter Sinematik</label>
                <select
                  value={videoCfg.filterPreset || 'none'}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      videoEditorJson: { ...prev.videoEditorJson, filterPreset: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-white"
                >
                  <option value="none">Asli (Normal)</option>
                  <option value="contrast(1.15) saturate(1.25)">Vibrant Broadcast</option>
                  <option value="brightness(0.75) contrast(1.2)">Dark Navy Backdrop</option>
                  <option value="grayscale(0.8) contrast(1.1)">Monochrome Cinema</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-4 pt-2">
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={videoCfg.loop !== false}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      videoEditorJson: { ...prev.videoEditorJson, loop: e.target.checked },
                    }))
                  }
                />
                Loop Otomatis
              </label>
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={videoCfg.autoplay !== false}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      videoEditorJson: { ...prev.videoEditorJson, autoplay: e.target.checked },
                    }))
                  }
                />
                Autoplay Saat Dibuka
              </label>
            </div>
            {videoCfg.videoUrl && (
              <button
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    backgroundConfigJson: {
                      ...prev.backgroundConfigJson,
                      mode: 'video',
                      globalVideoUrl: videoCfg.videoUrl || '',
                    },
                  }))
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 font-bold text-white cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5" />
                Terapkan Sebagai Video Background Website
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'slideshow') {
    const moveSlide = (idx: number, dir: -1 | 1) => {
      const next = [...ssSlides];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return;
      [next[idx], next[target]] = [next[target], next[idx]];
      setSsSlides(next);
    };
    return (
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">7. Slideshow Studio (Foto + Video + Teks + CTA)</h2>
            <p className="text-xs text-slate-400">
              Susun urutan slide, durasi tampil, efek transisi 3D, tombol aksi, dan tempatkan di Homepage/Welcome/Banner/Promo.
            </p>
          </div>
          <button
            onClick={async () => {
              await onSaveSlideshow({
                name: ssName,
                targetSlot: ssSlot,
                slidesJson: ssSlides,
                audioUrl: '',
                isActive: true,
              });
              setStatusMsg(`Slideshow "${ssName}" tersimpan aktif di slot ${ssSlot}.`);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 font-bold text-white cursor-pointer"
          >
            <Check className="w-4 h-4" />
            Simpan & Aktifkan Slideshow
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-slate-800 bg-[#071224] p-4">
          <input
            type="text"
            value={ssName}
            onChange={(e) => setSsName(e.target.value)}
            placeholder="Nama Slideshow..."
            className="rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
          />
          <select
            value={ssSlot}
            onChange={(e) => setSsSlot(e.target.value as typeof ssSlot)}
            className="rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
          >
            <option value="homepage">Penempatan: Homepage Hero</option>
            <option value="welcome">Penempatan: Welcome Page</option>
            <option value="banner">Penempatan: Banner Ekosistem</option>
            <option value="promo">Penempatan: Halaman Promo</option>
            <option value="services">Penempatan: Halaman Layanan</option>
            <option value="company_profile">Penempatan: Company Profile</option>
          </select>
        </div>

        <div className="space-y-3">
          {ssSlides.map((s, idx) => (
            <div
              key={s.id}
              className="rounded-2xl border border-slate-800 bg-[#071224] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
            >
              <div className="md:col-span-3 h-24 rounded-xl bg-slate-900 overflow-hidden border border-slate-800">
                {s.mediaKind === 'video' ? (
                  <video src={s.mediaUrl} muted className="w-full h-full object-cover" />
                ) : (
                  <img src={s.mediaUrl} alt={s.title} className="w-full h-full object-cover" />
                )}
              </div>
              <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={s.title}
                  onChange={(e) =>
                    setSsSlides((prev) =>
                      prev.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x))
                    )
                  }
                  placeholder="Judul Slide"
                  className="rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-white"
                />
                <input
                  type="text"
                  value={s.subtitle}
                  onChange={(e) =>
                    setSsSlides((prev) =>
                      prev.map((x) => (x.id === s.id ? { ...x, subtitle: e.target.value } : x))
                    )
                  }
                  placeholder="Subjudul Slide"
                  className="rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-white"
                />
                <select
                  value={s.transition}
                  onChange={(e) =>
                    setSsSlides((prev) =>
                      prev.map((x) =>
                        x.id === s.id
                          ? { ...x, transition: e.target.value as MasterStudioSlideItem['transition'] }
                          : x
                      )
                    )
                  }
                  className="rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-white"
                >
                  <option value="cinematic_3d">Transisi 3D Cinematic</option>
                  <option value="zoom">Zoom Slow</option>
                  <option value="fade">Fade Halus</option>
                  <option value="slide">Slide Horizontal</option>
                </select>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={s.durationSec}
                  onChange={(e) =>
                    setSsSlides((prev) =>
                      prev.map((x) =>
                        x.id === s.id ? { ...x, durationSec: Number(e.target.value) || 5 } : x
                      )
                    )
                  }
                  className="rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="md:col-span-2 flex items-center justify-end gap-1.5">
                <button
                  onClick={() => moveSlide(idx, -1)}
                  className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => moveSlide(idx, 1)}
                  className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setSsSlides((prev) => prev.filter((x) => x.id !== s.id))}
                  className="p-1.5 rounded-lg border border-red-800/60 text-red-400 hover:bg-red-950/60 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                setSsSlides((prev) => [
                  ...prev,
                  {
                    id: `slide-${Date.now()}`,
                    mediaUrl:
                      mediaItems.find((m) => m.mediaKind === 'image')?.mediaUrl ||
                      '/src/assets/images/var_alam_nusantara_1794926041434.jpg',
                    mediaKind: 'image',
                    title: 'Slide Baru PT GENVAR WORLD',
                    subtitle: 'Inovasi Teknologi & Media Digital Terpadu',
                    ctaLabel: 'Lihat Selengkapnya',
                    ctaTarget: 'home',
                    durationSec: 5,
                    transition: 'fade',
                  },
                ])
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 font-bold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Slide Baru
            </button>
          </div>
        </div>

        {slideshows.length > 0 && (
          <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-2">
            <p className="font-bold text-slate-200">Slideshow Tersimpan ({slideshows.length})</p>
            <div className="flex flex-wrap gap-2">
              {slideshows.map((sh) => (
                <div
                  key={sh.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-1.5"
                >
                  <button
                    onClick={() => {
                      setSsName(sh.name);
                      setSsSlot(sh.targetSlot);
                      setSsSlides(sh.slidesJson);
                    }}
                    className="font-semibold text-blue-300 hover:text-white cursor-pointer"
                  >
                    {sh.name} ({sh.targetSlot})
                  </button>
                  <button
                    onClick={() => onDeleteSlideshow(sh.id)}
                    className="text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        {statusMsg && <p className="text-emerald-300 font-medium">{statusMsg}</p>}
      </div>
    );
  }

  // MEDIA LIBRARY (Folder System + Storage Quota + In-Use Delete Guard Modal)
  const filteredMedia = mediaItems.filter((m) => {
    const matchFolder = selectedFolder === 'ALL' || m.folder === selectedFolder;
    const matchQuery =
      !mediaSearch.trim() ||
      m.title.toLowerCase().includes(mediaSearch.toLowerCase()) ||
      m.tags.toLowerCase().includes(mediaSearch.toLowerCase());
    return matchFolder && matchQuery;
  });

  const quotaPct = Math.min(100, Math.round((totalMediaBytes / (50 * 1024 * 1024)) * 100));

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white">13. Master Media Library (8 Folder Terorganisir)</h2>
          <p className="text-xs text-slate-400">
            Kelola aset Foto, Video, Logo, Background, Banner, Slideshow, & Desain dengan pelindung hapus untuk aset yang sedang aktif.
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-slate-300 font-mono-tabular">
            Kapasitas Terpakai: {(totalMediaBytes / (1024 * 1024)).toFixed(2)} MB / 50 MB ({quotaPct}%)
          </p>
          <div className="w-48 h-2 rounded-full bg-slate-800 overflow-hidden mt-1">
            <div className="h-full bg-emerald-500" style={{ width: `${quotaPct}%` }} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setSelectedFolder('ALL')}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
              selectedFolder === 'ALL' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300'
            }`}
          >
            Semua ({mediaItems.length})
          </button>
          {FOLDERS.map((f) => (
            <button
              key={f}
              onClick={() => setSelectedFolder(f)}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                selectedFolder === f ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={mediaSearch}
          onChange={(e) => setMediaSearch(e.target.value)}
          placeholder="Cari nama media atau tag..."
          className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-1.5 text-white w-56"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredMedia.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl border border-slate-800 bg-[#071224] overflow-hidden flex flex-col"
          >
            <div className="relative h-36 bg-slate-950 flex items-center justify-center">
              {item.mediaKind === 'video' ? (
                <video src={item.mediaUrl} controls className="w-full h-full object-cover" />
              ) : item.mediaKind === 'image' ? (
                <img src={item.mediaUrl} alt={item.title} className="w-full h-full object-cover" />
              ) : (
                <FolderOpen className="w-10 h-10 text-blue-400" />
              )}
              {item.isInUse && (
                <span className="absolute top-2 left-2 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  Aktif Dipakai
                </span>
              )}
              <span className="absolute top-2 right-2 rounded-md bg-slate-900/90 px-2 py-0.5 text-[10px] text-slate-200">
                {item.folder}
              </span>
            </div>
            <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
              {renamingId === item.id ? (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#0B1A33] px-2 py-1 text-white"
                  />
                  <button
                    onClick={async () => {
                      await onRenameMedia(item.id, renameText, item.folder);
                      setRenamingId(null);
                    }}
                    className="rounded-lg bg-emerald-600 px-2 py-1 text-white cursor-pointer"
                  >
                    Simpan
                  </button>
                </div>
              ) : (
                <div>
                  <p className="font-bold text-white truncate">{item.title}</p>
                  <p className="text-[10px] text-slate-400">
                    {item.mimeType} · {(item.sizeBytes / 1024).toFixed(1)} KB
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      setRenamingId(item.id);
                      setRenameText(item.title);
                    }}
                    className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                    title="Ganti Nama"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={item.mediaUrl}
                    download={item.fileName || item.title}
                    className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white"
                    title="Unduh File"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
                <button
                  onClick={async () => {
                    const res = await onDeleteMedia(item.id, false);
                    if (res?.inUseWarning) {
                      setPendingDeleteItem({ item, slots: res.usedInSlots || [] });
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-800/60 px-2 py-1 text-[11px] text-red-400 hover:bg-red-950/60 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Hapus
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Confirmation Modal if media is currently in use */}
      {pendingDeleteItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-amber-500/60 bg-[#0B1A33] p-5 space-y-4">
            <h3 className="text-sm font-bold text-amber-300">
              Peringatan: Aset Media Sedang Dipakai!
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Media <strong>{pendingDeleteItem.item.title}</strong> sedang terpasang pada slot aktif (
              {pendingDeleteItem.slots.join(', ') || 'Website Aktif'}). Menghapusnya dapat memengaruhi tampilan tersebut.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPendingDeleteItem(null)}
                className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  await onDeleteMedia(pendingDeleteItem.item.id, true);
                  setPendingDeleteItem(null);
                }}
                className="rounded-xl bg-red-600 hover:bg-red-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Ya, Tetap Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
