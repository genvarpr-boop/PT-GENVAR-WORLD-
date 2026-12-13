import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Car,
  Compass,
  Crosshair,
  History,
  Layers,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Search,
} from 'lucide-react';
import type {
  GovaLocationHistoryItem,
  GovaOnlineDriverPublic,
} from '../../types/ecosystem.ts';

export interface GovaRouteSummary {
  originText: string;
  destinationText: string;
  originLatLng?: { lat: number; lng: number } | null;
  destinationLatLng?: { lat: number; lng: number } | null;
  distanceKm: number;
  etaMinutes: number;
  alternatives: Array<{
    index: number;
    distanceKm: number;
    etaMinutes: number;
    summary: string;
  }>;
}

interface GovaMapsCenterProps {
  isLightTheme?: boolean;
  locationConsent: boolean;
  onUpdateConsent: (consent: boolean) => void;
  onlineDrivers: GovaOnlineDriverPublic[];
  locationHistory: GovaLocationHistoryItem[];
  onSaveDeviceLocation: (lat: number, lng: number) => Promise<void>;
  onRouteComputed?: (summary: GovaRouteSummary) => void;
  compact?: boolean;
}

interface GmpSuggestion {
  placePrediction?: {
    text: { text: string };
    toPlace: () => {
      fetchFields: (opts: { fields: string[] }) => Promise<void>;
      displayName?: string;
      formattedAddress?: string;
      location?: { lat: () => number; lng: () => number };
    };
  };
}

