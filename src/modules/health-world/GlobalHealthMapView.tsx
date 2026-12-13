import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Crosshair,
  Globe,
  Hospital,
  MapPin,
  Search,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import type { HealthHospitalItem } from '../../types/ecosystem.ts';

interface GlobalHealthMapViewProps {
  mapsApiKey: string;
  hospitals: HealthHospitalItem[];
  locationConsent: boolean;
  onRequestConsent: () => void;
}

interface HealthPlaceMarker {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  category: string;
}

interface AutocompleteItem {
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

const MEDICAL_MAP_CATEGORIES = [
  { key: 'Hospital', label: 'Rumah Sakit', query: 'Hospital Rumah Sakit IGD' },
  { key: 'Clinic', label: 'Klinik', query: 'Medical Clinic Klinik' },
  { key: 'Pharmacy', label: 'Apotek', query: 'Pharmacy Apotek' },
  { key: 'Laboratory', label: 'Laboratorium', query: 'Medical Laboratory Klinik Lab' },
  { key: 'Doctor', label: 'Dokter', query: 'Doctor Practice Praktek Dokter' },
  { key: 'Ambulance', label: 'Ambulans', query: 'Ambulance Emergency Service' },
  { key: 'Blood Bank', label: 'Bank Darah', query: 'Blood Bank Unit Donor Darah PMI' },
  { key: 'Health Center', label: 'Puskesmas / Health Center', query: 'Puskesmas Community Health Center' },
];

const HealthMapBridge: React.FC<{
  searchInput: string;
  categoryTrigger: { key: string; query: string; nonce: number } | null;
  userGps: { lat: number; lng: number } | null;
  viewportTarget: { center: { lat: number; lng: number }; zoom: number; nonce: number } | null;
  onPlacesFound: (places: HealthPlaceMarker[]) => void;
  onFocusPlace: (place: HealthPlaceMarker) => void;
  onStatusChange: (msg: string) => void;
}> = ({
  searchInput,
  categoryTrigger,
  userGps,
  viewportTarget,
  onPlacesFound,
  onFocusPlace,
  onStatusChange,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<unknown>(null);
  const [suggestions, setSuggestions] = useState<AutocompleteItem[]>([]);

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

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!placesLib || trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const lib = placesLib as unknown as {
          AutocompleteSessionToken?: new () => unknown;
          AutocompleteSuggestion?: {
            fetchAutocompleteSuggestions: (req: Record<string, unknown>) => Promise<{
              suggestions: AutocompleteItem[];
            }>;
          };
        };
        if (!lib.AutocompleteSuggestion) return;
        if (!sessionTokenRef.current && lib.AutocompleteSessionToken) {
          sessionTokenRef.current = new lib.AutocompleteSessionToken();
        }
        const { suggestions: list } = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          ...(userGps ? { origin: userGps } : {}),
        });
        setSuggestions(list || []);
      } catch {
        setSuggestions([]);
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [placesLib, searchInput, userGps]);

  useEffect(() => {
    if (!placesLib || !categoryTrigger) return;
    const runSearch = async () => {
      try {
        onStatusChange(`Mencari ${categoryTrigger.key} resmi via Google Places API...`);
        const lib = placesLib as unknown as {
          Place?: {
            searchByText: (req: Record<string, unknown>) => Promise<{
              places?: Array<{
                id?: string;
                displayName?: string;
                formattedAddress?: string;
                location?: { lat: () => number; lng: () => number };
              }>;
            }>;
          };
        };
        if (!lib.Place?.searchByText) {
          onStatusChange('Places Library sedang dimuat.');
          return;
        }
        const center = map?.getCenter();
        const bias = userGps || (center ? { lat: center.lat(), lng: center.lng() } : { lat: -6.2, lng: 106.8166 });
        const { places } = await lib.Place.searchByText({
          textQuery: categoryTrigger.query,
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          locationBias: {
            center: bias,
            radius: 15000,
          },
          maxResultCount: 12,
        });
        const mapped: HealthPlaceMarker[] = (places || [])
          .filter((p) => p.location)
          .map((p, idx) => ({
            id: p.id || `place-${idx}`,
            name: String(p.displayName || categoryTrigger.key),
            address: String(p.formattedAddress || ''),
            lat: p.location!.lat(),
            lng: p.location!.lng(),
            category: categoryTrigger.key,
          }));
        onPlacesFound(mapped);
        if (mapped[0] && map) {
          map.panTo({ lat: mapped[0].lat, lng: mapped[0].lng });
          map.setZoom(13);
        }
        onStatusChange(
          mapped.length
            ? `Ditemukan ${mapped.length} fasilitas "${categoryTrigger.key}" dari Google Maps Places API.`
            : `Tidak ada hasil "${categoryTrigger.key}" di area peta saat ini. Geser peta atau perbesar jangkauan.`
        );
      } catch (err) {
        onStatusChange(
          `Pencarian Places API gagal: ${err instanceof Error ? err.message : 'Periksa API key / kuota'}`
        );
      }
    };
    runSearch();
  }, [categoryTrigger, map, onPlacesFound, onStatusChange, placesLib, userGps]);

  if (!suggestions.length) return null;

  return (
    <div className="absolute top-16 left-4 right-4 sm:right-auto sm:w-96 z-20 rounded-xl border border-blue-500/40 bg-[#060E1F]/95 shadow-2xl divide-y divide-slate-800 max-h-64 overflow-y-auto">
      {suggestions.map((item, idx) => {
        const text = item.placePrediction?.text?.text || '';
        return (
          <button
            key={`${text}-${idx}`}
            type="button"
            onClick={async () => {
              try {
                const place = item.placePrediction?.toPlace();
                if (!place) return;
                await place.fetchFields({
                  fields: ['displayName', 'formattedAddress', 'location'],
                });
                const lib = placesLib as unknown as {
                  AutocompleteSessionToken?: new () => unknown;
                };
                if (lib?.AutocompleteSessionToken) {
                  sessionTokenRef.current = new lib.AutocompleteSessionToken();
                }
                if (place.location) {
                  const pos = { lat: place.location.lat(), lng: place.location.lng() };
                  const marker: HealthPlaceMarker = {
                    id: `selected-${Date.now()}`,
                    name: String(place.displayName || text),
                    address: String(place.formattedAddress || ''),
                    lat: pos.lat,
                    lng: pos.lng,
                    category: 'Selected Place',
                  };
                  onFocusPlace(marker);
                  map?.panTo(pos);
                  map?.setZoom(15);
                  setSuggestions([]);
                }
              } catch {
                setSuggestions([]);
              }
            }}
            className="w-full text-left px-3.5 py-2.5 text-xs text-slate-100 hover:bg-blue-600/30 transition-colors cursor-pointer"
          >
            {text}
          </button>
        );
      })}
    </div>
  );
};

