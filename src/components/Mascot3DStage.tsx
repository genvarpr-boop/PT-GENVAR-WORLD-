import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Play, Sparkles, Volume2, Hand, Footprints, RotateCw } from 'lucide-react';

export type MascotAction = 'wave' | 'walk' | 'talk' | 'present' | 'opening';

interface Mascot3DStageProps {
  compact?: boolean;
  initialAction?: MascotAction;
  showControls?: boolean;
  onActionChange?: (action: MascotAction) => void;
}

const DIALOGUE_BY_ACTION: Record<MascotAction, { speaker: string; text: string }> = {
  wave: {
    speaker: 'GENVA (Blue) & NARA (Green)',
    text: 'Selamat datang di PT GENVAR WORLD & GJTV TELEVISIÓN HD! Satu dunia, satu visi, kreativitas tanpa batas.',
  },
  walk: {
    speaker: 'GENVA — Broadcast Guardian',
    text: 'Melangkah bersama inovasi penyiaran HD, studio film, animasi Nusantara, dan portal berita terverifikasi.',
  },
  talk: {
    speaker: 'NARA — Var Alam Nusantara Companion',
    text: 'Hai Kreator! Kamu bisa menggambar, membuat film, membangun peta 3D, hingga memonetisasi karya langsung di GJTV.',
  },
  present: {
    speaker: 'GENVA & NARA — Official Hosts',
    text: 'Pilih modul studio di dashboard untuk mulai berkarya. Klik tombol + kapan saja untuk membuat proyek baru.',
  },
  opening: {
    speaker: 'GJTV TELEVISIÓN HD — ON AIR',
    text: 'Your World, Your Story, Your Television. Saksikan tayangan orisinal dan karya terbaik PT GENVAR WORLD.',
  },
};

