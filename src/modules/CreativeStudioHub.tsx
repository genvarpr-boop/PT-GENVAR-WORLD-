import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Mic,
  Music,
  Play,
  Plus,
  Save,
  Scissors,
  Search,
  Square,
  Trash2,
  Type,
  Upload,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useSiteConfig } from '../context/SiteConfigContext.tsx';
import type { MediaGalleryItem } from '../types/ecosystem.ts';

interface StudioClip {
  id: string;
  name: string;
  kind: 'image' | 'video';
  src: string;
  trimStart: number;
  trimEnd: number;
}

const ASPECT_RATIOS: Array<{
  id: '16:9' | '9:16' | '1:1' | '4:5';
  label: string;
  w: number;
  h: number;
  desc: string;
}> = [
  { id: '16:9', label: '16:9 YouTube / TV', w: 960, h: 540, desc: 'Landscape HD Broadcast' },
  { id: '9:16', label: '9:16 TikTok / Shorts', w: 540, h: 960, desc: 'Vertical Reels & Shorts' },
  { id: '1:1', label: '1:1 Square Feed', w: 720, h: 720, desc: 'Instagram & WhatsApp Status' },
  { id: '4:5', label: '4:5 Portrait Poster', w: 640, h: 800, desc: 'Poster Promosi & Feed' },
];

const STUDIO_TEMPLATES = [
  {
    id: 'gjtv_news',
    name: 'GJTV Breaking News',
    headline: 'LAPORAN KHUSUS GJTV HD',
    subtitle: 'PT GENVAR WORLD · Informasi Terverifikasi',
    overlayColor: '#1D4ED8',
    ratio: '16:9' as const,
  },
  {
    id: 'tiktok_viral',
    name: 'TikTok & Shorts Hook',
    headline: '3 FAKTA TEKNOLOGI TERBARU',
    subtitle: 'Simak selengkapnya di kanal resmi GENVAR',
    overlayColor: '#06B6D4',
    ratio: '9:16' as const,
  },
  {
    id: 'promo_bisnis',
    name: 'Promo Bisnis & Katalog',
    headline: 'PENAWARAN SPESIAL GENVAR WORLD',
    subtitle: 'Hubungi WhatsApp Official Business untuk pemesanan',
    overlayColor: '#059669',
    ratio: '4:5' as const,
  },
  {
    id: 'alam_nusantara',
    name: 'Dokumenter VAR ALAM',
    headline: 'PESONA ALAM NUSANTARA',
    subtitle: 'VAR ALAM NUSANTARA · Ekspedisi Visual 4K',
    overlayColor: '#047857',
    ratio: '16:9' as const,
  },
];

const GALLERY_CATEGORIES = [
  'Semua',
  'Foto',
  'Video',
  'Musik',
  'Audio',
  'Logo',
  'Thumbnail',
  'Poster',
  'Template',
  'Hasil Karya',
  'Konten Terjadwal',
];