interface NearbyPlaceMarker {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

interface GmpPolylineHandle {
  setMap: (map: unknown) => void;
  setOptions: (opts: Record<string, unknown>) => void;
}

const NEARBY_CATEGORIES = [
  { key: 'Restoran', query: 'Restoran' },
  { key: 'SPBU', query: 'SPBU Pertamina' },
  { key: 'Rumah Sakit', query: 'Rumah Sakit' },
  { key: 'ATM', query: 'ATM Bank' },
];

const GovaMapToolsBridge: React.FC<{
  searchInput: string;
  categoryTrigger: { query: string; nonce: number } | null;
  routeTrigger: {
    origin: string | { lat: number; lng: number };
    destination: string | { lat: number; lng: number };
    originLabel: string;
    destLabel: string;
    nonce: number;
  } | null;
  selectedAltIndex: number;
  showTraffic: boolean;
  userGps: { lat: number; lng: number } | null;
  viewportTarget: { center: { lat: number; lng: number }; zoom: number; nonce: number } | null;
  onSelectPlaceMarker: (pos: { lat: number; lng: number }, name: string) => void;
  onNearbyFound: (places: NearbyPlaceMarker[]) => void;
  onRoutesReady: (summary: GovaRouteSummary) => void;
  onStatusMessage: (msg: string) => void;
}> = ({
  searchInput,
  categoryTrigger,
  routeTrigger,
  selectedAltIndex,
  showTraffic,
  userGps,
  viewportTarget,
  onSelectPlaceMarker,
  onNearbyFound,
  onRoutesReady,
  onStatusMessage,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const sessionTokenRef = useRef<unknown>(null);
  const polylinesRef = useRef<GmpPolylineHandle[]>([]);
  const routeObjectsRef = useRef<Array<{ createPolylines: () => GmpPolylineHandle[]; viewport?: unknown }>>([]);
  const trafficLayerRef = useRef<{ setMap: (m: unknown) => void } | null>(null);
  const [suggestions, setSuggestions] = useState<GmpSuggestion[]>([]);

  // Viewport jump (World vs Indonesia vs User GPS)
  useEffect(() => {
    if (!map || !viewportTarget) return;
    map.panTo(viewportTarget.center);
    map.setZoom(viewportTarget.zoom);
  }, [map, viewportTarget]);

  useEffect(() => {
    if (!map || !userGps) return;
    map.panTo(userGps);
    map.setZoom(14);
  }, [map, userGps]);

  // Official TrafficLayer toggle
  useEffect(() => {
    const g = (
      window as unknown as {
        google?: { maps?: { TrafficLayer?: new () => { setMap: (m: unknown) => void } } };
      }
    ).google;
    if (!map || !g?.maps?.TrafficLayer) return;
    if (showTraffic) {
      if (!trafficLayerRef.current) {
        trafficLayerRef.current = new g.maps.TrafficLayer();
      }
      trafficLayerRef.current?.setMap(map);
    } else if (trafficLayerRef.current) {
      trafficLayerRef.current.setMap(null);
    }
    return () => {
      if (trafficLayerRef.current) {
        trafficLayerRef.current.setMap(null);
      }
    };
  }, [map, showTraffic]);

  // Modern AutocompleteSuggestion + SessionToken
  useEffect(() => {
    if (!placesLib || !searchInput.trim() || searchInput.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
    }
    let active = true;
    (
      placesLib.AutocompleteSuggestion as unknown as {
        fetchAutocompleteSuggestions: (req: {
          input: string;
          sessionToken: unknown;
        }) => Promise<{ suggestions?: GmpSuggestion[] }>;
      }
    )
      .fetchAutocompleteSuggestions({
        input: searchInput.trim(),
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
  }, [placesLib, searchInput]);

  const handleChooseSuggestion = async (item: GmpSuggestion) => {
    if (!item.placePrediction || !map) return;
    try {
      const place = item.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
      });
      if (place.location) {
        const pos = { lat: place.location.lat(), lng: place.location.lng() };
        map.panTo(pos);
        map.setZoom(15);
        onSelectPlaceMarker(
          pos,
          place.displayName || place.formattedAddress || item.placePrediction.text.text
        );
      }
      sessionTokenRef.current = null;
      setSuggestions([]);
    } catch {
      onStatusMessage('Gagal memuat detail lokasi dari Google Places API.');
    }
  };

  // Modern Place.searchByText for quick category search (Restoran, SPBU, Rumah Sakit, ATM)
  useEffect(() => {
    if (!placesLib || !map || !categoryTrigger) return;
    const center = map.getCenter();
    const bias = center
      ? { lat: center.lat(), lng: center.lng() }
      : userGps || { lat: -6.2088, lng: 106.8456 };

    (
      placesLib.Place as unknown as {
        searchByText: (req: unknown) => Promise<{
          places?: Array<{
            id?: string;
            displayName?: string;
            formattedAddress?: string;
            location?: { lat: () => number; lng: () => number };
          }>;
        }>;
      }
    )
      .searchByText({
        textQuery: categoryTrigger.query,
        locationBias: { center: bias, radius: 5000 },
        maxResultCount: 6,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
      })
      .then((res) => {
        const mapped: NearbyPlaceMarker[] = (res.places || [])
          .filter((p) => Boolean(p.location))
          .map((p, idx) => ({
            id: p.id || `nearby-${idx}`,
            name: p.displayName || categoryTrigger.query,
            address: p.formattedAddress || '',
            lat: p.location!.lat(),
            lng: p.location!.lng(),
          }));
        onNearbyFound(mapped);
        onStatusMessage(
          mapped.length
            ? `Ditemukan ${mapped.length} lokasi ${categoryTrigger.query} terdekat.`
            : `Tidak ada hasil ${categoryTrigger.query} di sekitar area peta.`
        );
      })
      .catch(() => {
        onStatusMessage('Pencarian kategori Places tidak tersedia atau kuota API tercapai.');
      });
  }, [categoryTrigger, placesLib, map]);

  // Modern Routes API SDK wrapper with alternative routes
  const paintActivePolyline = useCallback(
    (activeIdx: number) => {
      if (!map) return;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      routeObjectsRef.current.forEach((r, idx) => {
        const lines = r.createPolylines();
        const isSelected = idx === activeIdx;
        lines.forEach((poly) => {
          poly.setOptions({
            strokeColor: isSelected ? '#1D4ED8' : '#64748B',
            strokeOpacity: isSelected ? 0.95 : 0.55,
            strokeWeight: isSelected ? 6 : 4,
            zIndex: isSelected ? 20 : 5,
          });
          poly.setMap(map);
        });
        polylinesRef.current.push(...lines);
      });
    },
    [map]
  );

  useEffect(() => {
    if (routeObjectsRef.current.length > 0) {
      paintActivePolyline(selectedAltIndex);
    }
  }, [selectedAltIndex, paintActivePolyline]);

  useEffect(() => {
    if (!routeTrigger || !routesLib || !map) return;
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    routeObjectsRef.current = [];

    (
      routesLib.Route as unknown as {
        computeRoutes: (req: unknown) => Promise<{
          routes?: Array<{
            createPolylines: () => GmpPolylineHandle[];
            viewport?: unknown;
            distanceMeters?: number;
            durationMillis?: number;
            description?: string;
          }>;
        }>;
      }
    )
      .computeRoutes({
        origin: routeTrigger.origin,
        destination: routeTrigger.destination,
        travelMode: 'DRIVING',
        computeAlternativeRoutes: true,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'description'],
      })
      .then((res) => {
        const routes = res.routes || [];
        if (!routes.length) {
          onStatusMessage('Rute Google Maps tidak ditemukan antara asal dan tujuan tersebut.');
          return;
        }
        routeObjectsRef.current = routes;
        paintActivePolyline(0);
        if (routes[0].viewport) {
          (map as unknown as { fitBounds: (b: unknown) => void }).fitBounds(
            routes[0].viewport
          );
        }
        const alternatives = routes.map((r, idx) => ({
          index: idx,
          distanceKm: Number(((r.distanceMeters || 0) / 1000).toFixed(2)),
          etaMinutes: Math.max(1, Math.round((r.durationMillis || 0) / 60000)),
          summary: r.description || (idx === 0 ? 'Rute Tercepat Utama' : `Alternatif ${idx}`),
        }));
        onRoutesReady({
          originText: routeTrigger.originLabel,
          destinationText: routeTrigger.destLabel,
          distanceKm: alternatives[0].distanceKm,
          etaMinutes: alternatives[0].etaMinutes,
          alternatives,
        });
      })
      .catch(() => {
        onStatusMessage(
          'Gagal menghitung rute Google Maps Platform. Pastikan alamat spesifik atau cek kuota API.'
        );
      });
  }, [routeTrigger, routesLib, map, paintActivePolyline]);

  if (!suggestions.length) return null;

  return (
    <div className="absolute top-3 left-3 right-3 sm:w-80 z-30 rounded-xl border border-slate-700 bg-[#071224]/95 shadow-2xl overflow-hidden">
      {suggestions.slice(0, 5).map((s, idx) => (
        <button
          key={idx}
          onClick={() => handleChooseSuggestion(s)}
          className="w-full text-left px-3 py-2 text-xs text-slate-100 hover:bg-blue-600/40 border-b border-slate-800 last:border-b-0 cursor-pointer flex items-center gap-2"
        >
          <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">{s.placePrediction?.text.text}</span>
        </button>
      ))}
    </div>
  );
};

export const GovaMapsCenter: React.FC<GovaMapsCenterProps> = ({
  isLightTheme = false,
  locationConsent,
  onUpdateConsent,
  onlineDrivers,
  locationHistory,
  onSaveDeviceLocation,
  onRouteComputed,
  compact = false,
}) => {
  const [mapsApiKey, setMapsApiKey] = useState(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [searchInput, setSearchInput] = useState('');
  const [originText, setOriginText] = useState('Monas, Jakarta Pusat');
  const [destText, setDestText] = useState('Stasiun Gambir, Jakarta');
  const [userGps, setUserGps] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedPin, setSelectedPin] = useState<{ lat: number; lng: number; name: string } | null>(
    null
  );
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlaceMarker[]>([]);
  const [categoryTrigger, setCategoryTrigger] = useState<{ query: string; nonce: number } | null>(
    null
  );
  const [routeTrigger, setRouteTrigger] = useState<{
    origin: string | { lat: number; lng: number };
    destination: string | { lat: number; lng: number };
    originLabel: string;
    destLabel: string;
    nonce: number;
  } | null>(null);
  const [viewportTarget, setViewportTarget] = useState<{
    center: { lat: number; lng: number };
    zoom: number;
    nonce: number;
  } | null>(null);
  const [routeSummary, setRouteSummary] = useState<GovaRouteSummary | null>(null);
  const [selectedAltIndex, setSelectedAltIndex] = useState(0);
  const [showTraffic, setShowTraffic] = useState(true);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid' | 'terrain'>('roadmap');
  const [gpsBusy, setGpsBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (mapsApiKey) return;
    fetch('/api/public-config')
      .then((r) => r.json())
      .then((data) => {
        if (data?.mapsApiKey) setMapsApiKey(String(data.mapsApiKey));
      })
      .catch(() => {});
  }, [mapsApiKey]);

