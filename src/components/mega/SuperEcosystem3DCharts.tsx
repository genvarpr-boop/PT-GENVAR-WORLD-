import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BarChart3, Box } from 'lucide-react';

export interface ChartDatum {
  label: string;
  value: number;
  color?: string;
}

const DEFAULT_COLORS = [
  '#2563EB',
  '#10B981',
  '#0EA5E9',
  '#F59E0B',
  '#6366F1',
  '#14B8A6',
  '#38BDF8',
  '#EC4899',
];

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Super2DChart: React.FC<{
  items: ChartDatum[];
  title: string;
  unitLabel?: string;
}> = ({ items, title, unitLabel = '' }) => {
  const safeItems = items.slice(0, 10);
  const maxVal = Math.max(1, ...safeItems.map((i) => i.value));

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4 text-emerald-400" />
          {title}
        </h4>
        <span className="text-[11px] font-mono-tabular text-slate-400">
          {safeItems.length} kategori
        </span>
      </div>

      {safeItems.length === 0 ? (
        <p className="text-xs text-slate-400 py-8 text-center">Belum ada data statistik untuk ditampilkan.</p>
      ) : (
        <div className="space-y-2.5">
          {safeItems.map((item, idx) => {
            const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
            const color = item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
            return (
              <div key={`${item.label}-${idx}`} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-200 font-medium truncate pr-2">{item.label}</span>
                  <span className="font-mono-tabular text-slate-300 shrink-0">
                    {item.value.toLocaleString('id-ID')} {unitLabel}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#071224] overflow-hidden border border-slate-800/80">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const Super3DBarChart: React.FC<{
  items: ChartDatum[];
  title: string;
}> = ({ items, title }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [webglFallback, setWebglFallback] = useState(false);

  const safeItems = items.slice(0, 8);
  const signature = safeItems.map((i) => `${i.label}:${i.value}`).join('|');

  useEffect(() => {
    const container = mountRef.current;
    if (!container || safeItems.length === 0) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 290;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071224');
    scene.fog = new THREE.Fog('#071224', 18, 42);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 6.2, 12.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 0.65;
    controls.target.set(0, 1.8, 0);
    controls.minDistance = 6;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;

    const hemi = new THREE.HemisphereLight('#93C5FD', '#0F172A', 0.85);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.45);
    keyLight.position.set(8, 14, 9);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.camera.left = -9;
      keyLight.shadow.camera.right = 9;
      keyLight.shadow.camera.top = 9;
      keyLight.shadow.camera.bottom = -9;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const disposables: Array<{ dispose: () => void }> = [];

    // Ground Pedestal & Grid
    const baseGeo = new THREE.CylinderGeometry(7.2, 7.6, 0.25, 48);
    const baseMat = new THREE.MeshStandardMaterial({
      color: '#0B1A33',
      roughness: 0.55,
      metalness: 0.4,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.125;
    baseMesh.receiveShadow = true;
    scene.add(baseMesh);
    disposables.push(baseGeo, baseMat);

    const grid = new THREE.GridHelper(12, 12, '#2563EB', '#1E293B');
    grid.position.y = 0.02;
    scene.add(grid);

    const maxVal = Math.max(1, ...safeItems.map((i) => i.value));
    const spacing = Math.min(1.55, 10.5 / Math.max(1, safeItems.length));
    const startX = -((safeItems.length - 1) * spacing) / 2;

    const barGroups: THREE.Group[] = [];
    safeItems.forEach((item, idx) => {
      const h = Math.max(0.45, (item.value / maxVal) * 4.4);
      const colorHex = item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];

      const group = new THREE.Group();
      // Plinth foot
      const plinthGeo = new THREE.BoxGeometry(0.96, 0.16, 0.96);
      const plinthMat = new THREE.MeshStandardMaterial({
        color: '#1E293B',
        roughness: 0.7,
        metalness: 0.25,
      });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = 0.08;
      group.add(plinth);

      // Main 3D Column
      const colGeo = new THREE.BoxGeometry(0.76, h, 0.76);
      const colMat = new THREE.MeshPhysicalMaterial({
        color: colorHex,
        roughness: 0.28,
        metalness: 0.45,
        clearcoat: 0.7,
        clearcoatRoughness: 0.2,
      });
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.y = 0.16 + h / 2;
      col.castShadow = !isSoftwareGl;
      col.receiveShadow = true;
      group.add(col);

      // Luminous crown cap
      const capGeo = new THREE.BoxGeometry(0.84, 0.1, 0.84);
      const capMat = new THREE.MeshStandardMaterial({
        color: '#F8FAFC',
        emissive: colorHex,
        emissiveIntensity: selectedIdx === idx ? 0.8 : 0.25,
        roughness: 0.2,
        metalness: 0.75,
      });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.16 + h + 0.05;
      group.add(cap);

      group.position.set(startX + idx * spacing, 0, 0);
      scene.add(group);
      barGroups.push(group);
      disposables.push(plinthGeo, plinthMat, colGeo, colMat, capGeo, capMat);
    });

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const onControlChange = () => requestRender();
    controls.addEventListener('change', onControlChange);

    if (!isSoftwareGl) {
      const tick = () => {
        controls.update();
        renderer.render(scene, camera);
        frameId = requestAnimationFrame(tick);
      };
      frameId = requestAnimationFrame(tick);
    } else {
      requestRender();
    }

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 290;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      controls.removeEventListener('change', onControlChange);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [signature, selectedIdx]);

  const activeItem = safeItems[selectedIdx] || safeItems[0];

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
          <Box className="w-4 h-4 text-blue-400" />
          {title}
        </h4>
        <span className="text-[11px] text-slate-400">Putar & Zoom Grafik 3D</span>
      </div>

      {safeItems.length === 0 ? (
        <div className="h-[260px] flex items-center justify-center text-xs text-slate-400">
          Belum ada data untuk grafik 3D.
        </div>
      ) : webglFallback ? (
        <div className="p-4">
          <Super2DChart items={safeItems} title={title} />
        </div>
      ) : (
        <div ref={mountRef} className="w-full h-[270px] sm:h-[300px]" />
      )}

      {safeItems.length > 0 && (
        <div className="px-4 py-3 bg-[#071224] border-t border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-300">
              Sorotan: <strong className="text-white">{activeItem?.label}</strong>
            </span>
            <span className="font-mono-tabular font-bold text-emerald-400">
              {activeItem?.value.toLocaleString('id-ID')}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {safeItems.map((it, idx) => (
              <button
                key={`${it.label}-${idx}`}
                onClick={() => setSelectedIdx(idx)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                  selectedIdx === idx
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:border-blue-500'
                }`}
              >
                {it.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
