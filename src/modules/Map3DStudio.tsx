import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import * as THREE from 'three';
import {
  Globe,
  MapPin,
  Navigation,
  Ruler,
  Save,
  Download,
  Search,
  Layers,
  Box,
  Plus,
} from 'lucide-react';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import { useAuth } from '../context/AuthContext.tsx';

interface MapMarkerItem {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

type WorldEnvType =
  | 'Kota'
  | 'Desa'
  | 'Pegunungan'
  | 'Laut'
  | 'Hutan'
  | 'Bangunan'
  | 'Jalan'
  | 'Lingkungan Animasi';

const DEFAULT_MARKERS: MapMarkerItem[] = [
  { id: 'm1', label: 'PT GENVAR WORLD HQ — Jakarta', lat: -6.2088, lng: 106.8456 },
  { id: 'm2', label: 'Var Alam Nusantara — Gunung Bromo', lat: -7.9425, lng: 112.953 },
  { id: 'm3', label: 'GJTV Biro Bali — Denpasar', lat: -8.6705, lng: 115.2126 },
];

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const c =
    s1 * s1 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      s2 *
      s2;
  return 2 * R * Math.atan2(Math.sqrt(c), Math.sqrt(1 - c));
}

function polygonAreaKm2(pts: Array<{ lat: number; lng: number }>) {
  if (pts.length < 3) return 0;
  const latFactor = 110.574;
  const avgLat = pts.reduce((acc, p) => acc + p.lat, 0) / pts.length;
  const lngFactor = 111.32 * Math.cos((avgLat * Math.PI) / 180);
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const xi = pts[i].lng * lngFactor;
    const yi = pts[i].lat * latFactor;
    const xj = pts[j].lng * lngFactor;
    const yj = pts[j].lat * latFactor;
    area += xi * yj - xj * yi;
  }
  return Math.abs(area) / 2;
}

interface GmpAutocompleteSuggestion {
  placePrediction?: {
    text: { text: string };
    toPlace: () => {
      fetchFields: (opts: { fields: string[] }) => Promise<void>;
      displayName?: string;
      location?: { lat: () => number; lng: () => number };
    };
  };
}

interface GmpPolyline {
  setMap: (map: unknown) => void;
  setOptions: (opts: { strokeColor: string; strokeWeight: number }) => void;
}

const MapInnerTools: React.FC<{
  searchQuery: string;
  routeOrigin: string;
  routeDest: string;
  triggerRoute: number;
  onPlaceFound: (pos: { lat: number; lng: number }, name: string) => void;
  onRouteResult: (summary: string) => void;
}> = ({
  searchQuery,
  routeOrigin,
  routeDest,
  triggerRoute,
  onPlaceFound,
  onRouteResult,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const sessionTokenRef = useRef<unknown>(null);
  const polylinesRef = useRef<GmpPolyline[]>([]);
  const [suggestions, setSuggestions] = useState<GmpAutocompleteSuggestion[]>([]);

  useEffect(() => {
    if (!placesLib || !searchQuery.trim()) {
      setSuggestions([]);
      return;
    }
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
    }
    let active = true;
    (
      placesLib.AutocompleteSuggestion as unknown as {
        fetchAutocompleteSuggestions: (opts: {
          input: string;
          sessionToken: unknown;
        }) => Promise<{ suggestions?: GmpAutocompleteSuggestion[] }>;
      }
    )
      .fetchAutocompleteSuggestions({
        input: searchQuery,
        sessionToken: sessionTokenRef.current,
      })
      .then((res) => {
        if (active) setSuggestions(res.suggestions || []);
      })
      .catch(() => {
        if (active) setSuggestions([]);
      });
    return () => {
      active = false;
    };
  }, [placesLib, searchQuery]);

  const handleSelectSuggestion = async (s: GmpAutocompleteSuggestion) => {
    if (!s.placePrediction || !map) return;
    try {
      const place = s.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'location', 'viewport'],
      });
      if (place.location) {
        const pos = { lat: place.location.lat(), lng: place.location.lng() };
        map.panTo(pos);
        map.setZoom(13);
        onPlaceFound(pos, place.displayName || s.placePrediction.text.text);
      }
      sessionTokenRef.current = null;
      setSuggestions([]);
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    if (!triggerRoute || !routesLib || !map || !routeOrigin || !routeDest) return;
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    (routesLib.Route as unknown as {
      computeRoutes: (req: unknown) => Promise<{
        routes?: Array<{
          createPolylines: () => GmpPolyline[];
          viewport?: unknown;
          distanceMeters?: number;
          durationMillis?: number;
        }>;
      }>;
    })
      .computeRoutes({
        origin: routeOrigin,
        destination: routeDest,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      })
      .then((res) => {
        const route = res.routes?.[0];
        if (!route) {
          onRouteResult('Rute tidak ditemukan.');
          return;
        }
        const lines = route.createPolylines();
        lines.forEach((poly) => {
          poly.setOptions({ strokeColor: '#2563EB', strokeWeight: 5 });
          poly.setMap(map);
        });
        polylinesRef.current = lines;
        if (route.viewport) {
          (map as unknown as { fitBounds: (b: unknown) => void }).fitBounds(
            route.viewport
          );
        }
        const km = ((route.distanceMeters || 0) / 1000).toFixed(1);
        const mins = Math.round((route.durationMillis || 0) / 60000);
        onRouteResult(`Jarak Rute: ${km} km · Estimasi: ${mins} menit`);
      })
      .catch(() => {
        onRouteResult('Gagal menghitung rute. Periksa alamat asal/tujuan atau kuota API.');
      });
  }, [triggerRoute, routesLib, map, routeOrigin, routeDest]);

  if (suggestions.length === 0) return null;

  return (
    <div className="absolute top-3 left-3 right-3 sm:right-auto sm:w-80 z-20 rounded-xl border border-slate-700 bg-[#071224]/95 shadow-xl overflow-hidden">
      {suggestions.slice(0, 5).map((s, i) => (
        <button
          key={i}
          onClick={() => handleSelectSuggestion(s)}
          className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-blue-600/30 border-b border-slate-800 last:border-b-0 cursor-pointer"
        >
          {s.placePrediction?.text.text}
        </button>
      ))}
    </div>
  );
};

