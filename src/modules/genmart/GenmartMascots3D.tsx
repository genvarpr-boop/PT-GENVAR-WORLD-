import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Volume2,
} from 'lucide-react';

export type GenmartMascotMode = 'welcome' | 'shop' | 'logistics' | 'verify';

const MASCOT_DIALOG: Record<GenmartMascotMode, { title: string; text: string }> = {
  welcome: {
    title: 'Robot Biru & Robot Hijau — GENMART Global Commerce Guides',
    text: 'Selamat datang di GENMART Global Marketplace World oleh PT GENVAR WORLD. Temukan produk lokal UMKM hingga grosir internasional terverifikasi.',
  },
  shop: {
    title: 'Robot Biru — Smart Shopping & AI Curator',
    text: 'Gunakan pemindai QR produk, perbandingan harga grosir B2B, dan keranjang tervalidasi stok real-time.',
  },
  logistics: {
    title: 'Robot Hijau — Global Fulfillment & Delivery Scout',
    text: 'Lacak pengiriman reguler, instant, hingga ekspor internasional dengan resi resmi dan transparansi ongkos kirim.',
  },
  verify: {
    title: 'Keamanan Transaksi & Verifikasi Penjual',
    text: 'Setiap pembayaran dan mitra toko melewati verifikasi sistem resmi GENMART. Tidak ada transaksi palsu.',
  },
};

function isSoftwareWebGLRenderer(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const str = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
      if (str.includes('swiftshader') || str.includes('llvmpipe') || str.includes('software')) {
        return true;
      }
    }
  } catch {
    // ignore
  }
  return false;
}

function buildCommerceRobot(opts: {
  primaryHex: number;
  accentHex: number;
  visorHex: number;
  shoulderBadgeHex: number;
}) {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: opts.primaryHex,
    metalness: 0.48,
    roughness: 0.25,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.55,
    roughness: 0.28,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0b162c,
    metalness: 0.6,
    roughness: 0.38,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: opts.visorHex,
    emissive: opts.visorHex,
    emissiveIntensity: 0.9,
    roughness: 0.18,
  });
  const badgeMat = new THREE.MeshStandardMaterial({
    color: opts.shoulderBadgeHex,
    metalness: 0.65,
    roughness: 0.25,
  });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.02, 0.54), bodyMat);
  torso.position.y = 1.4;
  root.add(torso);

  const chestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.08), silverMat);
  chestPanel.position.set(0, 1.45, 0.28);
  root.add(chestPanel);

  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 12, 24), badgeMat);
  coreRing.position.set(0, 1.45, 0.33);
  root.add(coreRing);

  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), glowMat);
  coreGem.position.set(0, 1.45, 0.33);
  root.add(coreGem);

  // Backpack commerce parcel module
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.64, 0.25), darkMat);
  pack.position.set(0, 1.44, -0.35);
  root.add(pack);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.22, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.18, 14), darkMat);
  neck.position.y = -0.2;
  headGroup.add(neck);

  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.56, 0.56), silverMat);
  headGroup.add(helmet);

  const crownStrip = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.6), bodyMat);
  crownStrip.position.y = 0.27;
  headGroup.add(crownStrip);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.08), darkMat);
  visor.position.set(0, 0.02, 0.27);
  headGroup.add(visor);

  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 14), glowMat);
  leftEye.position.set(-0.14, 0.03, 0.31);
  headGroup.add(leftEye);

  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 14), glowMat);
  rightEye.position.set(0.14, 0.03, 0.31);
  headGroup.add(rightEye);

  const antennaL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.26, 8), silverMat);
  antennaL.position.set(-0.28, 0.38, 0);
  headGroup.add(antennaL);
  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), glowMat);
  antennaTip.position.set(-0.28, 0.52, 0);
  headGroup.add(antennaTip);

  root.add(headGroup);

  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.58, 1.82, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 14), badgeMat);
    pivot.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.48, 12), silverMat);
    upper.position.y = -0.28;
    pivot.add(upper);

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.18), bodyMat);
    cuff.position.y = -0.64;
    pivot.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), darkMat);
    hand.position.y = -0.85;
    pivot.add(hand);

    return pivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  root.add(leftArm, rightArm);

  // Hand-held parcel box on Robot Hijau / Tablet on Robot Biru
  const heldItem = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.24), badgeMat);
  heldItem.position.set(0, -0.88, 0.22);
  rightArm.add(heldItem);

  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.24, 0.88, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.24), darkMat);
    thigh.position.y = -0.24;
    pivot.add(thigh);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.26), bodyMat);
    shin.position.y = -0.64;
    pivot.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.16, 0.38), silverMat);
    boot.position.set(0, -0.85, 0.06);
    pivot.add(boot);

    return pivot;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg, rightLeg);

  return { root, headGroup, leftArm, rightArm, leftLeg, rightLeg };
}

