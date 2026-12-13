import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AuthPortalThemePreset } from '../../types/ecosystem.ts';
import { buildGenvarRobotGroup } from './GenvarRobot3D.tsx';

interface LoginStage3DProps {
  visualPreset: AuthPortalThemePreset;
  particleDensity: 'low' | 'medium' | 'high';
  glowIntensityPct: number;
}

const PRESET_PALETTE: Record<
  AuthPortalThemePreset,
  {
    bg: number;
    fog: number;
    core: number;
    ring1: number;
    ring2: number;
    ring3: number;
    particle: number;
    gridCenter: number;
    gridLine: number;
  }
> = {
  cyber_neon: {
    bg: 0x040712,
    fog: 0x040712,
    core: 0x2563eb,
    ring1: 0x10b981,
    ring2: 0x2563eb,
    ring3: 0x34d399,
    particle: 0x34d399,
    gridCenter: 0x10b981,
    gridLine: 0x0c244f,
  },
  hologram_blue: {
    bg: 0x030816,
    fog: 0x030816,
    core: 0x2563eb,
    ring1: 0x38bdf8,
    ring2: 0x10b981,
    ring3: 0x22d3ee,
    particle: 0x7dd3fc,
    gridCenter: 0x2563eb,
    gridLine: 0x0c2d57,
  },
  obsidian_purple: {
    bg: 0x050410,
    fog: 0x050410,
    core: 0x2563eb,
    ring1: 0x10b981,
    ring2: 0x7c3aed,
    ring3: 0x38bdf8,
    particle: 0x6ee7b7,
    gridCenter: 0x10b981,
    gridLine: 0x1a1746,
  },
};

