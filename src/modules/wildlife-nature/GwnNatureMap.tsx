import React, { useMemo, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
} from '@vis.gl/react-google-maps';
import { Compass, Globe, Landmark, MapPin, Mountain, Search, ShieldAlert } from 'lucide-react';
import type {
  GwnConservationFacilityItem,
  GwnNatureDestinationItem,
} from '../../types/ecosystem.ts';

interface GwnNatureMapProps {
  mapsApiKey: string;
  facilities: GwnConservationFacilityItem[];
  destinations: GwnNatureDestinationItem[];
  onSelectFacility?: (fac: GwnConservationFacilityItem) => void;
  onSelectDestination?: (dest: GwnNatureDestinationItem) => void;
}

interface MapMarkerPoint {
  uid: string;
  kind: 'facility' | 'destination';
  title: string;
  subtitle: string;
  category: string;
  country: string;
  lat: number;
  lng: number;
  isSensitive: boolean;
  source: string;
  rawFacility?: GwnConservationFacilityItem;
  rawDestination?: GwnNatureDestinationItem;
}

const MAP_LAYERS = [
  { id: 'all', label: 'Semua Titik Global' },
  { id: 'facility', label: 'Kebun Binatang & Konservasi' },
  { id: 'mountain', label: 'Gunung & Pendakian' },
  { id: 'waterfall', label: 'Air Terjun & Curug' },
  { id: 'river_lake', label: 'Sungai & Danau' },
  { id: 'ocean_beach', label: 'Laut & Pantai' },
  { id: 'forest_agri', label: 'Hutan, Sawah & Bioma' },
];