  const requestRealGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatusMessage('Browser perangkat tidak mendukung Geolocation API.');
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setUserGps(coords);
        setOriginText(`${coords.lat}, ${coords.lng}`);
        onUpdateConsent(true);
        await onSaveDeviceLocation(coords.lat, coords.lng).catch(() => {});
        setStatusMessage(`Lokasi GPS asli perangkat aktif: ${coords.lat}, ${coords.lng}`);
        setGpsBusy(false);
      },
      (err) => {
        setStatusMessage(
          `Izin lokasi GPS ditolak atau gagal (${err.message}). Anda tetap dapat mengetik alamat secara manual.`
        );
        setGpsBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const triggerComputeRoute = () => {
    if (!originText.trim() || !destText.trim()) {
      setStatusMessage('Masukkan titik jemput dan tujuan terlebih dahulu.');
      return;
    }
    setSelectedAltIndex(0);
    setRouteTrigger({
      origin: originText.trim(),
      destination: destText.trim(),
      originLabel: originText.trim(),
      destLabel: destText.trim(),
      nonce: Date.now(),
    });
  };

  const cardSurface = isLightTheme
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#0B1A33] border-slate-800 text-slate-100';
  const inputSurface = isLightTheme
    ? 'bg-slate-50 border-slate-300 text-slate-900'
    : 'bg-[#071224] border-slate-700 text-white';

  return (
    <div className="space-y-4">
      {/* Controls & Routing Bar */}
      <div className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-blue-500" />
            <div>
              <h3 className="text-sm font-bold font-display">
                GOVA MAPS — GOOGLE MAPS PLATFORM RESMI
              </h3>
              <p className="text-xs text-slate-400">
                Pencarian alamat Places API, rute alternatif real-time, lapis lalu lintas & GPS perangkat asli.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={requestRealGps}
              disabled={gpsBusy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              <Crosshair className="w-3.5 h-3.5" />
              {gpsBusy ? 'Mencari GPS...' : 'Gunakan GPS Asli'}
            </button>
            <button
              onClick={() =>
                setViewportTarget({
                  center: { lat: -2.5489, lng: 118.0149 },
                  zoom: 5,
                  nonce: Date.now(),
                })
              }
              className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-blue-600/20 cursor-pointer"
            >
              Peta Indonesia
            </button>
            <button
              onClick={() =>
                setViewportTarget({
                  center: { lat: 15, lng: 25 },
                  zoom: 2,
                  nonce: Date.now(),
                })
              }
              className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-blue-600/20 cursor-pointer"
            >
              Peta Dunia
            </button>
            <button
              onClick={() => setShowTraffic((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                showTraffic
                  ? 'bg-red-600/20 border-red-500 text-red-400'
                  : 'border-slate-700 text-slate-400'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Lalu Lintas {showTraffic ? 'ON' : 'OFF'}
            </button>
            <select
              value={mapTypeId}
              onChange={(e) => setMapTypeId(e.target.value as 'roadmap' | 'hybrid' | 'terrain')}
              className={`rounded-xl border px-2.5 py-1.5 text-xs ${inputSurface}`}
            >
              <option value="roadmap">Peta Jalan</option>
              <option value="hybrid">Satelit + Label</option>
              <option value="terrain">Medan (Terrain)</option>
            </select>
          </div>
        </div>

        {/* Search & Route Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari tempat, kota, alamat dunia..."
              className={`w-full rounded-xl border pl-9 pr-3 py-2 text-xs ${inputSurface}`}
            />
          </div>
          <div className="md:col-span-3">
            <input
              value={originText}
              onChange={(e) => setOriginText(e.target.value)}
              placeholder="Titik Jemput / Asal"
              className={`w-full rounded-xl border px-3 py-2 text-xs ${inputSurface}`}
            />
          </div>
          <div className="md:col-span-3">
            <input
              value={destText}
              onChange={(e) => setDestText(e.target.value)}
              placeholder="Tujuan Perjalanan"
              className={`w-full rounded-xl border px-3 py-2 text-xs ${inputSurface}`}
            />
          </div>
          <div className="md:col-span-2">
            <button
              onClick={triggerComputeRoute}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2 px-3 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              Hitung Rute
            </button>
          </div>
        </div>

        {/* Nearby Place Category Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Cari Sekitar:</span>
          {NEARBY_CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              onClick={() => setCategoryTrigger({ query: cat.query, nonce: Date.now() })}
              className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium hover:border-blue-500 hover:text-blue-400 cursor-pointer"
            >
              {cat.key}
            </button>
          ))}
          <span className="ml-auto text-[11px] text-slate-400 tabular-nums">
            Izin GPS: {locationConsent ? 'Aktif' : 'Belum diizinkan'} · Driver Online:{' '}
            {onlineDrivers.length}
          </span>
        </div>

        {statusMessage && (
          <p className="text-xs text-emerald-400 bg-emerald-950/30 border border-emerald-800/60 rounded-xl px-3 py-2">
            {statusMessage}
          </p>
        )}
      </div>

      {/* Map Canvas */}
      <div
        className={`relative rounded-2xl border border-slate-800 overflow-hidden bg-slate-950 ${
          compact ? 'h-[340px]' : 'h-[460px]'
        }`}
      >
        {mapsApiKey ? (
          <APIProvider apiKey={mapsApiKey}>
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={userGps || { lat: -6.2088, lng: 106.8456 }}
              defaultZoom={12}
              mapTypeId={mapTypeId}
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              className="w-full h-full"
            >
              <GovaMapToolsBridge
                searchInput={searchInput}
                categoryTrigger={categoryTrigger}
                routeTrigger={routeTrigger}
                selectedAltIndex={selectedAltIndex}
                showTraffic={showTraffic}
                userGps={userGps}
                viewportTarget={viewportTarget}
                onSelectPlaceMarker={(pos, name) => setSelectedPin({ ...pos, name })}
                onNearbyFound={setNearbyPlaces}
                onRoutesReady={(summary) => {
                  setRouteSummary(summary);
                  onRouteComputed?.(summary);
                }}
                onStatusMessage={setStatusMessage}
              />

              {userGps && (
                <AdvancedMarker position={userGps} title="Lokasi GPS Anda">
                  <Pin background="#10B981" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                </AdvancedMarker>
              )}

              {selectedPin && (
                <AdvancedMarker
                  position={{ lat: selectedPin.lat, lng: selectedPin.lng }}
                  title={selectedPin.name}
                >
                  <Pin background="#1D4ED8" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                </AdvancedMarker>
              )}

              {nearbyPlaces.map((np) => (
                <AdvancedMarker
                  key={np.id}
                  position={{ lat: np.lat, lng: np.lng }}
                  title={`${np.name} — ${np.address}`}
                  onClick={() => {
                    setDestText(np.address || np.name);
                    setStatusMessage(`Tujuan diisi ke ${np.name}`);
                  }}
                >
                  <Pin background="#EF4444" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                </AdvancedMarker>
              ))}

              {onlineDrivers
                .filter(
                  (d) =>
                    typeof d.currentLat === 'number' && typeof d.currentLng === 'number'
                )
                .map((d) => (
                  <AdvancedMarker
                    key={d.id}
                    position={{ lat: d.currentLat!, lng: d.currentLng! }}
                    title={`Driver ${d.driverCode} (${d.vehicleModel || d.vehicleCategory})`}
                  >
                    <div className="rounded-lg bg-blue-700 border border-white px-2 py-1 text-[10px] font-bold text-white shadow flex items-center gap-1">
                      <Car className="w-3 h-3" />
                      {d.driverCode}
                    </div>
                  </AdvancedMarker>
                ))}
            </GoogleMap>
          </APIProvider>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
            <MapPin className="w-8 h-8 text-blue-500" />
            <p className="text-sm font-bold text-white">
              Kunci Google Maps Platform belum tersedia pada environment
            </p>
            <p className="text-xs text-slate-400 max-w-md">
              Tambahkan VITE_GOOGLE_MAPS_API_KEY atau GOOGLE_MAPS_API_KEY di konfigurasi server untuk memuat peta resmi tanpa simulasi palsu.
            </p>
          </div>
        )}
      </div>

      {/* Route Alternatives & Real Distance/ETA */}
      {routeSummary && (
        <div className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <RouteIcon className="w-4 h-4 text-blue-500" />
              <p className="text-xs font-bold">
                Hasil Rute Resmi Google Maps ({routeSummary.alternatives.length} Opsi)
              </p>
            </div>
            <p className="text-xs text-emerald-500 font-semibold tabular-nums">
              {routeSummary.originText} → {routeSummary.destinationText}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {routeSummary.alternatives.map((alt) => (
              <button
                key={alt.index}
                onClick={() => {
                  setSelectedAltIndex(alt.index);
                  onRouteComputed?.({
                    ...routeSummary,
                    distanceKm: alt.distanceKm,
                    etaMinutes: alt.etaMinutes,
                  });
                }}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  selectedAltIndex === alt.index
                    ? 'border-blue-500 bg-blue-600/15'
                    : 'border-slate-800 hover:border-slate-600'
                }`}
              >
                <p className="text-xs font-bold">{alt.summary}</p>
                <p className="text-sm font-extrabold text-emerald-400 tabular-nums mt-1">
                  {alt.distanceKm} km · {alt.etaMinutes} menit
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Nearby & Location History */}
      {!compact && (nearbyPlaces.length > 0 || locationHistory.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {nearbyPlaces.length > 0 && (
            <div className={`rounded-2xl border p-4 space-y-2 ${cardSurface}`}>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Hasil Pencarian Tempat Sekitar
              </p>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {nearbyPlaces.map((np) => (
                  <div
                    key={np.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{np.name}</p>
                      <p className="text-slate-400 truncate">{np.address}</p>
                    </div>
                    <button
                      onClick={() => setDestText(np.address || np.name)}
                      className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white shrink-0 cursor-pointer"
                    >
                      Pilih Tujuan
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {locationHistory.length > 0 && (
            <div className={`rounded-2xl border p-4 space-y-2 ${cardSurface}`}>
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-emerald-400" />
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Riwayat Koordinat Lokasi Perangkat (Tercatat)
                </p>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {locationHistory.slice(0, 8).map((loc) => (
                  <div
                    key={loc.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800/80 px-3 py-1.5 text-xs tabular-nums"
                  >
                    <span>
                      {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)} ({loc.role})
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      {new Date(loc.recordedAt).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