export const GenmartMascots3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<GenmartMascotMode>('welcome');
  const [mode, setMode] = useState<GenmartMascotMode>('welcome');
  const [dockOpen, setDockOpen] = useState(true);
  const [webglError, setWebglError] = useState(false);

  const selectMode = (next: GenmartMascotMode) => {
    setMode(next);
    modeRef.current = next;
  };

  const speak = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(MASCOT_DIALOG[mode].text);
      utter.lang = 'id-ID';
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const softGl = isSoftwareWebGLRenderer(renderer);
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 300;
    renderer.setSize(width, height);
    renderer.setPixelRatio(softGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onRestored = () => setWebglError(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    let envRT: THREE.WebGLRenderTarget | null = null;
    if (!softGl) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      pmrem.dispose();
    }

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 1.9, 6.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 9.0;
    controls.target.set(0, 1.32, 0);
    controls.maxPolarAngle = Math.PI * 0.52;

    scene.add(new THREE.AmbientLight(0xffffff, softGl ? 1.1 : 0.65));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(4, 7, 5);
    scene.add(keyLight);

    const blueRim = new THREE.DirectionalLight(0x2563eb, 1.3);
    blueRim.position.set(-5, 3, -2);
    scene.add(blueRim);

    const emeraldRim = new THREE.PointLight(0x10b981, 1.4, 14);
    emeraldRim.position.set(3.5, 2.5, 3);
    scene.add(emeraldRim);

    // Stage Pedestal
    const stageBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.75, 2.95, 0.22, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b1a33, metalness: 0.45, roughness: 0.4 })
    );
    stageBase.position.y = -0.11;
    scene.add(stageBase);

    const silverRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.76, 0.04, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 })
    );
    silverRing.rotation.x = Math.PI / 2;
    silverRing.position.y = 0.01;
    scene.add(silverRing);

    const blueRobot = buildCommerceRobot({
      primaryHex: 0x1d4ed8,
      accentHex: 0x38bdf8,
      visorHex: 0x38bdf8,
      shoulderBadgeHex: 0x60a5fa,
    });
    blueRobot.root.position.set(-1.18, 0, 0);
    blueRobot.root.rotation.y = 0.2;
    scene.add(blueRobot.root);

    const greenRobot = buildCommerceRobot({
      primaryHex: 0x059669,
      accentHex: 0x34d399,
      visorHex: 0x6ee7b7,
      shoulderBadgeHex: 0x10b981,
    });
    greenRobot.root.position.set(1.18, 0, 0);
    greenRobot.root.rotation.y = -0.2;
    scene.add(greenRobot.root);

    // Orbiting parcel cubes
    const parcels: THREE.Mesh[] = [];
    const parcelGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const parcelMatA = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.4, roughness: 0.3 });
    const parcelMatB = new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.4, roughness: 0.3 });
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(parcelGeo, i % 2 === 0 ? parcelMatA : parcelMatB);
      scene.add(mesh);
      parcels.push(mesh);
    }

    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const activeMode = modeRef.current;

      blueRobot.root.position.y = Math.sin(t * 2.1) * 0.03;
      greenRobot.root.position.y = Math.sin(t * 2.1 + 1.1) * 0.03;

      if (activeMode === 'welcome') {
        blueRobot.leftArm.rotation.z = -0.65 + Math.sin(t * 4.5) * 0.28;
        greenRobot.rightArm.rotation.z = 0.65 + Math.sin(t * 4.5 + 0.5) * 0.28;
      } else if (activeMode === 'shop') {
        blueRobot.rightArm.rotation.x = -0.8 + Math.sin(t * 3) * 0.12;
        greenRobot.leftArm.rotation.x = -0.4;
      } else if (activeMode === 'logistics') {
        blueRobot.leftLeg.rotation.x = Math.sin(t * 4.2) * 0.25;
        blueRobot.rightLeg.rotation.x = -Math.sin(t * 4.2) * 0.25;
        greenRobot.leftLeg.rotation.x = -Math.sin(t * 4.2) * 0.25;
        greenRobot.rightLeg.rotation.x = Math.sin(t * 4.2) * 0.25;
      } else {
        blueRobot.headGroup.rotation.y = Math.sin(t * 1.4) * 0.25;
        greenRobot.headGroup.rotation.y = -Math.sin(t * 1.4) * 0.25;
      }

      parcels.forEach((p, idx) => {
        const ang = t * 0.9 + (idx * Math.PI) / 2;
        p.position.set(Math.cos(ang) * 2.35, 1.4 + Math.sin(t * 2 + idx) * 0.25, Math.sin(ang) * 1.5);
        p.rotation.y = t + idx;
        p.rotation.x = t * 0.5;
      });

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
      if (envRT) envRT.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative rounded-2xl border border-blue-500/30 bg-gradient-to-br from-[#061124] via-[#0B1C3D] to-[#082524] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-700/60 bg-[#071329]">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-bold tracking-wider uppercase text-slate-100">
            GENMART 3D Mascots · Robot Biru &amp; Robot Hijau
          </span>
        </div>
        <button
          type="button"
          onClick={speak}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-600/20 border border-blue-400/40 text-xs font-medium text-sky-200 hover:bg-blue-600/40 transition-colors"
        >
          <Volume2 className="w-3.5 h-3.5" />
          Suara Pemandu
        </button>
      </div>

      {webglError ? (
        <div className="h-[260px] flex flex-col items-center justify-center p-6 text-center text-slate-300">
          <Bot className="w-10 h-10 text-sky-400 mb-2" />
          <p className="text-sm font-semibold">Robot Biru &amp; Robot Hijau Siap Membantu Belanja Anda</p>
          <p className="text-xs text-slate-400 mt-1 max-w-md">{MASCOT_DIALOG[mode].text}</p>
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-[260px] sm:h-[290px]" />
      )}

      <div className="border-t border-slate-700/60 bg-[#071329] px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-sky-300 truncate">{MASCOT_DIALOG[mode].title}</p>
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="p-1 text-slate-400 hover:text-white"
            aria-label="Toggle mascot guide"
          >
            {dockOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
        {dockOpen && (
          <div className="mt-2 space-y-2">
            <p className="text-xs text-slate-300 leading-relaxed">{MASCOT_DIALOG[mode].text}</p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'welcome', label: 'Sambutan', icon: Sparkles },
                  { id: 'shop', label: 'Belanja Pintar', icon: ShoppingBag },
                  { id: 'logistics', label: 'Logistik Global', icon: PackageCheck },
                  { id: 'verify', label: 'Proteksi Aman', icon: ShieldCheck },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectMode(item.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      mode === item.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