export const Map3DStudio: React.FC = () => {
  const { firebaseUser, authFetch } = useAuth();
  const [mapsApiKey, setMapsApiKey] = useState(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [tab, setTab] = useState<'google_maps' | 'env_3d'>('google_maps');
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'satellite' | 'hybrid' | 'terrain'>('hybrid');
  const [center, setCenter] = useState({ lat: -2.5489, lng: 118.0149 });
  const [zoom, setZoom] = useState(5);
  const [markers, setMarkers] = useState<MapMarkerItem[]>(DEFAULT_MARKERS);
  const [measurePoints, setMeasurePoints] = useState<Array<{ lat: number; lng: number }>>([]);
  const [measureMode, setMeasureMode] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [routeOrigin, setRouteOrigin] = useState('Jakarta, Indonesia');
  const [routeDest, setRouteDest] = useState('Bandung, Indonesia');
  const [triggerRoute, setTriggerRoute] = useState(0);
  const [routeSummary, setRouteSummary] = useState('');
  const [projectTitle, setProjectTitle] = useState('Peta Produksi Nusantara GJTV');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Original 3D Environment Builder (Three.js)
  const [envType, setEnvType] = useState<WorldEnvType>('Kota');
  const [objectsCount, setObjectsCount] = useState(14);
  const threeContainerRef = useRef<HTMLDivElement | null>(null);
  const threeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (mapsApiKey) return;
    fetch('/api/public-config')
      .then((r) => r.json())
      .then((d) => {
        if (d.mapsApiKey) setMapsApiKey(d.mapsApiKey);
      })
      .catch(() => {});
  }, [mapsApiKey]);

  // Build Original Three.js 3D Environment Scene
  useEffect(() => {
    if (tab !== 'env_3d') return;
    const container = threeContainerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch {
      return;
    }
    const w = container.clientWidth || 720;
    const h = 420;
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    threeCanvasRef.current = renderer.domElement;

    const scene = new THREE.Scene();
    const isOcean = envType === 'Laut';
    const isForest = envType === 'Hutan' || envType === 'Pegunungan';
    scene.background = new THREE.Color(isOcean ? 0x082f49 : isForest ? 0x062c22 : 0x071224);
    scene.fog = new THREE.FogExp2(scene.background.getHex(), 0.025);

    const camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 200);
    camera.position.set(12, 10, 16);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0xdbeafe, 0.9));
    const dir = new THREE.DirectionalLight(0xffffff, 1.5);
    dir.position.set(10, 18, 12);
    scene.add(dir);

    // Terrain plane
    const groundColor =
      envType === 'Laut'
        ? 0x0284c7
        : envType === 'Hutan' || envType === 'Desa'
        ? 0x065f46
        : 0x1e293b;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({ color: groundColor, roughness: 0.85 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // Roads if Kota / Jalan / Desa
    if (envType === 'Kota' || envType === 'Jalan' || envType === 'Desa') {
      const roadMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(36, 0.05, 2.6), roadMat);
      r1.position.y = 0.03;
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 36), roadMat);
      r2.position.y = 0.03;
      scene.add(r1, r2);
    }

    // Procedural 3D Structures matching environment type
    for (let i = 0; i < objectsCount; i++) {
      const angle = (i / objectsCount) * Math.PI * 2;
      const radius = 3.5 + (i % 4) * 2.5;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      if (envType === 'Kota' || envType === 'Bangunan' || envType === 'Jalan') {
        const bh = 1.5 + ((i * 7) % 5);
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, bh, 1.5),
          new THREE.MeshStandardMaterial({
            color: i % 3 === 0 ? 0x2563eb : i % 3 === 1 ? 0x10b981 : 0x94a3b8,
            metalness: 0.4,
            roughness: 0.3,
          })
        );
        mesh.position.set(x, bh / 2, z);
        scene.add(mesh);
      } else if (envType === 'Pegunungan') {
        const mh = 2.5 + (i % 4) * 1.4;
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(2.2, mh, 6),
          new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.9 })
        );
        cone.position.set(x, mh / 2, z);
        scene.add(cone);
      } else if (envType === 'Hutan' || envType === 'Desa') {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.24, 1.2, 8),
          new THREE.MeshStandardMaterial({ color: 0x78350f })
        );
        trunk.position.set(x, 0.6, z);
        const crown = new THREE.Mesh(
          new THREE.ConeGeometry(0.95, 2.1, 8),
          new THREE.MeshStandardMaterial({ color: 0x10b981 })
        );
        crown.position.set(x, 2.0, z);
        scene.add(trunk, crown);
      } else if (envType === 'Laut') {
        const island = new THREE.Mesh(
          new THREE.CylinderGeometry(1.2, 2.1, 0.8, 12),
          new THREE.MeshStandardMaterial({ color: 0x10b981 })
        );
        island.position.set(x, 0.4, z);
        scene.add(island);
      } else {
        const sphere = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.9, 1),
          new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x3b82f6 : 0x34d399 })
        );
        sphere.position.set(x, 1.4, z);
        scene.add(sphere);
      }
    }

    let animId = 0;
    let t = 0;
    const render = () => {
      animId = requestAnimationFrame(render);
      t += 0.005;
      camera.position.x = Math.cos(t) * 16;
      camera.position.z = Math.sin(t) * 16;
      camera.lookAt(0, 1, 0);
      renderer.render(scene, camera);
    };
    render();

    return () => {
      cancelAnimationFrame(animId);
      renderer.dispose();
    };
  }, [tab, envType, objectsCount]);

  const totalDistanceKm = measurePoints.reduce((acc, pt, idx) => {
    if (idx === 0) return 0;
    return acc + haversineKm(measurePoints[idx - 1], pt);
  }, 0);
  const areaKm2 = polygonAreaKm2(measurePoints);

  const handleSaveMapProject = async () => {
    if (!firebaseUser) {
      setFeedback('Masuk dengan Google Sign-In untuk menyimpan proyek Peta 3D.');
      return;
    }
    const res = await authFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        module: 'map_3d',
        title: projectTitle,
        category: tab === 'google_maps' ? 'Google Maps Platform' : `3D ${envType}`,
        summary: `${markers.length} marker · Jarak ukur ${totalDistanceKm.toFixed(2)} km`,
        dataJson: { markers, measurePoints, envType, objectsCount, center, zoom },
      }),
    });
    if (res.ok) setFeedback('Proyek Peta 3D berhasil disimpan ke PostgreSQL.');
  };

  const export3DSnapshot = () => {
    const c = threeCanvasRef.current;
    if (!c) return;
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `gjtv-3d-${envType.toLowerCase()}.png`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="GJTV 3D MAP STUDIO & GEOSPATIAL"
        subtitle="Integrasi resmi Google Maps Platform (Peta Indonesia & Dunia, Rute, Marker, Pengukuran Jarak/Luas) serta Pembangun Dunia 3D Orisinal."
        stepsId={[
          'Gunakan Peta Indonesia atau Peta Dunia melalui tombol preset atau kotak pencarian lokasi.',
          'Klik pada peta untuk menambahkan Marker atau aktifkan Mode Ukur Jarak & Wilayah.',
          'Gunakan Rute API untuk menghitung rute berkendara antar kota secara langsung.',
          'Buka tab Lingkungan 3D Orisinal untuk membangun kota, desa, pegunungan, laut, atau hutan 3D.',
        ]}
        stepsEn={[
          'Explore Indonesia and World views using presets or Google Places Autocomplete search.',
          'Click on the map to place Advanced Markers or measure distances and polygon areas.',
          'Compute live routes using the modern Google Maps Routes API.',
          'Switch to the Original 3D Environment tab to build Three.js cities, mountains, oceans, or forests.',
        ]}
        onCreateClick={() => setMeasurePoints([])}
        createLabel="Reset Pengukuran"
      />

      {feedback && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200 flex justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('google_maps')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === 'google_maps'
                ? 'bg-blue-600 text-white'
                : 'bg-[#0B1A33] text-slate-300 border border-slate-800'
            }`}
          >
            <Globe className="w-4 h-4" /> Google Maps Platform
          </button>
          <button
            onClick={() => setTab('env_3d')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === 'env_3d'
                ? 'bg-emerald-600 text-white'
                : 'bg-[#0B1A33] text-slate-300 border border-slate-800'
            }`}
          >
            <Box className="w-4 h-4" /> Lingkungan 3D Orisinal
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
          />
          <button
            onClick={handleSaveMapProject}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Simpan Proyek
          </button>
        </div>
      </div>

      {tab === 'google_maps' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#071224] overflow-hidden relative min-h-[460px] h-[460px]">
            {mapsApiKey ? (
              <APIProvider apiKey={mapsApiKey} language="id" region="ID">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  center={center}
                  zoom={zoom}
                  mapTypeId={mapTypeId}
                  gestureHandling="greedy"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  onCameraChanged={(ev) => {
                    setCenter(ev.detail.center);
                    setZoom(ev.detail.zoom);
                  }}
                  onClick={(ev) => {
                    const latLng = ev.detail.latLng;
                    if (!latLng) return;
                    if (measureMode) {
                      setMeasurePoints((prev) => [...prev, latLng]);
                    } else {
                      setMarkers((prev) => [
                        ...prev,
                        {
                          id: `m-${Date.now()}`,
                          label: `Penanda #${prev.length + 1}`,
                          lat: latLng.lat,
                          lng: latLng.lng,
                        },
                      ]);
                    }
                  }}
                  style={{ width: '100%', height: '100%' }}
                >
                  {markers.map((m) => (
                    <AdvancedMarker key={m.id} position={{ lat: m.lat, lng: m.lng }} title={m.label}>
                      <Pin background="#2563EB" borderColor="#10B981" glyphColor="#FFFFFF" />
                    </AdvancedMarker>
                  ))}
                  {measurePoints.map((pt, idx) => (
                    <AdvancedMarker key={`mp-${idx}`} position={pt}>
                      <Pin background="#10B981" borderColor="#FFFFFF" glyphColor="#FFFFFF" glyph={`${idx + 1}`} />
                    </AdvancedMarker>
                  ))}
                  <MapInnerTools
                    searchQuery={searchInput}
                    routeOrigin={routeOrigin}
                    routeDest={routeDest}
                    triggerRoute={triggerRoute}
                    onPlaceFound={(pos, name) => {
                      setCenter(pos);
                      setZoom(13);
                      setMarkers((prev) => [...prev, { id: `s-${Date.now()}`, label: name, ...pos }]);
                      setSearchInput('');
                    }}
                    onRouteResult={setRouteSummary}
                  />
                </GoogleMap>
              </APIProvider>
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-2">
                <Globe className="w-10 h-10 text-blue-400" />
                <p className="text-sm font-semibold text-white">
                  Menunggu Kunci Google Maps Platform
                </p>
                <p className="text-xs text-slate-400 max-w-md">
                  Pastikan variabel lingkungan Google Maps Platform telah aktif di pengaturan applet agar peta interaktif termuat penuh.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4 text-xs">
            <div className="space-y-2">
              <label className="text-slate-400 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-blue-400" /> Cari Lokasi (Places API)
              </label>
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Ketik kota, alamat, atau lokasi..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setCenter({ lat: -2.5489, lng: 118.0149 });
                  setZoom(5);
                }}
                className="rounded-lg bg-slate-900 border border-slate-700 py-2 text-white hover:bg-slate-800 cursor-pointer"
              >
                Peta Indonesia
              </button>
              <button
                onClick={() => {
                  setCenter({ lat: 15, lng: 20 });
                  setZoom(2);
                }}
                className="rounded-lg bg-slate-900 border border-slate-700 py-2 text-white hover:bg-slate-800 cursor-pointer"
              >
                Peta Dunia
              </button>
            </div>

            <div>
              <label className="text-slate-400 flex items-center gap-1.5 mb-1">
                <Layers className="w-3.5 h-3.5 text-emerald-400" /> Layer Peta
              </label>
              <select
                value={mapTypeId}
                onChange={(e) =>
                  setMapTypeId(e.target.value as 'roadmap' | 'satellite' | 'hybrid' | 'terrain')
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              >
                <option value="hybrid">Satellite Hybrid (3D Relief)</option>
                <option value="satellite">Satellite</option>
                <option value="terrain">Terrain / Topografi</option>
                <option value="roadmap">Roadmap</option>
              </select>
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-2">
              <button
                onClick={() => setMeasureMode((v) => !v)}
                className={`w-full inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold cursor-pointer ${
                  measureMode
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 border border-slate-700 text-slate-200'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                {measureMode ? 'Klik Peta untuk Ukur (Aktif)' : 'Aktifkan Ukur Jarak & Wilayah'}
              </button>
              <div className="rounded-xl bg-[#071224] border border-slate-800 p-3 font-mono-tabular space-y-1">
                <p className="text-slate-300">Titik Ukur: {measurePoints.length}</p>
                <p className="text-emerald-400">Jarak: {totalDistanceKm.toFixed(2)} km</p>
                <p className="text-blue-300">Luas Area: {areaKm2.toFixed(2)} km²</p>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-2">
              <p className="font-semibold text-white flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-blue-400" /> Rute (Routes API)
              </p>
              <input
                value={routeOrigin}
                onChange={(e) => setRouteOrigin(e.target.value)}
                placeholder="Lokasi Asal"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              />
              <input
                value={routeDest}
                onChange={(e) => setRouteDest(e.target.value)}
                placeholder="Lokasi Tujuan"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              />
              <button
                onClick={() => setTriggerRoute((n) => n + 1)}
                className="w-full rounded-lg bg-blue-600 py-2 font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                Hitung Rute Terbaik
              </button>
              {routeSummary && <p className="text-emerald-300">{routeSummary}</p>}
            </div>

            <div className="pt-2 border-t border-slate-800">
              <p className="text-slate-400 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> Daftar Marker ({markers.length})
              </p>
              <div className="max-h-24 overflow-y-auto space-y-1">
                {markers.map((m) => (
                  <div key={m.id} className="text-[11px] text-slate-300 truncate">
                    • {m.label} ({m.lat.toFixed(2)}, {m.lng.toFixed(2)})
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#071224] overflow-hidden">
            <div ref={threeContainerRef} className="w-full h-[420px]" />
          </div>
          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-white">Pembangun Dunia 3D Orisinal</h3>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  'Kota',
                  'Desa',
                  'Pegunungan',
                  'Laut',
                  'Hutan',
                  'Bangunan',
                  'Jalan',
                  'Lingkungan Animasi',
                ] as WorldEnvType[]
              ).map((env) => (
                <button
                  key={env}
                  onClick={() => setEnvType(env)}
                  className={`py-2 px-2.5 rounded-lg font-medium cursor-pointer ${
                    envType === env
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 text-slate-300 border border-slate-800'
                  }`}
                >
                  {env}
                </button>
              ))}
            </div>
            <div>
              <label className="text-slate-400 block mb-1">
                Kepadatan Objek 3D ({objectsCount})
              </label>
              <input
                type="range"
                min={4}
                max={36}
                value={objectsCount}
                onChange={(e) => setObjectsCount(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <button
              onClick={() => setObjectsCount((c) => c + 4)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 py-2 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Struktur 3D
            </button>
            <button
              onClick={export3DSnapshot}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2.5 font-semibold text-white cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export Gambar 3D (.PNG)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
