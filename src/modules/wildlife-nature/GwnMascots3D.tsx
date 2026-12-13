import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Compass,
  Footprints,
  Hand,
  Trees,
  Volume2,
} from 'lucide-react';

export type GwnMascotMode = 'wave' | 'walk' | 'explain' | 'explore';

const MASCOT_LINES: Record<GwnMascotMode, { title: string; text: string }> = {
  wave: {
    title: 'Robot Biru & Robot Hijau — GWN Official Explorers',
    text: 'Selamat datang di GENVAR WILDLIFE & NATURE WORLD! Mari menjelajahi keanekaragaman satwa, fosil purba, samudra, dan keajaiban alam Bumi.',
  },
  walk: {
    title: 'Patroli Konservasi Hutan & Samudra',
    text: 'Robot Biru memetakan data ilmiah global GBIF dan IUCN, sementara Robot Hijau menjaga ekosistem hutan tropis serta taman nasional.',
  },
  explain: {
    title: 'Pemandu Edukasi Ilmiah & Prasejarah',
    text: 'Setiap spesies di GWN dilengkapi identitas taksonomi ilmiah, status konservasi IUCN, periode geologi, dan referensi lembaga dunia.',
  },
  explore: {
    title: 'Mode Ekspedisi Gunung, Air Terjun & Terumbu Karang',
    text: 'Gunakan Peta Dunia dan GENVAR AI Nature untuk merencanakan ekspedisi alam yang aman dan bertanggung jawab.',
  },
};

function buildExplorerRobot(opts: {
  primaryHex: number;
  accentHex: number;
  visorHex: number;
  hasLeafCrest: boolean;
}) {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: opts.primaryHex,
    metalness: 0.42,
    roughness: 0.28,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.25,
    roughness: 0.35,
  });
  const darkJointMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.55,
    roughness: 0.4,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: opts.visorHex,
    emissive: opts.visorHex,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.72,
    roughness: 0.24,
  });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.05, 0.56), bodyMat);
  torso.position.y = 1.42;
  torso.castShadow = true;
  root.add(torso);

  // Chest badge plate
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.08), trimMat);
  chestPlate.position.set(0, 1.48, 0.29);
  root.add(chestPlate);

  const emblemRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 12, 24), goldMat);
  emblemRing.position.set(0, 1.48, 0.34);
  root.add(emblemRing);

  const emblemCore = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 16), glowMat);
  emblemCore.position.set(0, 1.48, 0.34);
  root.add(emblemCore);

  // Backpack telemetry unit
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.26), darkJointMat);
  pack.position.set(0, 1.45, -0.36);
  root.add(pack);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.26, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 16), darkJointMat);
  neck.position.y = -0.22;
  headGroup.add(neck);

  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.58), trimMat);
  helmet.castShadow = true;
  headGroup.add(helmet);

  const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.32, 0.08), darkJointMat);
  visorFrame.position.set(0, 0.02, 0.28);
  headGroup.add(visorFrame);

  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), glowMat);
  leftEye.position.set(-0.14, 0.03, 0.32);
  headGroup.add(leftEye);

  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), glowMat);
  rightEye.position.set(0.14, 0.03, 0.32);
  headGroup.add(rightEye);

  // Ear pods
  const earGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.1, 16);
  earGeo.rotateZ(Math.PI / 2);
  const leftEar = new THREE.Mesh(earGeo, bodyMat);
  leftEar.position.set(-0.42, 0.02, 0);
  headGroup.add(leftEar);
  const rightEar = new THREE.Mesh(earGeo, bodyMat);
  rightEar.position.set(0.42, 0.02, 0);
  headGroup.add(rightEar);

  if (opts.hasLeafCrest) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.28, 12), goldMat);
    stem.position.set(0, 0.4, 0);
    headGroup.add(stem);

    const leafMat = new THREE.MeshStandardMaterial({
      color: opts.accentHex,
      roughness: 0.32,
      metalness: 0.15,
    });
    const leafL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 8), leafMat);
    leafL.position.set(-0.11, 0.54, 0);
    leafL.rotation.z = Math.PI / 3.2;
    headGroup.add(leafL);

    const leafR = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 8), leafMat);
    leafR.position.set(0.11, 0.54, 0);
    leafR.rotation.z = -Math.PI / 3.2;
    headGroup.add(leafR);
  } else {
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.34, 12), goldMat);
    antenna.position.set(0, 0.44, 0);
    headGroup.add(antenna);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), glowMat);
    beacon.position.set(0, 0.62, 0);
    headGroup.add(beacon);
  }

  root.add(headGroup);

  // Left & Right Arms (pivoted at shoulder)
  const makeArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.62, 1.82, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), darkJointMat);
    armPivot.add(shoulder);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.46, 14), bodyMat);
    upperArm.position.y = -0.26;
    armPivot.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.42, 14), trimMat);
    forearm.position.y = -0.66;
    armPivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), goldMat);
    hand.position.y = -0.92;
    armPivot.add(hand);

    return armPivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  root.add(leftArm, rightArm);

  // Legs (pivoted at hip)
  const makeLeg = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.24, 0.88, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.44, 14), darkJointMat);
    thigh.position.y = -0.24;
    legPivot.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.42, 14), bodyMat);
    shin.position.y = -0.64;
    legPivot.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.38), trimMat);
    boot.position.set(0, -0.84, 0.06);
    legPivot.add(boot);

    return legPivot;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg, rightLeg);

  return { root, headGroup, leftArm, rightArm, leftLeg, rightLeg };
}

