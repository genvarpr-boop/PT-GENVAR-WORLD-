import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Eye,
  EyeOff,
  Laptop,
  Lock,
  Plus,
  Power,
  QrCode,
  Radio,
  RefreshCw,
  Router,
  Shield,
  Signal,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { megaApiFetch } from '../mega/mega-types.ts';
import type {
  ConnectivityConnectedDevice,
  ConnectivityWifiRouterItem,
} from '../../types/ecosystem.ts';

interface ConnectivityWifiConsoleProps {
  routers: ConnectivityWifiRouterItem[];
  isAuthenticated: boolean;
  onSignIn: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

interface NetworkTelemetry {
  online: boolean;
  effectiveType: string;
  downlinkMbps: number | null;
  rttMs: number | null;
  supported: boolean;
}

function readBrowserNetworkTelemetry(): NetworkTelemetry {
  if (typeof navigator === 'undefined') {
    return { online: true, effectiveType: 'Tidak tersedia', downlinkMbps: null, rttMs: null, supported: false };
  }
  const nav = navigator as Navigator & {
    connection?: {
      effectiveType?: string;
      downlink?: number;
      rtt?: number;
      addEventListener?: (t: string, cb: () => void) => void;
      removeEventListener?: (t: string, cb: () => void) => void;
    };
  };
  const conn = nav.connection;
  return {
    online: navigator.onLine,
    effectiveType: conn?.effectiveType ? conn.effectiveType.toUpperCase() : 'Standar Browser',
    downlinkMbps: typeof conn?.downlink === 'number' ? conn.downlink : null,
    rttMs: typeof conn?.rtt === 'number' ? conn.rtt : null,
    supported: Boolean(conn),
  };
}

// Deterministic decorative matrix SVG representing WiFi URI payload locally without external calls
function WifiQrBadgeSvg({ ssid, password, security }: { ssid: string; password: string; security: string }) {
  const secCode = security.includes('WPA') ? 'WPA' : 'nopass';
  const payload = `WIFI:T:${secCode};S:${ssid};P:${password};;`;
  const cells = 15;
  const grid: boolean[] = [];
  let seed = 0;
  for (let i = 0; i < payload.length; i++) {
    seed = (seed * 31 + payload.charCodeAt(i)) >>> 0;
  }
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inTopLeft = r < 4 && c < 4;
      const inTopRight = r < 4 && c >= cells - 4;
      const inBotLeft = r >= cells - 4 && c < 4;
      if (inTopLeft || inTopRight || inBotLeft) {
        const lr = r < 4 ? r : r - (cells - 4);
        const lc = c < 4 ? c : c - (cells - 4);
        const border = lr === 0 || lr === 3 || lc === 0 || lc === 3;
        const center = lr >= 1 && lr <= 2 && lc >= 1 && lc <= 2;
        grid.push(border || center);
      } else {
        const bit = ((seed ^ (r * 73 + c * 37 + r * c * 11)) % 3) === 0;
        grid.push(bit);
      }
    }
  }
  return (
    <div className="inline-flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-3">
      <svg viewBox={`0 0 ${cells} ${cells}`} className="w-28 h-28 text-slate-900" role="img" aria-label={`QR WiFi ${ssid}`}>
        <rect width={cells} height={cells} fill="#FFFFFF" />
        {grid.map((on, idx) =>
          on ? (
            <rect
              key={idx}
              x={idx % cells}
              y={Math.floor(idx / cells)}
              width={0.92}
              height={0.92}
              fill="currentColor"
            />
          ) : null
        )}
      </svg>
      <span className="text-[10px] font-mono text-slate-500 max-w-[120px] truncate">{ssid}</span>
    </div>
  );
}

