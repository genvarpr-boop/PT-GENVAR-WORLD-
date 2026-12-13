import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  AlertTriangle,
  Bot,
  Box,
  CheckCircle2,
  Code2,
  Copy,
  FileArchive,
  Gamepad2,
  Layers,
  Music,
  Play,
  Plus,
  Rocket,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { auth } from '../../lib/firebase.ts';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GameBuildItem,
  GameCategoryItem,
  GameImportItem,
  GameProjectItem,
} from '../../types/ecosystem.ts';

interface GameWorldStudioAndAiProps {
  section: 'ai_generator' | 'manual_studio' | 'import_game';
  projects: GameProjectItem[];
  imports: GameImportItem[];
  builds: GameBuildItem[];
  categories: GameCategoryItem[];
  aiConfigured: boolean;
  isSignedIn: boolean;
  onRefreshBootstrap: () => Promise<void>;
  onRequireSignIn: () => void;
  onOpenPermanentSlug: (slug: string) => void;
}

const AI_MODES = [
  { id: 'generate_game', label: 'Buat Game Lengkap (20 Bagian + Playable)' },
  { id: 'generate_code', label: 'Generate Kode HTML5 / JS' },
  { id: 'generate_character', label: 'Generate Karakter & Atribut' },
  { id: 'generate_level', label: 'Generate Level & Misi' },
  { id: 'generate_world', label: 'Generate Dunia & Peta' },
  { id: 'generate_story', label: 'Generate Alur Cerita' },
  { id: 'generate_mission', label: 'Generate Sistem Misi' },
  { id: 'generate_npc_dialog', label: 'Generate Dialog NPC' },
  { id: 'generate_sound_idea', label: 'Generate Konsep Audio & SFX' },
  { id: 'fix_bug', label: 'Perbaiki Bug & Logic Error' },
  { id: 'optimize', label: 'Optimalkan Performa 60 FPS' },
  { id: 'add_feature', label: 'Tambahkan Fitur Baru' },
];

const MANUAL_TEMPLATES = [
  {
    name: 'Racing Circuit Starter',
    genre: 'Racing',
    themeColor: '#2563EB',
    accentColor: '#10B981',
    speed: 7,
    levels: 20,
    objective: 'Balap lintasan kota & kumpulkan turbo booster!',
  },
  {
    name: 'Open Farming Nusantara',
    genre: 'Farming',
    themeColor: '#059669',
    accentColor: '#FBBF24',
    speed: 4,
    levels: 12,
    objective: 'Tanam benih & panen hasil tani di sawah!',
  },
  {
    name: 'Smart City Builder',
    genre: 'City Building',
    themeColor: '#0284C7',
    accentColor: '#10B981',
    speed: 3,
    levels: 15,
    objective: 'Tekan AKSI untuk membangun menara energi kota pintar!',
  },
  {
    name: 'Space Orbit Explorer',
    genre: 'Space Exploration',
    themeColor: '#1E3A8A',
    accentColor: '#38BDF8',
    speed: 6,
    levels: 15,
    objective: 'Kumpulkan energi bintang & hindari asteroid!',
  },
];

