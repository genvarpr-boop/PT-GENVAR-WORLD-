import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Compass,
  Landmark,
  MapPin,
  Moon,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  ModuleId,
  PtgwMasjidItem,
  UltimateEcosystemBootstrapPayload,
} from '../../types/ecosystem.ts';

interface GenvarMasjidPageProps {
  onBackHome: () => void;
  onNavigateEcosystem: (mod: ModuleId) => void;
}

const MASJID_CATEGORIES = [
  'ALL',
  "KA'BAH",
  'MASJIDIL HARAM',
  'MASJID NABAWI',
  'MASJID INDONESIA',
  'MASJID DUNIA',
  'MASJID BERSEJARAH',
  'MAKKAH',
  'MADINAH',
  'SEJARAH ISLAM',
  "AL-QUR'AN EDUCATION",
  'ISLAMIC LEARNING',
  'HAJJ & UMRAH',
];

const CITIES_PRESET = [
  { label: 'Jakarta, Indonesia', lat: -6.2088, lng: 106.8456, method: 20 },
  { label: 'Bandung, Indonesia', lat: -6.9175, lng: 107.6191, method: 20 },
  { label: 'Makkah, Arab Saudi', lat: 21.4225, lng: 39.8262, method: 4 },
  { label: 'Madinah, Arab Saudi', lat: 24.4672, lng: 39.6111, method: 4 },
];