export const GwnMascots3D: React.FC = () => {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<GwnMascotMode>('wave');
  const [mode, setMode] = useState<GwnMascotMode>('wave');
  const [dockOpen, setDockOpen] = useState(true);
  const [webglError, setWebglError] = useState(false);

  const handleSelectMode = (next: GwnMascotMode) => {
    setMode(next);
    modeRef.current = next;
  };

  const speakGreeting = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(MASCOT_LINES[mode].text);
      utter.lang = 'id-ID';
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    }
    handleSelectMode('explain');
  };

  useEffect(() => {
    const container = canvasRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 320;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => setWebglError(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 1.9, 6.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 9.5;
    controls.target.set(0, 1.35, 0);
    controls.maxPolarAngle = Math.PI * 0.52;

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
    keyLight.position.set(4, 7, 5);
    scene.add(keyLight);

    const emeraldRim = new THREE.DirectionalLight(0x1e8449, 1.35);
    emeraldRim.position.set(-5, 3, -3);
    scene.add(emeraldRim);

    const oceanRim = new THREE.PointLight(0x0ea5e9, 1.4, 12);
    oceanRim.position.set(3, 2, 3);
    scene.add(oceanRim);

    // Forest-Ocean Natural Pedestal
    const baseRing = new THREE.Mesh(
      new THREE.CylinderGeometry(2.75, 2.95, 0.22, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b3d2e, metalness: 0.35, roughness: 0.45 })
    );
    baseRing.position.y = -0.11;
    scene.add(baseRing);

    const goldRim = new THREE.Mesh(
      new THREE.TorusGeometry(2.76, 0.045, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.22 })
    );
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = 0.01;
    scene.add(goldRim);

    // Mini Earth Globe Orb rotating between the two mascots
    const globeGroup = new THREE.Group();
    globeGroup.position.set(0, 1.05, 0);
    const globeOcean = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0x0e7490, metalness: 0.25, roughness: 0.3 })
    );
    globeGroup.add(globeOcean);
    const globeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.02, 10, 48),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.2 })
    );
    globeRing.rotation.x = 0.45;
    globeGroup.add(globeRing);
    scene.add(globeGroup);

    // Robot Biru (Penjelajah Teknologi)
    const blueBot = buildExplorerRobot({
      primaryHex: 0x1d4ed8,
      accentHex: 0x38bdf8,
      visorHex: 0x22d3ee,
      hasLeafCrest: false,
    });
    blueBot.root.position.set(-1.35, 0, 0);
    blueBot.root.rotation.y = 0.25;
    scene.add(blueBot.root);

    // Robot Hijau (Sahabat Satwa & Alam)
    const greenBot = buildExplorerRobot({
      primaryHex: 0x1e8449,
      accentHex: 0x4ade80,
      visorHex: 0x86efac,
      hasLeafCrest: true,
    });
    greenBot.root.position.set(1.35, 0, 0);
    greenBot.root.rotation.y = -0.25;
    scene.add(greenBot.root);

    // Check WebGL software renderer pacing
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(rendererStr);

    const clock = new THREE.Clock();
    let elapsed = 0;
    let frameId = 0;
    let lastRender = 0;

    const animate = (now: number) => {
      frameId = requestAnimationFrame(animate);
      if (isSoftwareGl && now - lastRender < 33) return;
      lastRender = now;

      const delta = Math.min(clock.getDelta(), 0.05);
      elapsed += delta;

      globeGroup.rotation.y += delta * 0.7;
      globeGroup.position.y = 1.05 + Math.sin(elapsed * 2.1) * 0.06;

      const activeMode = modeRef.current;

      if (activeMode === 'wave') {
        blueBot.rightArm.rotation.z = -2.3 + Math.sin(elapsed * 5.2) * 0.35;
        blueBot.leftArm.rotation.z = 0.18;
        greenBot.leftArm.rotation.z = 2.3 - Math.sin(elapsed * 5.2 + 0.5) * 0.35;
        greenBot.rightArm.rotation.z = -0.18;
        blueBot.headGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.14;
        greenBot.headGroup.rotation.y = -Math.sin(elapsed * 1.4) * 0.14;
        blueBot.leftLeg.rotation.x = 0;
        blueBot.rightLeg.rotation.x = 0;
        greenBot.leftLeg.rotation.x = 0;
        greenBot.rightLeg.rotation.x = 0;
      } else if (activeMode === 'walk') {
        const swing = Math.sin(elapsed * 4.5) * 0.45;
        blueBot.leftLeg.rotation.x = swing;
        blueBot.rightLeg.rotation.x = -swing;
        blueBot.leftArm.rotation.x = -swing * 0.8;
        blueBot.rightArm.rotation.x = swing * 0.8;
        blueBot.rightArm.rotation.z = -0.15;
        blueBot.leftArm.rotation.z = 0.15;

        greenBot.leftLeg.rotation.x = -swing;
        greenBot.rightLeg.rotation.x = swing;
        greenBot.leftArm.rotation.x = swing * 0.8;
        greenBot.rightArm.rotation.x = -swing * 0.8;
        greenBot.leftArm.rotation.z = 0.15;
        greenBot.rightArm.rotation.z = -0.15;
      } else if (activeMode === 'explain') {
        blueBot.headGroup.rotation.x = Math.sin(elapsed * 3.5) * 0.08;
        greenBot.headGroup.rotation.x = Math.cos(elapsed * 3.5) * 0.08;
        blueBot.rightArm.rotation.x = -0.7 + Math.sin(elapsed * 3.8) * 0.22;
        greenBot.leftArm.rotation.x = -0.7 + Math.cos(elapsed * 3.8) * 0.22;
        blueBot.rightArm.rotation.z = -0.25;
        greenBot.leftArm.rotation.z = 0.25;
      } else {
        // Explore mode
        blueBot.root.position.y = Math.abs(Math.sin(elapsed * 2.4)) * 0.08;
        greenBot.root.position.y = Math.abs(Math.cos(elapsed * 2.4)) * 0.08;
        blueBot.headGroup.rotation.y = Math.sin(elapsed * 1.8) * 0.35;
        greenBot.headGroup.rotation.y = -Math.sin(elapsed * 1.8) * 0.35;
        blueBot.rightArm.rotation.x = -1.0;
        greenBot.leftArm.rotation.x = -1.0;
      }

      controls.update();
      renderer.render(scene, camera);
    };

    frameId = requestAnimationFrame(animate);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  const line = MASCOT_LINES[mode];

  return (
    <div className="relative rounded-2xl border border-emerald-700/50 bg-[#07261C] overflow-hidden shadow-xl">
      <div className="h-[290px] sm:h-[330px] w-full relative">
        {webglError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2">
            <Bot className="w-10 h-10 text-emerald-400" />
            <p className="text-sm font-bold text-white">
              Robot Biru (Penjelajah Teknologi) &amp; Robot Hijau (Sahabat Satwa &amp; Alam)
            </p>
            <p className="text-xs text-emerald-200/80 max-w-md">
              Mode pratinjau tanpa akselerasi WebGL aktif. Gunakan kontrol aksi di bawah untuk narasi interaktif.
            </p>
          </div>
        ) : (
          <div ref={canvasRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
        )}

        {/* Top Corner Mascot Badges */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-2">
          <div className="rounded-lg bg-[#0B3D2E]/90 border border-sky-400/50 px-2.5 py-1 text-[11px] font-semibold text-sky-200 flex items-center gap-1.5">
            <Bot className="w-3.5 h-3.5 text-sky-400" />
            Robot Biru · Tech Explorer
          </div>
          <div className="rounded-lg bg-[#0B3D2E]/90 border border-emerald-400/50 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 flex items-center gap-1.5">
            <Trees className="w-3.5 h-3.5 text-emerald-400" />
            Robot Hijau · Wildlife Friend
          </div>
        </div>
      </div>

      {/* Collapsible Mascot Interaction Dock */}
      <div className="border-t border-emerald-800/70 bg-[#082B20] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-amber-300 truncate">{line.title}</p>
            {dockOpen && <p className="text-xs text-emerald-100/90 mt-0.5 leading-relaxed">{line.text}</p>}
          </div>
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="rounded-lg border border-emerald-700/70 bg-[#0B3D2E] px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-[#145A32] flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            {dockOpen ? 'Tutup Kontrol' : 'Buka Kontrol'}
          </button>
        </div>

        {dockOpen && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'wave', label: 'Menyapa', icon: Hand },
                { id: 'walk', label: 'Patroli', icon: Footprints },
                { id: 'explain', label: 'Menjelaskan', icon: Bot },
                { id: 'explore', label: 'Ekspedisi Alam', icon: Compass },
              ] as const
            ).map((btn) => {
              const Icon = btn.icon;
              const active = mode === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => handleSelectMode(btn.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white border border-emerald-400'
                      : 'bg-[#0B3D2E] text-emerald-100 border border-emerald-700/70 hover:bg-[#145A32]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {btn.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={speakGreeting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Suara Pemandu
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
