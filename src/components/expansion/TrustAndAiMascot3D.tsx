import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type MascotStyle = 'guardian' | 'owl' | 'lumina' | 'archon';
export type MascotAnimationMode = 'wave' | 'dance' | 'think' | 'celebrate';
export type MascotMood = 'royal' | 'safe' | 'caution' | 'danger';

interface TrustAndAiMascot3DProps {
  styleType: MascotStyle;
  animationMode: MascotAnimationMode;
  mood?: MascotMood;
  accentHex?: string;
  fireworkTrigger?: number;
  heightClass?: string;
}

export const TrustAndAiMascot3D: React.FC<TrustAndAiMascot3DProps> = ({
  styleType,
  animationMode,
  mood = 'royal',
  accentHex = '#2563EB',
  fireworkTrigger = 0,
  heightClass = 'h-[300px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<MascotAnimationMode>(animationMode);
  animRef.current = animationMode;
  const triggerRef = useRef(fireworkTrigger);
  const burstClockRef = useRef(0);

  useEffect(() => {
    if (fireworkTrigger !== triggerRef.current) {
      triggerRef.current = fireworkTrigger;
      burstClockRef.current = 1.0;
    }
  }, [fireworkTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererInfo = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(rendererInfo);

    const w = container.clientWidth || 480;
    const h = container.clientHeight || 300;
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071224');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 60);
    camera.position.set(0, 1.6, 5.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.target.set(0, 1.1, 0);

    scene.add(new THREE.AmbientLight(0x93c5fd, 0.65));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const moodColorHex =
      mood === 'safe'
        ? '#10B981'
        : mood === 'caution'
        ? '#F59E0B'
        : mood === 'danger'
        ? '#EF4444'
        : accentHex;

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];

    const mkMat = (opts: THREE.MeshStandardMaterialParameters) => {
      const m = new THREE.MeshStandardMaterial(opts);
      mats.push(m);
      return m;
    };

    const primaryMat = mkMat({ color: moodColorHex, roughness: 0.25, metalness: 0.65 });
    const silverMat = mkMat({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.75 });
    const darkMat = mkMat({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 });
    const eyeMat = mkMat({
      color: mood === 'danger' ? 0xfca5a5 : 0x6ee7b7,
      emissive: mood === 'danger' ? 0xef4444 : 0x38bdf8,
      emissiveIntensity: 1.4,
    });

    // Pedestal ring
    const pedGeo = new THREE.CylinderGeometry(1.3, 1.45, 0.16, 36);
    geos.push(pedGeo);
    const ped = new THREE.Mesh(pedGeo, darkMat);
    ped.position.y = 0.08;
    scene.add(ped);

    const haloGeo = new THREE.TorusGeometry(1.32, 0.03, 12, 48);
    geos.push(haloGeo);
    const halo = new THREE.Mesh(haloGeo, eyeMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.17;
    scene.add(halo);

    // Mascot assembly
    const mascot = new THREE.Group();
    mascot.position.y = 0.25;
    scene.add(mascot);

    // Torso (varies slightly by styleType)
    const torsoGeo =
      styleType === 'lumina'
        ? new THREE.OctahedronGeometry(0.62, 1)
        : styleType === 'owl'
        ? new THREE.CapsuleGeometry(0.48, 0.55, 8, 18)
        : new THREE.CylinderGeometry(0.45, 0.55, 0.95, 24);
    geos.push(torsoGeo);
    const torso = new THREE.Mesh(torsoGeo, primaryMat);
    torso.position.y = 0.85;
    mascot.add(torso);

    // Chest Emblem
    const emblemGeo = new THREE.OctahedronGeometry(0.18, 0);
    geos.push(emblemGeo);
    const emblem = new THREE.Mesh(emblemGeo, silverMat);
    emblem.position.set(0, 0.92, 0.48);
    mascot.add(emblem);

    // Head
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.65, 0);
    mascot.add(headGroup);

    const headGeo =
      styleType === 'archon'
        ? new THREE.BoxGeometry(0.84, 0.68, 0.72)
        : new THREE.SphereGeometry(0.48, 24, 20);
    geos.push(headGeo);
    headGroup.add(new THREE.Mesh(headGeo, silverMat));

    // Visor
    const visorGeo = new THREE.BoxGeometry(0.62, 0.22, 0.14);
    geos.push(visorGeo);
    const visor = new THREE.Mesh(visorGeo, darkMat);
    visor.position.set(0, 0.02, 0.39);
    headGroup.add(visor);

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.075, 12, 12);
    geos.push(eyeGeo);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.15, 0.02, 0.46);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.15, 0.02, 0.46);
    headGroup.add(leftEye, rightEye);

    // Ears / Antenna / Crest
    if (styleType === 'owl') {
      const tuftGeo = new THREE.ConeGeometry(0.12, 0.34, 6);
      geos.push(tuftGeo);
      const tL = new THREE.Mesh(tuftGeo, primaryMat);
      tL.position.set(-0.34, 0.42, 0);
      tL.rotation.z = 0.35;
      const tR = new THREE.Mesh(tuftGeo, primaryMat);
      tR.position.set(0.34, 0.42, 0);
      tR.rotation.z = -0.35;
      headGroup.add(tL, tR);
    } else {
      const antGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.35, 8);
      geos.push(antGeo);
      const ant = new THREE.Mesh(antGeo, primaryMat);
      ant.position.set(0, 0.56, 0);
      const tipGeo = new THREE.SphereGeometry(0.08, 12, 12);
      geos.push(tipGeo);
      const tip = new THREE.Mesh(tipGeo, eyeMat);
      tip.position.set(0, 0.74, 0);
      headGroup.add(ant, tip);
    }

    // Arms
    const armGeo = new THREE.CapsuleGeometry(0.12, 0.52, 6, 12);
    geos.push(armGeo);
    const leftArm = new THREE.Mesh(armGeo, silverMat);
    leftArm.position.set(-0.68, 0.92, 0);
    const rightArm = new THREE.Mesh(armGeo, silverMat);
    rightArm.position.set(0.68, 0.92, 0);
    mascot.add(leftArm, rightArm);

    // Subtle Celebratory Firework Spark Particles
    const sparkCount = isSoftwareGl ? 36 : 90;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkVel: THREE.Vector3[] = [];
    for (let i = 0; i < sparkCount; i++) {
      const angle = (i / sparkCount) * Math.PI * 2;
      const elev = ((i % 9) - 4) * 0.22;
      sparkVel.push(new THREE.Vector3(Math.cos(angle) * 1.9, 1.4 + elev, Math.sin(angle) * 1.9));
      sparkPos[i * 3] = 0;
      sparkPos[i * 3 + 1] = 2.0;
      sparkPos[i * 3 + 2] = 0;
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.09,
      transparent: true,
      opacity: 0,
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    scene.add(sparks);

    const resizeObs = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nw = Math.max(240, entry.contentRect.width);
      const nh = Math.max(220, entry.contentRect.height);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    resizeObs.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.getElapsedTime();
      const mode = animRef.current;

      // Idle hover
      mascot.position.y = 0.25 + Math.sin(t * 2.2) * 0.06;
      emblem.rotation.y = t * 1.5;

      if (mode === 'wave') {
        rightArm.rotation.z = -2.2 + Math.sin(t * 7) * 0.35;
        leftArm.rotation.z = 0.25;
        headGroup.rotation.y = Math.sin(t * 1.5) * 0.2;
      } else if (mode === 'dance') {
        mascot.rotation.y = Math.sin(t * 3) * 0.45;
        rightArm.rotation.z = -1.3 + Math.sin(t * 6) * 0.6;
        leftArm.rotation.z = 1.3 - Math.sin(t * 6) * 0.6;
        headGroup.rotation.z = Math.sin(t * 3) * 0.12;
      } else if (mode === 'think') {
        rightArm.rotation.z = -1.6;
        leftArm.rotation.z = 0.2;
        headGroup.rotation.z = 0.16;
        headGroup.rotation.y = Math.sin(t * 1.2) * 0.25;
      } else {
        // celebrate
        mascot.position.y = 0.25 + Math.abs(Math.sin(t * 5)) * 0.18;
        rightArm.rotation.z = -2.4;
        leftArm.rotation.z = 2.4;
        headGroup.rotation.z = 0;
      }

      if (burstClockRef.current > 0) {
        burstClockRef.current = Math.max(0, burstClockRef.current - dt * 0.65);
        const progress = 1 - burstClockRef.current;
        const posArr = sparkGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < sparkCount; i++) {
          posArr[i * 3] = sparkVel[i].x * progress * 1.4;
          posArr[i * 3 + 1] = 1.8 + sparkVel[i].y * progress - 0.8 * progress * progress;
          posArr[i * 3 + 2] = sparkVel[i].z * progress * 1.4;
        }
        sparkGeo.attributes.position.needsUpdate = true;
        sparkMat.opacity = burstClockRef.current;
      } else {
        sparkMat.opacity = 0;
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      controls.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [styleType, mood, accentHex]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#071224] overflow-hidden">
      <div ref={mountRef} className={`w-full ${heightClass} cursor-grab active:cursor-grabbing`} />
    </div>
  );
};
