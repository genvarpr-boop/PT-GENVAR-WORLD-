import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Calculator,
  Calendar as CalendarIcon,
  Clock,
  Maximize2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
} from 'lucide-react';
import type { MegaModuleConfigItem, MegaModuleRecordItem, ModuleId } from '../types/ecosystem.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { formatIdr, megaApiFetch } from '../components/mega/mega-types.ts';

interface WidgetItem {
  id: string;
  title: string;
  kind: 'stats_3d' | 'module_counts' | 'clock_calendar' | 'activities' | 'quick_calc' | 'notifications';
  size: 'sm' | 'md' | 'lg';
  order: number;
  visible: boolean;
}

interface DashboardStats {
  totalModules: number;
  totalRegisteredUsers: number;
  totalEcosystemRecords: number;
  userCloudFilesCount: number;
  userCloudUsedBytes: number;
  unreadNotifications: number;
  userFutureDreamsCount: number;
  moduleCounts: Array<{
    slug: string;
    name: string;
    categoryGroup: string;
    primaryColor: string;
    accentColor: string;
    count: number;
    isEnabled: boolean;
  }>;
  recentActivities: Array<{
    id: number;
    userEmail: string;
    action: string;
    module: string;
    details: string;
    createdAt: string;
  }>;
  upcomingEvents: Array<{
    id: number;
    title: string;
    eventCategory: string;
    eventDate: string;
    eventTime: string;
    timezone: string;
  }>;
}

