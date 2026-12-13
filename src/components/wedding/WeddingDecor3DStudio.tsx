import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Camera, Download, Layers, Sliders, Sparkles } from 'lucide-react';
import type { WeddingDecor3DConfig } from '../../types/ecosystem.ts';

interface WeddingDecor3DStudioProps {
  initialConfig?: WeddingDecor3DConfig;
  onApplyToInvitation?: (cfg: WeddingDecor3DConfig) => void;
}

const DEFAULT_DECOR: WeddingDecor3DConfig = {
  presetName: 'Royal Champagne Arch',
  themeColor: '#1D4ED8',
  goldAccent: '#D4AF37',
  flowerColor: '#F9A8D4',
  lightWarmth: 0.72,
  lightIntensity: 1.25,
  stageScale: 1,
  flowerDensity: 12,
  backdropStyle: 'royal_arch',
  cameraPreset: 'overview',
};

const DECOR_PRESETS: Array<{ label: string; cfg: Partial<WeddingDecor3DConfig> }> = [
  {
    label: 'Royal Blue & Champagne',
    cfg: {
      presetName: 'Royal Blue & Champagne',
      themeColor: '#1D4ED8',
      goldAccent: '#D4AF37',
      flowerColor: '#FBCFE8',
      backdropStyle: 'royal_arch',
    },
  },
  {
    label: 'White Luxury Mosque/Arch',
    cfg: {
      presetName: 'White Luxury Arch',
      themeColor: '#F8FAFC',
      goldAccent: '#D4AF37',
      flowerColor: '#F472B6',
      backdropStyle: 'royal_arch',
    },
  },
  {
    label: 'Javanese Gebyok Gold',
    cfg: {
      presetName: 'Javanese Gebyok Gold',
      themeColor: '#78350F',
      goldAccent: '#F59E0B',
      flowerColor: '#FEF3C7',
      backdropStyle: 'gebyok_jawa',
    },
  },
  {
    label: 'Pasundan Emerald Garden',
    cfg: {
      presetName: 'Pasundan Emerald Garden',
      themeColor: '#059669',
      goldAccent: '#D4AF37',
      flowerColor: '#FDE68A',
      backdropStyle: 'garden_pergola',
    },
  },
  {
    label: 'Modern Crystal Gala',
    cfg: {
      presetName: 'Modern Crystal Gala',
      themeColor: '#0F172A',
      goldAccent: '#38BDF8',
      flowerColor: '#E2E8F0',
      backdropStyle: 'modern_crystal',
    },
  },
];

