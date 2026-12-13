import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowLeft,
  Camera,
  Eye,
  Flame,
  Flashlight,
  Gamepad2,
  Ghost,
  Maximize2,
  Minimize2,
  Moon,
  Save,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  PtgwHorrorEntryItem,
  UltimateEcosystemBootstrapPayload,
} from '../../types/ecosystem.ts';

type HorrorSectionId =
  | 'home'
  | 'flashlight'
  | 'camera'
  | 'visual_lab'
  | 'encyclopedia'
  | 'audio_video'
  | 'game';

interface GenvarHorrorPageProps {
  onBackHome: () => void;
}

const HORROR_FILTERS = [
  { id: 'crimson_shadow', label: 'Crimson Shadow', css: 'contrast(1.35) brightness(0.82) saturate(1.4) hue-rotate(-14deg)' },
  { id: 'night_vision', label: 'Night Vision Emerald', css: 'contrast(1.45) brightness(0.95) sepia(1) hue-rotate(85deg) saturate(1.8)' },
  { id: 'violet_mist', label: 'Violet Moonlight', css: 'contrast(1.3) brightness(0.85) sepia(0.35) hue-rotate(245deg) saturate(1.5)' },
  { id: 'noir_ghost', label: 'Noir Ghost Mist', css: 'grayscale(1) contrast(1.6) brightness(0.78)' },
];

