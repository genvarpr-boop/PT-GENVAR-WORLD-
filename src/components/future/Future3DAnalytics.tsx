import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BarChart3, Box, RotateCcw } from 'lucide-react';
import { formatIdr, type FutureOverviewResponse } from './future-types.ts';

export type AnalyticsDatasetKey =
  | 'pillars'
  | 'finance'
  | 'business'
  | 'planner'
  | 'monthly';

interface ChartBarDatum {
  label: string;
  value: number;
  displayValue: string;
  colorHex: string;
  detail: string;
}

interface Future3DAnalyticsProps {
  overview: FutureOverviewResponse | null;
  onQuickJump?: (tab: string) => void;
}

export const Future3DAnalytics: React.FC<Future3DAnalyticsProps> = ({
  overview,
  onQuickJump,
}) => {
  const [dataset, setDataset] = useState<AnalyticsDatasetKey>('pillars');
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [timeFilter, setTimeFilter] = useState<'all' | '6m' | '3m'>('all');
  const [hoveredBar, setHoveredBar] = useState<{
    datum: ChartBarDatum;
    x: number;
    y: number;
  } | null>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);

  const bars = useMemo<ChartBarDatum[]>(() => {
    if (!overview) {
      return [
        { label: 'Hidup', value: 0, displayValue: '0%', colorHex: '#1D4ED8', detail: 'Belum ada data' },
        { label: 'Usaha', value: 0, displayValue: '0%', colorHex: '#2563EB', detail: 'Belum ada data' },
        { label: 'Keuangan', value: 0, displayValue: '0%', colorHex: '#059669', detail: 'Belum ada data' },
        { label: 'Produktivitas', value: 0, displayValue: '0%', colorHex: '#0EA5E9', detail: 'Belum ada data' },
        { label: 'Impian', value: 0, displayValue: '0%', colorHex: '#10B981', detail: 'Belum ada data' },
      ];
    }

    if (dataset === 'pillars') {
      const colors = ['#1D4ED8', '#2563EB', '#059669', '#0EA5E9', '#10B981'];
      return overview.analyticsPillars.map((p, idx) => ({
        label: p.label.replace('Perkembangan ', '').replace('Pencapaian ', '').replace('Target ', ''),
        value: p.value,
        displayValue: `${p.value}%`,
        colorHex: colors[idx % colors.length],
        detail: `${p.count} catatan nyata`,
      }));
    }

    if (dataset === 'finance') {
      const m = overview.metrics;
      return [
        { label: 'Pemasukan', value: m.totalIncomeIdr, displayValue: formatIdr(m.totalIncomeIdr), colorHex: '#059669', detail: 'Total pemasukan tercatat' },
        { label: 'Pengeluaran', value: m.totalExpenseIdr, displayValue: formatIdr(m.totalExpenseIdr), colorHex: '#DC2626', detail: 'Total pengeluaran tercatat' },
        { label: 'Tabungan', value: m.totalSavingsIdr, displayValue: formatIdr(m.totalSavingsIdr), colorHex: '#2563EB', detail: 'Akumulasi tabungan' },
        { label: 'Anggaran', value: m.monthlyBudgetIdr, displayValue: formatIdr(m.monthlyBudgetIdr), colorHex: '#0EA5E9', detail: 'Plafon anggaran bulanan' },
        { label: 'Target Kekayaan', value: m.wealthTargetIdr, displayValue: formatIdr(m.wealthTargetIdr), colorHex: '#1D4ED8', detail: `Tercapai ${m.wealthProgressPct}%` },
      ];
    }

    if (dataset === 'business') {
      const m = overview.metrics;
      return [
        { label: 'Modal', value: m.businessCapitalIdr, displayValue: formatIdr(m.businessCapitalIdr), colorHex: '#1D4ED8', detail: `${m.businessCount} proyek usaha` },
        { label: 'Omzet', value: m.businessRevenueIdr, displayValue: formatIdr(m.businessRevenueIdr), colorHex: '#059669', detail: 'Total pendapatan usaha' },
        { label: 'Biaya', value: m.businessExpenseIdr, displayValue: formatIdr(m.businessExpenseIdr), colorHex: '#D97706', detail: 'Total biaya operasional' },
        { label: 'Laba Bersih', value: Math.max(0, m.businessNetProfitIdr), displayValue: formatIdr(m.businessNetProfitIdr), colorHex: '#10B981', detail: m.businessNetProfitIdr >= 0 ? 'Surplus usaha' : 'Defisit usaha' },
        { label: 'Target Jual', value: m.businessSalesTargetIdr, displayValue: formatIdr(m.businessSalesTargetIdr), colorHex: '#2563EB', detail: `Realisasi ${m.businessTargetPct}%` },
      ];
    }

    if (dataset === 'planner') {
      const palette = ['#1D4ED8', '#2563EB', '#059669', '#0EA5E9', '#10B981', '#0284C7', '#14B8A6', '#3B82F6'];
      return overview.categoryCounts.map((c, idx) => ({
        label: c.category,
        value: c.pct,
        displayValue: `${c.pct}%`,
        colorHex: palette[idx % palette.length],
        detail: `${c.completed}/${c.total} target selesai`,
      }));
    }

    const sliceLimit = timeFilter === '3m' ? -3 : timeFilter === '6m' ? -6 : -12;
    const rows = overview.monthlySeries.slice(sliceLimit);
    if (rows.length === 0) {
      return [
        { label: 'Belum Ada Bulan', value: 0, displayValue: '0', colorHex: '#2563EB', detail: 'Tambahkan catatan keuangan/bisnis bertanggal' },
      ];
    }
    return rows.map((r) => ({
      label: r.month,
      value: r.incomeIdr + r.bizRevenueIdr,
      displayValue: formatIdr(r.incomeIdr + r.bizRevenueIdr),
      colorHex: '#059669',
      detail: `Tugas selesai: ${r.tasksDone} · Pengeluaran: ${formatIdr(r.expenseIdr)}`,
    }));
  }, [overview, dataset, timeFilter]);

  const hasAnyPositiveData = useMemo(() => bars.some((b) => b.value > 0), [bars]);

  useEffect(() => {
    if (viewMode !== '3d') return;
    const container = stageRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFallback(true);
      return;
    }

    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(rendererStr);

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 340;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071224');

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    const resetCamera = () => {
      camera.position.set(0, 4.6, Math.max(8.5, bars.length * 1.35));
      camera.lookAt(0, 1.4, 0);
    };
    resetCamera();
    resetCamRef.current = resetCamera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.5;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.target.set(0, 1.3, 0);

    // Subtle platform grid & architectural pedestal
    const grid = new THREE.GridHelper(Math.max(10, bars.length * 2), 16, 0x1d4ed8, 0x1e293b);
    grid.position.y = 0;
    scene.add(grid);

    const floorGeo = new THREE.PlaneGeometry(Math.max(10, bars.length * 2), 6.5);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b1a33,
      roughness: 0.72,
      metalness: 0.25,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.01;
    scene.add(floor);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
    keyLight.position.set(5, 9, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(-6, 5, -4);
    scene.add(rimLight);

    const maxVal = Math.max(1, ...bars.map((b) => b.value));
    const spacing = bars.length > 6 ? 1.28 : 1.75;
    const totalSpan = (bars.length - 1) * spacing;

    const interactiveMeshes: Array<{
      mesh: THREE.Mesh;
      targetHeight: number;
      datum: ChartBarDatum;
      baseMesh: THREE.Mesh;
    }> = [];

    bars.forEach((datum, idx) => {
      const x = idx * spacing - totalSpan / 2;
      const ratio = datum.value > 0 ? Math.max(0.08, datum.value / maxVal) : 0.03;
      const targetHeight = ratio * 3.6;

      // Pedestal ring
      const baseMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.5, 0.08, 24),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 })
      );
      baseMesh.position.set(x, 0.04, 0);
      scene.add(baseMesh);

      // 3D metric pillar (normalized height = 1 so we scale Y cleanly from ground)
      const pillarGeo = new THREE.BoxGeometry(0.68, 1, 0.68);
      pillarGeo.translate(0, 0.5, 0);
      const pillarMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(datum.colorHex),
        roughness: 0.26,
        metalness: 0.32,
        emissive: new THREE.Color(datum.colorHex),
        emissiveIntensity: datum.value > 0 ? 0.16 : 0.04,
      });
      const mesh = new THREE.Mesh(pillarGeo, pillarMat);
      mesh.position.set(x, 0.08, 0);
      mesh.scale.y = 0.05;
      mesh.userData = { datum };
      scene.add(mesh);

      interactiveMeshes.push({ mesh, targetHeight, datum, baseMesh });
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-99, -99);

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes.map((i) => i.mesh));
      if (hits.length > 0) {
        const hitMesh = hits[0].object as THREE.Mesh;
        const datum = hitMesh.userData.datum as ChartBarDatum;
        renderer.domElement.style.cursor = 'pointer';
        setHoveredBar({
          datum,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredBar(null);
      }
    };

    const onPointerLeave = () => {
      setHoveredBar(null);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      for (const item of interactiveMeshes) {
        item.mesh.scale.y += (item.targetHeight - item.mesh.scale.y) * 0.12;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      pmrem.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      renderer.dispose();
    };
  }, [bars, viewMode]);

  const maxBarValue = Math.max(1, ...bars.map((b) => b.value));

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Box className="w-4 h-4 text-blue-400" />
            GENVAR 3D & 2D Analytics (Data Nyata Pengguna)
          </h3>
          <p className="text-xs text-slate-400">
            Putar 360°, perbesar, atau arahkan kursor pada batang grafik untuk melihat rincian angka asli Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dataset}
            onChange={(e) => setDataset(e.target.value as AnalyticsDatasetKey)}
            className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white"
            aria-label="Pilih sumber grafik"
          >
            <option value="pillars">5 Pilar Masa Depan (%)</option>
            <option value="finance">Keuangan Nyata (IDR)</option>
            <option value="business">Performa Bisnis (IDR)</option>
            <option value="planner">8 Kategori Perencana Sukses (%)</option>
            <option value="monthly">Perbandingan Bulanan</option>
          </select>

          {dataset === 'monthly' && (
            <select
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value as 'all' | '6m' | '3m')}
              className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="all">Semua Bulan</option>
              <option value="6m">6 Bulan Terakhir</option>
              <option value="3m">3 Bulan Terakhir</option>
            </select>
          )}

          <div className="inline-flex rounded-lg border border-slate-700 bg-[#071224] p-0.5">
            <button
              onClick={() => setViewMode('3d')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                viewMode === '3d' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              3D Stage
            </button>
            <button
              onClick={() => setViewMode('2d')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer inline-flex items-center gap-1 ${
                viewMode === '2d' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              2D
            </button>
          </div>

          {viewMode === '3d' && !webglFallback && (
            <button
              onClick={() => resetCamRef.current?.()}
              className="p-1.5 rounded-lg border border-slate-700 bg-[#071224] text-slate-300 hover:text-white cursor-pointer"
              title="Reset sudut kamera 3D"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Empty Real-Data Notice */}
      {!hasAnyPositiveData && (
        <div className="px-4 py-2.5 bg-[#071224] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-300">
            Grafik menampilkan <strong>0</strong> karena Anda belum mencatat data pada kategori ini (kami tidak pernah menampilkan angka keberhasilan palsu).
          </span>
          {onQuickJump && (
            <button
              onClick={() => onQuickJump(dataset === 'finance' ? 'finance' : dataset === 'business' ? 'business' : 'dreams')}
              className="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
            >
              Mulai Catat Data Nyata →
            </button>
          )}
        </div>
      )}

      {/* Canvas or 2D View */}
      {viewMode === '3d' && !webglFallback ? (
        <div className="relative h-[320px] sm:h-[360px] bg-[#071224]">
          <div ref={stageRef} className="w-full h-full" />
          {hoveredBar && (
            <div
              className="pointer-events-none absolute z-20 rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 shadow-xl text-xs min-w-[160px]"
              style={{
                left: Math.min(hoveredBar.x + 12, 340),
                top: Math.max(8, hoveredBar.y - 54),
              }}
            >
              <p className="font-bold text-white">{hoveredBar.datum.label}</p>
              <p className="font-mono tabular-nums text-emerald-400 font-bold text-sm">
                {hoveredBar.datum.displayValue}
              </p>
              <p className="text-[11px] text-slate-400">{hoveredBar.datum.detail}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="p-5 bg-[#071224] space-y-3">
          {bars.map((bar) => {
            const widthPct = Math.min(100, Math.round((bar.value / maxBarValue) * 100));
            return (
              <div key={bar.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">
                    {bar.label}{' '}
                    <span className="text-slate-400 font-normal">· {bar.detail}</span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-emerald-400">
                    {bar.displayValue}
                  </span>
                </div>
                <div className="h-3 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(bar.value > 0 ? 4 : 0, widthPct)}%`,
                      backgroundColor: bar.colorHex,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tabular Legend Footer */}
      <div className="px-4 py-3 border-t border-slate-800 bg-[#071224] grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        {bars.slice(0, 5).map((bar) => (
          <div key={bar.label} className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: bar.colorHex }}
              />
              <span className="truncate">{bar.label}</span>
            </div>
            <p className="font-mono tabular-nums text-xs font-bold text-white mt-0.5 truncate">
              {bar.displayValue}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
