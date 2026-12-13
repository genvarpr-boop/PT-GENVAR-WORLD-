import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CloudRain, Compass, Pause, Play, RotateCcw, Satellite, Sun } from 'lucide-react';

export interface GlobePinItem {
  id: string;
  name: string;
  country: string;
  kind: string;
  lat: number;
  lon: number;
  info: string;
  pinType: 'location' | 'earthquake' | 'iss' | 'custom';
}

interface GenbumiEarth3DProps {
  pins: GlobePinItem[];
  subsolarLat: number;
  subsolarLon: number;
  showClouds: boolean;
  showWeatherRain: boolean;
  selectedPinId: string | null;
  onSelectPin: (pin: GlobePinItem) => void;
}

function latLonToVector3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

function buildEarthTexture(maxAniso: number): { dayTex: THREE.CanvasTexture; cloudTex: THREE.CanvasTexture } {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Ocean gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
  oceanGrad.addColorStop(0, '#0c2347');
  oceanGrad.addColorStop(0.5, '#0b356b');
  oceanGrad.addColorStop(1, '#0a1e3f');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle lat/lon grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += w / 12) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += h / 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const toXY = (lon: number, lat: number): [number, number] => [
    ((lon + 180) / 360) * w,
    ((90 - lat) / 180) * h,
  ];

  const drawPoly = (coords: Array<[number, number]>, fill: string, stroke = '#34d399') => {
    ctx.beginPath();
    coords.forEach(([lon, lat], idx) => {
      const [x, y] = toXY(lon, lat);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };

  // Continents & Nusantara islands (simplified accurate coordinates)
  // North America
  drawPoly([[-168, 66], [-140, 70], [-95, 72], [-55, 52], [-75, 35], [-82, 24], [-97, 26], [-105, 19], [-83, 9], [-78, 9], [-92, 15], [-115, 30], [-125, 48], [-152, 60]], '#1b5e3a');
  // South America
  drawPoly([[-78, 10], [-62, 11], [-35, -6], [-40, -22], [-53, -34], [-68, -55], [-74, -50], [-71, -18], [-81, -4]], '#1e6b3f');
  // Europe
  drawPoly([[-10, 36], [3, 43], [-5, 50], [8, 56], [12, 68], [30, 70], [45, 65], [40, 46], [28, 41], [15, 38]], '#236b42');
  // Africa
  drawPoly([[-17, 15], [-6, 35], [10, 37], [32, 31], [43, 12], [51, 12], [40, -11], [28, -33], [18, -34], [12, -16], [9, 4], [-8, 5]], '#277242');
  // Asia
  drawPoly([[30, 41], [45, 65], [90, 74], [140, 70], [170, 66], [142, 52], [130, 42], [122, 30], [108, 16], [102, 2], [96, 16], [88, 22], [78, 8], [67, 24], [56, 26], [36, 34]], '#1d613b');
  // Japan
  drawPoly([[130, 31], [136, 35], [141, 41], [145, 44], [141, 45], [135, 36]], '#267849');
  // Sumatra, Java, Kalimantan, Sulawesi, Papua (Indonesia Archipelago)
  drawPoly([[95, 5], [105, -2], [106, -6], [98, 2]], '#10b981', '#6ee7b7');
  drawPoly([[105, -6], [114, -8], [114, -7], [106, -6]], '#10b981', '#6ee7b7');
  drawPoly([[109, 2], [118, 4], [117, -3], [110, -3]], '#10b981', '#6ee7b7');
  drawPoly([[119, 1], [125, 1], [123, -5], [119, -4]], '#10b981', '#6ee7b7');
  drawPoly([[131, -1], [141, -3], [141, -8], [133, -4]], '#10b981', '#6ee7b7');
  // Australia
  drawPoly([[114, -22], [130, -12], [145, -14], [153, -28], [147, -38], [131, -32], [115, -34]], '#2e6f40');
  // Antarctica cap
  drawPoly([[-180, -74], [180, -74], [180, -90], [-180, -90]], '#cbd5e1', '#94a3b8');

  const dayTex = new THREE.CanvasTexture(canvas);
  dayTex.colorSpace = THREE.SRGBColorSpace;
  dayTex.anisotropy = maxAniso;

  // Procedural cloud texture
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 512;
  cloudCanvas.height = 256;
  const cctx = cloudCanvas.getContext('2d')!;
  cctx.clearRect(0, 0, 512, 256);
  for (let i = 0; i < 110; i++) {
    const cx = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 512;
    const cy = (Math.cos(i * 78.233) * 0.5 + 0.5) * 256;
    const r = 12 + ((i * 17) % 28);
    const grad = cctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cctx.fillStyle = grad;
    cctx.beginPath();
    cctx.arc(cx, cy, r, 0, Math.PI * 2);
    cctx.fill();
  }
  const cloudTex = new THREE.CanvasTexture(cloudCanvas);
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  cloudTex.anisotropy = maxAniso;

  return { dayTex, cloudTex };
}

export const GenbumiEarth3D: React.FC<GenbumiEarth3DProps> = ({
  pins,
  subsolarLat,
  subsolarLon,
  showClouds,
  showWeatherRain,
  selectedPinId,
  onSelectPin,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const showCloudsRef = useRef(showClouds);
  showCloudsRef.current = showClouds;

  const showRainRef = useRef(showWeatherRain);
  showRainRef.current = showWeatherRain;

  const onSelectPinRef = useRef(onSelectPin);
  onSelectPinRef.current = onSelectPin;

  const resetCamRef = useRef<(() => void) | null>(null);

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

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 420;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040B1A');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    // Point camera initially toward Indonesia (~lat -5, lon 115)
    const initPos = latLonToVector3(-5, 115, 7.6);
    camera.position.copy(initPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 14;
    controls.enablePan = false;

    resetCamRef.current = () => {
      camera.position.copy(latLonToVector3(-5, 115, 7.6));
      controls.update();
    };

    // Stars background
    const starCount = isSoftwareGl ? 220 : 650;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 24 + (i % 15);
      const theta = i * 2.39996;
      const phi = Math.acos(1 - (2 * (i + 0.5)) / starCount);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.1, transparent: true, opacity: 0.85 });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Sun directional light positioned dynamically by UTC subsolar point (Day & Night)
    const ambient = new THREE.AmbientLight(0x1e3a8a, 0.55);
    scene.add(ambient);

    const sunVec = latLonToVector3(subsolarLat, subsolarLon, 18);
    const sunLight = new THREE.DirectionalLight(0xfff7ed, 2.8);
    sunLight.position.copy(sunVec);
    scene.add(sunLight);

    const { dayTex, cloudTex } = buildEarthTexture(
      isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy())
    );

    const earthGroup = new THREE.Group();
    scene.add(earthGroup);

    // Earth Sphere
    const earthGeo = new THREE.SphereGeometry(2.5, isSoftwareGl ? 36 : 64, isSoftwareGl ? 24 : 48);
    const earthMat = new THREE.MeshStandardMaterial({
      map: dayTex,
      roughness: 0.68,
      metalness: 0.08,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthGroup.add(earthMesh);

    // Atmospheric rim glow shell
    const atmoGeo = new THREE.SphereGeometry(2.61, 40, 28);
    const atmoMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.12,
      side: THREE.BackSide,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    earthGroup.add(atmoMesh);

    // Cloud layer
    const cloudGeo = new THREE.SphereGeometry(2.55, 40, 28);
    const cloudMat = new THREE.MeshStandardMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      roughness: 0.9,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    earthGroup.add(cloudMesh);

    // Weather rain/storm particles ring
    const rainCount = isSoftwareGl ? 80 : 260;
    const rainGeo = new THREE.BufferGeometry();
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      const r = 2.66 + (i % 5) * 0.04;
      const lat = -45 + ((i * 37) % 90);
      const lon = -180 + ((i * 73) % 360);
      const v = latLonToVector3(lat, lon, r);
      rainPositions[i * 3] = v.x;
      rainPositions[i * 3 + 1] = v.y;
      rainPositions[i * 3 + 2] = v.z;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.075,
      transparent: true,
      opacity: 0.85,
    });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    earthGroup.add(rainPoints);

    // Interactive 3D Pins
    const clickableMeshes: THREE.Mesh[] = [];
    const pinGeos: THREE.BufferGeometry[] = [];
    const pinMats: THREE.Material[] = [];
    const quakeRings: THREE.Mesh[] = [];

    for (const pin of pins) {
      const isSelected = pin.id === selectedPinId;
      const radius = pin.pinType === 'iss' ? 2.86 : 2.54;
      const pos = latLonToVector3(pin.lat, pin.lon, radius);

      const color =
        pin.pinType === 'earthquake'
          ? 0xef4444
          : pin.pinType === 'iss'
          ? 0x22d3ee
          : pin.pinType === 'custom'
          ? 0xf59e0b
          : 0x10b981;

      const geo =
        pin.pinType === 'iss'
          ? new THREE.OctahedronGeometry(isSelected ? 0.11 : 0.085, 0)
          : new THREE.SphereGeometry(isSelected ? 0.085 : 0.06, 14, 14);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: isSelected ? 1.4 : 0.65,
        roughness: 0.3,
        metalness: 0.4,
      });
      pinGeos.push(geo);
      pinMats.push(mat);

      const marker = new THREE.Mesh(geo, mat);
      marker.position.copy(pos);
      marker.userData = { pin };
      earthGroup.add(marker);
      clickableMeshes.push(marker);

      if (pin.pinType === 'earthquake') {
        const ringGeo = new THREE.RingGeometry(0.08, 0.14, 24);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xf87171,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
        });
        pinGeos.push(ringGeo);
        pinMats.push(ringMat);
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.copy(latLonToVector3(pin.lat, pin.lon, 2.53));
        ring.lookAt(latLonToVector3(pin.lat, pin.lon, 5.0));
        earthGroup.add(ring);
        quakeRings.push(ring);
      }
    }

    // Raycaster for clicking pins
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Dragging orbit, not clicking
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const picked = hits[0].object.userData?.pin as GlobePinItem | undefined;
        if (picked) onSelectPinRef.current(picked);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObs = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(280, entry.contentRect.width);
      const h = Math.max(300, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      if (autoRotateRef.current && !isSoftwareGl) {
        earthGroup.rotation.y += 0.0014;
      }
      cloudMesh.visible = showCloudsRef.current;
      cloudMesh.rotation.y += isSoftwareGl ? 0 : 0.0007;
      rainPoints.visible = showRainRef.current;
      if (showRainRef.current) {
        rainPoints.rotation.y -= 0.0025;
      }
      for (const ring of quakeRings) {
        const scale = 1 + 0.55 * Math.sin(t * 3.5);
        ring.scale.set(scale, scale, 1);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      starGeo.dispose();
      starMat.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      dayTex.dispose();
      cloudTex.dispose();
      pinGeos.forEach((g) => g.dispose());
      pinMats.forEach((m) => m.dispose());
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [pins, subsolarLat, subsolarLon, selectedPinId]);

  return (
    <div className="relative rounded-2xl border border-slate-800 bg-[#040B1A] overflow-hidden">
      <div ref={mountRef} className="w-full h-[360px] sm:h-[430px] cursor-grab active:cursor-grabbing" />

      {/* Docked corner controls (never obscures center globe) */}
      <div className="p-3 border-t border-slate-800 bg-[#071224] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Kota/Gunung/Laut
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Gempa BMKG
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Satellite className="w-3.5 h-3.5 text-cyan-400" /> Orbit ISS
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <Sun className="w-3.5 h-3.5" /> Siang/Malam UTC ({subsolarLon.toFixed(1)}°)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoRotate ? 'Jeda Putar' : 'Putar Otomatis'}
          </button>
          <button
            type="button"
            onClick={() => resetCamRef.current?.()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Nusantara
          </button>
          {showWeatherRain && (
            <span className="inline-flex items-center gap-1 text-cyan-300 font-semibold">
              <CloudRain className="w-3.5 h-3.5" /> Hujan/Badai Aktif
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1 text-slate-400">
            <Compass className="w-3.5 h-3.5" /> Klik Pin 3D
          </span>
        </div>
      </div>
    </div>
  );
};
