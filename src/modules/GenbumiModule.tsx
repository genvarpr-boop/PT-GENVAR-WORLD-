import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CloudRain,
  Compass,
  Globe,
  Layers,
  MapPin,
  Moon,
  Plus,
  RefreshCw,
  Satellite,
  Sun,
} from 'lucide-react';
import { GenbumiEarth3D, type GlobePinItem } from '../components/expansion/GenbumiEarth3D.tsx';
import { megaApiFetch } from '../components/mega/mega-types.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  ExpansionGenbumiEarthquake,
  ExpansionGenbumiWeather,
} from '../types/ecosystem.ts';

interface SpaceTelemetryResponse {
  solar: { subsolarLat: number; subsolarLon: number; utcIso: string; dataKind: string };
  lunar: { phaseName: string; illuminationPct: number; cycleDay: number; dataKind: string };
  iss: {
    status: 'LIVE' | 'BELUM_TERHUBUNG';
    latitude: number;
    longitude: number;
    altitudeKm: number;
    velocityKmh: number;
    visibility: string;
    timestamp: string;
  };
  nasaApod: {
    status: 'LIVE' | 'BELUM_TERHUBUNG';
    title: string;
    date: string;
    explanation: string;
    imageUrl: string;
    copyright: string;
  };
  satellitesCatalog: Array<{ name: string; agency: string; orbit: string; status: string }>;
}

interface CustomPinRecord {
  id: number;
  title: string;
  locationLabel: string;
  latitude: number;
  longitude: number;
  payloadJson?: { kind?: string; notes?: string };
}