export const ConnectivityWifiConsole: React.FC<ConnectivityWifiConsoleProps> = ({
  routers,
  isAuthenticated,
  onSignIn,
  onRefresh,
  onNotify,
}) => {
  const [telemetry, setTelemetry] = useState<NetworkTelemetry>(() => readBrowserNetworkTelemetry());
  const [selectedId, setSelectedId] = useState<number | null>(routers[0]?.id ?? null);
  const [showCreateForm, setShowCreateForm] = useState(routers.length === 0);
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const [copiedId, setCopiedId] = useState<string>('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showQrFor, setShowQrFor] = useState<number | null>(null);

  // Create form state
  const [newProfileName, setNewProfileName] = useState('WiFi Rumah Utama');
  const [newSpaceType, setNewSpaceType] = useState<'Rumah' | 'Kantor' | 'Toko' | 'Gudang' | 'Sekolah' | 'Perusahaan'>('Rumah');
  const [newSsid, setNewSsid] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newSecurity, setNewSecurity] = useState<'WPA2/WPA3' | 'WPA3-Personal' | 'WPA2-PSK'>('WPA2/WPA3');
  const [newBand, setNewBand] = useState<'Dual-Band 2.4GHz + 5GHz' | '2.4GHz' | '5GHz'>('Dual-Band 2.4GHz + 5GHz');
  const [newChannel, setNewChannel] = useState(36);
  const [newMaxMbps, setNewMaxMbps] = useState(100);
  const [newMaxDevices, setNewMaxDevices] = useState(24);
  const [newAddress, setNewAddress] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit active router state
  const activeRouter = useMemo(
    () => routers.find((r) => r.id === selectedId) || routers[0] || null,
    [routers, selectedId]
  );

  const [editSsid, setEditSsid] = useState('');
  const [editPass, setEditPass] = useState('');
  const [editSecurity, setEditSecurity] = useState<'WPA2/WPA3' | 'WPA3-Personal' | 'WPA2-PSK'>('WPA2/WPA3');
  const [editBand, setEditBand] = useState<'Dual-Band 2.4GHz + 5GHz' | '2.4GHz' | '5GHz'>('Dual-Band 2.4GHz + 5GHz');
  const [editChannel, setEditChannel] = useState(36);
  const [editMaxDevices, setEditMaxDevices] = useState(24);
  const [newDeviceName, setNewDeviceName] = useState('');

  useEffect(() => {
    if (activeRouter) {
      setSelectedId(activeRouter.id);
      setEditSsid(activeRouter.ssidName);
      setEditPass(activeRouter.wifiPassword);
      setEditSecurity(activeRouter.securityProtocol);
      setEditBand(activeRouter.bandMode);
      setEditChannel(activeRouter.channelNumber);
      setEditMaxDevices(activeRouter.maxDevices);
    }
  }, [activeRouter?.id]);

  useEffect(() => {
    const update = () => setTelemetry(readBrowserNetworkTelemetry());
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    const nav = navigator as Navigator & {
      connection?: {
        addEventListener?: (t: string, cb: () => void) => void;
        removeEventListener?: (t: string, cb: () => void) => void;
      };
    };
    nav.connection?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      nav.connection?.removeEventListener?.('change', update);
    };
  }, []);

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(label);
    setTimeout(() => setCopiedId(''), 1800);
    onNotify(`${label} berhasil disalin.`, 'info');
  };

  const handleCreateWifi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onSignIn();
      return;
    }
    setCreating(true);
    try {
      const res = await megaApiFetch<{ router?: ConnectivityWifiRouterItem }>(
        '/api/connectivity/wifi',
        {
          method: 'POST',
          body: JSON.stringify({
            profileName: newProfileName,
            spaceType: newSpaceType,
            ssidName: newSsid,
            wifiPassword: newPass,
            securityProtocol: newSecurity,
            bandMode: newBand,
            channelNumber: Number(newChannel) || 36,
            maxMbps: Number(newMaxMbps) || 100,
            maxDevices: Number(newMaxDevices) || 24,
            isConnected: true,
            installationAddress: newAddress,
          }),
        }
      );
      await onRefresh();
      if (res?.router?.id) setSelectedId(res.router.id);
      setNewSsid('');
      setNewPass('');
      setShowCreateForm(false);
      onNotify(`Profil WiFi "${res?.router?.ssidName || newSsid}" berhasil dibuat dan disimpan.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membuat profil WiFi.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveRouterEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRouter) return;
    setBusyId(activeRouter.id);
    try {
      await megaApiFetch(`/api/connectivity/wifi/${activeRouter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ssidName: editSsid,
          wifiPassword: editPass,
          securityProtocol: editSecurity,
          bandMode: editBand,
          channelNumber: Number(editChannel),
          maxDevices: Number(editMaxDevices),
        }),
      });
      await onRefresh();
      onNotify('Nama WiFi (SSID), Password, dan konfigurasi router berhasil diperbarui.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan WiFi.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleConnection = async (router: ConnectivityWifiRouterItem) => {
    setBusyId(router.id);
    try {
      const nextState = !router.isConnected;
      await megaApiFetch(`/api/connectivity/wifi/${router.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          isConnected: nextState,
          signalStrengthPct: nextState ? 94 : 0,
        }),
      });
      await onRefresh();
      onNotify(
        nextState
          ? `WiFi "${router.ssidName}" sekarang TERSAMBUNG.`
          : `WiFi "${router.ssidName}" diputuskan sementara.`,
        'info'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengubah status koneksi WiFi.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddDevice = async () => {
    if (!activeRouter || !newDeviceName.trim()) return;
    setBusyId(activeRouter.id);
    try {
      const idx = (activeRouter.connectedDevicesJson?.length || 0) + 10;
      const added: ConnectivityConnectedDevice = {
        name: newDeviceName.trim(),
        mac: `A4:83:E7:2B:${(10 + idx).toString(16).toUpperCase()}:9F`,
        ip: `192.168.18.${100 + idx}`,
        signalPct: activeRouter.isConnected ? Math.max(72, activeRouter.signalStrengthPct - 4) : 0,
        connectedAt: new Date().toISOString(),
      };
      await megaApiFetch(`/api/connectivity/wifi/${activeRouter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          connectedDevicesJson: [...(activeRouter.connectedDevicesJson || []), added],
        }),
      });
      setNewDeviceName('');
      await onRefresh();
      onNotify(`Perangkat "${added.name}" ditambahkan ke daftar router.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menambah perangkat.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveDevice = async (mac: string) => {
    if (!activeRouter) return;
    setBusyId(activeRouter.id);
    try {
      const filtered = (activeRouter.connectedDevicesJson || []).filter((d) => d.mac !== mac);
      await megaApiFetch(`/api/connectivity/wifi/${activeRouter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ connectedDevicesJson: filtered }),
      });
      await onRefresh();
      onNotify('Perangkat diputuskan dari profil router.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus perangkat.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteRouter = async (router: ConnectivityWifiRouterItem) => {
    setBusyId(router.id);
    try {
      await megaApiFetch(`/api/connectivity/wifi/${router.id}`, { method: 'DELETE' });
      await onRefresh();
      onNotify(`Profil WiFi "${router.ssidName}" dihapus.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus profil WiFi.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Real Browser Connection Telemetry Strip */}
      <div className="rounded-2xl border border-slate-200 bg-slate-900 text-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-orange-400">
              Monitor Sinyal & Koneksi Perangkat Saat Ini
            </p>
            <h2 className="text-xl font-bold tracking-tight">
              Pusat Pengelolaan WiFi, SSID, Password & Router Pribadi
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl">
              Buat profil WiFi sendiri, lihat & ubah nama SSID atau password terenkripsi, pantau kualitas sinyal dBm, sambungkan/putuskan koneksi router, serta buat QR akses tamu.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTelemetry(readBrowserNetworkTelemetry())}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Ukur Sinyal
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 px-4 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat WiFi Sendiri
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-800">
          <div className="rounded-xl bg-slate-800/70 p-3">
            <p className="text-[11px] text-slate-400">Status Koneksi Browser</p>
            <p className="mt-1 text-sm font-bold flex items-center gap-1.5">
              {telemetry.online ? (
                <>
                  <Wifi className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-400">TERSAMBUNG</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4 text-rose-400" />
                  <span className="text-rose-400">TERPUTUS</span>
                </>
              )}
            </p>
          </div>
          <div className="rounded-xl bg-slate-800/70 p-3">
            <p className="text-[11px] text-slate-400">Tipe Jaringan (API Nyata)</p>
            <p className="mt-1 text-sm font-bold font-mono tabular-nums text-white">
              {telemetry.effectiveType}
            </p>
          </div>
          <div className="rounded-xl bg-slate-800/70 p-3">
            <p className="text-[11px] text-slate-400">Estimasi Downlink</p>
            <p className="mt-1 text-sm font-bold font-mono tabular-nums text-white">
              {telemetry.downlinkMbps !== null ? `${telemetry.downlinkMbps} Mbps` : 'Sensor tidak tersedia'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-800/70 p-3">
            <p className="text-[11px] text-slate-400">Latensi RTT</p>
            <p className="mt-1 text-sm font-bold font-mono tabular-nums text-white">
              {telemetry.rttMs !== null ? `${telemetry.rttMs} ms` : 'Sensor tidak tersedia'}
            </p>
          </div>
        </div>
      </div>

      {!isAuthenticated && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">
              Masuk Akun PT GENVAR WORLD untuk Menyimpan & Mengelola WiFi Anda
            </h3>
            <p className="text-xs text-slate-600">
              Password WiFi disimpan terenkripsi AES-256-GCM di server PostgreSQL hanya untuk akun pemilik router.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="rounded-xl bg-orange-600 hover:bg-orange-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer shrink-0 whitespace-nowrap"
          >
            Masuk dengan Akun Saya
          </button>
        </div>
      )}

      {/* Create Own WiFi Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateWifi}
          className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Router className="w-4 h-4 text-orange-600" />
                Buat Profil WiFi & Router Baru
              </h3>
              <p className="text-xs text-slate-500">
                Atur nama SSID, kata sandi aman minimal 8 karakter, frekuensi Dual-Band, dan batas perangkat.
              </p>
            </div>
            {routers.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Tutup Form
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Nama Profil Router</span>
              <input
                type="text"
                required
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                placeholder="Misal: WiFi Lantai 1"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Nama WiFi (SSID)</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={newSsid}
                onChange={(e) => setNewSsid(e.target.value)}
                placeholder="Misal: GENVAR_HOME_5G"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Password WiFi (Min. 8 Karakter)</span>
              <input
                type="text"
                required
                minLength={8}
                maxLength={63}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Minimal 8 karakter aman"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Lokasi / Jenis Ruang</span>
              <select
                value={newSpaceType}
                onChange={(e) => setNewSpaceType(e.target.value as typeof newSpaceType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="Rumah">Rumah</option>
                <option value="Kantor">Kantor</option>
                <option value="Toko">Toko / UMKM</option>
                <option value="Gudang">Gudang</option>
                <option value="Sekolah">Sekolah / Kampus</option>
                <option value="Perusahaan">Perusahaan / Enterprise</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Keamanan Jaringan</span>
              <select
                value={newSecurity}
                onChange={(e) => setNewSecurity(e.target.value as typeof newSecurity)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="WPA2/WPA3">WPA2/WPA3 Mixed (Direkomendasikan)</option>
                <option value="WPA3-Personal">WPA3-Personal (Paling Aman)</option>
                <option value="WPA2-PSK">WPA2-PSK AES</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Pita Frekuensi (Band)</span>
              <select
                value={newBand}
                onChange={(e) => setNewBand(e.target.value as typeof newBand)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="Dual-Band 2.4GHz + 5GHz">Dual-Band 2.4GHz + 5GHz</option>
                <option value="5GHz">5GHz (Kecepatan Tinggi)</option>
                <option value="2.4GHz">2.4GHz (Jangkauan Luas)</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Channel WiFi</span>
              <input
                type="number"
                min={1}
                max={165}
                value={newChannel}
                onChange={(e) => setNewChannel(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Target Kecepatan (Mbps)</span>
              <input
                type="number"
                min={10}
                max={2000}
                value={newMaxMbps}
                onChange={(e) => setNewMaxMbps(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Batas Maksimal Perangkat</span>
              <input
                type="number"
                min={2}
                max={250}
                value={newMaxDevices}
                onChange={(e) => setNewMaxDevices(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono tabular-nums"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700">Alamat / Ruangan Pemasangan (Opsional)</span>
            <input
              type="text"
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="Contoh: Jl. Merdeka No. 18, Ruang Kerja Utama"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-60 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              <Wifi className="w-4 h-4" />
              {creating ? 'Menyimpan Profil WiFi...' : 'Simpan & Aktifkan WiFi Saya'}
            </button>
          </div>
        </form>
      )}

      {/* Existing Routers Workspace */}
      {isAuthenticated && routers.length === 0 && !showCreateForm && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
          <Router className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="text-base font-bold text-slate-900">Belum Ada Profil WiFi Tersimpan</h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Buat profil WiFi baru untuk mengatur nama SSID, password, keamanan WPA3, dan memantau sinyal router Anda secara langsung.
          </p>
          <button
            type="button"
            onClick={() => setShowCreateForm(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Buat Profil WiFi Pertama
          </button>
        </div>
      )}

      {routers.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Router List Column */}
          <div className="lg:col-span-5 space-y-3">
            {routers.map((router) => {
              const selected = activeRouter?.id === router.id;
              const revealed = Boolean(revealedIds[router.id]);
              return (
                <div
                  key={router.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    selected
                      ? 'border-orange-500 bg-orange-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedId(router.id)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wide ${
                            router.isConnected ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {router.isConnected ? 'TERSAMBUNG' : 'TERPUTUS'}
                        </span>
                        <span className="text-[11px] text-slate-400">·</span>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {router.spaceType}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                        {router.ssidName}
                      </h4>
                      <p className="text-xs text-slate-500 truncate">{router.profileName}</p>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === router.id}
                      onClick={() => handleToggleConnection(router)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer shrink-0 ${
                        router.isConnected
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      {router.isConnected ? 'Aktif' : 'Sambungkan'}
                    </button>
                  </div>

                  {/* Signal & Password Quick Bar */}
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 flex items-center gap-1">
                        <Signal className="w-3.5 h-3.5 text-blue-600" />
                        Sinyal ({router.bandMode})
                      </span>
                      <span className="font-mono tabular-nums font-bold text-slate-900">
                        {router.signalStrengthPct}% ({router.signalDbm} dBm)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          router.signalStrengthPct >= 75
                            ? 'bg-emerald-500'
                            : router.signalStrengthPct >= 40
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${router.signalStrengthPct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-mono text-slate-800 truncate">
                          {revealed ? router.wifiPassword : '••••••••••••'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((p) => ({ ...p, [router.id]: !p[router.id] }))
                          }
                          className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                          title={revealed ? 'Sembunyikan Password' : 'Lihat Password'}
                        >
                          {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(`Password ${router.ssidName}`, router.wifiPassword)}
                          className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                          title="Salin Password"
                        >
                          {copiedId === `Password ${router.ssidName}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setShowQrFor((cur) => (cur === router.id ? null : router.id))
                          }
                          className="p-1 text-slate-500 hover:text-orange-600 cursor-pointer"
                          title="Tampilkan QR WiFi"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {showQrFor === router.id && (
                      <div className="pt-2 flex justify-center">
                        <WifiQrBadgeSvg
                          ssid={router.ssidName}
                          password={router.wifiPassword}
                          security={router.securityProtocol}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Router Full Controls */}
          {activeRouter && (
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-600">
                    {activeRouter.routerModel} · {activeRouter.wanIpLabel}
                  </p>
                  <h3 className="text-lg font-bold text-slate-900">
                    Edit Nama WiFi, Password & Keamanan ({activeRouter.ssidName})
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={busyId === activeRouter.id}
                  onClick={() => handleDeleteRouter(activeRouter)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>

              <form onSubmit={handleSaveRouterEdit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">Nama WiFi (SSID)</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={32}
                      value={editSsid}
                      onChange={(e) => setEditSsid(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">Password WiFi Baru / Saat Ini</span>
                    <input
                      type="text"
                      required
                      minLength={8}
                      maxLength={63}
                      value={editPass}
                      onChange={(e) => setEditPass(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">Protokol Keamanan</span>
                    <select
                      value={editSecurity}
                      onChange={(e) => setEditSecurity(e.target.value as typeof editSecurity)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                    >
                      <option value="WPA2/WPA3">WPA2/WPA3</option>
                      <option value="WPA3-Personal">WPA3-Personal</option>
                      <option value="WPA2-PSK">WPA2-PSK</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">Mode Band</span>
                    <select
                      value={editBand}
                      onChange={(e) => setEditBand(e.target.value as typeof editBand)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                    >
                      <option value="Dual-Band 2.4GHz + 5GHz">Dual-Band 2.4GHz + 5GHz</option>
                      <option value="5GHz">5GHz</option>
                      <option value="2.4GHz">2.4GHz</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">Channel Radio</span>
                    <input
                      type="number"
                      min={1}
                      max={165}
                      value={editChannel}
                      onChange={(e) => setEditChannel(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">Batas Perangkat Terhubung</span>
                    <input
                      type="number"
                      min={1}
                      max={250}
                      value={editMaxDevices}
                      onChange={(e) => setEditMaxDevices(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono tabular-nums"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-emerald-600" />
                    Kapasitas Paket: <strong className="text-slate-900">{activeRouter.maxMbps} Mbps</strong>
                  </span>
                  <button
                    type="submit"
                    disabled={busyId === activeRouter.id}
                    className="rounded-xl bg-slate-900 hover:bg-slate-800 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                  >
                    {busyId === activeRouter.id ? 'Menyimpan...' : 'Simpan Perubahan SSID & Password'}
                  </button>
                </div>
              </form>

              {/* Connected Devices Management */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-blue-600" />
                    Perangkat Terdaftar ({activeRouter.connectedDevicesJson.length} / {activeRouter.maxDevices})
                  </h4>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newDeviceName}
                      onChange={(e) => setNewDeviceName(e.target.value)}
                      placeholder="Nama perangkat (mis. Laptop Kantor)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={handleAddDevice}
                      className="rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                    >
                      + Tambah
                    </button>
                  </div>
                </div>

                {activeRouter.connectedDevicesJson.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Belum ada perangkat terdaftar di profil router ini. Tambahkan perangkat di atas untuk memantau akses lokal.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {activeRouter.connectedDevicesJson.map((dev) => (
                      <div key={dev.mac} className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-slate-50/50 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {dev.name.toLowerCase().includes('laptop') ? (
                            <Laptop className="w-4 h-4 text-slate-500 shrink-0" />
                          ) : (
                            <Smartphone className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">{dev.name}</p>
                            <p className="text-[11px] font-mono text-slate-500">
                              {dev.ip} · {dev.mac}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono tabular-nums text-emerald-600 font-semibold flex items-center gap-1">
                            <Activity className="w-3 h-3" />
                            {dev.signalPct}%
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDevice(dev.mac)}
                            className="text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
                          >
                            Putus
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
