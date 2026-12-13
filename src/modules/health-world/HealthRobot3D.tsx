import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface HealthRobot3DProps {
  heightClass?: string;
  isThinking?: boolean;
  label?: string;
}

export const HealthRobot3D: React.FC<HealthRobot3DProps> = ({
  heightClass = 'h-56 sm:h-64',
  isThinking = false,
  label = 'GENVAR HEALTH AI — Medical Guide Unit',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const thinkingRef = useRef(isThinking);
  thinkingRef.current = isThinking;
  const [fallbackSvg, setFallbackSvg] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setFallbackSvg(true);
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(x: T): T => {
      disposables.push(x);
      return x;
    };

    try {
      const width = Math.max(container.clientWidth || 280, 220);
      const height = Math.max(container.clientHeight || 240, 200);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      track(pmrem);
      track(envTex);

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 0.25, 4.35);

      const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
      keyLight.position.set(3.2, 4.5, 4.2);
      scene.add(keyLight);

      const emeraldFill = new THREE.PointLight(0x10b981, 3.2, 10);
      emeraldFill.position.set(-2.4, 0.6, 2.2);
      scene.add(emeraldFill);

      const royalRim = new THREE.PointLight(0x2563eb, 3.0, 10);
      royalRim.position.set(2.4, 1.4, -1.8);
      scene.add(royalRim);

      // Build Royal Blue + Emerald Green + Silver Medical Robot Group
      const robot = new THREE.Group();

      const royalBlueMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0x1d4ed8,
          emissive: 0x0b2569,
          emissiveIntensity: 0.35,
          metalness: 0.68,
          roughness: 0.22,
          clearcoat: 0.9,
        })
      );
      const silverWhiteMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xf1f5f9,
          metalness: 0.45,
          roughness: 0.2,
          clearcoat: 0.85,
        })
      );
      const emeraldMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 1.25,
          metalness: 0.35,
          roughness: 0.16,
        })
      );
      const darkVisorMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0x050b18,
          metalness: 0.9,
          roughness: 0.08,
          clearcoat: 1,
        })
      );

      // 1. Torso (Medical Armor Shell)
      const torso = new THREE.Mesh(track(new THREE.BoxGeometry(1.06, 1.06, 0.72)), silverWhiteMat);
      torso.position.set(0, -0.06, 0);
      robot.add(torso);

      const armorVest = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.56, 0.76)), royalBlueMat);
      armorVest.position.set(0, 0.18, 0);
      robot.add(armorVest);

      // 2. Emerald Glowing Medical Cross Emblem on Chest
      const crossH = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.1, 0.08)), emeraldMat);
      crossH.position.set(0, 0.18, 0.39);
      robot.add(crossH);
      const crossV = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.32, 0.08)), emeraldMat);
      crossV.position.set(0, 0.18, 0.39);
      robot.add(crossV);

      // 3. Stethoscope Collar Ring
      const collar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.36, 0.045, 12, 32)),
        emeraldMat
      );
      collar.rotation.x = Math.PI / 2 - 0.15;
      collar.position.set(0, 0.52, 0.05);
      robot.add(collar);

      // 4. Articulated Medical Shoulders & Arms
      const shoulderGeo = track(new THREE.SphereGeometry(0.19, 18, 18));
      const leftShoulder = new THREE.Mesh(shoulderGeo, royalBlueMat);
      leftShoulder.position.set(-0.69, 0.3, 0);
      robot.add(leftShoulder);
      const rightShoulder = new THREE.Mesh(shoulderGeo, royalBlueMat);
      rightShoulder.position.set(0.69, 0.3, 0);
      robot.add(rightShoulder);

      const armGeo = track(new THREE.CapsuleGeometry(0.12, 0.48, 8, 16));
      const leftArm = new THREE.Mesh(armGeo, silverWhiteMat);
      leftArm.position.set(-0.75, -0.1, 0.05);
      leftArm.rotation.z = 0.14;
      robot.add(leftArm);

      const rightArm = new THREE.Mesh(armGeo, silverWhiteMat);
      rightArm.position.set(0.75, -0.1, 0.05);
      rightArm.rotation.z = -0.14;
      robot.add(rightArm);

      // 5. Hovering Medical Base Thruster
      const base = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.4, 0.22, 0.32, 24)),
        royalBlueMat
      );
      base.position.set(0, -0.74, 0);
      robot.add(base);

      // 6. Head Group + Visor + Emerald Eyes + Medical Headband Beacon
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.92, 0);
      robot.add(headGroup);

      const headShell = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.92, 0.66, 0.7)),
        silverWhiteMat
      );
      headGroup.add(headShell);

      const headStripe = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.96, 0.14, 0.74)),
        royalBlueMat
      );
      headStripe.position.set(0, 0.25, 0);
      headGroup.add(headStripe);

      const visor = new THREE.Mesh(track(new THREE.BoxGeometry(0.74, 0.32, 0.08)), darkVisorMat);
      visor.position.set(0, -0.01, 0.34);
      headGroup.add(visor);

      const eyeGeo = track(new THREE.SphereGeometry(0.082, 16, 16));
      const leftEye = new THREE.Mesh(eyeGeo, emeraldMat);
      leftEye.position.set(-0.18, 0, 0.38);
      headGroup.add(leftEye);
      const rightEye = new THREE.Mesh(eyeGeo, emeraldMat);
      rightEye.position.set(0.18, 0, 0.38);
      headGroup.add(rightEye);

      const beacon = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.075, 16, 16)),
        emeraldMat
      );
      beacon.position.set(0, 0.42, 0.12);
      headGroup.add(beacon);

      // 7. Orbiting Bio-Hologram Ring
      const holoRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.38, 0.022, 10, 64)),
        emeraldMat
      );
      holoRing.rotation.x = Math.PI / 2 - 0.25;
      holoRing.position.set(0, -0.15, 0);
      robot.add(holoRing);

      scene.add(robot);

      const canvasEl = renderer.domElement;
      canvasEl.style.width = '100%';
      canvasEl.style.height = '100%';
      canvasEl.style.display = 'block';
      container.innerHTML = '';
      container.appendChild(canvasEl);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setFallbackSvg(true);
      };
      canvasEl.addEventListener('webglcontextlost', handleContextLost);

      const onResize = () => {
        if (!container || !renderer) return;
        const w = Math.max(container.clientWidth || 280, 200);
        const h = Math.max(container.clientHeight || 240, 180);
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      window.addEventListener('resize', onResize);

      let targetMouseX = 0;
      let targetMouseY = 0;
      const onPointerMove = (e: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        targetMouseX = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 0.5;
        targetMouseY = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 0.3;
      };
      container.addEventListener('pointermove', onPointerMove);

      const clock = new THREE.Clock();
      let checkedSoftware = false;

      const animate = () => {
        if (!renderer) return;
        const t = clock.getElapsedTime();
        const speed = thinkingRef.current ? 3.2 : 1.35;

        robot.position.y = Math.sin(t * speed) * 0.09;
        robot.rotation.y += (targetMouseX - robot.rotation.y) * 0.06;
        headGroup.rotation.x += (targetMouseY - headGroup.rotation.x) * 0.08;
        leftArm.rotation.x = Math.sin(t * speed) * 0.16;
        rightArm.rotation.x = -Math.sin(t * speed) * 0.16;
        holoRing.rotation.z = t * (thinkingRef.current ? 1.8 : 0.45);
        emeraldMat.emissiveIntensity = thinkingRef.current
          ? 1.1 + Math.sin(t * 7) * 0.55
          : 1.2;

        renderer.render(scene, camera);

        if (!checkedSoftware) {
          checkedSoftware = true;
          try {
            const gl = renderer.getContext();
            const dbg = gl.getExtension('WEBGL_debug_renderer_info');
            const rendererName = dbg
              ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
              : '';
            const isSoftware = /swiftshader|llvmpipe|software/i.test(rendererName);
            if (isSoftware) {
              // Render single crisp frame cleanly without burning CPU loop
              return;
            }
          } catch {
            // Continue standard loop
          }
        }
        rafId = requestAnimationFrame(animate);
      };

      rafId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', onResize);
        container.removeEventListener('pointermove', onPointerMove);
        canvasEl.removeEventListener('webglcontextlost', handleContextLost);
        disposables.forEach((d) => d.dispose());
        renderer?.dispose();
        renderer = null;
      };
    } catch {
      setFallbackSvg(true);
    }
  }, []);

  if (fallbackSvg) {
    return (
      <div
        className={`relative w-full ${heightClass} rounded-2xl bg-gradient-to-br from-[#060E1F] via-[#0B1D42] to-[#064E3B]/60 border border-blue-500/30 flex flex-col items-center justify-center p-4 text-center`}
      >
        <svg viewBox="0 0 120 120" className="w-28 h-28 drop-shadow">
          <defs>
            <linearGradient id="healthBotGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="52" fill="none" stroke="#10B981" strokeOpacity="0.4" strokeWidth="2" />
          <rect x="34" y="20" width="52" height="34" rx="10" fill="#F1F5F9" stroke="#2563EB" strokeWidth="3" />
          <rect x="41" y="28" width="38" height="16" rx="5" fill="#060E1F" />
          <circle cx="51" cy="36" r="3.5" fill="#10B981" />
          <circle cx="69" cy="36" r="3.5" fill="#10B981" />
          <rect x="30" y="58" width="60" height="42" rx="12" fill="url(#healthBotGrad)" />
          <path d="M56 71 h8 v6 h6 v8 h-6 v6 h-8 v-6 h-6 v-8 h6 z" fill="#FFFFFF" />
        </svg>
        <p className="text-xs font-bold text-emerald-300 mt-2">{label}</p>
      </div>
    );
  }

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl bg-gradient-to-br from-[#060E1F] via-[#0A1A38] to-[#064E3B]/50 border border-blue-500/30 overflow-hidden`}>
      <div ref={containerRef} className="w-full h-full" aria-label={label} />
      <div className="pointer-events-none absolute bottom-2.5 inset-x-3 flex items-center justify-between text-[11px]">
        <span className="rounded-md bg-[#060E1F]/80 border border-blue-500/40 px-2.5 py-1 font-semibold text-blue-100">
          {label}
        </span>
        <span className="rounded-md bg-emerald-950/85 border border-emerald-500/40 px-2 py-1 font-mono text-emerald-300">
          {isThinking ? 'ANALYZING LITERACY...' : '3D STANDBY'}
        </span>
      </div>
    </div>
  );
};