export const MegaDashboard3D: React.FC<{
  onNavigate: (mod: ModuleId) => void;
}> = ({ onNavigate }) => {
  const { firebaseUser } = useAuth();
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [widgets, setWidgets] = useState<WidgetItem[]>([]);
  const [now, setNow] = useState(new Date());
  const [timezone, setTimezone] = useState('Asia/Jakarta');

  // Universal Search
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<{
    modules: MegaModuleConfigItem[];
    records: MegaModuleRecordItem[];
  } | null>(null);

  // Universal Calculator Suite
  const [calcTab, setCalcTab] = useState<'math' | 'finance' | 'business' | 'agri' | 'property' | 'travel'>('math');
  const [mathA, setMathA] = useState(125);
  const [mathB, setMathB] = useState(40);
  const [mathOp, setMathOp] = useState<'+' | '-' | '*' | '/'>('+');
  const [bizCost, setBizCost] = useState(2500000);
  const [bizRev, setBizRev] = useState(4250000);
  const [propTotal, setPropTotal] = useState(650000000);
  const [propMonths, setPropMonths] = useState(120);
  const [travelDays, setTravelDays] = useState(4);
  const [travelDaily, setTravelDaily] = useState(850000);

  // Calendar View & Create Event
  const [calMode, setCalMode] = useState<'month' | 'week' | 'day'>('month');
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(new Date().toISOString().slice(0, 10));
  const [evTime, setEvTime] = useState('09:00');
  const [calMsg, setCalMsg] = useState('');

  const [widgetNotice, setWidgetNotice] = useState('');

  const loadDashboard = async () => {
    try {
      const data = await megaApiFetch<{ stats: DashboardStats; widgets: WidgetItem[] }>(
        '/api/mega/dashboard'
      );
      setStats(data.stats);
      setWidgets([...(data.widgets || [])].sort((a, b) => a.order - b.order));
    } catch {
      // Handled safely
    }
  };

  useEffect(() => {
    loadDashboard();
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [firebaseUser]);

  // Real-DB Three.js 3D Ecosystem Visualization
  useEffect(() => {
    const container = stageRef.current;
    if (!container || !stats?.moduleCounts?.length) return;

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

    const w = container.clientWidth || 680;
    const h = 300;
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

    const camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 100);
    camera.position.set(0, 8.5, 16);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 0.65;

    scene.add(new THREE.HemisphereLight('#93C5FD', '#0F172A', 1.0));
    const dir = new THREE.DirectionalLight('#FFFFFF', 1.3);
    dir.position.set(10, 16, 10);
    scene.add(dir);

    const grid = new THREE.GridHelper(28, 20, '#1D4ED8', '#1E293B');
    scene.add(grid);

    const disposables: Array<{ dispose: () => void }> = [];
    const bars = stats.moduleCounts.slice(0, 20);
    const maxCount = Math.max(1, ...bars.map((b) => b.count));

    bars.forEach((mod, idx) => {
      const col = idx % 10;
      const row = Math.floor(idx / 10);
      const height = Math.max(0.45, (mod.count / maxCount) * 4.5);
      const geo = new THREE.BoxGeometry(0.9, height, 0.9);
      const mat = new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? mod.primaryColor || '#1D4ED8' : mod.accentColor || '#059669',
        metalness: 0.45,
        roughness: 0.28,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((col - 4.5) * 1.9, height / 2, (row - 0.5) * 3.2);
      scene.add(mesh);
      disposables.push(geo, mat);
    });

    let rafId = 0;
    const renderLoop = () => {
      rafId = requestAnimationFrame(renderLoop);
      controls.update();
      renderer.render(scene, camera);
    };
    renderLoop();

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 680;
      camera.aspect = nw / h;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [stats?.moduleCounts]);

  const runUniversalSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQ.trim()) {
      setSearchResults(null);
      return;
    }
    try {
      const res = await megaApiFetch<{ modules: MegaModuleConfigItem[]; records: MegaModuleRecordItem[] }>(
        `/api/mega/search?q=${encodeURIComponent(searchQ.trim())}`
      );
      setSearchResults(res);
    } catch {
      // Ignore
    }
  };

  const moveWidget = (id: string, dir: -1 | 1) => {
    setWidgets((prev) => {
      const idx = prev.findIndex((w) => w.id === id);
      if (idx < 0) return prev;
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy.map((item, i) => ({ ...item, order: i + 1 }));
    });
  };

  const cycleWidgetSize = (id: string) => {
    setWidgets((prev) =>
      prev.map((w) =>
        w.id === id
          ? { ...w, size: w.size === 'sm' ? 'md' : w.size === 'md' ? 'lg' : 'sm' }
          : w
      )
    );
  };

  const saveWidgets = async () => {
    if (!firebaseUser) {
      setWidgetNotice('Masuk dengan Google untuk menyimpan tata letak widget ke akun Anda.');
      return;
    }
    try {
      await megaApiFetch('/api/mega/widgets', {
        method: 'PUT',
        body: JSON.stringify({ widgets }),
      });
      setWidgetNotice('Susunan & ukuran widget berhasil disimpan.');
    } catch (err) {
      setWidgetNotice(err instanceof Error ? err.message : 'Gagal menyimpan widget.');
    }
  };

  const addCalendarEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !evTitle.trim()) return;
    try {
      await megaApiFetch('/api/mega/calendar', {
        method: 'POST',
        body: JSON.stringify({ title: evTitle.trim(), eventDate: evDate, eventTime: evTime, timezone }),
      });
      setEvTitle('');
      setCalMsg('Jadwal & pengingat berhasil ditambahkan ke kalender.');
      loadDashboard();
    } catch (err) {
      setCalMsg(err instanceof Error ? err.message : 'Gagal menambah jadwal.');
    }
  };

  const mathResult =
    mathOp === '+' ? mathA + mathB : mathOp === '-' ? mathA - mathB : mathOp === '*' ? mathA * mathB : mathB !== 0 ? mathA / mathB : 0;

  return (
    <div className="space-y-6">
      {/* Header + Universal Search */}
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#071224] via-[#0B1A33] to-blue-950/60 p-6 shadow-2xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
              PT GENVAR WORLD — MEGA DIGITAL ECOSYSTEM
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white">
              Dashboard 3D Interaktif & Pusat Kendali
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Statistik seluruh 20+ modul langsung dari Cloud SQL PostgreSQL, pencarian universal, kalender terpadu, dan kalkulator serbaguna.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={saveWidgets}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Simpan Tata Widget
            </button>
            <button
              onClick={loadDashboard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#071224] px-3.5 py-2 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Segarkan
            </button>
          </div>
        </div>

        {/* Universal Search */}
        <form onSubmit={runUniversalSearch} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-blue-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Pencarian universal di seluruh 20 modul (kursus, dokter, hotel, produk, properti, AI, event...)"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-10 pr-4 py-2.5 text-xs text-white"
            />
          </div>
          <button type="submit" className="rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer">
            Cari Global
          </button>
        </form>

        {widgetNotice && <p className="text-xs text-emerald-300">{widgetNotice}</p>}

        {searchResults && (
          <div className="rounded-xl border border-blue-800 bg-[#071224] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-blue-300">
                Hasil Pencarian Universal: {searchResults.modules.length} modul, {searchResults.records.length} data
              </p>
              <button onClick={() => setSearchResults(null)} className="text-xs text-slate-400 hover:text-white cursor-pointer">
                Tutup
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {searchResults.modules.map((m) => (
                <button
                  key={m.slug}
                  onClick={() => onNavigate(m.slug as ModuleId)}
                  className="rounded-lg bg-blue-600/20 border border-blue-500/50 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600 cursor-pointer"
                >
                  Buka {m.name}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {searchResults.records.map((r) => (
                <button
                  key={r.id}
                  onClick={() => onNavigate(r.moduleSlug as ModuleId)}
                  className="text-left rounded-xl border border-slate-800 bg-[#0B1A33] p-3 hover:border-emerald-500 cursor-pointer"
                >
                  <p className="text-[10px] font-bold uppercase text-emerald-400">{r.moduleSlug}</p>
                  <p className="text-xs font-bold text-white truncate">{r.title}</p>
                  <p className="text-[11px] text-slate-400 truncate">{r.subtitle || r.category}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Real DB Headline KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
            <p className="text-[11px] text-slate-400">Modul Aktif</p>
            <p className="text-xl font-extrabold font-mono-tabular text-white">{stats?.totalModules ?? 0}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
            <p className="text-[11px] text-slate-400">Total Data Ekosistem</p>
            <p className="text-xl font-extrabold font-mono-tabular text-emerald-400">{stats?.totalEcosystemRecords ?? 0}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
            <p className="text-[11px] text-slate-400">Pengguna Terdaftar</p>
            <p className="text-xl font-extrabold font-mono-tabular text-blue-400">{stats?.totalRegisteredUsers ?? 0}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
            <p className="text-[11px] text-slate-400">Notifikasi Belum Dibaca</p>
            <p className="text-xl font-extrabold font-mono-tabular text-white">{stats?.unreadNotifications ?? 0}</p>
          </div>
        </div>
      </section>

      {/* Movable & Resizable Widgets Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {widgets.filter((w) => w.visible).map((w) => {
          const spanClass =
            w.size === 'lg' ? 'lg:col-span-12' : w.size === 'md' ? 'lg:col-span-6' : 'lg:col-span-4';
          return (
            <div
              key={w.id}
              className={`${spanClass} rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-400" />
                  {w.title}
                </h3>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => moveWidget(w.id, -1)}
                    className="p-1 rounded border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                    title="Geser Naik"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => moveWidget(w.id, 1)}
                    className="p-1 rounded border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                    title="Geser Turun"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => cycleWidgetSize(w.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-700 text-[10px] font-mono-tabular text-blue-300 hover:text-white cursor-pointer"
                    title="Ubah Ukuran Widget (S / M / L)"
                  >
                    <Maximize2 className="w-3 h-3" /> {w.size.toUpperCase()}
                  </button>
                </div>
              </div>

              {/* Widget Content by Kind */}
              {w.kind === 'stats_3d' && (
                <div className="space-y-2">
                  <p className="text-[11px] text-slate-400">
                    Tinggi setiap balok 3D mencerminkan jumlah catatan nyata di tabel PostgreSQL untuk 20 modul utama. Tarik untuk memutar kamera 3D.
                  </p>
                  <div ref={stageRef} className="w-full h-[300px] rounded-xl overflow-hidden border border-slate-800 bg-[#071224]" />
                </div>
              )}

              {w.kind === 'clock_calendar' && (
                <div className="space-y-3">
                  <div className="rounded-xl bg-[#071224] border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-2xl font-extrabold font-mono-tabular text-white flex items-center gap-2">
                        <Clock className="w-5 h-5 text-emerald-400" />
                        {now.toLocaleTimeString('id-ID', { timeZone: timezone })}
                      </p>
                      <p className="text-xs text-blue-300 mt-0.5">
                        {now.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: timezone })}
                      </p>
                    </div>
                    <select
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                      <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                      <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
                      <option value="UTC">UTC Global</option>
                    </select>
                  </div>

                  {/* Integrated Calendar Views */}
                  <div className="flex items-center justify-between">
                    <div className="flex gap-1.5">
                      {(['month', 'week', 'day'] as const).map((m) => (
                        <button
                          key={m}
                          onClick={() => setCalMode(m)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            calMode === m ? 'bg-blue-600 text-white' : 'bg-[#071224] text-slate-400'
                          }`}
                        >
                          {m === 'month' ? 'Bulanan' : m === 'week' ? 'Mingguan' : 'Harian'}
                        </button>
                      ))}
                    </div>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <CalendarIcon className="w-3.5 h-3.5" /> {stats?.upcomingEvents?.length || 0} Agenda
                    </span>
                  </div>

                  <form onSubmit={addCalendarEvent} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={evTitle}
                      onChange={(e) => setEvTitle(e.target.value)}
                      placeholder="Agenda / Pengingat..."
                      className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="date"
                      value={evDate}
                      onChange={(e) => setEvDate(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={!firebaseUser}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Jadwal
                    </button>
                  </form>
                  {calMsg && <p className="text-[11px] text-emerald-300">{calMsg}</p>}
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {(stats?.upcomingEvents || []).map((ev) => (
                      <div key={ev.id} className="rounded-lg bg-[#071224] border border-slate-800 px-3 py-1.5 text-xs flex justify-between">
                        <span className="text-white font-semibold">{ev.title}</span>
                        <span className="font-mono-tabular text-blue-300">{ev.eventDate} · {ev.eventTime}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {w.kind === 'module_counts' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto">
                  {(stats?.moduleCounts || []).map((mc) => (
                    <button
                      key={mc.slug}
                      onClick={() => onNavigate(mc.slug as ModuleId)}
                      className="text-left rounded-xl border border-slate-800 bg-[#071224] p-2.5 hover:border-blue-500 cursor-pointer"
                    >
                      <p className="text-[11px] font-bold text-white truncate">{mc.name}</p>
                      <p className="text-xs font-mono-tabular text-emerald-400">{mc.count} item</p>
                    </button>
                  ))}
                </div>
              )}

              {w.kind === 'quick_calc' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'math', label: 'Matematika' },
                      { id: 'finance', label: 'Bunga Tabungan' },
                      { id: 'business', label: 'Laba Bisnis' },
                      { id: 'agri', label: 'Pupuk Tani' },
                      { id: 'property', label: 'Cicilan KPR' },
                      { id: 'travel', label: 'Biaya Travel' },
                    ].map((ct) => (
                      <button
                        key={ct.id}
                        onClick={() => setCalcTab(ct.id as typeof calcTab)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          calcTab === ct.id ? 'bg-blue-600 text-white' : 'bg-[#071224] text-slate-400'
                        }`}
                      >
                        {ct.label}
                      </button>
                    ))}
                  </div>

                  {calcTab === 'math' && (
                    <div className="grid grid-cols-4 gap-2 items-center">
                      <input type="number" value={mathA} onChange={(e) => setMathA(Number(e.target.value) || 0)} className="rounded-lg bg-[#071224] border border-slate-700 px-2.5 py-1.5 text-xs text-white font-mono-tabular" />
                      <select value={mathOp} onChange={(e) => setMathOp(e.target.value as typeof mathOp)} className="rounded-lg bg-[#071224] border border-slate-700 px-2 py-1.5 text-xs text-white">
                        <option value="+">+</option>
                        <option value="-">-</option>
                        <option value="*">×</option>
                        <option value="/">÷</option>
                      </select>
                      <input type="number" value={mathB} onChange={(e) => setMathB(Number(e.target.value) || 0)} className="rounded-lg bg-[#071224] border border-slate-700 px-2.5 py-1.5 text-xs text-white font-mono-tabular" />
                      <div className="rounded-lg bg-emerald-950/50 border border-emerald-700 px-3 py-1.5 text-xs font-bold font-mono-tabular text-white">
                        = {Number(mathResult.toFixed(2))}
                      </div>
                    </div>
                  )}

                  {calcTab === 'business' && (
                    <div className="space-y-2 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <input type="number" value={bizCost} onChange={(e) => setBizCost(Number(e.target.value) || 0)} placeholder="Modal/Biaya" className="rounded-lg bg-[#071224] border border-slate-700 px-2.5 py-1.5 text-white font-mono-tabular" />
                        <input type="number" value={bizRev} onChange={(e) => setBizRev(Number(e.target.value) || 0)} placeholder="Omzet" className="rounded-lg bg-[#071224] border border-slate-700 px-2.5 py-1.5 text-white font-mono-tabular" />
                      </div>
                      <p className="font-mono-tabular text-emerald-400 font-bold">
                        Laba Bersih: {formatIdr(bizRev - bizCost)} ({bizCost > 0 ? Math.round(((bizRev - bizCost) / bizCost) * 100) : 0}% ROI)
                      </p>
                    </div>
                  )}

                  {(calcTab === 'property' || calcTab === 'finance') && (
                    <div className="space-y-2 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <input type="number" value={propTotal} onChange={(e) => setPropTotal(Number(e.target.value) || 0)} className="rounded-lg bg-[#071224] border border-slate-700 px-2.5 py-1.5 text-white font-mono-tabular" />
                        <input type="number" value={propMonths} onChange={(e) => setPropMonths(Math.max(1, Number(e.target.value) || 1))} className="rounded-lg bg-[#071224] border border-slate-700 px-2.5 py-1.5 text-white font-mono-tabular" />
                      </div>
                      <p className="font-mono-tabular text-emerald-400 font-bold">
                        Estimasi per Bulan (0% margin dasar): {formatIdr(propTotal / propMonths)}
                      </p>
                    </div>
                  )}

                  {(calcTab === 'travel' || calcTab === 'agri') && (
                    <div className="space-y-2 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <input type="number" value={travelDays} onChange={(e) => setTravelDays(Number(e.target.value) || 0)} className="rounded-lg bg-[#071224] border border-slate-700 px-2.5 py-1.5 text-white font-mono-tabular" />
                        <input type="number" value={travelDaily} onChange={(e) => setTravelDaily(Number(e.target.value) || 0)} className="rounded-lg bg-[#071224] border border-slate-700 px-2.5 py-1.5 text-white font-mono-tabular" />
                      </div>
                      <p className="font-mono-tabular text-emerald-400 font-bold">
                        Total Estimasi: {formatIdr(travelDays * travelDaily)}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {w.kind === 'activities' && (
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {(stats?.recentActivities || []).map((act) => (
                    <div key={act.id} className="rounded-lg bg-[#071224] border border-slate-800 px-3 py-2 text-xs flex justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">{act.action} · {act.module}</p>
                        <p className="text-[11px] text-slate-400 truncate">{act.details}</p>
                      </div>
                      <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                        {new Date(act.createdAt).toLocaleTimeString('id-ID')}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {w.kind === 'notifications' && (
                <div className="space-y-3 text-xs">
                  <p className="text-slate-300">
                    Anda memiliki <strong className="text-emerald-400 font-mono-tabular">{stats?.unreadNotifications ?? 0}</strong> notifikasi belum dibaca di pusat ekosistem.
                  </p>
                  <button
                    onClick={() => onNavigate('mega_notifications')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5" /> Buka Pusat Notifikasi
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