export const GenvarMasjidPage: React.FC<GenvarMasjidPageProps> = ({
  onBackHome,
  onNavigateEcosystem,
}) => {
  const { dbUser, signInWithGoogle } = useAuth();
  const [tab, setTab] = useState<'explorer3d' | 'directory' | 'prayer' | 'hajj' | 'upload'>('explorer3d');
  const [tourPreset, setTourPreset] = useState<'kabah' | 'haram' | 'nabawi'>('kabah');
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [masjids, setMasjids] = useState<PtgwMasjidItem[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  // Real AlAdhan Prayer Times & Hijri Date (reusing /api/muslim/*!)
  const [cityIdx, setCityIdx] = useState(0);
  const [prayerTimings, setPrayerTimings] = useState<Record<string, string> | null>(null);
  const [hijriLabel, setHijriLabel] = useState<string>('');
  const [prayerLoading, setPrayerLoading] = useState(false);

  // Community Documentation Upload
  const [docForm, setDocForm] = useState({
    categorySlug: 'MASJID INDONESIA',
    name: '',
    city: '',
    country: 'Indonesia',
    builtYear: '',
    architecturalStyle: '',
    summary: '',
    imageUrl: '',
  });

  const threeMountRef = useRef<HTMLDivElement | null>(null);

  const loadMasjids = async () => {
    try {
      const res = await megaApiFetch<UltimateEcosystemBootstrapPayload>(
        '/api/ultimate-ecosystem/bootstrap'
      );
      setMasjids(res.masjidDirectory || []);
    } catch {
      // Graceful fallback
    }
  };

  const loadRealPrayerTimes = async (idx: number) => {
    const city = CITIES_PRESET[idx] || CITIES_PRESET[0];
    setPrayerLoading(true);
    try {
      const res = await fetch(
        `/api/muslim/prayer-times?lat=${city.lat}&lng=${city.lng}&method=${city.method}&city=${encodeURIComponent(city.label)}`
      );
      if (res.ok) {
        const json = await res.json();
        setPrayerTimings(json.timings || null);
        const h = json.hijri;
        if (h?.day && h?.month?.en && h?.year) {
          setHijriLabel(`${h.day} ${h.month.en} ${h.year} H`);
        }
      }
    } catch {
      // Keep clean state
    } finally {
      setPrayerLoading(false);
    }
  };

  useEffect(() => {
    loadMasjids();
    loadRealPrayerTimes(0);
    // Also compute client Intl Islamic calendar label as instant display
    try {
      const fmt = new Intl.DateTimeFormat('id-u-ca-islamic', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date());
      setHijriLabel((prev) => prev || fmt);
    } catch {
      // Ignore unsupported locale
    }
  }, []);

  // Three.js 3D Ka'bah & Masjid Architectural Viewer
  useEffect(() => {
    if (tab !== 'explorer3d') return;
    const mount = threeMountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let frameId = 0;

    try {
      const w = mount.clientWidth || 720;
      const h = mount.clientHeight || 380;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x062018);

      const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 120);
      if (tourPreset === 'kabah') {
        camera.position.set(5.5, 4.2, 6.2);
      } else if (tourPreset === 'haram') {
        camera.position.set(11, 7.5, 11);
      } else {
        camera.position.set(8.5, 6.0, 9.5);
      }

      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      mount.innerHTML = '';
      mount.appendChild(renderer.domElement);

      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.maxPolarAngle = Math.PI * 0.48;

      const ambient = new THREE.AmbientLight(0xffffff, 0.75);
      scene.add(ambient);
      const sun = new THREE.DirectionalLight(0xfff4d6, 1.35);
      sun.position.set(8, 14, 8);
      scene.add(sun);

      // White Marble Courtyard
      const courtyard = new THREE.Mesh(
        new THREE.CylinderGeometry(8.5, 8.8, 0.25, 64),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.08 })
      );
      courtyard.position.y = -0.125;
      scene.add(courtyard);

      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        metalness: 0.88,
        roughness: 0.22,
      });

      if (tourPreset !== 'nabawi') {
        // Ka'bah Structure (Black Kiswah + Gold Hizam Calligraphy Band)
        const kabah = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 2.9, 2.4),
          new THREE.MeshStandardMaterial({ color: 0x0b0b0f, roughness: 0.65 })
        );
        kabah.position.y = 1.45;
        scene.add(kabah);

        const hizamBand = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.28, 2.44), goldMat);
        hizamBand.position.y = 2.15;
        scene.add(hizamBand);

        // Hijr Ismail Semi-Circular Low Wall
        const hijr = new THREE.Mesh(
          new THREE.TorusGeometry(1.65, 0.14, 12, 32, Math.PI),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
        );
        hijr.rotation.x = Math.PI / 2;
        hijr.rotation.z = Math.PI;
        hijr.position.set(0, 0.25, -1.55);
        scene.add(hijr);

        // Maqam Ibrahim Gold Enclosure
        const maqam = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.9, 16), goldMat);
        maqam.position.set(1.9, 0.45, 1.2);
        scene.add(maqam);
      } else {
        // Masjid Nabawi Green Dome (Qubbah Al-Khadra) & Courtyard Umbrellas
        const hall = new THREE.Mesh(
          new THREE.BoxGeometry(6.4, 1.8, 4.4),
          new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 })
        );
        hall.position.y = 0.9;
        scene.add(hall);

        const greenDome = new THREE.Mesh(
          new THREE.SphereGeometry(1.15, 32, 24, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.3, metalness: 0.2 })
        );
        greenDome.position.set(1.3, 1.8, 0.6);
        scene.add(greenDome);

        const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.55, 10), goldMat);
        finial.position.set(1.3, 3.15, 0.6);
        scene.add(finial);
      }

      // 4 Surrounding Minarets with Emerald Spire Lighting
      const minaretCoords: Array<[number, number]> = [
        [-6.2, -5.2],
        [6.2, -5.2],
        [-6.2, 5.2],
        [6.2, 5.2],
      ];
      minaretCoords.forEach(([mx, mz]) => {
        const tower = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.34, 4.8, 16),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
        );
        tower.position.set(mx, 2.4, mz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 16), goldMat);
        cap.position.set(mx, 5.2, mz);
        const glowRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.05, 10, 24),
          new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.9 })
        );
        glowRing.rotation.x = Math.PI / 2;
        glowRing.position.set(mx, 4.5, mz);
        scene.add(tower, cap, glowRing);
      });

      const animate = () => {
        frameId = requestAnimationFrame(animate);
        controls.update();
        renderer?.render(scene, camera);
      };
      animate();

      return () => {
        cancelAnimationFrame(frameId);
        controls.dispose();
        pmrem.dispose();
        renderer?.dispose();
      };
    } catch {
      // Safe fallback
    }
  }, [tab, tourPreset]);

  const filteredMasjids = useMemo(() => {
    if (selectedCat === 'ALL') return masjids;
    return masjids.filter((m) => m.categorySlug === selectedCat);
  }, [masjids, selectedCat]);

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDocForm((prev) => ({ ...prev, imageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitMasjidDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dbUser) {
      signInWithGoogle();
      return;
    }
    try {
      await megaApiFetch('/api/ultimate-ecosystem/masjid/docs', {
        method: 'POST',
        body: JSON.stringify(docForm),
      });
      setDocForm({
        categorySlug: 'MASJID INDONESIA',
        name: '',
        city: '',
        country: 'Indonesia',
        builtYear: '',
        architecturalStyle: '',
        summary: '',
        imageUrl: '',
      });
      setStatusMsg('Dokumentasi masjid berhasil ditambahkan ke direktori GENVAR MASJID.');
      await loadMasjids();
      setTab('directory');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal mengunggah dokumentasi masjid.');
    }
  };

  return (
    <div className="rounded-3xl bg-white text-slate-900 border border-emerald-200 shadow-2xl overflow-hidden">
      {/* Sacred Emerald & Gold Header */}
      <div className="bg-gradient-to-r from-[#064E3B] via-[#059669] to-[#B45309] text-white px-5 sm:px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <button
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Beranda
              </button>
              <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200">
                PT GENVAR WORLD · ISLAMIC ARCHITECTURE & HERITAGE
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight flex items-center gap-2.5">
              <Landmark className="w-7 h-7 text-amber-300" />
              GENVAR MASJID & KA&apos;BAH — ISLAMIC WORLD
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50">
              Eksplorasi 3D Ka&apos;bah & Masjidil Haram, 12 Kategori Masjid Dunia, Jadwal Sholat AlAdhan Riil & Panduan Haji/Umrah
            </p>
          </div>

          <button
            onClick={() => onNavigateEcosystem('genvar_muslim')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            Buka Al-Qur&apos;an 30 Juz & Zakat (Muslim Center)
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {(
            [
              { id: 'explorer3d', label: "1. Tur Arsitektur 3D Ka'bah", icon: Compass },
              { id: 'directory', label: '2. Direktori 12 Kategori Masjid', icon: Landmark },
              { id: 'prayer', label: '3. Jadwal Sholat & Kalender Hijriah', icon: Calendar },
              { id: 'hajj', label: '4. Panduan Haji & Umrah', icon: Moon },
              { id: 'upload', label: '5. Dokumentasi Masjid', icon: Plus },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                  tab === t.id
                    ? 'bg-white text-emerald-900 shadow-md'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusMsg && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 text-xs font-medium text-emerald-900 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg('')} className="font-bold underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      <div className="p-5 sm:p-8 space-y-6">
        {/* 1. 3D ARCHITECTURAL EXPLORER */}
        {tab === 'explorer3d' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 rounded-2xl border border-emerald-200 overflow-hidden shadow-sm">
                <div className="bg-emerald-950 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      Interactive 3D Virtual Architectural Tour
                    </p>
                    <p className="text-xs text-emerald-100">
                      Seret untuk memutar pelataran marmer suci & menara masjid
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    {(
                      [
                        { id: 'kabah', label: "Ka'bah Al-Musyarrafah" },
                        { id: 'haram', label: 'Masjidil Haram' },
                        { id: 'nabawi', label: 'Masjid Nabawi (Kubah Hijau)' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setTourPreset(p.id)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          tourPreset === p.id
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-white/10 text-white hover:bg-white/20'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div ref={threeMountRef} className="w-full h-[360px] bg-[#062018] cursor-grab active:cursor-grabbing" />
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden flex flex-col">
                <img
                  src="/src/assets/images/genvar_masjid_kabah_hero_1795788604105.jpg"
                  alt="Masjidil Haram & Ka'bah Courtyard"
                  className="w-full h-48 object-cover"
                />
                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <p className="text-xs font-bold uppercase text-amber-700">
                      WARISAN SUCI & ARSITEKTUR ISLAM
                    </p>
                    <h2 className="text-lg font-extrabold font-display text-slate-900 mt-1">
                      Ka&apos;bah, Masjidil Haram & Masjid Nabawi
                    </h2>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      Jelajahi detail bagian penting Ka&apos;bah termasuk Kain Kiswah, Hizam Emas, Hijr Ismail, dan Maqam Ibrahim, serta pelataran Masjid Nabawi di Madinah.
                    </p>
                  </div>
                  <div className="rounded-xl bg-white border border-emerald-200 p-3 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-slate-500">Kalender Hijriah Hari Ini</p>
                      <p className="text-sm font-extrabold text-emerald-800">{hijriLabel || 'Memuat...'}</p>
                    </div>
                    <button
                      onClick={() => setTab('prayer')}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Jadwal Sholat
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. 12-CATEGORY MOSQUE DIRECTORY */}
        {tab === 'directory' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {MASJID_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCat(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    selectedCat === cat
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMasjids.map((m) => (
                <div key={m.id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col">
                  {m.imageUrl && (
                    <img src={m.imageUrl} alt={m.name} className="w-full h-44 object-cover" />
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-2.5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase text-amber-700">
                          {m.categorySlug}
                        </span>
                        {!m.isOfficial && dbUser && m.userId === dbUser.id && (
                          <button
                            onClick={async () => {
                              await megaApiFetch(`/api/ultimate-ecosystem/masjid/docs/${m.id}`, {
                                method: 'DELETE',
                              });
                              await loadMasjids();
                            }}
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 mt-0.5">{m.name}</h3>
                      <p className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3" />
                        {m.city}, {m.country} · {m.builtYear}
                      </p>
                      <p className="text-xs text-slate-700 mt-2 leading-relaxed">{m.summary}</p>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{m.historyBody}</p>
                    </div>
                    {m.officialUrl && (
                      <a
                        href={m.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                      >
                        Situs / Referensi Resmi <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. REAL ALADHAN PRAYER TIMES & HIJRI CALENDAR */}
        {tab === 'prayer' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  Jadwal Sholat Lokasi Riil (AlAdhan API) & Kalender Hijriah
                </h2>
                <p className="text-xs text-slate-600">
                  Menggunakan API AlAdhan terverifikasi — tidak menampilkan jadwal sholat fiktif.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CITIES_PRESET.map((c, idx) => (
                  <button
                    key={c.label}
                    onClick={() => {
                      setCityIdx(idx);
                      loadRealPrayerTimes(idx);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      cityIdx === idx
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {prayerLoading ? (
              <p className="text-xs text-slate-500 py-8 text-center">Mengambil jadwal sholat AlAdhan...</p>
            ) : prayerTimings ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { key: 'Fajr', label: 'Subuh' },
                  { key: 'Sunrise', label: 'Terbit' },
                  { key: 'Dhuhr', label: 'Dzuhur' },
                  { key: 'Asr', label: 'Ashar' },
                  { key: 'Maghrib', label: 'Maghrib' },
                  { key: 'Isha', label: 'Isya' },
                ].map((w) => (
                  <div key={w.key} className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-center">
                    <p className="text-xs font-bold text-emerald-800">{w.label}</p>
                    <p className="text-2xl font-extrabold font-mono-tabular text-slate-900 mt-1">
                      {prayerTimings[w.key] || '-'}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                API AlAdhan sedang tidak terjangkau. Buka GENVAR MUSLIM CENTER untuk pengaturan koordinat & metode hisab lengkap.
              </div>
            )}
          </div>
        )}

        {/* 4. HAJJ & UMRAH STEP-BY-STEP GUIDE */}
        {tab === 'hajj' && (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold text-slate-900">
              Panduan Langkah demi Langkah Ibadah Umrah & Haji
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  step: 'TAHAP 01 · IHRAM DI MIQAT',
                  desc: 'Mandi sunnah, mengenakan pakaian ihram, dan berniat Umrah/Haji dari miqat yang ditetapkan (seperti Bir Ali/Dzulhulaifah, Yalamlam, atau Qarnul Manazil).',
                },
                {
                  step: "TAHAP 02 · THAWAF 7 PUTARAN DI KA'BAH",
                  desc: "Mengelilingi Ka'bah berlawanan arah jarum jam sebanyak 7 putaran dimulai dan diakhiri sejajar Hajar Aswad, dilanjutkan sholat sunnah di belakang Maqam Ibrahim.",
                },
                {
                  step: "TAHAP 03 · SA'I SHAFA DAN MARWAH",
                  desc: 'Berjalan bolak-balik 7 kali antara Bukit Shafa dan Bukit Marwah dengan dzikir dan doa, mengingat keteguhan Siti Hajar AS.',
                },
                {
                  step: 'TAHAP 04 · TAHALLUL & WUKUF ARAFAH (HAJI)',
                  desc: 'Tahallul dengan memotong/mencukur rambut. Khusus ibadah Haji melaksanakan Wukuf di Padang Arafah pada 9 Dzulhijjah, Mabit di Muzdalifah & Mina, serta Lempar Jumrah.',
                },
              ].map((item) => (
                <div key={item.step} className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-1.5">
                  <p className="text-xs font-extrabold text-amber-700">{item.step}</p>
                  <p className="text-xs text-slate-700 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. MOSQUE DOCUMENTATION UPLOAD */}
        {tab === 'upload' && (
          <form onSubmit={handleSubmitMasjidDoc} className="max-w-xl rounded-2xl border border-slate-200 bg-slate-50 p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              Tambahkan Dokumentasi Masjid Daerah / Dunia
            </h2>
            <select
              value={docForm.categorySlug}
              onChange={(e) => setDocForm({ ...docForm, categorySlug: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {MASJID_CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={docForm.name}
              onChange={(e) => setDocForm({ ...docForm, name: e.target.value })}
              placeholder="Nama Masjid"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={docForm.city}
                onChange={(e) => setDocForm({ ...docForm, city: e.target.value })}
                placeholder="Kota / Kabupaten"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={docForm.country}
                onChange={(e) => setDocForm({ ...docForm, country: e.target.value })}
                placeholder="Negara"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </div>
            <input
              type="text"
              value={docForm.builtYear}
              onChange={(e) => setDocForm({ ...docForm, builtYear: e.target.value })}
              placeholder="Tahun berdiri / catatan sejarah singkat"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              value={docForm.summary}
              onChange={(e) => setDocForm({ ...docForm, summary: e.target.value })}
              placeholder="Ringkasan arsitektur & keistimewaan masjid"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400 bg-white px-3 py-2 text-xs font-bold text-emerald-700 cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              Unggah Foto Masjid
              <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
            </label>
            {docForm.imageUrl && (
              <img src={docForm.imageUrl} alt="Masjid preview" className="w-full h-36 object-cover rounded-xl" />
            )}
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-600 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              {dbUser ? 'Simpan Dokumentasi Masjid' : 'Masuk Google untuk Mengunggah'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