export const WeddingDecor3DStudio: React.FC<WeddingDecor3DStudioProps> = ({
  initialConfig,
  onApplyToInvitation,
}) => {
  const [config, setConfig] = useState<WeddingDecor3DConfig>({
    ...DEFAULT_DECOR,
    ...(initialConfig || {}),
  });
  const [dockOpen, setDockOpen] = useState(true);
  const [webglLost, setWebglLost] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglLost(true);
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    const glRendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(glRendererName);

    const w = container.clientWidth || 860;
    const h = container.clientHeight || 480;
    renderer.setSize(w, h);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    canvasRef.current = renderer.domElement;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => setWebglLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const isGarden = config.backdropStyle === 'garden_pergola';
    const bgHex = isGarden ? 0x062c22 : config.themeColor === '#0F172A' ? 0x050912 : 0x071224;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.018);

    // RoomEnvironment PBR IBL
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 150);
    if (config.cameraPreset === 'pelaminan') camera.position.set(0, 3.3, 8.8);
    else if (config.cameraPreset === 'aisle') camera.position.set(0, 2.2, 13.5);
    else if (config.cameraPreset === 'aerial') camera.position.set(9, 12, 11);
    else camera.position.set(8.5, 5.5, 13.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 4;
    controls.maxDistance = 26;
    controls.target.set(0, 2.1, -2);

    // Warm/Cool Lighting
    const warmColor = new THREE.Color().lerpColors(
      new THREE.Color(0xe0f2fe),
      new THREE.Color(0xfff1c9),
      config.lightWarmth
    );
    scene.add(new THREE.HemisphereLight(warmColor, 0x1e293b, 0.75 * config.lightIntensity));

    const keyLight = new THREE.DirectionalLight(warmColor, 1.45 * config.lightIntensity);
    keyLight.position.set(7, 13, 9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const stageSpot = new THREE.SpotLight(0xffe8b3, 2.4 * config.lightIntensity, 28, Math.PI / 4, 0.55, 1.2);
    stageSpot.position.set(0, 10, 3);
    stageSpot.target.position.set(0, 1.8, -3.5);
    scene.add(stageSpot, stageSpot.target);

    // Materials
    const themeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.themeColor),
      roughness: 0.42,
      metalness: 0.18,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.goldAccent),
      roughness: 0.22,
      metalness: 0.88,
    });
    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.2,
      metalness: 0.08,
    });
    const flowerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.flowerColor),
      roughness: 0.65,
      metalness: 0.05,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.7,
    });

    // Ballroom / Garden Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 34),
      new THREE.MeshStandardMaterial({
        color: isGarden ? 0x064e3b : 0x0f172a,
        roughness: 0.55,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Composite Pelaminan Stage Group
    const stageGroup = new THREE.Group();
    stageGroup.position.set(0, 0, -3.5);
    stageGroup.scale.setScalar(config.stageScale);
    scene.add(stageGroup);

    // 2-Step Elevated Stage Platform + Gold Trim
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.25, 4.6), marbleMat);
    step1.position.y = 0.125;
    step1.receiveShadow = true;
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.35, 3.8), marbleMat);
    step2.position.y = 0.42;
    step2.receiveShadow = true;
    const stageTrim = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.08, 3.9), goldMat);
    stageTrim.position.y = 0.61;
    stageGroup.add(step1, step2, stageTrim);

    // Backdrop Architecture by backdropStyle
    if (config.backdropStyle === 'gebyok_jawa') {
      const gebyokPanel = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.4, 0.25), themeMat);
      gebyokPanel.position.set(0, 2.8, -1.3);
      gebyokPanel.castShadow = true;
      stageGroup.add(gebyokPanel);
      // Carved Gold Gunungan Crown
      const gunungan = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.4, 4), goldMat);
      gunungan.rotation.y = Math.PI / 4;
      gunungan.scale.set(1, 1, 0.25);
      gunungan.position.set(0, 5.4, -1.2);
      stageGroup.add(gunungan);
    } else if (config.backdropStyle === 'modern_crystal') {
      for (let i = -3; i <= 3; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.6, 0.65), i % 2 === 0 ? goldMat : themeMat);
        fin.position.set(i * 1.05, 2.9, -1.3);
        fin.castShadow = true;
        stageGroup.add(fin);
      }
      const crystalMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.08,
        transmission: 0.72,
        thickness: 0.4,
      });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.08, 16, 64), crystalMaterial);
      halo.position.set(0, 3.1, -0.9);
      stageGroup.add(halo);
    } else {
      // Royal Arch / Garden Pergola
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(7.8, 4.3, 0.22), themeMat);
      backWall.position.set(0, 2.7, -1.4);
      stageGroup.add(backWall);

      const archRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.2, 0.14, 16, 48, Math.PI),
        goldMat
      );
      archRing.position.set(0, 2.6, -1.1);
      stageGroup.add(archRing);

      [-2.2, 2.2].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.2, 16), marbleMat);
        pillar.position.set(px, 2.1, -1.1);
        pillar.castShadow = true;
        stageGroup.add(pillar);
      });
    }

    // Bride & Groom Royal Throne Chairs (Composite)
    const buildChair = (x: number) => {
      const chair = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.75), marbleMat);
      seat.position.y = 0.48;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.15, 0.14), marbleMat);
      back.position.set(0, 1.05, -0.32);
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 12, 24, Math.PI), goldMat);
      frame.position.set(0, 1.62, -0.32);
      chair.add(seat, back, frame);
      chair.position.set(x, 0.62, -0.35);
      return chair;
    };
    stageGroup.add(buildChair(-0.65), buildChair(0.65));

    // Floral Clusters scaled by flowerDensity
    const addFlowerCluster = (parent: THREE.Object3D, x: number, y: number, z: number, count: number) => {
      const cluster = new THREE.Group();
      cluster.position.set(x, y, z);
      for (let i = 0; i < count; i++) {
        const a = (i / Math.max(1, count)) * Math.PI * 2;
        const r = 0.12 + (i % 3) * 0.12;
        const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), i % 4 === 0 ? leafMat : flowerMat);
        bloom.position.set(Math.cos(a) * r, (i % 3) * 0.1, Math.sin(a) * r);
        cluster.add(bloom);
      }
      parent.add(cluster);
    };

    const perCluster = Math.max(4, Math.round(config.flowerDensity / 2));
    [-3.2, -1.9, 0, 1.9, 3.2].forEach((fx, idx) => {
      addFlowerCluster(stageGroup, fx, idx === 2 ? 4.6 : 1.1, idx === 2 ? -1.0 : -0.7, perCluster);
    });

    // Aisle Carpet & Standing Flower Pillars
    const aisle = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.04, 11.5),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(config.themeColor), roughness: 0.75 })
    );
    aisle.position.set(0, 0.02, 4.5);
    aisle.receiveShadow = true;
    scene.add(aisle);

    for (let z = 1; z <= 9; z += 2.6) {
      [-1.7, 1.7].forEach((ax) => {
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.1, 12), goldMat);
        stand.position.set(ax, 0.55, z);
        scene.add(stand);
        addFlowerCluster(scene, ax, 1.2, z, Math.max(4, Math.round(perCluster * 0.7)));
      });
    }

    // Overhead Crystal Chandelier
    const chandelier = new THREE.Group();
    chandelier.position.set(0, 6.2, -1.5);
    [1.3, 0.85, 0.4].forEach((rad, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.04, 12, 36), goldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -i * 0.35;
      chandelier.add(ring);
    });
    scene.add(chandelier);

    // Guest Tables with Floral Centerpieces
    [-4.8, 4.8].forEach((tx) => {
      [2.5, 6.5].forEach((tz) => {
        const table = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.78, 20), marbleMat);
        table.position.set(tx, 0.39, tz);
        table.castShadow = true;
        scene.add(table);
        addFlowerCluster(scene, tx, 0.92, tz, 5);
      });
    });

    // Gentle Chandelier / Render loop
    let animId = 0;
    const clock = new THREE.Clock();
    const renderLoop = () => {
      animId = requestAnimationFrame(renderLoop);
      const t = clock.getElapsedTime();
      chandelier.rotation.y = t * 0.15;
      controls.update();
      renderer.render(scene, camera);
    };
    renderLoop();

    const handleResize = () => {
      const nw = container.clientWidth || 860;
      const nh = container.clientHeight || 480;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      roomEnv.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [config]);

  const exportSnapshot = () => {
    const c = canvasRef.current;
    if (!c) return;
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `genvar-wedding-decor-3d-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            Wedding Decoration 3D Studio (Interactive Three.js)
          </h3>
          <p className="text-xs text-slate-300">
            Putar 360°, zoom pelaminan, ubah warna panggung, bunga, pencahayaan, dan gaya arsitektur secara real-time.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setDockOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-amber-400" />
            {dockOpen ? 'Sembunyikan Panel' : 'Buka Panel Kustom'}
          </button>
          <button
            onClick={exportSnapshot}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Simpan Foto 3D (.PNG)
          </button>
          {onApplyToInvitation && (
            <button
              onClick={() => onApplyToInvitation(config)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" /> Terapkan ke Undangan
            </button>
          )}
        </div>
      </div>

      {/* Three.js Canvas Stage */}
      <div className="relative rounded-3xl border border-amber-500/40 bg-[#071224] overflow-hidden h-[460px] sm:h-[520px]">
        {webglLost ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
            <img
              src="/assets/aistudio/Screenshot_20261125-092847_855f0c70.png"
              alt="Pelaminan 3D Fallback"
              className="w-64 h-40 object-cover rounded-2xl border border-amber-500/40"
            />
            <p className="text-xs text-slate-300">
              Mode pratinjau visual statis aktif (konteks WebGL tidak tersedia atau sedang dipulihkan).
            </p>
          </div>
        ) : (
          <div ref={containerRef} className="w-full h-full" />
        )}

        {/* Solid HUD Camera Presets (No backdrop-filter over WebGL!) */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'pelaminan', label: 'Pelaminan' },
              { id: 'aisle', label: 'Lorong Aisle' },
              { id: 'aerial', label: 'Aerial' },
            ] as const
          ).map((cam) => (
            <button
              key={cam.id}
              onClick={() => setConfig((c) => ({ ...c, cameraPreset: cam.id }))}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold border cursor-pointer ${
                config.cameraPreset === cam.id
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-[#071224] text-slate-200 border-slate-700'
              }`}
            >
              <Camera className="w-3 h-3" /> {cam.label}
            </button>
          ))}
        </div>

        {/* Collapsible Solid Control Dock (No backdrop-filter over WebGL!) */}
        {dockOpen && (
          <div className="absolute bottom-3 left-3 right-3 rounded-2xl border border-slate-700 bg-[#071224] p-3 sm:p-4 z-10 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {DECOR_PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => setConfig((c) => ({ ...c, ...p.cfg }))}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                    config.presetName === p.label
                      ? 'bg-blue-600 text-white border-blue-400'
                      : 'bg-[#0B1A33] text-slate-300 border-slate-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-[11px]">
              <label className="space-y-1 text-slate-300">
                <span className="block">Gaya Panggung</span>
                <select
                  value={config.backdropStyle}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      backdropStyle: e.target.value as WeddingDecor3DConfig['backdropStyle'],
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2 py-1 text-white"
                >
                  <option value="royal_arch">Royal Arch</option>
                  <option value="gebyok_jawa">Gebyok Jawa</option>
                  <option value="garden_pergola">Taman Outdoor</option>
                  <option value="modern_crystal">Modern Crystal</option>
                </select>
              </label>

              <label className="space-y-1 text-slate-300">
                <span className="block">Warna Tema</span>
                <input
                  type="color"
                  value={config.themeColor}
                  onChange={(e) => setConfig((c) => ({ ...c, themeColor: e.target.value }))}
                  className="w-full h-7 rounded cursor-pointer bg-transparent"
                />
              </label>

              <label className="space-y-1 text-slate-300">
                <span className="block">Warna Bunga</span>
                <input
                  type="color"
                  value={config.flowerColor}
                  onChange={(e) => setConfig((c) => ({ ...c, flowerColor: e.target.value }))}
                  className="w-full h-7 rounded cursor-pointer bg-transparent"
                />
              </label>

              <label className="space-y-1 text-slate-300">
                <span className="block">Intensitas Lampu</span>
                <input
                  type="range"
                  min={0.6}
                  max={2.2}
                  step={0.1}
                  value={config.lightIntensity}
                  onChange={(e) => setConfig((c) => ({ ...c, lightIntensity: Number(e.target.value) }))}
                  className="w-full"
                />
              </label>

              <label className="space-y-1 text-slate-300">
                <span className="block">Skala Panggung</span>
                <input
                  type="range"
                  min={0.8}
                  max={1.25}
                  step={0.05}
                  value={config.stageScale}
                  onChange={(e) => setConfig((c) => ({ ...c, stageScale: Number(e.target.value) }))}
                  className="w-full"
                />
              </label>

              <label className="space-y-1 text-slate-300">
                <span className="block">Kepadatan Bunga ({config.flowerDensity})</span>
                <input
                  type="range"
                  min={6}
                  max={24}
                  step={2}
                  value={config.flowerDensity}
                  onChange={(e) => setConfig((c) => ({ ...c, flowerDensity: Number(e.target.value) }))}
                  className="w-full"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
