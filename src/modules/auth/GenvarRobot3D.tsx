import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface GenvarRobotBuildResult {
  group: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  haloRing: THREE.Mesh;
  coreMesh: THREE.Mesh;
  dispose: () => void;
}

export function buildGenvarRobotGroup(glowScale = 1): GenvarRobotBuildResult {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();

  const royalBlueMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x2563eb,
      emissive: 0x0f2b7a,
      emissiveIntensity: 0.35 * glowScale,
      metalness: 0.72,
      roughness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    })
  );

  const darkArmorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b152b,
      metalness: 0.82,
      roughness: 0.28,
    })
  );

  const emeraldGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.35 * glowScale,
      metalness: 0.35,
      roughness: 0.16,
    })
  );

  const blueNeonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x2563eb,
      emissiveIntensity: 1.2 * glowScale,
      metalness: 0.4,
      roughness: 0.2,
    })
  );

  const visorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x040712,
      metalness: 0.9,
      roughness: 0.08,
      clearcoat: 1,
    })
  );

  // 1. Torso
  const torsoGeo = track(new THREE.BoxGeometry(1.05, 1.08, 0.72));
  const torso = new THREE.Mesh(torsoGeo, royalBlueMat);
  torso.position.set(0, -0.05, 0);
  group.add(torso);

  // 2. Chest Plate Frame + Glowing Emerald Reactor Core
  const chestFrameGeo = track(new THREE.TorusGeometry(0.24, 0.045, 12, 32));
  const chestFrame = new THREE.Mesh(chestFrameGeo, darkArmorMat);
  chestFrame.position.set(0, 0.05, 0.37);
  group.add(chestFrame);

  const coreGeo = track(new THREE.OctahedronGeometry(0.16, 1));
  const coreMesh = new THREE.Mesh(coreGeo, emeraldGlowMat);
  coreMesh.position.set(0, 0.05, 0.39);
  group.add(coreMesh);

  // 3. Lower Thruster / Hover Base
  const baseGeo = track(new THREE.CylinderGeometry(0.42, 0.24, 0.34, 24));
  const baseMesh = new THREE.Mesh(baseGeo, darkArmorMat);
  baseMesh.position.set(0, -0.74, 0);
  group.add(baseMesh);

  const thrusterRingGeo = track(new THREE.TorusGeometry(0.28, 0.032, 10, 32));
  const thrusterRing = new THREE.Mesh(thrusterRingGeo, emeraldGlowMat);
  thrusterRing.rotation.x = Math.PI / 2;
  thrusterRing.position.set(0, -0.92, 0);
  group.add(thrusterRing);

  // 4. Articulated Arms + Shoulder Pads
  const shoulderGeo = track(new THREE.BoxGeometry(0.28, 0.26, 0.38));
  const leftShoulder = new THREE.Mesh(shoulderGeo, darkArmorMat);
  leftShoulder.position.set(-0.68, 0.34, 0);
  group.add(leftShoulder);

  const rightShoulder = new THREE.Mesh(shoulderGeo, darkArmorMat);
  rightShoulder.position.set(0.68, 0.34, 0);
  group.add(rightShoulder);

  const armGeo = track(new THREE.CapsuleGeometry(0.13, 0.52, 8, 16));
  const leftArm = new THREE.Mesh(armGeo, royalBlueMat);
  leftArm.position.set(-0.72, -0.08, 0);
  leftArm.rotation.z = 0.14;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, royalBlueMat);
  rightArm.position.set(0.72, -0.08, 0);
  rightArm.rotation.z = -0.14;
  group.add(rightArm);

  // 5. Head Assembly
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.88, 0);
  group.add(headGroup);

  const headGeo = track(new THREE.BoxGeometry(0.92, 0.66, 0.72));
  const headShell = new THREE.Mesh(headGeo, royalBlueMat);
  headGroup.add(headShell);

  const visorGeo = track(new THREE.BoxGeometry(0.76, 0.34, 0.08));
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.02, 0.35);
  headGroup.add(visor);

  // Optic Eyes (Emerald + Blue Accent)
  const eyeGeo = track(new THREE.SphereGeometry(0.085, 16, 16));
  const leftEye = new THREE.Mesh(eyeGeo, emeraldGlowMat);
  leftEye.position.set(-0.19, 0.03, 0.39);
  headGroup.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, emeraldGlowMat);
  rightEye.position.set(0.19, 0.03, 0.39);
  headGroup.add(rightEye);

  // Ear Pods + Dual Antennas
  const earGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 18));
  const leftEar = new THREE.Mesh(earGeo, darkArmorMat);
  leftEar.rotation.z = Math.PI / 2;
  leftEar.position.set(-0.5, 0, 0);
  headGroup.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, darkArmorMat);
  rightEar.rotation.z = Math.PI / 2;
  rightEar.position.set(0.5, 0, 0);
  headGroup.add(rightEar);

  const antStemGeo = track(new THREE.CylinderGeometry(0.022, 0.028, 0.28, 10));
  const antTipGeo = track(new THREE.SphereGeometry(0.055, 12, 12));

  const leftStem = new THREE.Mesh(antStemGeo, darkArmorMat);
  leftStem.position.set(-0.32, 0.45, 0);
  headGroup.add(leftStem);
  const leftTip = new THREE.Mesh(antTipGeo, emeraldGlowMat);
  leftTip.position.set(-0.32, 0.6, 0);
  headGroup.add(leftTip);

  const rightStem = new THREE.Mesh(antStemGeo, darkArmorMat);
  rightStem.position.set(0.32, 0.45, 0);
  headGroup.add(rightStem);
  const rightTip = new THREE.Mesh(antTipGeo, blueNeonMat);
  rightTip.position.set(0.32, 0.6, 0);
  headGroup.add(rightTip);

  // 6. Orbiting Holographic Emerald + Blue Halo Ring
  const haloGeo = track(new THREE.TorusGeometry(1.22, 0.024, 12, 72));
  const haloRing = new THREE.Mesh(haloGeo, emeraldGlowMat);
  haloRing.rotation.x = Math.PI * 0.44;
  haloRing.position.set(0, -0.08, 0);
  group.add(haloRing);

  return {
    group,
    headGroup,
    leftArm,
    rightArm,
    haloRing,
    coreMesh,
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

interface GenvarRobot3DProps {
  className?: string;
  label?: string;
}

export const GenvarRobot3D: React.FC<GenvarRobot3DProps> = ({
  className = 'w-full h-56',
  label = 'GENVAR 3D AI Guard',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setFallback(true);
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /swiftshader|llvmpipe|softpipe|microsoft basic render/i.test(rendererStr);

    const w = Math.max(120, container.clientWidth || 260);
    const h = Math.max(120, container.clientHeight || 220);
    renderer.setSize(w, h);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envTarget = pmrem.fromScene(envScene, 0.04);
    scene.environment = envTarget.texture;
    envScene.dispose();

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 40);
    camera.position.set(0, 0.35, 4.4);
    camera.lookAt(0, 0.12, 0);

    scene.add(new THREE.AmbientLight(0xdbeafe, 0.45));
    const keyLight = new THREE.PointLight(0x2563eb, 22, 16, 1.5);
    keyLight.position.set(2.5, 2.8, 3.2);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x10b981, 24, 16, 1.5);
    rimLight.position.set(-2.6, 1.4, -2.2);
    scene.add(rimLight);

    const robot = buildGenvarRobotGroup(1.0);
    scene.add(robot.group);

    let targetRotY = 0;
    let currentRotY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      targetRotY = Math.max(-0.55, Math.min(0.55, nx * 0.5));
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container || !renderer) return;
      const nw = Math.max(120, container.clientWidth);
      const nh = Math.max(120, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let lost = false;
    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      setFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);

    const clock = new THREE.Clock();
    let rafId = 0;
    const renderLoop = () => {
      rafId = requestAnimationFrame(renderLoop);
      if (lost || !renderer) return;
      const t = clock.getElapsedTime();
      currentRotY += (targetRotY - currentRotY) * 0.08;

      robot.group.position.y = Math.sin(t * 2.1) * 0.09;
      robot.group.rotation.y = currentRotY + Math.sin(t * 0.75) * 0.22;
      robot.headGroup.rotation.y = Math.sin(t * 1.1) * 0.14;
      robot.leftArm.rotation.x = Math.sin(t * 2.1) * 0.16;
      robot.rightArm.rotation.x = -Math.sin(t * 2.1) * 0.16;
      robot.coreMesh.rotation.y = t * 1.8;
      robot.haloRing.rotation.z = t * 0.95;

      renderer.render(scene, camera);
      if (isSoftwareGl && gl) gl.finish();
    };
    renderLoop();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer?.domElement.removeEventListener('webglcontextlost', onLost);
      robot.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer?.dispose();
    };
  }, []);

  if (fallback) {
    return (
      <div
        className={`${className} rounded-2xl border border-emerald-500/40 bg-[#060E20] flex flex-col items-center justify-center p-4 text-center`}
      >
        <svg viewBox="0 0 120 120" className="w-24 h-24" aria-label={label}>
          <defs>
            <linearGradient id="genvarRobotGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
          <rect x="34" y="18" width="52" height="36" rx="10" fill="url(#genvarRobotGrad)" />
          <rect x="40" y="25" width="40" height="20" rx="6" fill="#040712" />
          <circle cx="51" cy="35" r="4.5" fill="#10B981" />
          <circle cx="69" cy="35" r="4.5" fill="#34D399" />
          <rect x="28" y="58" width="64" height="44" rx="12" fill="#1D4ED8" stroke="#10B981" strokeWidth="2" />
          <circle cx="60" cy="80" r="10" fill="#10B981" />
        </svg>
        <span className="text-[11px] font-bold text-emerald-300 mt-1">{label}</span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label={label}
      className={`${className} relative overflow-hidden`}
    />
  );
};