export const GameWorldStudioAndAi: React.FC<GameWorldStudioAndAiProps> = ({
  section,
  projects,
  imports,
  builds,
  categories,
  aiConfigured,
  isSignedIn,
  onRefreshBootstrap,
  onRequireSignIn,
  onOpenPermanentSlug,
}) => {
  // AI Generator state
  const [aiMode, setAiMode] = useState('generate_game');
  const [aiPrompt, setAiPrompt] = useState(
    'Buat game balap mobil futuristik di jalan raya Jakarta malam hari dengan rintangan, koin booster, 10 level, dan kontrol sentuh.'
  );
  const [aiBusy, setAiBusy] = useState(false);
  const [aiResultProject, setAiResultProject] = useState<GameProjectItem | null>(null);
  const [aiHint, setAiHint] = useState('');
  const [aiError, setAiError] = useState('');

  // Manual Studio state (A-G + Android Build)
  const [studioTab, setStudioTab] = useState<'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'ANDROID'>('A');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(projects[0]?.id || null);
  const [projTitle, setProjTitle] = useState('GENVAR Custom World');
  const [projGenre, setProjGenre] = useState('Racing');
  const [projEngine, setProjEngine] = useState('GENVAR WebGL/HTML5 Studio');
  const [projObjective, setProjObjective] = useState('Kumpulkan skor tertinggi di arena digital!');
  const [projThemeColor, setProjThemeColor] = useState('#2563EB');
  const [projAccentColor, setProjAccentColor] = useState('#10B981');
  const [projSpeed, setProjSpeed] = useState(6);
  const [projLevels, setProjLevels] = useState(10);
  const [codeHtml, setCodeHtml] = useState('<canvas id="c"></canvas>');
  const [codeCss, setCodeCss] = useState('body{margin:0;background:#061021;color:#fff;}');
  const [codeJs, setCodeJs] = useState('// Tambahkan logika JavaScript custom di sini atau gunakan Editor Desain B-D');
  const [syntaxReport, setSyntaxReport] = useState('');
  const [studioBusy, setStudioBusy] = useState(false);
  const [studioMsg, setStudioMsg] = useState('');
  const [previewHtml, setPreviewHtml] = useState('');

  // Publish modal/drawer state
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishSource, setPublishSource] = useState<{ projectId?: number; importId?: number; title: string }>({
    title: '',
  });
  const [pubCategorySlug, setPubCategorySlug] = useState('racing');
  const [pubDesc, setPubDesc] = useState('');
  const [pubPriceIdr, setPubPriceIdr] = useState(0);
  const [pubCopyright, setPubCopyright] = useState(false);

  // 3D Studio Viewport State
  const threeMountRef = useRef<HTMLDivElement | null>(null);
  const [sceneLightIntensity, setSceneLightIntensity] = useState(1.4);
  const [sceneObjColor, setSceneObjColor] = useState('#2563EB');
  const [sceneSpinSpeed, setSceneSpinSpeed] = useState(0.015);

  // Import Game Center State
  const [importTitle, setImportTitle] = useState('');
  const [importCopyright, setImportCopyright] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const [activeImportPreview, setActiveImportPreview] = useState<GameImportItem | null>(
    imports[0] || null
  );

  // Android Build State
  const [apkAppName, setApkAppName] = useState('GENVAR Racing World');
  const [apkPackage, setApkPackage] = useState('com.genvar.racingworld');
  const [apkVersionName, setApkVersionName] = useState('1.0.0');
  const [apkVersionCode, setApkVersionCode] = useState(1);
  const [apkTarget, setApkTarget] = useState<'APK' | 'AAB'>('APK');
  const [apkPerms, setApkPerms] = useState<string[]>(['INTERNET', 'VIBRATE']);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;

  useEffect(() => {
    if (!selectedProject && projects.length) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProject]);

  useEffect(() => {
    if (!selectedProject) return;
    setProjTitle(selectedProject.title);
    setProjGenre(selectedProject.genre);
    setProjEngine(selectedProject.engineType);
    const sc = (selectedProject.sceneConfigJson || {}) as Record<string, unknown>;
    setProjObjective(String(sc.objective || 'Kumpulkan skor tertinggi di arena digital!'));
    setProjThemeColor(String(sc.themeColor || '#2563EB'));
    setProjAccentColor(String(sc.accentColor || '#10B981'));
    setProjSpeed(Number(sc.speed) || 5);
    setProjLevels(Number(sc.levels) || 5);
    setCodeHtml(selectedProject.codeHtml || '<canvas id="c"></canvas>');
    setCodeCss(selectedProject.codeCss || '');
    setCodeJs(selectedProject.codeJs || '');
    setPreviewHtml(selectedProject.compiledHtml || '');
  }, [selectedProject?.id]);

  // Interactive Three.js 3D Viewport in Tab D
  useEffect(() => {
    if (section !== 'manual_studio' || studioTab !== 'D' || !threeMountRef.current) return;
    const container = threeMountRef.current;
    const width = container.clientWidth || 560;
    const height = 280;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040B1A');
    const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 100);
    camera.position.set(0, 3.2, 6.2);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const grid = new THREE.GridHelper(16, 16, 0x10b981, 0x1e3a8a);
    scene.add(grid);

    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0x38bdf8, sceneLightIntensity);
    dirLight.position.set(4, 7, 4);
    scene.add(dirLight);

    const heroGeo = new THREE.BoxGeometry(1.4, 0.8, 2.2);
    const heroMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(sceneObjColor),
      metalness: 0.45,
      roughness: 0.25,
    });
    const heroMesh = new THREE.Mesh(heroGeo, heroMat);
    heroMesh.position.y = 0.6;
    scene.add(heroMesh);

    const orbGeo = new THREE.OctahedronGeometry(0.45);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x047857,
      metalness: 0.5,
    });
    const orbMesh = new THREE.Mesh(orbGeo, orbMat);
    orbMesh.position.set(2.2, 1.0, -1.2);
    scene.add(orbMesh);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      heroMesh.rotation.y += sceneSpinSpeed;
      orbMesh.rotation.y -= sceneSpinSpeed * 1.6;
      orbMesh.position.y = 1.0 + Math.sin(Date.now() * 0.003) * 0.25;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
    };
  }, [section, studioTab, sceneLightIntensity, sceneObjColor, sceneSpinSpeed]);

  const playTestAudioTone = (freq: number, type: OscillatorType, dur: number) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Browser audio context blocked
    }
  };

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setAiBusy(true);
    setAiError('');
    setAiHint('');
    try {
      const res = await megaApiFetch<{ project: GameProjectItem; customHint?: string }>(
        '/api/game-world/ai-generate',
        {
          method: 'POST',
          body: JSON.stringify({
            mode: aiMode,
            prompt: aiPrompt,
            existingTitle: selectedProject?.title,
            existingCode: selectedProject?.codeJs,
          }),
        }
      );
      setAiResultProject(res.project);
      setAiHint(res.customHint || '');
      await onRefreshBootstrap();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal membuat game dengan AI.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleCreateProject = async (template?: (typeof MANUAL_TEMPLATES)[number]) => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setStudioBusy(true);
    setStudioMsg('');
    try {
      const payload = template
        ? {
            title: template.name,
            genre: template.genre,
            creationMode: 'template',
            sceneConfigJson: {
              themeColor: template.themeColor,
              accentColor: template.accentColor,
              speed: template.speed,
              levels: template.levels,
              objective: template.objective,
            },
          }
        : {
            title: projTitle || 'Proyek Game Baru',
            genre: projGenre,
            engineType: projEngine,
            creationMode: 'manual',
            sceneConfigJson: {
              themeColor: projThemeColor,
              accentColor: projAccentColor,
              speed: projSpeed,
              levels: projLevels,
              objective: projObjective,
            },
          };
      const res = await megaApiFetch<{ project: GameProjectItem }>('/api/game-world/projects', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await onRefreshBootstrap();
      setSelectedProjectId(res.project.id);
      setPreviewHtml(res.project.compiledHtml);
      setStudioMsg(`Proyek "${res.project.title}" berhasil dibuat.`);
    } catch (err) {
      setStudioMsg(err instanceof Error ? err.message : 'Gagal membuat proyek.');
    } finally {
      setStudioBusy(false);
    }
  };

  const handleSaveCurrentProject = async (rebuildMode: 'spec' | 'code') => {
    if (!isSignedIn || !selectedProject) {
      if (!isSignedIn) onRequireSignIn();
      return;
    }
    setStudioBusy(true);
    setStudioMsg('');
    try {
      const res = await megaApiFetch<{ project: GameProjectItem }>(
        `/api/game-world/projects/${selectedProject.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            title: projTitle,
            genre: projGenre,
            engineType: projEngine,
            sceneConfigJson: {
              themeColor: projThemeColor,
              accentColor: projAccentColor,
              speed: projSpeed,
              levels: projLevels,
              objective: projObjective,
            },
            codeHtml,
            codeCss,
            codeJs,
            rebuildFromSpec: rebuildMode === 'spec',
            rebuildFromCode: rebuildMode === 'code',
          }),
        }
      );
      setPreviewHtml(res.project.compiledHtml);
      await onRefreshBootstrap();
      setStudioMsg('Perubahan proyek disimpan & dikompilasi ke preview sandbox.');
    } catch (err) {
      setStudioMsg(err instanceof Error ? err.message : 'Gagal menyimpan proyek.');
    } finally {
      setStudioBusy(false);
    }
  };

  const handleDuplicateProject = async (id: number) => {
    if (!isSignedIn) return onRequireSignIn();
    setStudioBusy(true);
    try {
      const res = await megaApiFetch<{ project: GameProjectItem }>(
        `/api/game-world/projects/${id}/duplicate`,
        { method: 'POST' }
      );
      await onRefreshBootstrap();
      setSelectedProjectId(res.project.id);
      setStudioMsg('Proyek berhasil diduplikasi.');
    } finally {
      setStudioBusy(false);
    }
  };

  const handleDeleteProject = async (id: number) => {
    if (!isSignedIn) return onRequireSignIn();
    setStudioBusy(true);
    try {
      await megaApiFetch(`/api/game-world/projects/${id}`, { method: 'DELETE' });
      await onRefreshBootstrap();
      setSelectedProjectId(null);
      setStudioMsg('Proyek dihapus.');
    } finally {
      setStudioBusy(false);
    }
  };

  const handleCheckJsSyntax = () => {
    const src = codeJs || '';
    if (!src.trim()) {
      setSyntaxReport('Editor kode masih kosong.');
      return;
    }
    const stack: Array<{ ch: string; line: number }> = [];
    const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
    const closing = new Set([')', ']', '}']);
    let inSingle = false;
    let inDouble = false;
    let inTemplate = false;
    let inLineComment = false;
    let inBlockComment = false;
    let escaped = false;
    let line = 1;

    for (let i = 0; i < src.length; i += 1) {
      const c = src[i];
      const next = src[i + 1] || '';
      if (c === '\n') {
        line += 1;
        inLineComment = false;
        escaped = false;
        continue;
      }
      if (inLineComment) continue;
      if (inBlockComment) {
        if (c === '*' && next === '/') {
          inBlockComment = false;
          i += 1;
        }
        continue;
      }
      if (inSingle || inDouble || inTemplate) {
        if (escaped) {
          escaped = false;
          continue;
        }
        if (c === '\\') {
          escaped = true;
          continue;
        }
        if (inSingle && c === "'") inSingle = false;
        else if (inDouble && c === '"') inDouble = false;
        else if (inTemplate && c === '`') inTemplate = false;
        continue;
      }
      if (c === '/' && next === '/') {
        inLineComment = true;
        i += 1;
        continue;
      }
      if (c === '/' && next === '*') {
        inBlockComment = true;
        i += 1;
        continue;
      }
      if (c === "'") {
        inSingle = true;
        continue;
      }
      if (c === '"') {
        inDouble = true;
        continue;
      }
      if (c === '`') {
        inTemplate = true;
        continue;
      }
      if (pairs[c]) {
        stack.push({ ch: pairs[c], line });
      } else if (closing.has(c)) {
        const top = stack.pop();
        if (!top || top.ch !== c) {
          setSyntaxReport(`Peringatan Sintaks JS: Penutup "${c}" tidak cocok pada baris ${line}.`);
          return;
        }
      }
    }
    if (inSingle || inDouble || inTemplate) {
      setSyntaxReport('Peringatan Sintaks JS: Terdapat string literal yang belum ditutup.');
      return;
    }
    if (inBlockComment) {
      setSyntaxReport('Peringatan Sintaks JS: Komentar blok /* ... */ belum ditutup.');
      return;
    }
    if (stack.length > 0) {
      const unclosed = stack[stack.length - 1];
      setSyntaxReport(`Peringatan Sintaks JS: Tanda "${unclosed.ch}" untuk blok baris ${unclosed.line} belum ditutup.`);
      return;
    }
    setSyntaxReport('Sintaks JavaScript valid — keseimbangan blok & string terverifikasi aman.');
  };

  const handleImportUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) return onRequireSignIn();
    if (!selectedFile) {
      setImportMsg('Pilih berkas game (.zip, .html, .js, .json, gambar/audio) terlebih dahulu.');
      return;
    }
    if (!importCopyright) {
      setImportMsg('Centang konfirmasi hak cipta terlebih dahulu.');
      return;
    }

    setImportBusy(true);
    setImportMsg('');
    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('title', importTitle || selectedFile.name);
      fd.append('copyrightConfirmed', 'true');

      const resp = await fetch('/api/game-world/import', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Berkas ditolak oleh pemindai keamanan.');
      }
      setActiveImportPreview(data.importItem);
      setImportMsg(
        `Impor sukses! Status Keamanan: ${data.importItem.securityScanStatus.toUpperCase()} — ${data.importItem.securityScanNotes}`
      );
      await onRefreshBootstrap();
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : 'Gagal mengimpor paket game.');
    } finally {
      setImportBusy(false);
    }
  };

  const handleAndroidBuild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) return onRequireSignIn();
    setStudioBusy(true);
    setStudioMsg('');
    try {
      await megaApiFetch('/api/game-world/builds/android', {
        method: 'POST',
        body: JSON.stringify({
          projectId: selectedProject?.id || null,
          appName: apkAppName,
          packageName: apkPackage,
          versionName: apkVersionName,
          versionCode: apkVersionCode,
          buildTarget: apkTarget,
          permissions: apkPerms,
        }),
      });
      await onRefreshBootstrap();
      setStudioMsg('Konfigurasi Android APK/AAB Bundle siap! Periksa log detail di bawah.');
    } catch (err) {
      setStudioMsg(err instanceof Error ? err.message : 'Gagal membuat konfigurasi build Android.');
    } finally {
      setStudioBusy(false);
    }
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) return onRequireSignIn();
    setStudioBusy(true);
    try {
      const res = await megaApiFetch<{ permanentUrl: string; game: { slug: string; status: string } }>(
        '/api/game-world/publish',
        {
          method: 'POST',
          body: JSON.stringify({
            projectId: publishSource.projectId,
            importId: publishSource.importId,
            title: publishSource.title,
            description: pubDesc || `Game ${publishSource.title} di GENVAR GAME WORLD.`,
            categorySlug: pubCategorySlug,
            priceIdr: pubPriceIdr,
            copyrightDeclared: pubCopyright,
          }),
        }
      );
      setPublishOpen(false);
      setStudioMsg(`Berhasil dipublikasikan (${res.game.status})! URL permanen: ${res.permanentUrl}`);
      await onRefreshBootstrap();
      onOpenPermanentSlug(res.game.slug);
    } catch (err) {
      setStudioMsg(err instanceof Error ? err.message : 'Gagal mempublikasikan game.');
    } finally {
      setStudioBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: GENVAR AI GAME GENERATOR */}
      {section === 'ai_generator' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-blue-500/40 bg-gradient-to-br from-[#0B1A33] via-[#061021] to-[#082235] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Bot className="w-4 h-4" /> POWERED BY GENVAR AI (SERVER-SIDE GEMINI-4-HYDROGEN)
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                  GENVAR AI GAME GENERATOR
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  Tulis ide game dalam bahasa apa pun — AI membangun dokumen desain 20 bagian beserta game HTML5 Canvas yang dapat langsung diuji & dimainkan.
                </p>
              </div>
              <span
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  aiConfigured
                    ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                    : 'bg-amber-950/60 border-amber-500/50 text-amber-300'
                }`}
              >
                {aiConfigured ? 'AI Engine Server Aktif' : 'API Key Belum Disetel (Gunakan Manual Studio)'}
              </span>
            </div>

            <form onSubmit={handleAiGenerate} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-1">
                  <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                    Pilih Aksi AI (12 Mode)
                  </label>
                  <select
                    value={aiMode}
                    onChange={(e) => setAiMode(e.target.value)}
                    className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2.5 text-xs text-white"
                  >
                    {AI_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                    Deskripsi Game / Prompt Bebas
                  </label>
                  <textarea
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    rows={3}
                    placeholder="Contoh: Buat game petualangan 2D di hutan tropis Nusantara..."
                    className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={aiBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  {aiBusy ? 'AI Sedang Membangun Game...' : 'Generate Game & Playable Preview'}
                </button>
                <span className="text-[11px] text-slate-400">
                  Seluruh hasil AI dapat diedit ulang di Manual Game Studio dan diuji sebelum publish.
                </span>
              </div>
            </form>

            {aiError && (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/60 p-3 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{aiError}</span>
              </div>
            )}
          </div>

          {aiResultProject && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 rounded-2xl border border-emerald-500/40 bg-[#0B1A33] overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">{aiResultProject.title}</h3>
                    <p className="text-[11px] text-emerald-400">Live Sandbox Playable Preview</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setPublishSource({ projectId: aiResultProject.id, title: aiResultProject.title });
                        setPublishOpen(true);
                      }}
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Publish ke Katalog
                    </button>
                  </div>
                </div>
                <iframe
                  title="AI Game Preview"
                  sandbox="allow-scripts"
                  srcDoc={aiResultProject.compiledHtml}
                  className="w-full h-[380px] border-0 bg-[#061021]"
                />
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3 max-h-[440px] overflow-y-auto">
                <h4 className="text-sm font-bold text-white">Dokumen Desain Game AI (20 Bagian)</h4>
                {aiHint && (
                  <div className="rounded-xl bg-blue-950/60 border border-blue-500/40 p-2.5 text-xs text-blue-200">
                    {aiHint}
                  </div>
                )}
                <div className="space-y-2">
                  {Object.entries(aiResultProject.designDocJson || {}).map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-[#061021] border border-slate-800 p-2.5 text-xs">
                      <p className="font-bold text-emerald-400 uppercase text-[10px]">{k.replace(/_/g, ' ')}</p>
                      <p className="text-slate-300 mt-0.5">{String(v)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: MANUAL GAME STUDIO (A-G + ANDROID BUILD) */}
      {section === 'manual_studio' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Wrench className="w-5 h-5 text-emerald-400" /> GENVAR MANUAL GAME STUDIO (2D / 3D / CODE / APK)
              </h2>
              <p className="text-xs text-slate-400">
                Rancang, kodekan, uji langsung, dan ekspor proyek game Anda tanpa batas.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'A', label: 'A. Project' },
                { id: 'B', label: 'B. Design' },
                { id: 'C', label: 'C. 2D Dev' },
                { id: 'D', label: 'D. 3D WebGL' },
                { id: 'E', label: 'E. Code' },
                { id: 'F', label: 'F. Audio' },
                { id: 'G', label: 'G. Test & Publish' },
                { id: 'ANDROID', label: 'Android APK/AAB' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setStudioTab(t.id as typeof studioTab)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    studioTab === t.id
                      ? 'bg-gradient-to-r from-blue-600 to-emerald-500 text-white'
                      : 'bg-[#061021] text-slate-300 border border-slate-800 hover:border-blue-500/40'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {studioMsg && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between">
              <span>{studioMsg}</span>
              <button onClick={() => setStudioMsg('')} className="text-slate-300 cursor-pointer">Tutup</button>
            </div>
          )}

          {/* TAB A: PROJECT MANAGER + 4 STARTER TEMPLATES */}
          {studioTab === 'A' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-4">
                <h3 className="text-sm font-bold text-white">Buat Proyek Manual Baru</h3>
                <div className="space-y-3 text-xs">
                  <input
                    value={projTitle}
                    onChange={(e) => setProjTitle(e.target.value)}
                    placeholder="Nama Game Anda"
                    className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2.5 text-white"
                  />
                  <select
                    value={projGenre}
                    onChange={(e) => setProjGenre(e.target.value)}
                    className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2.5 text-white"
                  >
                    <option>Racing</option>
                    <option>Adventure</option>
                    <option>Farming</option>
                    <option>City Building</option>
                    <option>Space Exploration</option>
                    <option>Football</option>
                    <option>Survival</option>
                    <option>Arcade</option>
                  </select>
                  <button
                    onClick={() => handleCreateProject()}
                    disabled={studioBusy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 font-bold text-white cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Buat Proyek Baru
                  </button>
                </div>

                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <p className="text-xs font-bold text-emerald-400">4 Template Game Siap Edit</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {MANUAL_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.name}
                        onClick={() => handleCreateProject(tpl)}
                        className="text-left rounded-xl bg-[#061021] border border-slate-800 hover:border-emerald-500/60 p-2.5 text-xs cursor-pointer"
                      >
                        <p className="font-bold text-white">{tpl.name}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{tpl.genre} • {tpl.levels} Level</p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
                <h3 className="text-sm font-bold text-white">Daftar Proyek Studio ({projects.length})</h3>
                {projects.length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada proyek tersimpan. Buat proyek baru atau gunakan template di sebelah kiri.</p>
                ) : (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {projects.map((p) => (
                      <div
                        key={p.id}
                        className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
                          selectedProjectId === p.id
                            ? 'bg-blue-950/50 border-blue-500'
                            : 'bg-[#061021] border-slate-800'
                        }`}
                      >
                        <div>
                          <p className="text-xs font-extrabold text-white">{p.title}</p>
                          <p className="text-[11px] text-slate-400">
                            {p.genre} • {p.creationMode.toUpperCase()} • Status: {p.status}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedProjectId(p.id);
                              setStudioTab('G');
                            }}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                          >
                            Buka & Uji
                          </button>
                          <button
                            onClick={() => handleDuplicateProject(p.id)}
                            className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteProject(p.id)}
                            className="rounded-lg bg-rose-950/80 px-2.5 py-1 text-[11px] text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB B & C: GAME DESIGN & 2D DEVELOPMENT */}
          {(studioTab === 'B' || studioTab === 'C') && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-400" />
                {studioTab === 'B' ? 'B. Game Design & Level Settings' : 'C. 2D Sprite, Physics & HUD Setup'}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Judul Proyek</label>
                  <input
                    value={projTitle}
                    onChange={(e) => setProjTitle(e.target.value)}
                    className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Tujuan / Misi Utama</label>
                  <input
                    value={projObjective}
                    onChange={(e) => setProjObjective(e.target.value)}
                    className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Jumlah Level ({projLevels})</label>
                  <input
                    type="range"
                    min={1}
                    max={30}
                    value={projLevels}
                    onChange={(e) => setProjLevels(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Warna Utama (2D/HUD)</label>
                  <input
                    type="color"
                    value={projThemeColor}
                    onChange={(e) => setProjThemeColor(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#061021] border border-slate-700 p-1"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Warna Aksen / Koin</label>
                  <input
                    type="color"
                    value={projAccentColor}
                    onChange={(e) => setProjAccentColor(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#061021] border border-slate-700 p-1"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Kecepatan Physics ({projSpeed})</label>
                  <input
                    type="range"
                    min={2}
                    max={10}
                    value={projSpeed}
                    onChange={(e) => setProjSpeed(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
              <button
                onClick={() => handleSaveCurrentProject('spec')}
                disabled={studioBusy || !selectedProject}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" /> Simpan & Kompilasi Game
              </button>
            </div>
          )}

          {/* TAB D: 3D WEBGL SCENE VIEWPORT */}
          {studioTab === 'D' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 rounded-2xl border border-blue-500/40 bg-[#040B1A] overflow-hidden p-3">
                <p className="text-xs font-bold text-emerald-400 mb-2 flex items-center gap-1.5">
                  <Box className="w-4 h-4" /> Three.js Real-Time 3D Scene Editor
                </p>
                <div ref={threeMountRef} className="w-full h-[280px] rounded-xl overflow-hidden" />
              </div>
              <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3 text-xs">
                <h4 className="font-bold text-white">Properti Objek & Pencahayaan 3D</h4>
                <div>
                  <label className="block text-slate-400 mb-1">Warna Mesh Kendaraan / Hero</label>
                  <input
                    type="color"
                    value={sceneObjColor}
                    onChange={(e) => setSceneObjColor(e.target.value)}
                    className="w-full h-10 rounded-lg bg-[#061021] border border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Intensitas Cahaya ({sceneLightIntensity.toFixed(1)})</label>
                  <input
                    type="range"
                    min={0.3}
                    max={3}
                    step={0.1}
                    value={sceneLightIntensity}
                    onChange={(e) => setSceneLightIntensity(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Kecepatan Rotasi Kamera/Objek</label>
                  <input
                    type="range"
                    min={0}
                    max={0.08}
                    step={0.005}
                    value={sceneSpinSpeed}
                    onChange={(e) => setSceneSpinSpeed(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB E: PROGRAMMING (HTML / CSS / JS + VISUAL BLOCKS) */}
          {studioTab === 'E' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-emerald-400" /> E. Programming HTML / CSS / JavaScript
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() =>
                      setCodeJs((prev) => `${prev}\n// Visual Block: Skor +10\nlet score = 0; function addScore(){ score += 10; }`)
                    }
                    className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-emerald-300 cursor-pointer"
                  >
                    + Block Skor
                  </button>
                  <button
                    onClick={() =>
                      setCodeJs((prev) => `${prev}\n// Visual Block: Canvas Loop\nconst c=document.getElementById('c'); const ctx=c?.getContext('2d'); if(ctx){ctx.fillStyle='#2563EB';ctx.fillRect(40,40,120,80);}`)
                    }
                    className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-blue-300 cursor-pointer"
                  >
                    + Block Canvas
                  </button>
                  <button
                    onClick={handleCheckJsSyntax}
                    className="rounded-lg bg-blue-600 px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                  >
                    Cek Error Sintaks
                  </button>
                </div>
              </div>

              {syntaxReport && (
                <div className="rounded-xl bg-[#061021] border border-blue-500/40 px-3 py-2 text-xs text-blue-200">
                  {syntaxReport}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs font-mono">
                <div>
                  <p className="text-slate-400 mb-1">HTML</p>
                  <textarea
                    value={codeHtml}
                    onChange={(e) => setCodeHtml(e.target.value)}
                    rows={8}
                    className="w-full rounded-xl bg-[#040B1A] border border-slate-700 p-2.5 text-emerald-300"
                  />
                </div>
                <div>
                  <p className="text-slate-400 mb-1">CSS</p>
                  <textarea
                    value={codeCss}
                    onChange={(e) => setCodeCss(e.target.value)}
                    rows={8}
                    className="w-full rounded-xl bg-[#040B1A] border border-slate-700 p-2.5 text-sky-300"
                  />
                </div>
                <div>
                  <p className="text-slate-400 mb-1">JavaScript</p>
                  <textarea
                    value={codeJs}
                    onChange={(e) => setCodeJs(e.target.value)}
                    rows={8}
                    className="w-full rounded-xl bg-[#040B1A] border border-slate-700 p-2.5 text-amber-200"
                  />
                </div>
              </div>

              <button
                onClick={() => handleSaveCurrentProject('code')}
                disabled={studioBusy || !selectedProject}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                <Play className="w-4 h-4" /> Kompilasi Kode & Jalankan di Sandbox
              </button>
            </div>
          )}

          {/* TAB F: WEB AUDIO SFX SYNTH */}
          {studioTab === 'F' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Music className="w-4 h-4 text-emerald-400" /> F. Studio Efek Suara (Web Audio API Synthesizer)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <button
                  onClick={() => playTestAudioTone(780, 'triangle', 0.14)}
                  className="rounded-xl bg-[#061021] border border-slate-700 hover:border-emerald-400 p-3 font-bold text-white cursor-pointer"
                >
                  ▶ Koin / Skor (+10)
                </button>
                <button
                  onClick={() => playTestAudioTone(320, 'sawtooth', 0.25)}
                  className="rounded-xl bg-[#061021] border border-slate-700 hover:border-blue-400 p-3 font-bold text-white cursor-pointer"
                >
                  ▶ Turbo / Mesin Balap
                </button>
                <button
                  onClick={() => playTestAudioTone(140, 'square', 0.3)}
                  className="rounded-xl bg-[#061021] border border-slate-700 hover:border-rose-400 p-3 font-bold text-white cursor-pointer"
                >
                  ▶ Tabrakan / Damage
                </button>
                <button
                  onClick={() => playTestAudioTone(960, 'sine', 0.4)}
                  className="rounded-xl bg-[#061021] border border-slate-700 hover:border-amber-400 p-3 font-bold text-white cursor-pointer"
                >
                  ▶ Naik Level / Menang
                </button>
              </div>
            </div>
          )}

          {/* TAB G: LIVE TESTING SANDBOX & PUBLISH */}
          {studioTab === 'G' && (
            <div className="rounded-2xl border border-emerald-500/40 bg-[#0B1A33] overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    G. Uji Game Langsung: {selectedProject?.title || projTitle}
                  </h3>
                  <p className="text-[11px] text-slate-400">Terisolasi dalam HTML5 Sandbox aman.</p>
                </div>
                {selectedProject && (
                  <button
                    onClick={() => {
                      setPublishSource({ projectId: selectedProject.id, title: selectedProject.title });
                      setPublishOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                  >
                    <Rocket className="w-4 h-4" /> Publish Game ke GENVAR GAME WORLD
                  </button>
                )}
              </div>
              {previewHtml ? (
                <iframe
                  title="Manual Studio Sandbox"
                  sandbox="allow-scripts"
                  srcDoc={previewHtml}
                  className="w-full h-[420px] border-0 bg-[#061021]"
                />
              ) : (
                <div className="p-8 text-center text-xs text-slate-400">
                  Pilih atau buat proyek pada Tab A untuk menjalankan uji coba live di sini.
                </div>
              )}
            </div>
          )}

          {/* TAB ANDROID: HONEST APK / AAB BUNDLE CONFIGURATION */}
          {studioTab === 'ANDROID' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form
                onSubmit={handleAndroidBuild}
                className="lg:col-span-6 rounded-2xl border border-blue-500/40 bg-[#0B1A33] p-5 space-y-3 text-xs"
              >
                <div className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-sm font-extrabold text-white">GENVAR ANDROID BUILD CENTER</h3>
                </div>
                <p className="text-[11px] text-slate-300 bg-blue-950/60 border border-blue-500/30 rounded-xl p-2.5">
                  <strong>Catatan Transparan:</strong> Sistem menyiapkan manifes Android, Package ID, izin, dan konfigurasi Capacitor/Gradle secara nyata. File <code>.apk</code> tidak dapat dieksekusi langsung di dalam browser; kompilasi akhir dilakukan melalui Android Studio / Gradle CLI.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 mb-1">Nama Aplikasi Android</label>
                    <input
                      value={apkAppName}
                      onChange={(e) => setApkAppName(e.target.value)}
                      className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Package Name</label>
                    <input
                      value={apkPackage}
                      onChange={(e) => setApkPackage(e.target.value)}
                      placeholder="com.genvar.namagame"
                      className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Version Name</label>
                    <input
                      value={apkVersionName}
                      onChange={(e) => setApkVersionName(e.target.value)}
                      className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Build Target</label>
                    <select
                      value={apkTarget}
                      onChange={(e) => setApkTarget(e.target.value as 'APK' | 'AAB')}
                      className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                    >
                      <option value="APK">Android APK</option>
                      <option value="AAB">Google Play App Bundle (AAB)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Permissions</label>
                  <div className="flex flex-wrap gap-2">
                    {['INTERNET', 'VIBRATE', 'WAKE_LOCK', 'ACCESS_NETWORK_STATE'].map((perm) => {
                      const active = apkPerms.includes(perm);
                      return (
                        <button
                          key={perm}
                          type="button"
                          onClick={() =>
                            setApkPerms((p) => (active ? p.filter((x) => x !== perm) : [...p, perm]))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            active ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {perm}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={studioBusy}
                  className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 py-2.5 font-extrabold text-white cursor-pointer"
                >
                  Siapkan Konfigurasi & Manifes Android {apkTarget}
                </button>
              </form>

              <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h4 className="text-sm font-bold text-white">Riwayat Build Android ({builds.length})</h4>
                <div className="space-y-2.5 max-h-80 overflow-y-auto">
                  {builds.map((b) => (
                    <div key={b.id} className="rounded-xl bg-[#061021] border border-slate-800 p-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <strong className="text-white">{b.appName} ({b.buildTarget})</strong>
                        <span className="px-2 py-0.5 rounded bg-blue-900/60 text-blue-300 text-[10px] font-bold">
                          {b.buildStatus}
                        </span>
                      </div>
                      <p className="text-slate-400">{b.packageName} • v{b.versionName} ({b.versionCode})</p>
                      <pre className="text-[10px] text-emerald-300 bg-black/40 p-2 rounded-lg whitespace-pre-wrap">
                        {b.buildLogs}
                      </pre>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: GENVAR GAME IMPORT CENTER */}
      {section === 'import_game' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleImportUpload}
            className="lg:col-span-5 rounded-2xl border border-blue-500/40 bg-[#0B1A33] p-5 space-y-4 text-xs"
          >
            <div>
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <FileArchive className="w-5 h-5 text-emerald-400" /> GENVAR GAME IMPORT CENTER
              </h2>
              <p className="text-slate-300 mt-1">
                Unggah paket game HTML5 (<code>.zip</code>), file tunggal (<code>.html</code>, <code>.js</code>, <code>.json</code>), atau aset (<code>.glb</code>, <code>.png</code>, <code>.mp3</code>). Setiap berkas dipindai keamanan & dijalankan di sandbox terisolasi.
              </p>
            </div>

            <input
              value={importTitle}
              onChange={(e) => setImportTitle(e.target.value)}
              placeholder="Judul Paket Game"
              className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2.5 text-white"
            />

            <label className="block rounded-xl border-2 border-dashed border-blue-500/40 bg-[#061021] p-4 text-center cursor-pointer hover:border-emerald-400">
              <Upload className="w-6 h-6 text-blue-400 mx-auto mb-1.5" />
              <span className="font-bold text-white block">
                {selectedFile ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)` : 'Klik untuk Memilih File (.zip, .html, .js, .json, aset)'}
              </span>
              <input
                type="file"
                accept=".zip,.html,.htm,.js,.css,.json,.glb,.gltf,.png,.jpg,.jpeg,.svg,.mp3,.wav,.ogg"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>

            <label className="flex items-start gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={importCopyright}
                onChange={(e) => setImportCopyright(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Saya menyatakan memiliki hak cipta penuh / izin lisensi resmi atas paket game yang diunggah dan tidak mengandung malware.
              </span>
            </label>

            <button
              type="submit"
              disabled={importBusy}
              className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 py-2.5 font-extrabold text-white cursor-pointer disabled:opacity-50"
            >
              {importBusy ? 'Memindai & Mengimpor...' : 'Pindai Keamanan & Impor Game'}
            </button>

            {importMsg && (
              <div className="rounded-xl bg-[#061021] border border-emerald-500/40 p-3 text-emerald-200">
                {importMsg}
              </div>
            )}

            <div className="pt-2 border-t border-slate-800 space-y-2">
              <p className="font-bold text-white">Riwayat Impor Anda ({imports.length})</p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {imports.map((imp) => (
                  <button
                    key={imp.id}
                    type="button"
                    onClick={() => setActiveImportPreview(imp)}
                    className="w-full text-left rounded-xl bg-[#061021] border border-slate-800 hover:border-blue-500 p-2.5 flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-bold text-white truncate">{imp.title}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 font-bold">
                      {imp.securityScanStatus.toUpperCase()}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden flex flex-col">
            {activeImportPreview ? (
              <>
                <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      {activeImportPreview.title}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {activeImportPreview.originalFilename} • {activeImportPreview.filesSummaryJson?.length || 1} berkas •{' '}
                      {activeImportPreview.securityScanNotes}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setPublishSource({ importId: activeImportPreview.id, title: activeImportPreview.title });
                      setPublishOpen(true);
                    }}
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Publish ke Katalog
                  </button>
                </div>
                <iframe
                  title="Imported Game Sandbox"
                  sandbox="allow-scripts"
                  srcDoc={activeImportPreview.sandboxHtml}
                  className="w-full h-[420px] border-0 bg-[#061021]"
                />
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-xs text-slate-400">
                <Gamepad2 className="w-10 h-10 text-slate-600 mb-2" />
                Unggah paket `.zip` HTML5 atau `.html` untuk melihat hasil scan keamanan dan memainkan pratinjau sandbox.
              </div>
            )}
          </div>
        </div>
      )}

      {/* PUBLISH MODAL */}
      {publishOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handlePublishSubmit}
            className="w-full max-w-lg rounded-2xl border border-blue-500/40 bg-[#0B1A33] p-5 space-y-3 text-xs"
          >
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" /> Publikasi Game ke GENVAR GAME WORLD
            </h3>
            <div>
              <label className="block text-slate-400 mb-1">Judul Game</label>
              <input
                value={publishSource.title}
                onChange={(e) => setPublishSource((p) => ({ ...p, title: e.target.value }))}
                className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">Kategori</label>
                <select
                  value={pubCategorySlug}
                  onChange={(e) => setPubCategorySlug(e.target.value)}
                  className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Harga (IDR, 0 = Gratis)</label>
                <input
                  type="number"
                  min={0}
                  value={pubPriceIdr}
                  onChange={(e) => setPubPriceIdr(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Deskripsi Lengkap</label>
              <textarea
                value={pubDesc}
                onChange={(e) => setPubDesc(e.target.value)}
                rows={3}
                className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <label className="flex items-start gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={pubCopyright}
                onChange={(e) => setPubCopyright(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Saya menyatakan game ini orisinal / berlisensi resmi dan siap ditinjau oleh PT GENVAR WORLD.
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={studioBusy || !pubCopyright}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 font-extrabold text-white cursor-pointer disabled:opacity-50"
              >
                Terbitkan & Buat Halaman /games/:slug
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