export const GwnNatureMap: React.FC<GwnNatureMapProps> = ({
  mapsApiKey,
  facilities,
  destinations,
  onSelectFacility,
  onSelectDestination,
}) => {
  const [layer, setLayer] = useState('all');
  const [search, setSearch] = useState('');
  const [mapPreset, setMapPreset] = useState<'indonesia' | 'world'>('indonesia');
  const [selectedPoint, setSelectedPoint] = useState<MapMarkerPoint | null>(null);

  const allPoints = useMemo<MapMarkerPoint[]>(() => {
    const facPoints: MapMarkerPoint[] = facilities
      .filter((f) => Number.isFinite(f.latitude) && Number.isFinite(f.longitude) && (f.latitude !== 0 || f.longitude !== 0))
      .map((f) => ({
        uid: f.facilityUid,
        kind: 'facility',
        title: f.name,
        subtitle: `${f.city}, ${f.country}`,
        category: f.category,
        country: f.country,
        lat: f.latitude,
        lng: f.longitude,
        isSensitive: false,
        source: f.officialWebsite || 'Direktori Lembaga Konservasi',
        rawFacility: f,
      }));

    const destPoints: MapMarkerPoint[] = destinations
      .filter((d) => Number.isFinite(d.latitude) && Number.isFinite(d.longitude) && (d.latitude !== 0 || d.longitude !== 0))
      .map((d) => ({
        uid: d.destUid,
        kind: 'destination',
        title: d.name,
        subtitle: `${d.regionLocation}, ${d.country}`,
        category: d.category,
        country: d.country,
        lat: d.latitude,
        lng: d.longitude,
        isSensitive: d.isSensitiveHabitat,
        source: d.scientificSource,
        rawDestination: d,
      }));

    return [...facPoints, ...destPoints];
  }, [facilities, destinations]);

  const filteredPoints = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allPoints.filter((pt) => {
      if (layer === 'facility' && pt.kind !== 'facility') return false;
      if (layer === 'mountain' && pt.category !== 'mountain') return false;
      if (layer === 'waterfall' && pt.category !== 'waterfall') return false;
      if (layer === 'river_lake' && pt.category !== 'river' && pt.category !== 'lake') return false;
      if (layer === 'ocean_beach' && pt.category !== 'ocean' && pt.category !== 'beach') return false;
      if (layer === 'forest_agri' && pt.category !== 'forest_biome' && pt.category !== 'rice_field') return false;
      if (!q) return true;
      return (
        pt.title.toLowerCase().includes(q) ||
        pt.subtitle.toLowerCase().includes(q) ||
        pt.category.toLowerCase().includes(q)
      );
    });
  }, [allPoints, layer, search]);

  const centerConfig =
    mapPreset === 'indonesia'
      ? { center: { lat: -2.2, lng: 117.5 }, zoom: 5 }
      : { center: { lat: 12.0, lng: 22.0 }, zoom: 2 };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="rounded-2xl border border-emerald-800/70 bg-[#082B20] p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-400" />
              Peta Satwa, Kebun Binatang &amp; Wisata Alam Dunia ({filteredPoints.length} Titik)
            </h3>
            <p className="text-xs text-emerald-100/75 mt-0.5">
              Menampilkan titik terverifikasi kebun binatang, taman nasional, gunung, air terjun, sungai, laut, dan bioma bumi. Habitat satwa terancam sensitif dilindungi koordinatnya.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMapPreset('indonesia')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                mapPreset === 'indonesia'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-emerald-700 bg-[#0B3D2E] text-emerald-200'
              }`}
            >
              Fokus Nusantara
            </button>
            <button
              type="button"
              onClick={() => setMapPreset('world')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                mapPreset === 'world'
                  ? 'bg-sky-600 text-white'
                  : 'border border-emerald-700 bg-[#0B3D2E] text-emerald-200'
              }`}
            >
              Peta Dunia Global
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari gunung, kebun binatang, air terjun, sungai, laut, atau negara..."
              className="w-full rounded-xl border border-emerald-700/70 bg-[#0B3D2E] pl-9 pr-3 py-2 text-xs text-white placeholder:text-emerald-200/50"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MAP_LAYERS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLayer(l.id)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                  layer === l.id
                    ? 'bg-amber-500 text-[#0B3D2E]'
                    : 'border border-emerald-700/70 bg-[#0B3D2E] text-emerald-100 hover:bg-[#145A32]'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Google Maps Canvas or Clean Directory Fallback */}
      <div className="rounded-2xl border border-emerald-700/60 bg-[#062219] overflow-hidden h-[430px] relative">
        {mapsApiKey ? (
          <APIProvider apiKey={mapsApiKey}>
            <GoogleMap
              key={mapPreset}
              mapId="DEMO_MAP_ID"
              defaultCenter={centerConfig.center}
              defaultZoom={centerConfig.zoom}
              mapTypeId="terrain"
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              className="w-full h-full"
            >
              {filteredPoints.map((pt) => {
                const pinColor =
                  pt.kind === 'facility'
                    ? '#D4AF37'
                    : pt.category === 'ocean' || pt.category === 'beach'
                    ? '#0EA5E9'
                    : '#1E8449';
                return (
                  <AdvancedMarker
                    key={pt.uid}
                    position={{ lat: pt.lat, lng: pt.lng }}
                    title={pt.title}
                    onClick={() => setSelectedPoint(pt)}
                  >
                    <Pin background={pinColor} borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                  </AdvancedMarker>
                );
              })}

              {selectedPoint && (
                <InfoWindow
                  position={{ lat: selectedPoint.lat, lng: selectedPoint.lng }}
                  onCloseClick={() => setSelectedPoint(null)}
                >
                  <div className="p-1 max-w-[230px] text-slate-900 space-y-1.5">
                    <p className="text-xs font-extrabold">{selectedPoint.title}</p>
                    <p className="text-[11px] text-slate-600">{selectedPoint.subtitle}</p>
                    <p className="text-[10px] text-emerald-700 font-semibold uppercase">
                      {selectedPoint.kind === 'facility' ? 'Lembaga Konservasi' : selectedPoint.category}
                    </p>
                    {selectedPoint.isSensitive && (
                      <p className="text-[10px] text-amber-700 font-semibold">
                        Koordinat dibulatkan untuk melindungi habitat sensitif.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedPoint.rawFacility) onSelectFacility?.(selectedPoint.rawFacility);
                        if (selectedPoint.rawDestination) onSelectDestination?.(selectedPoint.rawDestination);
                      }}
                      className="mt-1 rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                    >
                      Lihat Detail Lengkap
                    </button>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </APIProvider>
        ) : (
          <div className="w-full h-full overflow-y-auto p-5 space-y-4">
            <div className="rounded-xl border border-amber-400/50 bg-amber-500/10 p-3 flex items-start gap-2.5">
              <Compass className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-100">
                <p className="font-bold">Direktori Koordinat Geospasial Aktif (Google Maps Key Belum Terpasang)</p>
                <p className="text-amber-200/80 mt-0.5">
                  Tambahkan <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> atau{' '}
                  <code className="font-mono">GOOGLE_MAPS_API_KEY</code> pada server untuk menampilkan kanvas peta satelit &amp; topografi interaktif. Seluruh koordinat asli tetap tersedia di daftar di bawah.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredPoints.slice(0, 24).map((pt) => (
                <button
                  key={pt.uid}
                  type="button"
                  onClick={() => {
                    if (pt.rawFacility) onSelectFacility?.(pt.rawFacility);
                    if (pt.rawDestination) onSelectDestination?.(pt.rawDestination);
                  }}
                  className="rounded-xl border border-emerald-700/60 bg-[#0B3D2E] p-3 text-left hover:border-amber-400 transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-amber-300">
                      {pt.kind === 'facility' ? 'Konservasi / Zoo' : pt.category}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-emerald-200/80">
                      {pt.lat.toFixed(2)}, {pt.lng.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-white truncate">{pt.title}</p>
                  <p className="text-[11px] text-emerald-100/75 truncate">{pt.subtitle}</p>
                  {pt.isSensitive && (
                    <p className="text-[10px] text-amber-300 flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" /> Koordinat dibulatkan (habitat sensitif)
                    </p>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Selected Quick Detail Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl border border-emerald-800/70 bg-[#082B20] p-3 flex items-center gap-2.5">
          <Landmark className="w-4 h-4 text-amber-300 shrink-0" />
          <div>
            <p className="font-bold text-white tabular-nums">{facilities.length} Lembaga Konservasi</p>
            <p className="text-[11px] text-emerald-200/75">Pin Emas pada peta</p>
          </div>
        </div>
        <div className="rounded-xl border border-emerald-800/70 bg-[#082B20] p-3 flex items-center gap-2.5">
          <Mountain className="w-4 h-4 text-emerald-400 shrink-0" />
          <div>
            <p className="font-bold text-white tabular-nums">{destinations.length} Keajaiban Alam</p>
            <p className="text-[11px] text-emerald-200/75">Pin Hijau / Biru Laut</p>
          </div>
        </div>
        <div className="rounded-xl border border-emerald-800/70 bg-[#082B20] p-3 flex items-center gap-2.5">
          <MapPin className="w-4 h-4 text-sky-400 shrink-0" />
          <div>
            <p className="font-bold text-white">Privasi Habitat Terancam</p>
            <p className="text-[11px] text-emerald-200/75">Anti-poaching GPS rounding aktif</p>
          </div>
        </div>
      </div>
    </div>
  );
};
