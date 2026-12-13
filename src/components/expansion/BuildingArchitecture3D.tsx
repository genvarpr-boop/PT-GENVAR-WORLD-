import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Grid, Pause, Play, Sun } from 'lucide-react';

export type BuildingModelType = 'skyscraper' | 'villa' | 'bridge' | 'stadium' | 'hotel';

export const BuildingArchitecture3D: React.FC<{
  modelType: BuildingModelType;
  title: string;
}> = ({ modelType, title }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [sunAngle, setSunAngle] = useState(55);

  const wireRef = useRef(wireframe);
  wireRef.current = wireframe;
  const rotRef = useRef(autoRotate);
  rotRef.current = autoRotate;
  const sunRef = useRef(sunAngle);
  sunRef.current = sunAngle;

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
    const height = container.clientHeight || 360;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = !isSoftwareGl;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071224');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    camera.position.set(8.5, 6.2, 9.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(0, 1.5, 0);

    const ambient = new THREE.AmbientLight(0x93c5fd, 0.55);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 2.2);
    dirLight.castShadow = !isSoftwareGl;
    scene.add(dirLight);

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];

    const mkMat = (opts: THREE.MeshStandardMaterialParameters) => {
      const m = new THREE.MeshStandardMaterial(opts);
      mats.push(m);
      return m;
    };

    const addBox = (
      parent: THREE.Group,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      geos.push(g);
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // Ground site pad + grid
    const gridHelper = new THREE.GridHelper(14, 14, 0x2563eb, 0x1e293b);
    scene.add(gridHelper);
    const baseGeo = new THREE.CylinderGeometry(5.8, 6.0, 0.25, 36);
    geos.push(baseGeo);
    const baseMat = mkMat({ color: 0x0f172a, roughness: 0.85, metalness: 0.2 });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.13;
    baseMesh.receiveShadow = true;
    scene.add(baseMesh);

    const root = new THREE.Group();
    scene.add(root);

    const glassMat = mkMat({ color: 0x38bdf8, roughness: 0.15, metalness: 0.75, transparent: true, opacity: 0.88 });
    const concreteMat = mkMat({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.15 });
    const steelMat = mkMat({ color: 0x1d4ed8, roughness: 0.3, metalness: 0.8 });
    const emeraldMat = mkMat({ color: 0x059669, roughness: 0.5, metalness: 0.1 });
    const timberMat = mkMat({ color: 0xb45309, roughness: 0.7, metalness: 0.05 });

    if (modelType === 'skyscraper') {
      addBox(root, 4.2, 0.7, 4.2, 0, 0.35, 0, concreteMat);
      addBox(root, 2.5, 4.8, 2.5, 0, 2.75, 0, glassMat);
      addBox(root, 1.8, 2.2, 1.8, 0, 5.9, 0, glassMat);
      for (let i = 1; i <= 6; i++) {
        addBox(root, 2.62, 0.07, 2.62, 0, i * 0.8, 0, steelMat);
      }
      const spireGeo = new THREE.ConeGeometry(0.18, 1.6, 8);
      geos.push(spireGeo);
      const spire = new THREE.Mesh(spireGeo, steelMat);
      spire.position.set(0, 7.8, 0);
      root.add(spire);
    } else if (modelType === 'villa') {
      addBox(root, 6.2, 0.2, 5.2, 0, 0.1, 0, concreteMat);
      // Pool
      addBox(root, 2.4, 0.12, 3.6, 1.7, 0.18, 0.5, glassMat);
      // Ground floor
      addBox(root, 3.2, 1.5, 3.8, -1.2, 0.95, -0.4, concreteMat);
      addBox(root, 2.6, 1.3, 0.2, -1.2, 0.95, 1.45, glassMat);
      // Cantilever second floor + roof
      addBox(root, 4.0, 1.35, 3.2, -0.7, 2.35, -0.4, timberMat);
      addBox(root, 4.8, 0.18, 3.8, -0.7, 3.1, -0.4, steelMat);
      // Landscape garden
      addBox(root, 2.0, 0.15, 1.5, 1.7, 0.2, -1.7, emeraldMat);
    } else if (modelType === 'bridge') {
      // Water plane
      addBox(root, 11, 0.08, 6.4, 0, 0.04, 0, glassMat);
      // Deck
      addBox(root, 10.6, 0.32, 1.6, 0, 1.4, 0, concreteMat);
      // Twin pylons
      addBox(root, 0.35, 4.6, 1.8, -2.5, 2.3, 0, steelMat);
      addBox(root, 0.35, 4.6, 1.8, 2.5, 2.3, 0, steelMat);
      // Diagonal stays
      for (const px of [-2.5, 2.5]) {
        for (const offset of [-1.8, -1.1, 1.1, 1.8]) {
          const curve = new THREE.LineCurve3(
            new THREE.Vector3(px, 4.3, 0.6),
            new THREE.Vector3(px + offset, 1.55, 0.7)
          );
          const tubeGeo = new THREE.TubeGeometry(curve, 4, 0.025, 6, false);
          geos.push(tubeGeo);
          root.add(new THREE.Mesh(tubeGeo, concreteMat));
        }
      }
    } else if (modelType === 'stadium') {
      // Pitch
      addBox(root, 4.2, 0.1, 2.8, 0, 0.1, 0, emeraldMat);
      // Bowl ring
      const bowlGeo = new THREE.TorusGeometry(3.2, 0.75, 14, 36);
      geos.push(bowlGeo);
      const bowl = new THREE.Mesh(bowlGeo, concreteMat);
      bowl.rotation.x = Math.PI / 2;
      bowl.position.y = 0.75;
      root.add(bowl);
      // Roof canopy ring
      const roofGeo = new THREE.TorusGeometry(3.35, 0.25, 12, 36);
      geos.push(roofGeo);
      const roof = new THREE.Mesh(roofGeo, steelMat);
      roof.rotation.x = Math.PI / 2;
      roof.position.y = 1.85;
      root.add(roof);
    } else {
      // Hotel & Resort Tower
      addBox(root, 5.4, 1.1, 4.0, 0, 0.55, 0, concreteMat);
      addBox(root, 3.6, 4.0, 2.4, 0, 3.1, 0, glassMat);
      addBox(root, 4.0, 0.22, 2.8, 0, 2.6, 0, emeraldMat);
      addBox(root, 3.8, 0.3, 2.6, 0, 5.2, 0, steelMat);
    }

    const resizeObs = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(280, entry.contentRect.width);
      const h = Math.max(260, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const rad = (sunRef.current * Math.PI) / 180;
      dirLight.position.set(Math.cos(rad) * 10, 6 + Math.sin(rad) * 6, 8);
      mats.forEach((m) => {
        if ('wireframe' in m) {
          (m as THREE.MeshStandardMaterial).wireframe = wireRef.current;
        }
      });
      if (rotRef.current && !isSoftwareGl) {
        root.rotation.y += 0.004;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      controls.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [modelType]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#071224] overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-white truncate">Preview Arsitektur 3D: {title}</span>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-slate-300">
            <Sun className="w-3.5 h-3.5 text-amber-300" />
            <input
              type="range"
              min={10}
              max={170}
              value={sunAngle}
              onChange={(e) => setSunAngle(Number(e.target.value))}
              className="w-20 accent-blue-500"
            />
          </label>
          <button
            type="button"
            onClick={() => setWireframe((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 cursor-pointer ${
              wireframe
                ? 'border-cyan-400 bg-cyan-950/60 text-cyan-200'
                : 'border-slate-700 bg-slate-900 text-slate-200'
            }`}
          >
            <Grid className="w-3.5 h-3.5" /> Wireframe
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoRotate ? 'Jeda' : 'Putar'}
          </button>
        </div>
      </div>
      <div ref={containerRef} className="w-full h-[320px] sm:h-[380px] cursor-grab active:cursor-grabbing" />
    </div>
  );
};