export const LoginStage3D: React.FC<LoginStage3DProps> = ({
  visualPreset,
  particleDensity,
  glowIntensityPct,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setFallbackActive(true);
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /swiftshader|llvmpipe|softpipe|microsoft basic render/i.test(rendererStr);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05 + (glowIntensityPct - 50) * 0.004;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const palette = PRESET_PALETTE[visualPreset] || PRESET_PALETTE.cyber_neon;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(palette.bg);
    scene.fog = new THREE.FogExp2(palette.fog, 0.042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 120);
    camera.position.set(0, 1.8, 12.5);
    camera.lookAt(0, 0.2, 0);

    const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.38);
    scene.add(ambientLight);

    const keyLight = new THREE.PointLight(palette.ring1, 38 * (glowIntensityPct / 100), 34, 1.6);
    keyLight.position.set(6, 5, 7);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(palette.ring2, 34 * (glowIntensityPct / 100), 34, 1.6);
    rimLight.position.set(-7, -2, -5);
    scene.add(rimLight);

    // Hologram world center group
    const worldGroup = new THREE.Group();
    worldGroup.position.set(0, 0.65, -3.2);
    scene.add(worldGroup);

    const globeGeo = new THREE.IcosahedronGeometry(2.35, 2);
    const globeMat = new THREE.MeshStandardMaterial({
      color: palette.core,
      emissive: palette.core,
      emissiveIntensity: 0.45 * (glowIntensityPct / 100),
      wireframe: true,
      transparent: true,
      opacity: 0.38,
      roughness: 0.2,
      metalness: 0.85,
    });
    const globeWire = new THREE.Mesh(globeGeo, globeMat);
    worldGroup.add(globeWire);

    const innerCoreGeo = new THREE.OctahedronGeometry(1.1, 1);
    const innerCoreMat = new THREE.MeshPhysicalMaterial({
      color: palette.ring1,
      emissive: palette.core,
      emissiveIntensity: 0.85 * (glowIntensityPct / 100),
      metalness: 0.72,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.72,
    });
    const innerCore = new THREE.Mesh(innerCoreGeo, innerCoreMat);
    worldGroup.add(innerCore);

    const ringGeo1 = new THREE.TorusGeometry(3.2, 0.026, 12, 96);
    const ringMat1 = new THREE.MeshStandardMaterial({
      color: palette.ring1,
      emissive: palette.ring1,
      emissiveIntensity: 1.15 * (glowIntensityPct / 100),
      metalness: 0.9,
      roughness: 0.15,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI * 0.36;
    worldGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(3.85, 0.022, 12, 96);
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: palette.ring2,
      emissive: palette.ring2,
      emissiveIntensity: 0.98 * (glowIntensityPct / 100),
      metalness: 0.9,
      roughness: 0.18,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.y = Math.PI * 0.28;
    ring2.rotation.x = -Math.PI * 0.25;
    worldGroup.add(ring2);

    const ringGeo3 = new THREE.TorusGeometry(4.5, 0.016, 10, 96);
    const ringMat3 = new THREE.MeshBasicMaterial({
      color: palette.ring3,
      transparent: true,
      opacity: 0.35,
    });
    const ring3 = new THREE.Mesh(ringGeo3, ringMat3);
    ring3.rotation.x = Math.PI * 0.5;
    worldGroup.add(ring3);

    // Composite 3D Blue & Emerald Robot Mascot floating on left foreground flank
    const robot = buildGenvarRobotGroup(glowIntensityPct / 100);
    robot.group.scale.setScalar(0.95);
    robot.group.position.set(-5.2, -0.35, 1.2);
    robot.group.rotation.y = 0.35;
    scene.add(robot.group);

    // Digital Horizon Grid Floor
    const grid = new THREE.GridHelper(48, 36, palette.gridCenter, palette.gridLine);
    grid.position.y = -4.2;
    scene.add(grid);

    // GPU-Instanced Floating Digital Particles (Blue & Emerald)
    const baseCount = particleDensity === 'low' ? 90 : particleDensity === 'medium' ? 160 : 240;
    const pCount = isSoftwareGl ? Math.min(80, baseCount) : baseCount;
    const particleGeo = new THREE.OctahedronGeometry(0.055, 0);
    const particleMat = new THREE.MeshBasicMaterial({
      color: palette.particle,
      transparent: true,
      opacity: 0.78,
    });
    const particles = new THREE.InstancedMesh(particleGeo, particleMat, pCount);
    const pData: Array<{ x: number; y: number; z: number; speed: number; phase: number; scale: number }> = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < pCount; i++) {
      const item = {
        x: (Math.random() - 0.5) * 24,
        y: (Math.random() - 0.5) * 14,
        z: (Math.random() - 0.5) * 16 - 2,
        speed: 0.25 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        scale: 0.5 + Math.random() * 1.1,
      };
      pData.push(item);
      dummy.position.set(item.x, item.y, item.z);
      dummy.scale.setScalar(item.scale);
      dummy.updateMatrix();
      particles.setMatrixAt(i, dummy.matrix);
    }
    scene.add(particles);

    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    const handlePointerMove = (ev: PointerEvent) => {
      const nx = (ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerTarget.x = nx * 0.85;
      pointerTarget.y = -ny * 0.55;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const handleResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let lost = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      setFallbackActive(true);
    };
    const handleContextRestored = () => {
      lost = false;
      setFallbackActive(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    let rafId = 0;
    const clock = new THREE.Clock();
    const afterDraw = () => {
      if (isSoftwareGl && gl) gl.finish();
    };

    const renderFrame = () => {
      rafId = requestAnimationFrame(renderFrame);
      if (lost || !renderer) return;

      const elapsed = clock.getElapsedTime();
      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.05;
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.05;

      camera.position.x = pointerCurrent.x * 0.95;
      camera.position.y = 1.8 + pointerCurrent.y * 0.65;
      camera.lookAt(0, 0.2, -1);

      globeWire.rotation.y = elapsed * 0.14;
      globeWire.rotation.x = Math.sin(elapsed * 0.18) * 0.12;
      innerCore.rotation.y = -elapsed * 0.28;
      innerCore.rotation.z = elapsed * 0.18;

      ring1.rotation.z = elapsed * 0.35;
      ring2.rotation.z = -elapsed * 0.24;
      ring3.rotation.z = elapsed * 0.12;

      robot.group.position.y = -0.35 + Math.sin(elapsed * 1.9) * 0.18;
      robot.group.rotation.y = 0.35 + pointerCurrent.x * 0.28;
      robot.headGroup.rotation.y = Math.sin(elapsed * 1.1) * 0.15;
      robot.leftArm.rotation.x = Math.sin(elapsed * 1.9) * 0.18;
      robot.rightArm.rotation.x = -Math.sin(elapsed * 1.9) * 0.18;
      robot.coreMesh.rotation.y = elapsed * 1.8;
      robot.haloRing.rotation.z = elapsed * 0.9;

      grid.position.z = (elapsed * 0.65) % 1.333;

      for (let i = 0; i < pCount; i++) {
        const d = pData[i];
        const yOff = d.y + Math.sin(elapsed * d.speed + d.phase) * 0.45;
        dummy.position.set(d.x, yOff, d.z);
        dummy.rotation.set(elapsed * d.speed, elapsed * 0.4, 0);
        dummy.scale.setScalar(d.scale);
        dummy.updateMatrix();
        particles.setMatrixAt(i, dummy.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
      afterDraw();
    };
    renderFrame();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      if (renderer) {
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      }
      robot.dispose();
      globeGeo.dispose();
      globeMat.dispose();
      innerCoreGeo.dispose();
      innerCoreMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      ringGeo3.dispose();
      ringMat3.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer?.dispose();
    };
  }, [visualPreset, particleDensity, glowIntensityPct]);

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#040712]">
      {fallbackActive ? (
        <div
          className="absolute inset-0"
          style={{
            background:
              visualPreset === 'obsidian_purple'
                ? 'radial-gradient(circle at 30% 35%, rgba(16,185,129,0.28), transparent 55%), radial-gradient(circle at 75% 75%, rgba(37,99,235,0.28), #040712 75%)'
                : 'radial-gradient(circle at 30% 28%, rgba(37,99,235,0.34), transparent 55%), radial-gradient(circle at 78% 72%, rgba(16,185,129,0.24), #040712 75%)',
          }}
        />
      ) : (
        <div ref={containerRef} className="w-full h-full" />
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(4,7,18,0.16) 0%, rgba(4,7,18,0.72) 72%, rgba(4,7,18,0.92) 100%)',
        }}
      />
    </div>
  );
};