export const GenbumiModule: React.FC<{ onBackHome: () => void }> = ({ onBackHome }) => {
  const { firebaseUser } = useAuth();
  const [tab, setTab] = useState<'globe' | 'earthquakes' | 'weather' | 'space'>('globe');

  const [latestQuake, setLatestQuake] = useState<ExpansionGenbumiEarthquake | null>(null);
  const [quakeHistory, setQuakeHistory] = useState<ExpansionGenbumiEarthquake[]>([]);
  const [quakeSourceStatus, setQuakeSourceStatus] = useState<string>('');
  const [quakeNote, setQuakeNote] = useState<string>('');
  const [locations, setLocations] = useState<Array<{ name: string; country: string; kind: string; lat: number; lon: number; info: string }>>([]);
  const [customPins, setCustomPins] = useState<CustomPinRecord[]>([]);

  const [weather, setWeather] = useState<ExpansionGenbumiWeather | null>(null);
  const [space, setSpace] = useState<SpaceTelemetryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showClouds, setShowClouds] = useState(true);
  const [showRainAnim, setShowRainAnim] = useState(false);
  const [selectedPin, setSelectedPin] = useState<GlobePinItem | null>(null);
  const [pinSearch, setPinSearch] = useState('');

  // Custom Pin form
  const [pinTitle, setPinTitle] = useState('');
  const [pinLat, setPinLat] = useState('-6.2088');
  const [pinLon, setPinLon] = useState('106.8456');
  const [pinNotes, setPinNotes] = useState('');
  const [pinNotice, setPinNotice] = useState('');

  const loadWeatherFor = async (lat: number, lon: number, label: string, country: string) => {
    try {
      const data = await megaApiFetch<{ weather: ExpansionGenbumiWeather }>(
        `/api/expansion/genbumi/weather?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&label=${encodeURIComponent(label)}&country=${encodeURIComponent(country)}`
      );
      setWeather(data.weather);
      if (data.weather.precipitationMm > 0 || data.weather.weatherCode >= 51) {
        setShowRainAnim(true);
      }
    } catch {
      // Weather fetch fallback handled in UI
    }
  };

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [quakeRes, spaceRes] = await Promise.all([
        megaApiFetch<{
          latest: ExpansionGenbumiEarthquake | null;
          history: ExpansionGenbumiEarthquake[];
          sourceStatus: string;
          errorNote: string;
          locations: Array<{ name: string; country: string; kind: string; lat: number; lon: number; info: string }>;
          customPins: CustomPinRecord[];
        }>('/api/expansion/genbumi/earthquakes'),
        megaApiFetch<{ space: SpaceTelemetryResponse }>('/api/expansion/genbumi/space'),
      ]);
      setLatestQuake(quakeRes.latest);
      setQuakeHistory(quakeRes.history || []);
      setQuakeSourceStatus(quakeRes.sourceStatus);
      setQuakeNote(quakeRes.errorNote || '');
      setLocations(quakeRes.locations || []);
      setCustomPins(quakeRes.customPins || []);
      setSpace(spaceRes.space);

      await loadWeatherFor(-6.2088, 106.8456, 'Jakarta', 'Indonesia');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat GENBUMI.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const allPins: GlobePinItem[] = useMemo(() => {
    const list: GlobePinItem[] = [];
    locations.forEach((loc, i) => {
      list.push({
        id: `loc-${i}`,
        name: loc.name,
        country: loc.country,
        kind: loc.kind,
        lat: loc.lat,
        lon: loc.lon,
        info: loc.info,
        pinType: 'location',
      });
    });
    if (latestQuake && (latestQuake.latitude !== 0 || latestQuake.longitude !== 0)) {
      list.push({
        id: latestQuake.id,
        name: `Gempa M ${latestQuake.magnitude} — ${latestQuake.region}`,
        country: 'Indonesia (BMKG)',
        kind: `Kedalaman ${latestQuake.depthKm}`,
        lat: latestQuake.latitude,
        lon: latestQuake.longitude,
        info: `${latestQuake.occurredAt} · ${latestQuake.potential} · Dirasakan: ${latestQuake.felt}`,
        pinType: 'earthquake',
      });
    }
    if (space?.iss?.status === 'LIVE') {
      list.push({
        id: 'iss-live',
        name: 'ISS (International Space Station)',
        country: 'Orbit LEO',
        kind: `Alt ${space.iss.altitudeKm} km · ${space.iss.velocityKmh} km/j`,
        lat: space.iss.latitude,
        lon: space.iss.longitude,
        info: `Telemetri langsung ISS (${space.iss.visibility})`,
        pinType: 'iss',
      });
    }
    customPins.forEach((p) => {
      list.push({
        id: `custom-${p.id}`,
        name: p.title,
        country: p.locationLabel,
        kind: p.payloadJson?.kind || 'Penanda Pengguna',
        lat: p.latitude,
        lon: p.longitude,
        info: p.payloadJson?.notes || 'Penanda geospasial tersimpan di PostgreSQL.',
        pinType: 'custom',
      });
    });
    return list;
  }, [locations, latestQuake, space, customPins]);

  const filteredPins = useMemo(() => {
    const q = pinSearch.trim().toLowerCase();
    if (!q) return allPins;
    return allPins.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.country.toLowerCase().includes(q) ||
        p.kind.toLowerCase().includes(q)
    );
  }, [allPins, pinSearch]);

  const handleSelectPin = (pin: GlobePinItem) => {
    setSelectedPin(pin);
    loadWeatherFor(pin.lat, pin.lon, pin.name, pin.country);
  };

  const handleSaveCustomPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinNotice('');
    try {
      const res = await megaApiFetch<{ pin: CustomPinRecord }>('/api/expansion/genbumi/pins', {
        method: 'POST',
        body: JSON.stringify({
          title: pinTitle,
          locationLabel: pinTitle,
          latitude: Number(pinLat),
          longitude: Number(pinLon),
          kind: 'Penanda Kustom',
          notes: pinNotes,
        }),
      });
      setCustomPins((prev) => [res.pin, ...prev]);
      setPinTitle('');
      setPinNotes('');
      setPinNotice('Penanda lokasi berhasil disimpan ke peta Bumi 3D.');
    } catch (err) {
      setPinNotice(err instanceof Error ? err.message : 'Silakan masuk terlebih dahulu untuk menyimpan penanda.');
    }
  };

  const highQuakeAlert = latestQuake && (latestQuake.magnitude >= 5.0 || /tsunami/i.test(latestQuake.potential));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Ekosistem PT GENVAR WORLD
          </button>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-700 to-emerald-600 flex items-center justify-center text-white shadow-lg">
              <Globe className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white">
                GENBUMI — Global Earth Intelligence
              </h1>
              <p className="text-xs text-slate-300">
                Bola Bumi 3D Siang/Malam UTC · Gempa BMKG Resmi · Cuaca Global Open-Meteo · Satelit & Antariksa
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-blue-500/50 bg-blue-600/20 px-4 py-2 text-xs font-bold text-blue-200 hover:bg-blue-600/30 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Segarkan Data Bumi Langsung
        </button>
      </div>

      {/* Honest Data Provenance Bar */}
      <div className="rounded-xl border border-slate-800 bg-[#071224] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
        <span>
          Sumber Transparan: Gempa ={' '}
          <strong className="text-emerald-400">{quakeSourceStatus || 'Memuat...'}</strong> · Cuaca ={' '}
          <strong className="text-cyan-300">
            {weather?.dataKind === 'live' ? 'LIVE Open-Meteo' : 'BELUM TERHUBUNG'}
          </strong>{' '}
          · ISS ={' '}
          <strong className="text-blue-300">{space?.iss?.status || 'Memuat...'}</strong> · Siang/Malam & Bulan ={' '}
          <strong className="text-amber-300">Kalkulasi Astronomi UTC</strong>
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-red-700 bg-red-950/60 p-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {highQuakeAlert && latestQuake && (
        <div className="rounded-xl border border-red-500/70 bg-red-950/70 p-4 flex items-start gap-3 text-xs text-red-100">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">
              Peringatan Gempa BMKG: M {latestQuake.magnitude} — {latestQuake.region}
            </p>
            <p className="mt-0.5 text-red-200">
              Waktu: {latestQuake.occurredAt} · Kedalaman: {latestQuake.depthKm} · Potensi: {latestQuake.potential}
            </p>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'globe', label: 'A. Bola Bumi 3D & Lokasi', icon: Globe },
          { id: 'earthquakes', label: 'B. Gempa Bumi BMKG', icon: Activity },
          { id: 'weather', label: 'C. Cuaca Dunia & Prakiraan 7 Hari', icon: CloudRain },
          { id: 'space', label: 'D. Satelit, ISS, Matahari, Bulan & NASA', icon: Satellite },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: 3D GLOBE */}
      {tab === 'globe' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-3">
            <GenbumiEarth3D
              pins={filteredPins}
              subsolarLat={space?.solar.subsolarLat ?? 0}
              subsolarLon={space?.solar.subsolarLon ?? 106.8}
              showClouds={showClouds}
              showWeatherRain={showRainAnim}
              selectedPinId={selectedPin?.id || null}
              onSelectPin={handleSelectPin}
            />

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowClouds((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  showClouds ? 'border-blue-500 bg-blue-950/60 text-blue-200' : 'border-slate-800 bg-[#0B1A33] text-slate-400'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> Lapisan Awan: {showClouds ? 'Aktif' : 'Nonaktif'}
              </button>
              <button
                type="button"
                onClick={() => setShowRainAnim((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  showRainAnim ? 'border-cyan-500 bg-cyan-950/60 text-cyan-200' : 'border-slate-800 bg-[#0B1A33] text-slate-400'
                }`}
              >
                <CloudRain className="w-3.5 h-3.5" /> Partikel Hujan/Badai: {showRainAnim ? 'Aktif' : 'Standby'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            {/* Selected pin & live weather card */}
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-emerald-400" />
                {selectedPin ? selectedPin.name : weather ? `${weather.locationName} (${weather.country})` : 'Pilih Lokasi di Bumi 3D'}
              </h2>
              {selectedPin && (
                <div className="text-xs text-slate-300 space-y-1">
                  <p className="text-blue-300 font-semibold">{selectedPin.kind} · {selectedPin.country}</p>
                  <p className="font-mono-tabular text-[11px] text-slate-400">
                    Koordinat: {selectedPin.lat.toFixed(3)}°, {selectedPin.lon.toFixed(3)}°
                  </p>
                  <p>{selectedPin.info}</p>
                </div>
              )}

              {weather && (
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-cyan-300">Cuaca Saat Ini</span>
                    <span className="text-[10px] text-slate-400">{weather.dataKind === 'live' ? 'Open-Meteo Live' : 'Offline'}</span>
                  </div>
                  <p className="text-lg font-extrabold font-mono-tabular text-white">
                    {weather.dataKind === 'live' ? `${weather.temperatureC}°C` : '—'} · {weather.conditionLabel}
                  </p>
                  <p className="text-slate-400 font-mono-tabular">
                    Kelembapan {weather.humidityPct}% · Angin {weather.windSpeedKmh} km/j · Hujan {weather.precipitationMm} mm
                  </p>
                  {weather.extremeAlert && (
                    <p className="text-amber-300 font-semibold">{weather.extremeAlert}</p>
                  )}
                </div>
              )}
            </div>

            {/* Searchable Locations list */}
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
              <input
                type="text"
                value={pinSearch}
                onChange={(e) => setPinSearch(e.target.value)}
                placeholder="Cari negara, kota, gunung, laut, gempa..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white focus:border-blue-500 outline-none"
              />
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {filteredPins.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPin(p)}
                    className={`w-full text-left rounded-lg px-2.5 py-2 text-xs transition-colors cursor-pointer flex items-center justify-between ${
                      selectedPin?.id === p.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-[#071224] text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate font-semibold">{p.name}</span>
                    <span className="text-[10px] opacity-80 shrink-0 ml-2">{p.country}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Save custom geographic pin */}
            <form onSubmit={handleSaveCustomPin} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2.5 text-xs">
              <p className="font-bold text-white flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-400" /> Tambah Penanda Bumi Kustom
              </p>
              <input
                type="text"
                required
                value={pinTitle}
                onChange={(e) => setPinTitle(e.target.value)}
                placeholder="Nama lokasi / gunung / pos pantau..."
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="any"
                  required
                  value={pinLat}
                  onChange={(e) => setPinLat(e.target.value)}
                  placeholder="Lat (-90..90)"
                  className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white font-mono-tabular outline-none"
                />
                <input
                  type="number"
                  step="any"
                  required
                  value={pinLon}
                  onChange={(e) => setPinLon(e.target.value)}
                  placeholder="Lon (-180..180)"
                  className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white font-mono-tabular outline-none"
                />
              </div>
              <input
                type="text"
                value={pinNotes}
                onChange={(e) => setPinNotes(e.target.value)}
                placeholder="Catatan singkat (opsional)"
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white outline-none"
              />
              <button
                type="submit"
                disabled={!firebaseUser}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2 font-bold text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {firebaseUser ? 'Simpan Penanda ke Peta' : 'Masuk untuk Simpan Pin'}
              </button>
              {pinNotice && <p className="text-[11px] text-emerald-300">{pinNotice}</p>}
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: BMKG EARTHQUAKES */}
      {tab === 'earthquakes' && (
        <div className="space-y-5">
          {quakeNote && (
            <div className="rounded-xl border border-amber-700/60 bg-amber-950/40 p-3 text-xs text-amber-200">
              {quakeNote}
            </div>
          )}

          {latestQuake ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5">
              <div className="lg:col-span-7 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-red-400">
                  Gempa Terkini BMKG ({latestQuake.dataKind.toUpperCase()})
                </p>
                <h2 className="text-xl font-extrabold text-white">{latestQuake.region}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                    <p className="text-slate-400">Magnitudo</p>
                    <p className="text-xl font-extrabold font-mono-tabular text-red-400">M {latestQuake.magnitude}</p>
                  </div>
                  <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                    <p className="text-slate-400">Kedalaman</p>
                    <p className="text-lg font-bold font-mono-tabular text-white">{latestQuake.depthKm}</p>
                  </div>
                  <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                    <p className="text-slate-400">Koordinat</p>
                    <p className="text-xs font-bold font-mono-tabular text-blue-300 mt-1">{latestQuake.coordinates}</p>
                  </div>
                  <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                    <p className="text-slate-400">Waktu</p>
                    <p className="text-xs font-semibold font-mono-tabular text-slate-200 mt-1">{latestQuake.occurredAt}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-300">
                  <strong>Potensi:</strong> {latestQuake.potential} · <strong>Dirasakan:</strong> {latestQuake.felt}
                </p>
                <p className="text-[11px] text-slate-400">Sumber resmi: {latestQuake.sourceName}</p>
              </div>
              <div className="lg:col-span-5 flex items-center justify-center bg-[#071224] rounded-xl border border-slate-800 p-3">
                {latestQuake.shakemapUrl ? (
                  <img
                    src={latestQuake.shakemapUrl}
                    alt="BMKG Shakemap"
                    className="max-h-64 rounded-lg object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <p className="text-xs text-slate-400">Peta guncangan (Shakemap) tidak tersedia untuk entri ini.</p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 text-xs text-slate-300">
              Data gempa langsung BMKG belum dapat dijangkau dari server ini dan belum ada snapshot tersimpan.
            </div>
          )}

          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Riwayat Gempa Signifikan (M ≥ 5.0 BMKG)</h3>
            {quakeHistory.length === 0 ? (
              <p className="text-xs text-slate-400">Tidak ada riwayat gempa yang dimuat.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">Waktu</th>
                      <th className="py-2 pr-3">Magnitudo</th>
                      <th className="py-2 pr-3">Kedalaman</th>
                      <th className="py-2 pr-3">Wilayah</th>
                      <th className="py-2">Potensi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {quakeHistory.map((q) => (
                      <tr key={q.id} className="hover:bg-[#071224]">
                        <td className="py-2.5 pr-3 font-mono-tabular text-slate-300">{q.occurredAt}</td>
                        <td className="py-2.5 pr-3 font-mono-tabular font-bold text-red-400">M {q.magnitude}</td>
                        <td className="py-2.5 pr-3 font-mono-tabular text-slate-300">{q.depthKm}</td>
                        <td className="py-2.5 pr-3 text-white font-semibold">{q.region}</td>
                        <td className="py-2.5 text-slate-400">{q.potential}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: GLOBAL WEATHER */}
      {tab === 'weather' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {locations.slice(0, 10).map((loc) => (
              <button
                key={loc.name}
                type="button"
                onClick={() => loadWeatherFor(loc.lat, loc.lon, loc.name, loc.country)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  weather?.locationName === loc.name
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
                }`}
              >
                {loc.name} ({loc.country})
              </button>
            ))}
          </div>

          {weather && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-cyan-400 font-semibold">{weather.sourceName}</p>
                  <h2 className="text-xl font-extrabold text-white mt-0.5">
                    {weather.locationName} — {weather.country}
                  </h2>
                </div>
                <div className="text-right font-mono-tabular">
                  <p className="text-3xl font-extrabold text-white">
                    {weather.dataKind === 'live' ? `${weather.temperatureC}°C` : 'BELUM TERHUBUNG'}
                  </p>
                  <p className="text-xs text-slate-300">{weather.conditionLabel}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                  <p className="text-slate-400">Kelembapan</p>
                  <p className="text-lg font-bold font-mono-tabular text-white">{weather.humidityPct}%</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                  <p className="text-slate-400">Kecepatan Angin</p>
                  <p className="text-lg font-bold font-mono-tabular text-white">{weather.windSpeedKmh} km/j</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                  <p className="text-slate-400">Curah Hujan Saat Ini</p>
                  <p className="text-lg font-bold font-mono-tabular text-cyan-300">{weather.precipitationMm} mm</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                  <p className="text-slate-400">Peringatan Ekstrem</p>
                  <p className="text-xs font-bold text-emerald-400 mt-1">
                    {weather.extremeAlert || 'Tidak ada peringatan ekstrem'}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-white mb-3">Prakiraan 7 Hari (Open-Meteo)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 text-xs">
                  {weather.dailyForecast.map((d) => (
                    <div key={d.date} className="rounded-xl border border-slate-800 bg-[#071224] p-3 space-y-1">
                      <p className="font-mono-tabular font-bold text-blue-300">{d.date}</p>
                      <p className="text-white font-semibold">{d.conditionLabel}</p>
                      <p className="font-mono-tabular text-slate-300">
                        {d.tempMinC}° – {d.tempMaxC}°C
                      </p>
                      <p className="font-mono-tabular text-cyan-400">Hujan: {d.precipMm} mm</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SATELLITES & SPACE */}
      {tab === 'space' && space && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Satellite className="w-4 h-4 text-cyan-400" /> Telemetri Langsung ISS (Zarya 25544)
                </h2>
                <span className="text-[11px] font-bold text-emerald-400">{space.iss.status}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs font-mono-tabular">
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                  <p className="text-slate-400">Lintang / Bujur</p>
                  <p className="text-sm font-bold text-white">
                    {space.iss.status === 'LIVE' ? `${space.iss.latitude}°, ${space.iss.longitude}°` : 'BELUM TERHUBUNG'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                  <p className="text-slate-400">Ketinggian & Kecepatan</p>
                  <p className="text-sm font-bold text-cyan-300">
                    {space.iss.status === 'LIVE' ? `${space.iss.altitudeKm} km · ${space.iss.velocityKmh} km/j` : '—'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1.5 text-xs">
                <p className="font-bold text-amber-300 flex items-center gap-1.5">
                  <Sun className="w-4 h-4" /> Posisi Matahari ({space.solar.dataKind})
                </p>
                <p className="text-white font-mono-tabular">
                  Titik Subsolar: {space.solar.subsolarLat}°, {space.solar.subsolarLon}°
                </p>
                <p className="text-slate-400 font-mono-tabular">UTC: {space.solar.utcIso}</p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1.5 text-xs">
                <p className="font-bold text-blue-300 flex items-center gap-1.5">
                  <Moon className="w-4 h-4" /> Fase Bulan ({space.lunar.dataKind})
                </p>
                <p className="text-white font-bold">{space.lunar.phaseName}</p>
                <p className="text-slate-300 font-mono-tabular">
                  Iluminasi: {space.lunar.illuminationPct}% · Hari ke-{space.lunar.cycleDay}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2.5 text-xs">
              <h3 className="font-bold text-white">Katalog Satelit Bumi & Nusantara</h3>
              {space.satellitesCatalog.map((sat) => (
                <div key={sat.name} className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-white">{sat.name}</p>
                    <p className="text-slate-400">{sat.agency} · {sat.orbit}</p>
                  </div>
                  <span className="text-[11px] font-semibold text-cyan-300 shrink-0">{sat.status}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">NASA Astronomy Picture of the Day (APOD)</h2>
              <span className={`text-[11px] font-bold ${space.nasaApod.status === 'LIVE' ? 'text-emerald-400' : 'text-amber-300'}`}>
                {space.nasaApod.status === 'LIVE' ? 'TERHUBUNG (NASA API)' : 'BELUM TERHUBUNG'}
              </span>
            </div>
            {space.nasaApod.imageUrl && (
              <img
                src={space.nasaApod.imageUrl}
                alt={space.nasaApod.title}
                className="w-full max-h-64 object-cover rounded-xl border border-slate-800"
                referrerPolicy="no-referrer"
              />
            )}
            <h3 className="text-base font-bold text-white">{space.nasaApod.title}</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{space.nasaApod.explanation}</p>
            <p className="text-[11px] text-slate-400">
              Tanggal: {space.nasaApod.date} · Kredit: {space.nasaApod.copyright}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