export const Mascot3DStage: React.FC<Mascot3DStageProps> = ({
  compact = false,
  initialAction = 'wave',
  showControls = true,
  onActionChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const actionRef = useRef<MascotAction>(initialAction);
  const [action, setAction] = useState<MascotAction>(initialAction);
  const [webglError, setWebglError] = useState(false);

  const selectAction = (next: MascotAction) => {
    setAction(next);
    actionRef.current = next;
    onActionChange?.(next);
  };

  const speakMascotLine = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(DIALOGUE_BY_ACTION[action].text);
      utter.lang = 'id-ID';
      utter.rate = 1.02;
      utter.pitch = 1.08;
      window.speechSynthesis.speak(utter);
    }
    selectAction('talk');
  };

  useEffect(() => {
    actionRef.current = initialAction;
    setAction(initialAction);
  }, [initialAction]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || (compact ? 240 : 340);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleRestored = () => setWebglError(false);
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 1.5, 6.2);

    // Three-point broadcast studio lighting
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    const emeraldFill = new THREE.PointLight(0x10b981, 1.2, 12);
    emeraldFill.position.set(2.5, 1.5, 3);
    scene.add(emeraldFill);

    // Sleek Broadcast Pedestal Floor
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.8, 0.18, 48),
      new THREE.MeshStandardMaterial({
        color: 0x0b1a33,
        metalness: 0.7,
        roughness: 0.25,
      })
    );
    pedestal.position.y = -1.25;
    scene.add(pedestal);

    const ringGeo = new THREE.TorusGeometry(2.55, 0.03, 16, 64);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.8,
    });
    const studioRing = new THREE.Mesh(ringGeo, ringMat);
    studioRing.rotation.x = Math.PI / 2;
    studioRing.position.y = -1.14;
    scene.add(studioRing);

    // Helper to build an original futuristic GJTV mascot rig
    function createMascot(primaryHex: number, accentHex: number, isCompanion: boolean) {
      const root = new THREE.Group();

      const bodyMat = new THREE.MeshStandardMaterial({
        color: primaryHex,
        metalness: 0.35,
        roughness: 0.28,
      });
      const silverMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.75,
        roughness: 0.22,
      });
      const visorMat = new THREE.MeshStandardMaterial({
        color: 0x071224,
        metalness: 0.9,
        roughness: 0.1,
      });
      const glowMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 1.1,
      });

      // Torso
      const torso = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.42, 0.52, 12, 24),
        bodyMat
      );
      torso.position.y = -0.15;
      root.add(torso);

      // Chest emblem core
      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat);
      emblem.position.set(0, -0.08, 0.42);
      root.add(emblem);

      // Head group
      const headGroup = new THREE.Group();
      headGroup.position.y = 0.68;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 28, 28),
        bodyMat
      );
      head.scale.set(1.06, 0.96, 0.98);
      headGroup.add(head);

      // Visor face plate
      const visor = new THREE.Mesh(
        new THREE.SphereGeometry(0.39, 24, 24, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.26, Math.PI * 0.46),
        visorMat
      );
      visor.position.z = 0.09;
      headGroup.add(visor);

      // Expressive Eyes
      const eyeGeo = new THREE.CapsuleGeometry(0.055, 0.06, 6, 12);
      const leftEye = new THREE.Mesh(eyeGeo, glowMat);
      leftEye.position.set(-0.14, 0.04, 0.43);
      const rightEye = new THREE.Mesh(eyeGeo, glowMat);
      rightEye.position.set(0.14, 0.04, 0.43);
      headGroup.add(leftEye, rightEye);

      // Smile / Mouth Bar (animates when talking)
      const mouth = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.04, 0.03),
        glowMat
      );
      mouth.position.set(0, -0.12, 0.44);
      headGroup.add(mouth);

      // Ear pods
      const earGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.1, 16);
      const leftEar = new THREE.Mesh(earGeo, silverMat);
      leftEar.rotation.z = Math.PI / 2;
      leftEar.position.set(-0.48, 0.02, 0);
      const rightEar = new THREE.Mesh(earGeo, silverMat);
      rightEar.rotation.z = Math.PI / 2;
      rightEar.position.set(0.48, 0.02, 0);
      headGroup.add(leftEar, rightEar);

      // Crest / Antenna (Blue gets broadcast antenna, Green gets leaf-wing crest)
      if (!isCompanion) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.26, 8), silverMat);
        stem.position.y = 0.54;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16), glowMat);
        orb.position.y = 0.69;
        headGroup.add(stem, orb);
      } else {
        const crest = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 12), glowMat);
        crest.position.set(0, 0.54, 0);
        crest.rotation.z = -0.2;
        headGroup.add(crest);
      }
      root.add(headGroup);

      // Arms
      const leftArmPivot = new THREE.Group();
      leftArmPivot.position.set(-0.54, 0.16, 0);
      const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.42, 8, 16), silverMat);
      leftArm.position.y = -0.22;
      const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), glowMat);
      leftHand.position.y = -0.48;
      leftArmPivot.add(leftArm, leftHand);
      root.add(leftArmPivot);

      const rightArmPivot = new THREE.Group();
      rightArmPivot.position.set(0.54, 0.16, 0);
      const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.42, 8, 16), silverMat);
      rightArm.position.y = -0.22;
      const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), glowMat);
      rightHand.position.y = -0.48;
      rightArmPivot.add(rightArm, rightHand);
      root.add(rightArmPivot);

      // Legs
      const leftLegPivot = new THREE.Group();
      leftLegPivot.position.set(-0.2, -0.62, 0);
      const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.32, 8, 14), silverMat);
      leftLeg.position.y = -0.22;
      const leftFoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.34), bodyMat);
      leftFoot.position.set(0, -0.45, 0.06);
      leftLegPivot.add(leftLeg, leftFoot);
      root.add(leftLegPivot);

      const rightLegPivot = new THREE.Group();
      rightLegPivot.position.set(0.2, -0.62, 0);
      const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.32, 8, 14), silverMat);
      rightLeg.position.y = -0.22;
      const rightFoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.34), bodyMat);
      rightFoot.position.set(0, -0.45, 0.06);
      rightLegPivot.add(rightLeg, rightFoot);
      root.add(rightLegPivot);

      return {
        root,
        headGroup,
        leftEye,
        rightEye,
        mouth,
        leftArmPivot,
        rightArmPivot,
        leftLegPivot,
        rightLegPivot,
      };
    }

    const genvaBlue = createMascot(0x2563eb, 0x38bdf8, false);
    genvaBlue.root.position.set(-1.1, 0.02, 0);
    scene.add(genvaBlue.root);

    const naraGreen = createMascot(0x059669, 0x34d399, true);
    naraGreen.root.position.set(1.1, -0.03, 0);
    naraGreen.root.scale.setScalar(0.94);
    scene.add(naraGreen.root);

    const clock = new THREE.Clock();
    let frameId = 0;

    const animateMascot = (
      rig: ReturnType<typeof createMascot>,
      t: number,
      phaseOffset: number,
      mode: MascotAction
    ) => {
      const s = Math.sin(t * 4 + phaseOffset);
      const c = Math.cos(t * 4 + phaseOffset);

      // Periodic blink
      const blink = Math.sin(t * 1.4 + phaseOffset) > 0.97 ? 0.15 : 1;
      rig.leftEye.scale.y = blink;
      rig.rightEye.scale.y = blink;

      // Reset subtle defaults
      rig.mouth.scale.y = 1;
      rig.mouth.scale.x = 1;
      rig.headGroup.rotation.z = 0;
      rig.headGroup.rotation.y = 0;

      if (mode === 'walk') {
        rig.root.position.y = Math.abs(s) * 0.12;
        rig.leftLegPivot.rotation.x = s * 0.65;
        rig.rightLegPivot.rotation.x = -s * 0.65;
        rig.leftArmPivot.rotation.x = -s * 0.55;
        rig.rightArmPivot.rotation.x = s * 0.55;
        rig.rightArmPivot.rotation.z = 0.1;
        rig.headGroup.rotation.y = c * 0.12;
      } else if (mode === 'wave') {
        rig.root.position.y = Math.sin(t * 2.4 + phaseOffset) * 0.06;
        rig.leftLegPivot.rotation.x = 0;
        rig.rightLegPivot.rotation.x = 0;
        rig.leftArmPivot.rotation.x = 0;
        rig.leftArmPivot.rotation.z = -0.2;
        rig.rightArmPivot.rotation.x = -0.2;
        rig.rightArmPivot.rotation.z = 2.35 + Math.sin(t * 7 + phaseOffset) * 0.35;
        rig.headGroup.rotation.z = Math.sin(t * 2.5 + phaseOffset) * 0.1;
      } else if (mode === 'talk') {
        rig.root.position.y = Math.sin(t * 3) * 0.04;
        rig.mouth.scale.y = 1 + Math.abs(Math.sin(t * 14 + phaseOffset)) * 2.2;
        rig.mouth.scale.x = 0.9 + Math.abs(Math.cos(t * 9)) * 0.35;
        rig.leftArmPivot.rotation.x = -0.4 + Math.sin(t * 5 + phaseOffset) * 0.25;
        rig.rightArmPivot.rotation.x = -0.5 + Math.cos(t * 5 + phaseOffset) * 0.25;
        rig.rightArmPivot.rotation.z = 0.25;
        rig.leftLegPivot.rotation.x = 0;
        rig.rightLegPivot.rotation.x = 0;
        rig.headGroup.rotation.y = Math.sin(t * 2.2 + phaseOffset) * 0.2;
      } else if (mode === 'present') {
        rig.root.position.y = Math.sin(t * 2) * 0.05;
        rig.leftArmPivot.rotation.z = -1.1;
        rig.rightArmPivot.rotation.z = 1.1;
        rig.leftArmPivot.rotation.x = -0.35;
        rig.rightArmPivot.rotation.x = -0.35;
        rig.leftLegPivot.rotation.x = 0;
        rig.rightLegPivot.rotation.x = 0;
        rig.headGroup.rotation.y = Math.sin(t * 1.5) * 0.18;
      } else if (mode === 'opening') {
        rig.root.rotation.y = t * 1.2 + phaseOffset;
        rig.root.position.y = 0.1 + Math.sin(t * 3.5 + phaseOffset) * 0.12;
        rig.rightArmPivot.rotation.z = 2.1;
        rig.leftArmPivot.rotation.z = -0.4;
      }

      if (mode !== 'opening') {
        rig.root.rotation.y = Math.sin(t * 0.8 + phaseOffset) * 0.18;
      }
    };

    const renderLoop = () => {
      frameId = requestAnimationFrame(renderLoop);
      const t = clock.getElapsedTime();
      const currentMode = actionRef.current;
      animateMascot(genvaBlue, t, 0, currentMode);
      animateMascot(naraGreen, t, 1.3, currentMode);
      studioRing.rotation.z = t * 0.5;
      renderer.render(scene, camera);
    };
    renderLoop();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || (compact ? 240 : 340);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      renderer.dispose();
    };
  }, [compact]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1A33]/90 overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 relative bg-gradient-to-b from-[#0D2144] to-[#071224] min-h-[240px] flex items-center justify-center">
          {webglError ? (
            <div className="flex items-center justify-center gap-8 py-8">
              <div className="flex flex-col items-center gap-2">
                <div className="w-20 h-20 rounded-full bg-blue-600/30 border-2 border-blue-400 flex items-center justify-center text-blue-200 font-bold">
                  GENVA
                </div>
                <span className="text-xs text-blue-300">Primary Blue Mascot</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <div className="w-20 h-20 rounded-full bg-emerald-600/30 border-2 border-emerald-400 flex items-center justify-center text-emerald-200 font-bold">
                  NARA
                </div>
                <span className="text-xs text-emerald-300">Green Companion</span>
              </div>
            </div>
          ) : (
            <div
              ref={containerRef}
              className={`w-full ${compact ? 'h-[240px]' : 'h-[320px]'}`}
            />
          )}
          <div className="absolute top-3 left-3 text-[11px] font-medium text-slate-300 bg-[#071224]/75 px-2.5 py-1 rounded-md border border-slate-700/70">
            GJTV 3D Official Mascots · GENVA & NARA
          </div>
        </div>

        <div className="lg:col-span-5 p-5 flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l border-slate-800">
          <div>
            <p className="text-xs font-medium text-emerald-400 mb-1">
              {DIALOGUE_BY_ACTION[action].speaker}
            </p>
            <p className="text-sm text-slate-200 leading-relaxed">
              “{DIALOGUE_BY_ACTION[action].text}”
            </p>
          </div>

          {showControls && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => selectAction('wave')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    action === 'wave'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Hand className="w-3.5 h-3.5" /> Wave
                </button>
                <button
                  onClick={() => selectAction('walk')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    action === 'walk'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Footprints className="w-3.5 h-3.5" /> Walk
                </button>
                <button
                  onClick={speakMascotLine}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    action === 'talk'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" /> Talk
                </button>
                <button
                  onClick={() => selectAction('present')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    action === 'present'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" /> Present
                </button>
                <button
                  onClick={() => selectAction('opening')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    action === 'opening'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" /> TV Ident
                </button>
              </div>
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Play className="w-3 h-3 text-blue-400" />
                Tersedia juga di GJTV Opening TV & Video Promo Studio.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