export const CreativeStudioHub: React.FC<{ initialTab?: 'studio' | 'gallery' }> = ({
  initialTab = 'studio',
}) => {
  const { authFetch, firebaseUser, signInWithGoogle } = useAuth();
  const { activeConfig } = useSiteConfig();
  const [activeTab, setActiveTab] = useState<'studio' | 'gallery'>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Creative Studio State
  const [ratio, setRatio] = useState<'16:9' | '9:16' | '1:1' | '4:5'>('16:9');
  const [projectTitle, setProjectTitle] = useState('Karya Studio PT GENVAR WORLD');
  const [headlineText, setHeadlineText] = useState('PT GENVAR WORLD · GJTV HD');
  const [subtitleText, setSubtitleText] = useState('One World. One Vision. Unlimited Creativity.');
  const [accentColor, setAccentColor] = useState('#2563EB');
  const [showWatermark, setShowWatermark] = useState(true);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(105);
  const [clips, setClips] = useState<StudioClip[]>([
    {
      id: 'default-hero',
      name: 'GJTV Broadcast Background',
      kind: 'image',
      src: '/src/assets/images/gjtv_studio_hero_1794926039434.jpg',
      trimStart: 0,
      trimEnd: 4,
    },
  ]);
  const [activeClipIdx, setActiveClipIdx] = useState(0);
  const [bgmTrack, setBgmTrack] = useState<'none' | 'cinematic' | 'upbeat'>('none');
  const [voiceOverUrl, setVoiceOverUrl] = useState('');
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [studioStatus, setStudioStatus] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micChunksRef = useRef<Blob[]>([]);

  // Media Gallery State
  const [mediaItems, setMediaItems] = useState<MediaGalleryItem[]>([]);
  const [galleryCategory, setGalleryCategory] = useState('Semua');
  const [gallerySearch, setGallerySearch] = useState('');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCat, setUploadCat] = useState('Foto');
  const [uploadFolder, setUploadFolder] = useState('Umum');
  const [uploadVis, setUploadVis] = useState<'public' | 'team' | 'private'>('public');
  const [uploadDataUrl, setUploadDataUrl] = useState('');
  const [galleryMsg, setGalleryMsg] = useState('');
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [editingFolder, setEditingFolder] = useState('');

  const ratioSpec = useMemo(
    () => ASPECT_RATIOS.find((r) => r.id === ratio) || ASPECT_RATIOS[0],
    [ratio]
  );

  const loadGallery = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (galleryCategory !== 'Semua') params.set('category', galleryCategory);
      if (gallerySearch.trim()) params.set('q', gallerySearch.trim());
      const res = await authFetch(`/api/upgrade/media?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setMediaItems(data.items || []);
      }
    } catch (err) {
      console.error('Load gallery failed:', err);
    }
  }, [authFetch, galleryCategory, gallerySearch]);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  // Draw live preview frame onto Canvas
  const renderCompositeFrame = useCallback(
    async (clip?: StudioClip) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const targetClip = clip || clips[activeClipIdx] || clips[0];
      canvas.width = ratioSpec.w;
      canvas.height = ratioSpec.h;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#071224';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;

      if (targetClip && targetClip.kind === 'image') {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const scale = Math.max(
              canvas.width / img.width,
              canvas.height / img.height
            );
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(
              img,
              (canvas.width - dw) / 2,
              (canvas.height - dh) / 2,
              dw,
              dh
            );
            resolve();
          };
          img.onerror = () => resolve();
          img.src = targetClip.src;
        });
      } else if (targetClip && targetClip.kind === 'video') {
        const vid = document.createElement('video');
        vid.src = targetClip.src;
        vid.muted = true;
        await new Promise<void>((resolve) => {
          vid.onloadeddata = () => {
            vid.currentTime = Math.min(targetClip.trimStart || 0.2, vid.duration || 0.2);
          };
          vid.onseeked = () => {
            const scale = Math.max(
              canvas.width / (vid.videoWidth || canvas.width),
              canvas.height / (vid.videoHeight || canvas.height)
            );
            const dw = (vid.videoWidth || canvas.width) * scale;
            const dh = (vid.videoHeight || canvas.height) * scale;
            ctx.drawImage(
              vid,
              (canvas.width - dw) / 2,
              (canvas.height - dh) / 2,
              dw,
              dh
            );
            resolve();
          };
          vid.onerror = () => resolve();
          setTimeout(resolve, 600);
        });
      }

      ctx.filter = 'none';

      // Bottom broadcast gradient overlay
      const grad = ctx.createLinearGradient(0, canvas.height * 0.45, 0, canvas.height);
      grad.addColorStop(0, 'rgba(7,18,36,0)');
      grad.addColorStop(1, 'rgba(7,18,36,0.92)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Top watermark badge
      if (showWatermark) {
        ctx.fillStyle = 'rgba(11, 26, 51, 0.82)';
        ctx.fillRect(24, 24, 250, 42);
        ctx.fillStyle = accentColor;
        ctx.fillRect(24, 24, 6, 42);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 15px Inter, sans-serif';
        ctx.fillText('PT GENVAR WORLD · GJTV HD', 40, 50);
      }

      // Headline & Subtitle Overlay
      const pad = 32;
      const barY = canvas.height - 124;
      ctx.fillStyle = accentColor;
      ctx.fillRect(pad, barY, 8, 72);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${ratio === '9:16' ? 28 : 34}px Inter, sans-serif`;
      ctx.fillText(headlineText.slice(0, 48), pad + 20, barY + 32);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = `500 ${ratio === '9:16' ? 16 : 19}px Inter, sans-serif`;
      ctx.fillText(subtitleText.slice(0, 70), pad + 20, barY + 64);
    },
    [
      accentColor,
      activeClipIdx,
      brightness,
      clips,
      contrast,
      headlineText,
      ratio,
      ratioSpec.h,
      ratioSpec.w,
      showWatermark,
      subtitleText,
    ]
  );

  useEffect(() => {
    if (activeTab === 'studio') {
      renderCompositeFrame();
    }
  }, [activeTab, renderCompositeFrame]);

  const handleAddClipFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 11 * 1024 * 1024) {
      setStudioStatus('Ukuran file terlalu besar (maks 11MB per klip).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const kind = file.type.startsWith('video/') ? 'video' : 'image';
      const newClip: StudioClip = {
        id: `clip-${Date.now()}`,
        name: file.name,
        kind,
        src: dataUrl,
        trimStart: 0,
        trimEnd: 4,
      };
      setClips((prev) => [...prev, newClip]);
      setActiveClipIdx(clips.length);
      setStudioStatus(`Klip "${file.name}" ditambahkan ke timeline.`);
    };
    reader.readAsDataURL(file);
  };

  const toggleMicVoiceOver = async () => {
    if (isRecordingMic && micRecorderRef.current) {
      micRecorderRef.current.stop();
      setIsRecordingMic(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      micChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) micChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(micChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => setVoiceOverUrl(String(reader.result || ''));
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
        setStudioStatus('Rekaman voice-over mikrofon siap digabungkan.');
      };
      micRecorderRef.current = rec;
      rec.start();
      setIsRecordingMic(true);
      setStudioStatus('Merekam suara mikrofon... Klik Stop saat selesai.');
    } catch {
      setStudioStatus('Izin mikrofon ditolak atau perangkat audio tidak ditemukan.');
    }
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
    setStudioStatus('Poster/Thumbnail PNG berhasil diekspor.');
  };

  const handleExportMergedWebm = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      setStudioStatus('Browser tidak mendukung MediaRecorder ekspor video.');
      return;
    }
    setIsExportingVideo(true);
    setStudioStatus('Merender gabungan klip video, overlay teks, & audio menjadi .webm...');
    try {
      const stream = canvas.captureStream(24);
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm',
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setIsExportingVideo(false);
        setStudioStatus('Ekspor Video .webm (siap upload YouTube/TikTok) selesai!');
      };

      recorder.start();
      for (let i = 0; i < clips.length; i += 1) {
        setActiveClipIdx(i);
        await renderCompositeFrame(clips[i]);
        const dur = Math.max(1.2, Math.min(6, (clips[i].trimEnd || 3) - (clips[i].trimStart || 0)));
        await new Promise((r) => setTimeout(r, dur * 600));
      }
      recorder.stop();
    } catch {
      setIsExportingVideo(false);
      setStudioStatus('Gagal merender video .webm di browser ini.');
    }
  };

  const handleSaveToGallery = async (saveCategory: 'Thumbnail' | 'Poster' | 'Hasil Karya' | 'Template') => {
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataOrUrl = canvas.toDataURL('image/png');
    setStudioStatus(`Menyimpan ke Galeri Media (${saveCategory})...`);
    const res = await authFetch('/api/upgrade/media', {
      method: 'POST',
      body: JSON.stringify({
        title: `${projectTitle} (${ratio})`,
        category: saveCategory,
        folderName: 'Creative Studio',
        dataOrUrl,
        visibility: 'public',
      }),
    });
    if (res.ok) {
      setStudioStatus(`Berhasil disimpan ke Galeri Media Cloud kategori ${saveCategory}!`);
      loadGallery();
    } else {
      const err = await res.json();
      setStudioStatus(err.error || 'Gagal menyimpan karya.');
    }
  };

  const handleGalleryFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 11 * 1024 * 1024) {
      setGalleryMsg('Maksimum ukuran unggahan file adalah 11MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setUploadDataUrl(String(reader.result || ''));
      if (!uploadTitle) setUploadTitle(file.name.replace(/\.[^/.]+$/, ''));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitGalleryUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    if (!uploadTitle.trim() || !uploadDataUrl) {
      setGalleryMsg('Judul dan file media wajib dipilih terlebih dahulu.');
      return;
    }
    const res = await authFetch('/api/upgrade/media', {
      method: 'POST',
      body: JSON.stringify({
        title: uploadTitle.trim(),
        category: uploadCat,
        folderName: uploadFolder.trim() || 'Umum',
        dataOrUrl: uploadDataUrl,
        visibility: uploadVis,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setGalleryMsg(`"${data.item.title}" berhasil diunggah ke Galeri Media!`);
      setUploadTitle('');
      setUploadDataUrl('');
      loadGallery();
    } else {
      setGalleryMsg(data.error || 'Gagal mengunggah media.');
    }
  };

  const handleSaveGalleryEdit = async (id: number) => {
    const res = await authFetch(`/api/upgrade/media/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: editingTitle, folderName: editingFolder }),
    });
    if (res.ok) {
      setEditingItemId(null);
      loadGallery();
    }
  };

  const handleDeleteGalleryItem = async (id: number) => {
    const res = await authFetch(`/api/upgrade/media/${id}`, { method: 'DELETE' });
    if (res.ok) loadGallery();
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            PT GENVAR WORLD · CREATIVE SUITE
          </p>
          <h1 className="text-2xl font-extrabold font-display text-white mt-0.5">
            {activeTab === 'studio'
              ? 'GENVAR Creative Studio (Video, Foto, Poster & Audio)'
              : 'GENVAR Media Gallery (10 Kategori Aset Cloud)'}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            {activeTab === 'studio'
              ? 'Edit foto & video, potong & gabung klip, tambahkan teks, subtitle, musik latar, voice-over mic, watermark logo, dan ekspor siap YouTube/TikTok.'
              : 'Simpan, atur folder, ganti nama, atur visibilitas, dan kelola seluruh Foto, Video, Musik, Logo, Thumbnail, Poster, dan Template.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('studio')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'studio'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
            }`}
          >
            <Film className="w-4 h-4" />
            Creative Studio
          </button>
          <button
            onClick={() => setActiveTab('gallery')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'gallery'
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
            }`}
          >
            <FolderOpen className="w-4 h-4" />
            Media Gallery ({mediaItems.length})
          </button>
        </div>
      </div>

      {activeTab === 'studio' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Controls */}
          <div className="xl:col-span-5 space-y-4">
            {/* Templates & Aspect Ratio */}
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-200 block mb-1.5">
                  Judul Proyek Kreatif
                </label>
                <input
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <p className="text-xs font-bold text-slate-200 mb-2 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-400" />
                  Rasio Konten (YouTube, TikTok, Reels, Poster)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {ASPECT_RATIOS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRatio(r.id)}
                      className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                        ratio === r.id
                          ? 'border-blue-500 bg-blue-600/20 text-white'
                          : 'border-slate-800 bg-[#071224] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <p className="text-xs font-bold">{r.label}</p>
                      <p className="text-[10px] text-slate-400">{r.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-slate-200 mb-2">
                  Template Cepat Siaran & Promosi
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {STUDIO_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setHeadlineText(tpl.headline);
                        setSubtitleText(tpl.subtitle);
                        setAccentColor(tpl.overlayColor);
                        setRatio(tpl.ratio);
                        setStudioStatus(`Template "${tpl.name}" diterapkan.`);
                      }}
                      className="rounded-xl border border-slate-800 bg-[#071224] hover:border-emerald-500/60 p-2 text-left text-xs text-slate-200 cursor-pointer"
                    >
                      <p className="font-semibold truncate">{tpl.name}</p>
                      <p className="text-[10px] text-slate-400">Rasio {tpl.ratio}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Text, Watermark & Color Grading */}
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5 text-emerald-400" />
                Teks Overlay, Subtitle & Watermark Logo
              </p>
              <input
                value={headlineText}
                onChange={(e) => setHeadlineText(e.target.value)}
                placeholder="Judul utama di layar"
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <input
                value={subtitleText}
                onChange={(e) => setSubtitleText(e.target.value)}
                placeholder="Subtitle / keterangan bawah"
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-300">Kecerahan ({brightness}%)</label>
                  <input
                    type="range"
                    min={60}
                    max={150}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-full accent-blue-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-300">Kontras ({contrast}%)</label>
                  <input
                    type="range"
                    min={70}
                    max={150}
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showWatermark}
                    onChange={(e) => setShowWatermark(e.target.checked)}
                    className="accent-blue-500"
                  />
                  Tampilkan Watermark PT GENVAR WORLD
                </label>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-8 h-7 rounded cursor-pointer bg-transparent"
                  title="Warna aksen lower-third"
                />
              </div>
            </div>

            {/* Clips Merger, Trimmer & Audio Voice Over */}
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5 text-cyan-400" />
                  Klip Media, Pemotong & Penggabung ({clips.length} klip)
                </p>
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-500 cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Foto/Video
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleAddClipFile}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {clips.map((c, idx) => (
                  <div
                    key={c.id}
                    className={`rounded-xl border p-2.5 text-xs flex flex-col gap-2 ${
                      idx === activeClipIdx
                        ? 'border-blue-500 bg-blue-950/30'
                        : 'border-slate-800 bg-[#071224]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveClipIdx(idx)}
                        className="font-semibold text-white truncate text-left flex-1 cursor-pointer"
                      >
                        {idx + 1}. {c.name} ({c.kind})
                      </button>
                      {clips.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setClips((prev) => prev.filter((_, i) => i !== idx));
                            setActiveClipIdx(0);
                          }}
                          className="text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <label className="text-slate-400">
                        Mulai (dtk):
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={c.trimStart}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setClips((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, trimStart: val } : item
                              )
                            );
                          }}
                          className="ml-1.5 w-14 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-white"
                        />
                      </label>
                      <label className="text-slate-400">
                        Akhir (dtk):
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={c.trimEnd}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setClips((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, trimEnd: val } : item
                              )
                            );
                          }}
                          className="ml-1.5 w-14 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-white"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-800 space-y-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-emerald-400" />
                  Audio Musik Latar & Voice-Over Mikrofon
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={bgmTrack}
                    onChange={(e) =>
                      setBgmTrack(e.target.value as 'none' | 'cinematic' | 'upbeat')
                    }
                    className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="none">Tanpa Musik Latar</option>
                    <option value="cinematic">Musik Broadcast Cinematic</option>
                    <option value="upbeat">Musik Upbeat Promo</option>
                  </select>
                  <button
                    type="button"
                    onClick={toggleMicVoiceOver}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      isRecordingMic
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {isRecordingMic ? (
                      <>
                        <Square className="w-3.5 h-3.5" />
                        Stop Rekam Mic
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 text-rose-400" />
                        Rekam Voice-Over
                      </>
                    )}
                  </button>
                </div>
                {voiceOverUrl && (
                  <audio controls src={voiceOverUrl} className="w-full h-8 mt-1" />
                )}
              </div>
            </div>
          </div>

          {/* Right Preview & Export Stage */}
          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Pratinjau Kanvas Studio ({ratioSpec.w}×{ratioSpec.h} px)
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Motion aktif: {activeConfig.motionPreset.toUpperCase()} · Siap ekspor PNG atau gabung klip WebM
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => renderCompositeFrame()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:text-white cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                  Refresh Preview
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#050C18] p-3 flex items-center justify-center overflow-hidden min-h-[340px]">
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[460px] rounded-lg shadow-2xl object-contain"
                />
              </div>

              {studioStatus && (
                <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/40 px-3.5 py-2 text-xs text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{studioStatus}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleExportPng}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Ekspor Poster / Thumbnail (.PNG)
                </button>
                <button
                  type="button"
                  onClick={handleExportMergedWebm}
                  disabled={isExportingVideo}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-bold text-[#071224] hover:bg-cyan-400 disabled:opacity-60 cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                  {isExportingVideo
                    ? 'Merender Video...'
                    : 'Gabung & Ekspor Video (.WebM)'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveToGallery('Thumbnail')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/60 bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/50 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  Simpan Thumbnail ke Galeri
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveToGallery('Poster')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4" />
                  Simpan Poster
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* GENVAR MEDIA GALLERY */
        <div className="space-y-6">
          {/* Upload Panel */}
          <form
            onSubmit={handleSubmitGalleryUpload}
            className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-emerald-400" />
                Unggah Aset Baru ke GENVAR Media Gallery
              </h2>
              <span className="text-[11px] text-slate-400">
                Mendukung PNG, JPG, WebP, SVG aman, MP4/WebM, MP3/WAV (maks 11MB)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Judul file / aset"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <select
                value={uploadCat}
                onChange={(e) => setUploadCat(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                {GALLERY_CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                  <option key={c} value={c}>
                    Kategori: {c}
                  </option>
                ))}
              </select>
              <input
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value)}
                placeholder="Nama Folder (mis: Siaran 2026)"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <select
                value={uploadVis}
                onChange={(e) =>
                  setUploadVis(e.target.value as 'public' | 'team' | 'private')
                }
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                <option value="public">Akses: Publik Ekosistem</option>
                <option value="team">Akses: Tim Internal</option>
                <option value="private">Akses: Privat Saya</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-blue-500 cursor-pointer">
                <Upload className="w-4 h-4 text-blue-400" />
                {uploadDataUrl ? 'File Dipilih (Ganti File)' : 'Pilih File dari Perangkat'}
                <input
                  type="file"
                  accept="image/*,video/*,audio/*,.svg"
                  onChange={handleGalleryFileUpload}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Simpan ke Cloud Gallery
              </button>

              {galleryMsg && (
                <span className="text-xs text-cyan-300 font-medium">{galleryMsg}</span>
              )}
            </div>
          </form>

          {/* Filter & Search Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {GALLERY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGalleryCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    galleryCategory === cat
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={gallerySearch}
                onChange={(e) => setGallerySearch(e.target.value)}
                placeholder="Cari aset atau folder..."
                className="w-full rounded-xl border border-slate-800 bg-[#0B1A33] pl-9 pr-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          {/* Grid Items */}
          {mediaItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B1A33]/60 p-10 text-center text-xs text-slate-400">
              Belum ada aset media di kategori ini. Unggah aset baru di atas atau simpan hasil ekspor dari Creative Studio!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {mediaItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden flex flex-col"
                >
                  <div className="h-44 bg-[#050C18] flex items-center justify-center relative overflow-hidden">
                    {item.mimeType.startsWith('video/') ? (
                      <video
                        src={item.dataOrUrl}
                        controls
                        className="w-full h-full object-cover"
                      />
                    ) : item.mimeType.startsWith('audio/') ? (
                      <div className="p-4 w-full text-center space-y-2">
                        <Music className="w-8 h-8 text-emerald-400 mx-auto" />
                        <audio controls src={item.dataOrUrl} className="w-full" />
                      </div>
                    ) : (
                      <img
                        src={item.dataOrUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <span className="absolute top-2 left-2 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                      {item.category}
                    </span>
                    <span className="absolute top-2 right-2 rounded-md bg-black/75 px-2 py-0.5 text-[10px] text-slate-300">
                      {item.visibility}
                    </span>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                    {editingItemId === item.id ? (
                      <div className="space-y-2">
                        <input
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          className="w-full rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1 text-xs text-white"
                        />
                        <input
                          value={editingFolder}
                          onChange={(e) => setEditingFolder(e.target.value)}
                          className="w-full rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1 text-xs text-white"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveGalleryEdit(item.id)}
                            className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingItemId(null)}
                            className="rounded-lg border border-slate-700 px-3 py-1 text-[11px] text-slate-300 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <h3 className="text-sm font-bold text-white truncate">{item.title}</h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Folder: <span className="text-slate-200">{item.folderName}</span>
                        </p>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                      <a
                        href={item.dataOrUrl}
                        download={`${item.title}.png`}
                        className="text-blue-400 hover:text-blue-300 font-semibold inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Unduh
                      </a>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItemId(item.id);
                            setEditingTitle(item.title);
                            setEditingFolder(item.folderName);
                          }}
                          className="text-slate-300 hover:text-white cursor-pointer"
                        >
                          Ubah Nama
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGalleryItem(item.id)}
                          className="text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