export const GlobalHealthMapView: React.FC<GlobalHealthMapViewProps> = ({
  mapsApiKey,
  hospitals,
  locationConsent,
  onRequestConsent,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [categoryTrigger, setCategoryTrigger] = useState<{
    key: string;
    query: string;
    nonce: number;
  } | null>(null);
  const [userGps, setUserGps] = useState<{ lat: number; lng: number } | null>(null);
  const [viewportTarget, setViewportTarget] = useState<{
    center: { lat: number; lng: number };
    zoom: number;
    nonce: number;
  } | null>(null);
  const [livePlaces, setLivePlaces] = useState<HealthPlaceMarker[]>([]);
  const [selectedMarker, setSelectedMarker] = useState<HealthPlaceMarker | null>(null);
  const [statusMessage, setStatusMessage] = useState(
    'Pilih kategori fasilitas atau gunakan pencarian untuk menemukan Rumah Sakit, Klinik, Apotek, Lab, Dokter, Ambulans & Bank Darah.'
  );

  const handleLocateMe = () => {
    if (!locationConsent) {
      onRequestConsent();
      setStatusMessage('Aktifkan izin lokasi (Consent Peta) terlebih dahulu untuk melindungi privasi lokasi Anda.');
      return;
    }
    if (!navigator.geolocation) {
      setStatusMessage('Peramban tidak mendukung Geolocation.');
      return;
    }
    setStatusMessage('Meminta posisi GPS perangkat...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserGps(coords);
        setStatusMessage(`Lokasi GPS terdeteksi (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}).`);
      },
      (err) => {
        setStatusMessage(`Izin GPS ditolak atau gagal: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const validHospitalPins = hospitals.filter(
    (h) => typeof h.latitude === 'number' && typeof h.longitude === 'number'
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-blue-500/30 bg-[#08152E] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-400" />
              Global Health Map — Peta Fasilitas Kesehatan Dunia
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Terintegrasi Google Maps Platform (Places API) untuk fasilitas nyata + node portal resmi yang tersimpan di database.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={`rounded-md px-2.5 py-1 font-bold border ${
                mapsApiKey
                  ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                  : 'bg-amber-950/70 border-amber-500/50 text-amber-200'
              }`}
            >
              Google Maps API: {mapsApiKey ? 'TERINTEGRASI' : 'BELUM TERINTEGRASI'}
            </span>
            <span className="rounded-md bg-slate-900 border border-slate-700 px-2.5 py-1 text-slate-300">
              Update Data: 2026-11-29
            </span>
          </div>
        </div>

        {/* Consent & Search Bar */}
        {!locationConsent && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
            <span className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              Privasi Lokasi: Aktifkan persetujuan lokasi jika ingin memusatkan peta ke GPS perangkat Anda.
            </span>
            <button
              type="button"
              onClick={onRequestConsent}
              className="rounded-lg bg-amber-500 hover:bg-amber-400 text-[#060E1F] font-bold px-3 py-1.5 text-xs cursor-pointer"
            >
              Aktifkan Consent Lokasi
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Ketik nama rumah sakit, klinik, apotek, atau kota tujuan..."
              className="w-full rounded-xl border border-slate-700 bg-[#060E1F] pl-9 pr-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleLocateMe}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Crosshair className="w-4 h-4" />
            Lokasi Saya
          </button>
          <button
            type="button"
            onClick={() =>
              setViewportTarget({ center: { lat: -2.5, lng: 118 }, zoom: 4, nonce: Date.now() })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Hospital className="w-4 h-4 text-emerald-400" />
            Indonesia
          </button>
          <button
            type="button"
            onClick={() =>
              setViewportTarget({ center: { lat: 20, lng: 10 }, zoom: 2, nonce: Date.now() })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Globe className="w-4 h-4 text-sky-400" />
            Dunia
          </button>
        </div>

        {/* 8 Required Medical Categories */}
        <div className="flex flex-wrap gap-1.5">
          {MEDICAL_MAP_CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() =>
                setCategoryTrigger({ key: cat.key, query: cat.query, nonce: Date.now() })
              }
              className="rounded-lg border border-blue-500/35 bg-[#0D1F44] hover:bg-emerald-600 hover:border-emerald-400 px-2.5 py-1.5 text-[11px] font-semibold text-blue-100 hover:text-white transition-colors cursor-pointer"
            >
              {cat.label}
            </button>
          ))}
        </div>

        <p className="text-[11px] text-emerald-300 font-medium">{statusMessage}</p>
      </div>

      {/* Map Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 relative h-[430px] rounded-2xl border border-blue-500/30 overflow-hidden bg-[#060E1F]">
          {mapsApiKey ? (
            <APIProvider apiKey={mapsApiKey}>
              <GoogleMap
                defaultCenter={{ lat: -6.2, lng: 106.8166 }}
                defaultZoom={11}
                mapId="GENVAR_HEALTH_WORLD_MAP"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                className="w-full h-full"
                gestureHandling="greedy"
              >
                <HealthMapBridge
                  searchInput={searchInput}
                  categoryTrigger={categoryTrigger}
                  userGps={userGps}
                  viewportTarget={viewportTarget}
                  onPlacesFound={(places) => {
                    setLivePlaces(places);
                    if (places[0]) setSelectedMarker(places[0]);
                  }}
                  onFocusPlace={(place) => {
                    setLivePlaces((prev) => [place, ...prev.slice(0, 11)]);
                    setSelectedMarker(place);
                  }}
                  onStatusChange={setStatusMessage}
                />

                {userGps && (
                  <AdvancedMarker position={userGps} title="Posisi Anda">
                    <Pin background="#10B981" glyphColor="#FFFFFF" borderColor="#064E3B" />
                  </AdvancedMarker>
                )}

                {validHospitalPins.map((h) => (
                  <AdvancedMarker
                    key={`hosp-${h.id}`}
                    position={{ lat: h.latitude!, lng: h.longitude! }}
                    title={h.name}
                    onClick={() =>
                      setSelectedMarker({
                        id: `db-${h.id}`,
                        name: h.name,
                        address: h.address || `${h.city}, ${h.country}`,
                        lat: h.latitude!,
                        lng: h.longitude!,
                        category: `${h.facilityType} (${h.sourceName})`,
                      })
                    }
                  >
                    <Pin background="#2563EB" glyphColor="#FFFFFF" borderColor="#1E3A8A" />
                  </AdvancedMarker>
                ))}

                {livePlaces.map((p) => (
                  <AdvancedMarker
                    key={p.id}
                    position={{ lat: p.lat, lng: p.lng }}
                    title={p.name}
                    onClick={() => setSelectedMarker(p)}
                  >
                    <Pin background="#059669" glyphColor="#FFFFFF" borderColor="#065F46" />
                  </AdvancedMarker>
                ))}
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
              <Stethoscope className="w-10 h-10 text-amber-400" />
              <p className="text-sm font-bold text-white">Google Maps Key Belum Tersedia</p>
              <p className="text-xs text-slate-300 max-w-md">
                Pencarian langsung Places API memerlukan kunci Google Maps Platform yang aktif di konfigurasi server. Anda tetap dapat menelusuri direktori rumah sakit & portal resmi pada tab Jaringan Rumah Sakit.
              </p>
            </div>
          )}
        </div>

        {/* Results Side Panel */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#08152E] p-4 flex flex-col max-h-[430px]">
          <h3 className="text-sm font-bold text-white mb-2 flex items-center justify-between">
            <span>Hasil & Detail Lokasi</span>
            <span className="text-[11px] font-mono text-emerald-300">
              {livePlaces.length + validHospitalPins.length} Pin
            </span>
          </h3>

          {selectedMarker && (
            <div className="mb-3 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs space-y-1">
              <p className="font-bold text-white">{selectedMarker.name}</p>
              <p className="text-emerald-300 text-[11px]">{selectedMarker.category}</p>
              <p className="text-slate-300">{selectedMarker.address || 'Alamat tersedia di Google Maps'}</p>
              <p className="text-[10px] font-mono text-slate-400">
                {selectedMarker.lat.toFixed(5)}, {selectedMarker.lng.toFixed(5)}
              </p>
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {livePlaces.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedMarker(p);
                  setViewportTarget({ center: { lat: p.lat, lng: p.lng }, zoom: 15, nonce: Date.now() });
                }}
                className="w-full text-left rounded-xl border border-slate-800 bg-[#060E1F] hover:border-emerald-500/60 p-2.5 text-xs cursor-pointer"
              >
                <p className="font-semibold text-white truncate">{p.name}</p>
                <p className="text-[11px] text-emerald-400">{p.category} • Google Places API</p>
                <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{p.address}</p>
              </button>
            ))}

            {validHospitalPins.map((h) => (
              <button
                key={`list-${h.id}`}
                type="button"
                onClick={() => {
                  const m: HealthPlaceMarker = {
                    id: `db-${h.id}`,
                    name: h.name,
                    address: h.address || `${h.city}, ${h.country}`,
                    lat: h.latitude!,
                    lng: h.longitude!,
                    category: h.facilityType,
                  };
                  setSelectedMarker(m);
                  setViewportTarget({ center: { lat: m.lat, lng: m.lng }, zoom: 11, nonce: Date.now() });
                }}
                className="w-full text-left rounded-xl border border-slate-800 bg-[#060E1F] hover:border-blue-500/60 p-2.5 text-xs cursor-pointer"
              >
                <p className="font-semibold text-white truncate">{h.name}</p>
                <p className="text-[11px] text-sky-300">
                  {h.country} • {h.apiIntegrationStatus}
                </p>
                <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{h.address}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
