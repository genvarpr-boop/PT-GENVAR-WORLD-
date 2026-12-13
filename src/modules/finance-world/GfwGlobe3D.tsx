import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ExternalLink, Globe2, Pause, Play, RotateCcw } from 'lucide-react';
import type { GfwCountryItem, GfwFxRatesPayload } from '../../types/ecosystem.ts';

interface GfwGlobe3DProps {
  countries: GfwCountryItem[];
  fx: GfwFxRatesPayload;
  selectedCountry: GfwCountryItem | null;
  onSelectCountry: (country: GfwCountryItem) => void;
  isDark: boolean;
  lang: 'id' | 'en';
}

function latLngToVector3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

function createProceduralEarthTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep ocean gradient
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, 512);
    oceanGrad.addColorStop(0, '#092045');
    oceanGrad.addColorStop(0.5, '#0B2D66');
    oceanGrad.addColorStop(1, '#071B3D');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle lat/lng grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 1024; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }

    // Stylized simplified continental silhouettes in emerald/teal
    const drawContinent = (points: Array<[number, number]>) => {
      ctx.beginPath();
      points.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = '#0F766E';
      ctx.fill();
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };

    // North America
    drawContinent([[120, 95], [270, 75], [310, 145], [245, 225], [200, 225], [160, 170]]);
    // South America
    drawContinent([[255, 245], [330, 270], [340, 355], [295, 435], [265, 390], [248, 305]]);
    // Europe
    drawContinent([[475, 95], [575, 85], [595, 145], [510, 165], [470, 140]]);
    // Africa
    drawContinent([[485, 180], [585, 190], [615, 275], [565, 385], [515, 355], [475, 245]]);
    // Asia
    drawContinent([[595, 80], [840, 85], [890, 165], [820, 235], [710, 235], [625, 190]]);
    // Nusantara / Indonesia archipelago
    drawContinent([[760, 265], [855, 260], [875, 285], [770, 290]]);
    // Australia
    drawContinent([[795, 325], [900, 325], [915, 395], [825, 405], [785, 370]]);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const GfwGlobe3D: React.FC<GfwGlobe3DProps> = ({
  countries,
  fx,
  selectedCountry,
  onSelectCountry,
  isDark,
  lang,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const onSelectRef = useRef(onSelectCountry);
  onSelectRef.current = onSelectCountry;
  const countriesRef = useRef(countries);
  countriesRef.current = countries;

  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const container = containerRef.current;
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

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDark ? '#050C1B' : '#0A1936');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 1.3, 4.9);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 3.1;
    controls.maxDistance = 8.5;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.7;
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0x93c5fd, 0.7));
    const sun = new THREE.DirectionalLight(0xffffff, 2.1);
    sun.position.set(5, 4, 5);
    scene.add(sun);

    const earthTex = createProceduralEarthTexture();
    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const earthGeo = new THREE.SphereGeometry(1.75, 48, 48);
    const earthMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      roughness: 0.55,
      metalness: 0.18,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    globeGroup.add(earthMesh);

    const wireGeo = new THREE.SphereGeometry(1.765, 24, 24);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.12,
    });
    globeGroup.add(new THREE.Mesh(wireGeo, wireMat));

    // Financial network orbital rings
    const ringGeo1 = new THREE.TorusGeometry(2.15, 0.012, 12, 72);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.45,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI / 2.6;
    ring1.rotation.y = 0.35;
    globeGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.35, 0.01, 12, 72);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.35,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI / 3.2;
    ring2.rotation.z = 0.4;
    globeGroup.add(ring2);

    // Interactive country financial hub markers
    const markerGeo = new THREE.SphereGeometry(0.065, 16, 16);
    const pulseGeo = new THREE.RingGeometry(0.085, 0.115, 24);
    const clickableMeshes: THREE.Mesh[] = [];
    const markerMaterials: THREE.Material[] = [];

    countriesRef.current.forEach((c) => {
      const pos = latLngToVector3(c.lat || 0, c.lng || 0, 1.79);
      const isSelected = selectedCountry?.countryCode === c.countryCode;
      const mat = new THREE.MeshStandardMaterial({
        color: isSelected ? 0xf59e0b : 0x10b981,
        emissive: isSelected ? 0xf59e0b : 0x10b981,
        emissiveIntensity: 1.3,
        roughness: 0.2,
      });
      markerMaterials.push(mat);

      const marker = new THREE.Mesh(markerGeo, mat);
      marker.position.copy(pos);
      marker.userData = { countryCode: c.countryCode };
      globeGroup.add(marker);
      clickableMeshes.push(marker);

      const pulseMat = new THREE.MeshBasicMaterial({
        color: isSelected ? 0xfbbf24 : 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      });
      markerMaterials.push(pulseMat);
      const pulse = new THREE.Mesh(pulseGeo, pulseMat);
      pulse.position.copy(pos.clone().multiplyScalar(1.01));
      pulse.lookAt(pos.clone().multiplyScalar(2));
      globeGroup.add(pulse);
    });

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const updateMouse = (e: PointerEvent | MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Was dragging orbit controls
      updateMouse(e);
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const code = hits[0].object.userData.countryCode as string;
        const found = countriesRef.current.find((c) => c.countryCode === code);
        if (found) onSelectRef.current(found);
      }
    };

    let lastHoverCheck = 0;
    const handlePointerMove = (e: PointerEvent) => {
      const now = Date.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;
      updateMouse(e);
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredCode(hits[0].object.userData.countryCode as string);
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredCode(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 640;
      const nh = container.clientHeight || 420;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.autoRotate = autoRotateRef.current;
      ring1.rotation.z += 0.002;
      ring2.rotation.y -= 0.0015;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      controls.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      markerGeo.dispose();
      pulseGeo.dispose();
      markerMaterials.forEach((m) => m.dispose());
      earthTex.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [countries, selectedCountry?.countryCode, isDark]);

  const hoveredCountry = countries.find((c) => c.countryCode === hoveredCode) || null;
  const activeCountry = selectedCountry || countries[0] || null;
  const idrPerUsd = fx.rates.IDR || 15850;
  const activeCurRate = activeCountry ? fx.rates[activeCountry.currencyCode] || 1 : 1;
  const oneUnitToIdr = activeCountry
    ? activeCountry.currencyCode === 'IDR'
      ? 1
      : idrPerUsd / activeCurRate
    : 1;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#050C1B] overflow-hidden relative shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-800/80 bg-[#08132B]/90">
          <div className="flex items-center gap-2 text-xs text-white font-semibold">
            <Globe2 className="w-4 h-4 text-emerald-400" />
            <span>
              {lang === 'id'
                ? 'Peta Keuangan Dunia 3D (Klik Pin Negara)'
                : '3D Global Financial Map (Click Country Pins)'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-emerald-500 cursor-pointer"
            >
              {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {autoRotate ? (lang === 'id' ? 'Jeda Putar' : 'Pause') : lang === 'id' ? 'Putar' : 'Rotate'}
            </button>
            <button
              type="button"
              onClick={() => controlsRef.current?.reset()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-blue-500 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
        </div>

        <div ref={containerRef} className="w-full h-[380px] sm:h-[430px]" />

        {hoveredCountry && (
          <div className="absolute bottom-4 left-4 rounded-xl border border-emerald-500/60 bg-slate-950/90 px-3.5 py-2 text-xs text-white shadow-lg pointer-events-none">
            <div className="font-bold">
              {hoveredCountry.flagEmoji} {hoveredCountry.countryName} ({hoveredCountry.currencyCode})
            </div>
            <div className="text-[11px] text-emerald-300">{hoveredCountry.centralBankName}</div>
          </div>
        )}

        {/* Quick Country Switcher Strip under Globe for mobile/keyboard accessibility */}
        <div className="p-3 border-t border-slate-800/80 bg-[#08132B] flex flex-wrap gap-1.5">
          {countries.map((c) => {
            const active = activeCountry?.countryCode === c.countryCode;
            return (
              <button
                key={c.countryCode}
                type="button"
                onClick={() => onSelectCountry(c)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-blue-500'
                }`}
              >
                {c.flagEmoji} {c.countryCode}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Country Financial Detail Card */}
      <div
        className={`lg:col-span-5 rounded-2xl border p-5 space-y-4 ${
          isDark
            ? 'border-slate-800 bg-[#0B1A33] text-slate-100'
            : 'border-slate-200 bg-white text-slate-900 shadow-sm'
        }`}
      >
        {activeCountry ? (
          <>
            <div className="flex items-start justify-between gap-3 border-b border-slate-700/30 pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-emerald-500">
                  {activeCountry.regionGroup} · {activeCountry.countryCode}
                </p>
                <h3 className="text-xl font-extrabold font-display mt-0.5">
                  {activeCountry.flagEmoji} {activeCountry.countryName}
                </h3>
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className="text-xs font-bold text-blue-500">
                  1 {activeCountry.currencyCode} ({activeCountry.currencySymbol})
                </p>
                <p className="text-sm font-extrabold">
                  ≈ Rp {Math.round(oneUnitToIdr).toLocaleString('id-ID')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className={`rounded-xl p-3 border ${isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'}`}>
                <p className="text-[11px] opacity-70">{lang === 'id' ? 'Bank Sentral' : 'Central Bank'}</p>
                <p className="font-bold mt-0.5">{activeCountry.centralBankName}</p>
                {activeCountry.centralBankUrl && (
                  <a
                    href={activeCountry.centralBankUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-blue-500 hover:underline mt-1"
                  >
                    Portal Resmi <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className={`rounded-xl p-3 border ${isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'}`}>
                <p className="text-[11px] opacity-70">{lang === 'id' ? 'Bursa Saham & Indeks' : 'Stock Exchange & Index'}</p>
                <p className="font-bold mt-0.5">{activeCountry.stockExchange}</p>
                <p className="text-[11px] text-emerald-500 font-semibold mt-0.5">{activeCountry.marketIndex}</p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <p className="font-bold text-blue-500">{lang === 'id' ? 'Sistem Perbankan & Pembayaran' : 'Banking & Payment Rails'}</p>
                <p className="opacity-85 mt-0.5 leading-relaxed">{activeCountry.bankingSystem}</p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {(activeCountry.paymentSystemsJson || []).map((sys) => (
                    <span
                      key={sys}
                      className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                        isDark
                          ? 'border-emerald-700/50 bg-emerald-950/40 text-emerald-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      {sys}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-bold text-blue-500">{lang === 'id' ? 'Informasi Ekonomi & Pusat Dagang' : 'Economy & Trade Hub'}</p>
                <p className="opacity-85 mt-0.5 leading-relaxed">{activeCountry.economicOverview}</p>
                <p className="opacity-75 mt-1">{activeCountry.tradeHubSummary}</p>
              </div>

              <div>
                <p className="font-bold text-blue-500">{lang === 'id' ? 'Regulasi & Pajak' : 'Regulation & Tax'}</p>
                <p className="opacity-85 mt-0.5 leading-relaxed">{activeCountry.regulationsSummary}</p>
                <p className="opacity-75 mt-1">{activeCountry.taxSummary}</p>
              </div>
            </div>
          </>
        ) : (
          <p className="text-xs opacity-70">Pilih negara pada globe 3D.</p>
        )}
      </div>
    </div>
  );
};