export const GenvarHorrorPage: React.FC<GenvarHorrorPageProps> = ({ onBackHome }) => {
  const { dbUser, signInWithGoogle } = useAuth();
  const rootRef = useRef<HTMLDivElement | null>(null);

  const [section, setSection] = useState<HorrorSectionId>('home');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [nightIntensity, setNightIntensity] = useState(true);
  const [publicEntries, setPublicEntries] = useState<PtgwHorrorEntryItem[]>([]);
  const [myEntries, setMyEntries] = useState<PtgwHorrorEntryItem[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  // Interactive Flashlight 3D & Beam
  const senterMountRef = useRef<HTMLDivElement | null>(null);
  const senterLightRef = useRef<THREE.SpotLight | null>(null);
  const [beamIntensity, setBeamIntensity] = useState(4.2);
  const [beamOn, setBeamOn] = useState(true);
  const [sfxPlaying, setSfxPlaying] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);

  // Explicit-Permission Camera & Filter Studio
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraPermissionError, setCameraPermissionError] = useState('');
  const [capturedDataUrl, setCapturedDataUrl] = useState('');
  const [filteredPreviewUrl, setFilteredPreviewUrl] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('crimson_shadow');
  const [ghostSilhouetteOverlay, setGhostSilhouetteOverlay] = useState(true);
  const [photoTitle, setPhotoTitle] = useState('Eksplorasi Lorong Misteri');

  // Paranormal Visual Lab (Gemini Vision)
  const [aiAnalysisResult, setAiAnalysisResult] = useState('');
  const [aiDisclaimer, setAiDisclaimer] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  // Playable Horror Corridor Minigame
  const [gameStep, setGameStep] = useState(1);
  const [gameBattery, setGameBattery] = useState(100);
  const [gameScore, setGameScore] = useState(0);
  const [gameLog, setGameLog] = useState('Anda memasuki Lorong Barat dengan senter menyala. Pilih langkah dengan hati-hati.');
  const [gameFinished, setGameFinished] = useState(false);

  const loadData = async () => {
    try {
      const res = await megaApiFetch<UltimateEcosystemBootstrapPayload>(
        '/api/ultimate-ecosystem/bootstrap'
      );
      setPublicEntries(res.horrorPublicEntries || []);
      setMyEntries(res.horrorMyEntries || []);
    } catch {
      // Handled smoothly
    }
  };

  useEffect(() => {
    loadData();
    return () => {
      stopCamera();
      stopAmbientSound();
    };
  }, [dbUser?.id]);

  // Three.js 3D Flashlight Room Scene
  useEffect(() => {
    if (section !== 'flashlight') return;
    const mount = senterMountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let frameId = 0;

    try {
      const w = mount.clientWidth || 680;
      const h = mount.clientHeight || 380;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x030306);
      scene.fog = new THREE.FogExp2(0x040408, 0.08);

      const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 60);
      camera.position.set(0, 1.7, 7.5);

      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(w, h);
      renderer.shadowMap.enabled = true;
      mount.innerHTML = '';
      mount.appendChild(renderer.domElement);

      const ambient = new THREE.AmbientLight(0x1f142b, 0.25);
      scene.add(ambient);

      const spot = new THREE.SpotLight(0xffe4b5, beamOn ? beamIntensity : 0, 26, Math.PI / 6, 0.45, 1.2);
      spot.position.set(0, 1.7, 7.2);
      spot.castShadow = true;
      scene.add(spot);
      scene.add(spot.target);
      senterLightRef.current = spot;

      // Room Floor & Pillars
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 24),
        new THREE.MeshStandardMaterial({ color: 0x111118, roughness: 0.85 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x27192d, roughness: 0.7 });
      [-3.2, 3.2].forEach((x) => {
        [-1, -5, -9].forEach((z) => {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5, 0.9), pillarMat);
          p.position.set(x, 2.5, z);
          p.castShadow = true;
          p.receiveShadow = true;
          scene.add(p);
        });
      });

      // Mysterious Ancient Lantern Altar
      const altar = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.2, 1.5),
        new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.5 })
      );
      altar.position.set(0, 0.6, -4.5);
      altar.castShadow = true;
      scene.add(altar);

      const relic = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.7 })
      );
      relic.position.set(0, 1.9, -4.5);
      scene.add(relic);

      const handlePointerMove = (ev: MouseEvent | TouchEvent) => {
        const rect = mount.getBoundingClientRect();
        const clientX = 'touches' in ev ? ev.touches[0]?.clientX ?? rect.left : ev.clientX;
        const clientY = 'touches' in ev ? ev.touches[0]?.clientY ?? rect.top : ev.clientY;
        const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ny = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
        spot.target.position.set(nx * 5.2, Math.max(0.2, 1.5 + ny * 3.0), -4.5);
      };

      mount.addEventListener('mousemove', handlePointerMove);
      mount.addEventListener('touchmove', handlePointerMove, { passive: true });

      const clock = new THREE.Clock();
      const animate = () => {
        frameId = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        relic.rotation.y = t * 0.9;
        relic.position.y = 1.9 + Math.sin(t * 2.2) * 0.14;
        renderer?.render(scene, camera);
      };
      animate();

      return () => {
        mount.removeEventListener('mousemove', handlePointerMove);
        mount.removeEventListener('touchmove', handlePointerMove);
        cancelAnimationFrame(frameId);
        renderer?.dispose();
        senterLightRef.current = null;
      };
    } catch {
      // Fallback safely
    }
  }, [section]);

  useEffect(() => {
    if (senterLightRef.current) {
      senterLightRef.current.intensity = beamOn ? beamIntensity : 0;
    }
  }, [beamOn, beamIntensity]);

  const startAmbientSound = () => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(68, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      audioCtxRef.current = ctx;
      oscRef.current = osc;
      setSfxPlaying(true);
    } catch {
      setStatusMsg('Audio Web API tidak dapat dimulai pada perangkat ini.');
    }
  };

  const stopAmbientSound = () => {
    try {
      oscRef.current?.stop();
      audioCtxRef.current?.close();
    } catch {
      // Ignore cleanup notice
    }
    oscRef.current = null;
    audioCtxRef.current = null;
    setSfxPlaying(false);
  };

  // Explicit-Consent Camera Start
  const startCameraWithConsent = async () => {
    setCameraPermissionError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraPermissionError('Browser Anda tidak mendukung akses kamera WebRTC. Gunakan unggah foto dari galeri.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraPermissionError('Izin kamera ditolak atau tidak tersedia. Anda tetap dapat mengunggah foto dari perangkat.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const captureFromCamera = () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth || 640;
    canvas.height = v.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const raw = canvas.toDataURL('image/jpeg', 0.88);
    setCapturedDataUrl(raw);
    stopCamera();
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Apply HTML5 Canvas Horror Filter + Optional Ghost Silhouette Overlay
  useEffect(() => {
    if (!capturedDataUrl) {
      setFilteredPreviewUrl('');
      return;
    }
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current || document.createElement('canvas');
      const maxW = 900;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const f = HORROR_FILTERS.find((item) => item.id === selectedFilter);
      ctx.filter = f?.css || 'none';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.filter = 'none';

      // Dark vignette
      const grad = ctx.createRadialGradient(
        canvas.width / 2,
        canvas.height / 2,
        canvas.width * 0.18,
        canvas.width / 2,
        canvas.height / 2,
        canvas.width * 0.72
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(4,4,7,0.78)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle atmospheric silhouette overlay (explicit creative filter!)
      if (ghostSilhouetteOverlay) {
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.ellipse(canvas.width * 0.78, canvas.height * 0.42, canvas.width * 0.04, canvas.height * 0.065, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(canvas.width * 0.78, canvas.height * 0.62, canvas.width * 0.065, canvas.height * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      setFilteredPreviewUrl(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.src = capturedDataUrl;
  }, [capturedDataUrl, selectedFilter, ghostSilhouetteOverlay]);

  const handleSaveFilteredPhoto = async () => {
    if (!dbUser) {
      signInWithGoogle();
      return;
    }
    if (!filteredPreviewUrl) return;
    try {
      await megaApiFetch('/api/ultimate-ecosystem/horror/gallery', {
        method: 'POST',
        body: JSON.stringify({
          title: photoTitle || 'Foto Efek Horor',
          mediaUrl: filteredPreviewUrl,
          filterPreset: selectedFilter,
          aiAnalysisText: aiAnalysisResult,
        }),
      });
      setStatusMsg('Foto efek horor tersimpan ke galeri privat Anda.');
      await loadData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menyimpan foto.');
    }
  };

  const handleAnalyzeVisualLab = async () => {
    const targetImage = filteredPreviewUrl || capturedDataUrl;
    if (!targetImage) {
      setStatusMsg('Tangkap foto kamera atau unggah gambar terlebih dahulu untuk dianalisis.');
      return;
    }
    setAiBusy(true);
    setAiAnalysisResult('');
    try {
      const res = await megaApiFetch<{ analysis: string; disclaimer: string }>(
        '/api/ultimate-ecosystem/horror/analyze',
        {
          method: 'POST',
          body: JSON.stringify({ imageDataUrl: targetImage }),
        }
      );
      setAiAnalysisResult(res.analysis);
      setAiDisclaimer(res.disclaimer);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menganalisis di Paranormal Visual Lab.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleGameChoice = (choice: 'light' | 'investigate' | 'retreat') => {
    if (gameFinished) return;
    if (choice === 'light') {
      const nextBat = Math.max(0, gameBattery - 18);
      setGameBattery(nextBat);
      setGameScore((s) => s + 25);
      setGameStep((st) => st + 1);
      setGameLog('Cahaya senter mengungkap ukiran kuno di dinding batu! Baterai berkurang 18%.');
      if (gameStep >= 4 || nextBat <= 0) {
        setGameFinished(true);
        setGameLog(nextBat <= 0 ? 'Baterai habis! Eksplorasi selesai dengan skor pengamatan Anda.' : 'Anda berhasil menyingkap rahasia Ruang Lentera Merah!');
      }
    } else if (choice === 'investigate') {
      const nextBat = Math.max(0, gameBattery - 10);
      setGameBattery(nextBat);
      setGameScore((s) => s + 40);
      setGameStep((st) => st + 1);
      setGameLog('Anda mencatat frekuensi suara gema lorong dan menemukan kunci arsip lama!');
      if (gameStep >= 4) {
        setGameFinished(true);
        setGameLog('Selamat! Anda menyelesaikan investigasi koridor dengan catatan lengkap.');
      }
    } else {
      setGameFinished(true);
      setGameLog('Anda memilih kembali ke pos aman dengan seluruh catatan observasi utuh.');
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && rootRef.current) {
        await rootRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore if fullscreen blocked
    }
  };

  const filteredPublic =
    selectedCategory === 'ALL'
      ? publicEntries
      : publicEntries.filter((e) => e.category.toLowerCase().includes(selectedCategory.toLowerCase()));

  return (
    <div
      ref={rootRef}
      className={`rounded-3xl border shadow-2xl overflow-hidden transition-colors ${
        nightIntensity
          ? 'bg-[#040407] border-red-900/50 text-slate-100'
          : 'bg-[#0F0B19] border-purple-700/50 text-slate-100'
      }`}
    >
      {/* Crimson / Purple Header */}
      <div className="bg-gradient-to-r from-[#040407] via-[#260711] to-[#1D0B38] border-b border-red-900/50 px-5 sm:px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <button
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-800/60 bg-black/50 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-950/60 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali
              </button>
              <span className="text-[11px] font-bold uppercase tracking-widest text-red-400">
                PT GENVAR WORLD · ENTERTAINMENT & MYSTERY
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
              <Ghost className="w-7 h-7 text-red-500" />
              GENVAR HORROR — PARANORMAL & MYSTERY WORLD
            </h1>
            <p className="text-xs text-purple-200">
              Senter 3D Interaktif, Kamera Filter Horor Berizin Eksplisit, Folklor Nusantara & Paranormal Visual Lab AI
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => (sfxPlaying ? stopAmbientSound() : startAmbientSound())}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
                sfxPlaying ? 'bg-red-600 text-white' : 'border border-purple-700 bg-black/60 text-purple-200'
              }`}
            >
              {sfxPlaying ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {sfxPlaying ? 'Audio Horor Aktif' : 'Putar Audio Misteri'}
            </button>
            <button
              onClick={() => setNightIntensity((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-black/60 px-3 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <Moon className="w-3.5 h-3.5 text-purple-400" />
              Night Mode
            </button>
            <button
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-black/60 px-3 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              Fullscreen
            </button>
          </div>
        </div>

        {/* Navigation Strip */}
        <div className="mt-5 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'home', label: 'Beranda Misteri', icon: Flame },
              { id: 'flashlight', label: 'Senter 3D', icon: Flashlight },
              { id: 'camera', label: 'Kamera & Filter Horor', icon: Camera },
              { id: 'visual_lab', label: 'Paranormal Visual Lab AI', icon: Eye },
              { id: 'encyclopedia', label: 'Ensiklopedia & Kisah', icon: Ghost },
              { id: 'game', label: 'Game Eksplorasi Gelap', icon: Gamepad2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setSection(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer transition-colors ${
                  section === t.id
                    ? 'bg-red-600 text-white shadow-lg shadow-red-900/50'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusMsg && (
        <div className="bg-red-950/60 border-b border-red-800 px-6 py-2.5 text-xs text-red-100 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg('')} className="font-bold underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      <div className="p-5 sm:p-8 space-y-6">
        {/* HOME */}
        {section === 'home' && (
          <div className="space-y-6">
            <div className="relative rounded-2xl overflow-hidden border border-red-900/40">
              <img
                src="/src/assets/images/genvar_horror_hero_1795788602531.jpg"
                alt="GENVAR HORROR Atmospheric Mystery Corridor"
                className="w-full h-56 sm:h-72 object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#040407] via-[#040407]/50 to-transparent p-6 flex flex-col justify-end">
                <p className="text-xs font-bold text-red-400 uppercase tracking-widest">
                  PARANORMAL & MYSTERY WORLD
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                  Jelajahi Dunia Misteri Secara Aman, Interaktif & Edukatif
                </h2>
                <div className="flex flex-wrap gap-2 mt-3">
                  <button
                    onClick={() => setSection('flashlight')}
                    className="rounded-xl bg-red-600 hover:bg-red-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Nyalakan Senter 3D
                  </button>
                  <button
                    onClick={() => setSection('camera')}
                    className="rounded-xl bg-purple-700 hover:bg-purple-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Buka Kamera & Filter Horor
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-purple-800/50 bg-purple-950/30 p-4 text-xs text-purple-100 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
              <p>
                <strong>Privasi & Hiburan Aman:</strong> Kamera hanya dibuka setelah Anda menekan tombol izin eksplisit. Tidak ada pengambilan gambar, audio, atau lokasi secara diam-diam. Analisis Paranormal Visual Lab merupakan hiburan berbasis cahaya & komposisi visual.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {publicEntries.slice(0, 3).map((item) => (
                <div key={item.id} className="rounded-2xl border border-slate-800 bg-[#0B0A12] p-4 space-y-2">
                  <p className="text-[11px] font-bold text-red-400 uppercase">{item.category}</p>
                  <h3 className="text-sm font-extrabold text-white">{item.title}</h3>
                  <p className="text-xs text-slate-400">{item.summary}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FLASHLIGHT 3D */}
        {section === 'flashlight' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                  <Flashlight className="w-5 h-5 text-amber-400" />
                  Senter 3D — Eksplorasi Ruangan Gelap
                </h2>
                <p className="text-xs text-slate-400">
                  Gerakkan kursor atau sentuh area 3D untuk mengarahkan sorotan senter ke pilar & altar kuno.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="text-xs text-slate-300 flex items-center gap-2">
                  Intensitas
                  <input
                    type="range"
                    min={1}
                    max={8}
                    step={0.4}
                    value={beamIntensity}
                    onChange={(e) => setBeamIntensity(Number(e.target.value))}
                    className="accent-red-500"
                  />
                </label>
                <button
                  onClick={() => setBeamOn((v) => !v)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                    beamOn ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {beamOn ? 'Senter ON' : 'Senter OFF'}
                </button>
              </div>
            </div>
            <div
              ref={senterMountRef}
              className="w-full h-[380px] rounded-2xl border border-red-900/50 bg-black overflow-hidden cursor-crosshair"
            />
          </div>
        )}

        {/* CAMERA & PHOTO FILTER STUDIO */}
        {section === 'camera' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-4 rounded-2xl border border-slate-800 bg-[#0A0910] p-5">
              <h2 className="text-lg font-extrabold text-white">
                Kamera Horor (Dengan Izin Eksplisit)
              </h2>
              <p className="text-xs text-slate-400">
                Kamera tidak pernah menyala otomatis. Tekan tombol di bawah untuk mengizinkan kamera, atau unggah foto dari galeri perangkat.
              </p>

              <div className="flex flex-wrap gap-2">
                {!cameraActive ? (
                  <button
                    onClick={startCameraWithConsent}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    Buka Kamera Horor (Minta Izin)
                  </button>
                ) : (
                  <>
                    <button
                      onClick={captureFromCamera}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      Ambil Foto Sekarang
                    </button>
                    <button
                      onClick={stopCamera}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-red-300 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" />
                      Matikan Kamera
                    </button>
                  </>
                )}

                <label className="inline-flex items-center gap-1.5 rounded-xl border border-purple-700 bg-purple-950/40 px-4 py-2 text-xs font-bold text-purple-200 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Unggah Foto Galeri
                  <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
                </label>
              </div>

              {cameraPermissionError && (
                <p className="text-xs text-amber-300 bg-amber-950/40 border border-amber-800 rounded-xl p-3">
                  {cameraPermissionError}
                </p>
              )}

              {cameraActive && (
                <div className="rounded-xl overflow-hidden border border-red-600 relative">
                  <div className="bg-red-600 px-3 py-1 text-[11px] font-bold text-white">
                    KAMERA AKTIF — Pratinjau Langsung
                  </div>
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-64 object-cover bg-black" />
                </div>
              )}

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <p className="text-xs font-bold text-slate-300">Pilih Filter Atmosfer:</p>
                <div className="flex flex-wrap gap-2">
                  {HORROR_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setSelectedFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        selectedFilter === f.id
                          ? 'bg-purple-600 text-white'
                          : 'bg-slate-900 text-slate-300 border border-slate-700'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-300 pt-1">
                  <input
                    type="checkbox"
                    checked={ghostSilhouetteOverlay}
                    onChange={(e) => setGhostSilhouetteOverlay(e.target.checked)}
                  />
                  Tambahkan Siluet Kabut Kreatif (Efek Hiburan)
                </label>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4 rounded-2xl border border-slate-800 bg-[#0A0910] p-5">
              <h3 className="text-base font-extrabold text-white">Pratinjau & Simpan ke Galeri</h3>
              <canvas ref={canvasRef} className="hidden" />
              {filteredPreviewUrl ? (
                <div className="space-y-3">
                  <img
                    src={filteredPreviewUrl}
                    alt="Filtered Horror Result"
                    className="w-full rounded-xl border border-purple-700/60 max-h-72 object-contain bg-black"
                  />
                  <input
                    type="text"
                    value={photoTitle}
                    onChange={(e) => setPhotoTitle(e.target.value)}
                    placeholder="Judul foto misteri"
                    className="w-full rounded-xl border border-slate-700 bg-black px-3 py-2 text-xs text-white"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handleSaveFilteredPhoto}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      {dbUser ? 'Simpan ke Galeri Privat' : 'Masuk untuk Simpan'}
                    </button>
                    <button
                      onClick={() => setSection('visual_lab')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-purple-700 hover:bg-purple-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      Kirim ke Paranormal Visual Lab AI
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-16 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                  Tangkap gambar dari kamera atau unggah foto untuk menerapkan efek filter horor.
                </div>
              )}

              {myEntries.length > 0 && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <p className="text-xs font-bold text-slate-300">Galeri Privat Anda ({myEntries.length})</p>
                  <div className="grid grid-cols-2 gap-2">
                    {myEntries.map((item) => (
                      <div key={item.id} className="rounded-xl border border-slate-800 bg-black p-2 space-y-1">
                        {item.mediaUrl && (
                          <img src={item.mediaUrl} alt={item.title} className="w-full h-24 object-cover rounded-lg" />
                        )}
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-semibold truncate">{item.title}</span>
                          <button
                            onClick={async () => {
                              await megaApiFetch(`/api/ultimate-ecosystem/horror/gallery/${item.id}`, {
                                method: 'DELETE',
                              });
                              await loadData();
                            }}
                            className="text-slate-500 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PARANORMAL VISUAL LAB (GEMINI VISION) */}
        {section === 'visual_lab' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl border border-purple-800/40 bg-[#0A0910] p-5 space-y-4">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Eye className="w-5 h-5 text-purple-400" />
                Paranormal Visual Lab (Gemini Vision)
              </h2>
              <p className="text-xs text-slate-400">
                Mendeteksi bentuk, cahaya, kontras, bayangan, atau refleksi lensa pada foto Anda — disajikan secara transparan sebagai analisis visual hiburan, bukan klaim supranatural.
              </p>
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-purple-700 bg-purple-950/40 px-4 py-2 text-xs font-bold text-purple-200 cursor-pointer">
                <Upload className="w-4 h-4" />
                Pilih / Ganti Foto
                <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
              </label>
              {(filteredPreviewUrl || capturedDataUrl) && (
                <img
                  src={filteredPreviewUrl || capturedDataUrl}
                  alt="Lab Input"
                  className="w-full h-48 object-contain rounded-xl bg-black border border-slate-800"
                />
              )}
              <button
                onClick={handleAnalyzeVisualLab}
                disabled={aiBusy || !(filteredPreviewUrl || capturedDataUrl)}
                className="w-full rounded-xl bg-purple-700 hover:bg-purple-600 disabled:opacity-50 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                {aiBusy ? 'Menganalisis Anomali Visual...' : 'Jalankan Analisis Paranormal Visual Lab'}
              </button>
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0A0910] p-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-red-400">
                Laporan Analisis Visual AI
              </p>
              {aiAnalysisResult ? (
                <div className="space-y-3">
                  <div className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {aiAnalysisResult}
                  </div>
                  {aiDisclaimer && (
                    <div className="rounded-xl border border-amber-800/60 bg-amber-950/30 p-3 text-[11px] text-amber-200">
                      {aiDisclaimer}
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-16 text-center text-xs text-slate-500">
                  Unggah atau tangkap foto lalu klik tombol analisis untuk melihat laporan komposisi cahaya & bayangan dari Gemini Vision.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ENCYCLOPEDIA & STORIES */}
        {section === 'encyclopedia' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {['ALL', 'Indonesian Ghost', 'International Ghost', 'Haunted Places', 'Urban Legends', 'Indigo'].map(
                (cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      selectedCategory === cat ? 'bg-red-600 text-white' : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredPublic.map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-slate-800 bg-[#0A0910] p-5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-purple-300 font-bold">
                    <span>{entry.category}</span>
                    <span>{entry.region}</span>
                  </div>
                  <h3 className="text-base font-extrabold text-white">{entry.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{entry.storyBody || entry.summary}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PLAYABLE CORRIDOR MINIGAME */}
        {section === 'game' && (
          <div className="rounded-2xl border border-red-900/50 bg-[#0A0910] p-6 space-y-5 max-w-3xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-white">
                Lorong Lentera Merah — Mystery Exploration Game
              </h2>
              <div className="flex gap-4 text-xs font-mono-tabular">
                <span className="text-amber-400">Baterai: {gameBattery}%</span>
                <span className="text-emerald-400">Skor: {gameScore}</span>
              </div>
            </div>
            <div className="rounded-xl bg-black border border-slate-800 p-4 text-sm text-slate-200 leading-relaxed">
              {gameLog}
            </div>
            <div className="flex flex-wrap gap-2">
              {!gameFinished ? (
                <>
                  <button
                    onClick={() => handleGameChoice('light')}
                    className="rounded-xl bg-amber-500 text-slate-950 px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    Sorot Senter Terang (-18% Baterai)
                  </button>
                  <button
                    onClick={() => handleGameChoice('investigate')}
                    className="rounded-xl bg-purple-700 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    Catat Frekuensi & Telusuri (+40 Skor)
                  </button>
                  <button
                    onClick={() => handleGameChoice('retreat')}
                    className="rounded-xl border border-slate-700 text-slate-300 px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    Kembali ke Pos Aman
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    setGameStep(1);
                    setGameBattery(100);
                    setGameScore(0);
                    setGameFinished(false);
                    setGameLog('Anda memasuki Lorong Barat dengan senter menyala. Pilih langkah dengan hati-hati.');
                  }}
                  className="rounded-xl bg-red-600 text-white px-5 py-2 text-xs font-bold cursor-pointer"
                >
                  Mainkan Ulang
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
