import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bluetooth,
  Bot,
  Camera,
  Download,
  FileLock2,
  Plus,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { HealthRobot3D } from './HealthRobot3D.tsx';
import type {
  HealthAiSessionItem,
  HealthBodyMeasurementItem,
  HealthCountryRegulationItem,
  HealthLanguageCode,
  HealthMedicalRecordItem,
  HealthUserConsentItem,
} from '../../types/ecosystem.ts';

const AI_MODES = [
  { id: 'disease_education', label: 'Edukasi Penyakit' },
  { id: 'medicine_explanation', label: 'Penjelasan Obat' },
  { id: 'medical_terms', label: 'Istilah Medis & Lab' },
  { id: 'nutrition_education', label: 'Edukasi Nutrisi & Gizi' },
  { id: 'consultation_prep', label: 'Persiapan Konsultasi Dokter' },
  { id: 'first_aid', label: 'Informasi P3K' },
  { id: 'facility_search', label: 'Panduan Cari Fasilitas' },
  { id: 'checkup_understanding', label: 'Pahami Hasil Checkup' },
];

// ==========================================
// 1. GENVAR HEALTH AI VIEW
// ==========================================

export const HealthAiAssistantView: React.FC<{
  language: HealthLanguageCode;
  geminiConfigured: boolean;
  isAuthenticated: boolean;
  sessions: HealthAiSessionItem[];
  onSendAiMessage: (mode: string, message: string) => Promise<{ reply: string; modelUsed: string }>;
}> = ({ language, geminiConfigured, isAuthenticated, sessions, onSendAiMessage }) => {
  const [mode, setMode] = useState('disease_education');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [localMessages, setLocalMessages] = useState<
    Array<{ id: string; user: string; ai: string; mode: string; modelUsed?: string }>
  >([]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await onSendAiMessage(mode, trimmed);
      setLocalMessages((prev) => [
        {
          id: `local-${Date.now()}`,
          user: trimmed,
          ai: res.reply,
          mode,
          modelUsed: res.modelUsed,
        },
        ...prev,
      ]);
      setInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungi GENVAR Health AI.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-4 space-y-4">
        <HealthRobot3D isThinking={busy} label="GENVAR Health AI • Medical Guide" />

        <div className="rounded-2xl border border-amber-500/40 bg-amber-950/30 p-4 text-xs text-amber-100 space-y-1.5">
          <p className="font-bold text-amber-300 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            Batasan Medis AI (Wajib Dipatuhi)
          </p>
          <p>
            AI ini dirancang khusus untuk literasi kesehatan, penjelasan obat secara umum, gizi, P3K, dan persiapan konsultasi. AI <strong>TIDAK dapat menegakkan diagnosis medis</strong> dan <strong>TIDAK menerbitkan resep atau dosis individual</strong>.
          </p>
          <p className="text-[11px] text-emerald-300 font-semibold pt-1">
            Status Mesin AI: {geminiConfigured ? 'TERINTEGRASI (Google Gemini Server-Side)' : 'BELUM TERINTEGRASI'}
          </p>
        </div>
      </div>

      <div className="lg:col-span-8 rounded-2xl border border-blue-500/30 bg-[#08152E] p-4 sm:p-5 flex flex-col gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Bot className="w-5 h-5 text-emerald-400" />
            GENVAR Health AI (8 Mode Edukasi Kesehatan • Bahasa: {language.toUpperCase()})
          </h2>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {AI_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
                  mode === m.id
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-[#060E1F] border-slate-700 text-slate-300 hover:border-blue-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSend} className="space-y-2">
          <textarea
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Contoh: Jelaskan apa arti hasil kolesterol LDL & HDL pada medical checkup, atau apa saja pertanyaan penting sebelum bertemu dokter jantung?"
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] p-3 text-xs text-white focus:border-emerald-400 focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              {isAuthenticated
                ? 'Riwayat edukasi AI Anda tersimpan aman di akun Anda.'
                : 'Mode tamu aktif (masuk akun untuk menyimpan riwayat pribadi).'}
            </span>
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {busy ? 'Memproses...' : 'Kirim Pertanyaan Edukasi'}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
          {localMessages.map((msg) => (
            <div key={msg.id} className="rounded-xl border border-emerald-500/30 bg-[#060E1F] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[11px] text-sky-300 font-bold">
                <span>Mode: {AI_MODES.find((x) => x.id === msg.mode)?.label || msg.mode}</span>
                <span>{msg.modelUsed || 'gemini-4-hydrogen'}</span>
              </div>
              <p className="text-white font-semibold">Anda: {msg.user}</p>
              <div className="text-slate-200 whitespace-pre-wrap leading-relaxed border-t border-slate-800 pt-2">
                {msg.ai}
              </div>
            </div>
          ))}

          {sessions.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-800 bg-[#060E1F]/80 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{AI_MODES.find((x) => x.id === s.mode)?.label || s.mode}</span>
                <span>{new Date(s.createdAt).toLocaleString('id-ID')}</span>
              </div>
              <p className="text-white font-semibold">Anda: {s.userMessage}</p>
              <div className="text-slate-300 whitespace-pre-wrap leading-relaxed border-t border-slate-800 pt-2">
                {s.aiResponse}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. GENVAR BODY MEASURE VIEW
// ==========================================

export const BodyMeasureView: React.FC<{
  isAuthenticated: boolean;
  measurements: HealthBodyMeasurementItem[];
  onSaveMeasurement: (payload: {
    heightCm: number;
    weightKg: number;
    sourceMode: 'manual' | 'camera_estimate' | 'smart_scale_ble';
    isEstimated: boolean;
    targetWeightKg?: number;
    reminderNote?: string;
    reminderTime?: string;
  }) => Promise<void>;
  onDeleteMeasurement: (id: number) => Promise<void>;
}> = ({ isAuthenticated, measurements, onSaveMeasurement, onDeleteMeasurement }) => {
  const [heightCm, setHeightCm] = useState('170');
  const [weightKg, setWeightKg] = useState('65');
  const [targetWeightKg, setTargetWeightKg] = useState('63');
  const [reminderTime, setReminderTime] = useState('07:00');
  const [reminderNote, setReminderNote] = useState('Timbang pagi sebelum sarapan');
  const [bleStatus, setBleStatus] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraSnapshotLabel, setCameraSnapshotLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const liveBmi = useMemo(() => {
    const h = Number(heightCm);
    const w = Number(weightKg);
    if (!Number.isFinite(h) || h < 30 || !Number.isFinite(w) || w < 1) return null;
    const hm = h / 100;
    const bmi = Math.round((w / (hm * hm)) * 10) / 10;
    let cat = 'Normal / Ideal (WHO)';
    if (bmi < 18.5) cat = 'Underweight (<18.5)';
    else if (bmi >= 25 && bmi < 30) cat = 'Overweight (25.0–29.9)';
    else if (bmi >= 30) cat = 'Obesitas (>=30.0)';
    return { bmi, cat };
  }, [heightCm, weightKg]);

  const handleSave = async (
    mode: 'manual' | 'camera_estimate' | 'smart_scale_ble',
    overrideWeight?: number
  ) => {
    if (!isAuthenticated) {
      setErrorMsg('Silakan masuk akun untuk menyimpan riwayat Body Measure ke database pribadi.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await onSaveMeasurement({
        heightCm: Number(heightCm),
        weightKg: overrideWeight ?? Number(weightKg),
        sourceMode: mode,
        isEstimated: mode === 'camera_estimate',
        targetWeightKg: Number(targetWeightKg) || undefined,
        reminderNote: reminderNote.trim(),
        reminderTime: reminderTime.trim(),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengukuran.');
    } finally {
      setBusy(false);
    }
  };

  const handleConnectBleScale = async () => {
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (opts: { filters: Array<{ services: number[] }> }) => Promise<{
          name?: string;
          gatt?: {
            connect: () => Promise<{
              getPrimaryService: (svc: number) => Promise<{
                getCharacteristic: (chr: number) => Promise<{
                  startNotifications: () => Promise<void>;
                  addEventListener: (ev: string, cb: (e: unknown) => void) => void;
                }>;
              }>;
            }>;
          };
        }>;
      };
    };
    if (!nav.bluetooth) {
      setBleStatus(
        'Browser/perangkat ini belum mendukung Web Bluetooth GATT (0x181D). Gunakan Chrome/Edge pada HTTPS atau masukkan angka timbangan secara manual.'
      );
      return;
    }
    try {
      setBleStatus('Memindai timbangan pintar Bluetooth GATT Weight Scale (0x181D)...');
      const device = await nav.bluetooth.requestDevice({
        filters: [{ services: [0x181d] }],
      });
      setBleStatus(`Terhubung ke ${device.name || 'Smart Scale'} — membaca karakteristik berat...`);
      const server = await device.gatt?.connect();
      const service = await server?.getPrimaryService(0x181d);
      const char = await service?.getCharacteristic(0x2a9d);
      if (char) {
        await char.startNotifications();
        char.addEventListener('characteristicvaluechanged', (ev: unknown) => {
          const target = (ev as { target?: { value?: DataView } }).target;
          const dv = target?.value;
          if (!dv || dv.byteLength < 3) return;
          const flags = dv.getUint8(0);
          const rawWeight = dv.getUint16(1, true);
          const isImperial = (flags & 0x01) !== 0;
          const kg = isImperial ? rawWeight * 0.01 * 0.453592 : rawWeight * 0.005;
          const rounded = Math.round(kg * 10) / 10;
          setWeightKg(String(rounded));
          setBleStatus(`Pembacaan live timbangan BLE diterima: ${rounded} kg`);
        });
      }
    } catch (err) {
      setBleStatus(
        `Koneksi timbangan pintar dibatalkan atau tidak ditemukan: ${err instanceof Error ? err.message : 'Cancelled'}`
      );
    }
  };

  const toggleCamera = async () => {
    if (cameraActive) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCameraActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch (err) {
      setErrorMsg(`Akses kamera ditolak atau tidak tersedia: ${err instanceof Error ? err.message : 'Camera error'}`);
    }
  };

  const chartPoints = useMemo(() => {
    const asc = [...measurements].slice(0, 12).reverse();
    if (!asc.length) return '';
    const minW = Math.min(...asc.map((m) => m.weightKg)) - 2;
    const maxW = Math.max(...asc.map((m) => m.weightKg)) + 2;
    const span = Math.max(maxW - minW, 1);
    return asc
      .map((m, idx) => {
        const x = asc.length === 1 ? 150 : (idx / (asc.length - 1)) * 280 + 10;
        const y = 90 - ((m.weightKg - minW) / span) * 75;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [measurements]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl border border-blue-500/30 bg-[#08152E] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Scale className="w-5 h-5 text-emerald-400" />
                GENVAR Body Measure — Kalkulator BMI & Tracker
              </h2>
              <p className="text-xs text-slate-300">
                Catat tinggi, berat, target kesehatan, timbangan Bluetooth GATT, atau estimasi kamera berlabel jelas.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-300">Tinggi Badan (cm)</label>
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-300">Berat Badan (kg)</label>
              <input
                type="number"
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-300">Target Berat (kg)</label>
              <input
                type="number"
                step="0.1"
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-300">Jam Pengingat Ukur</label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-300">Catatan Pengingat</label>
              <input
                type="text"
                value={reminderNote}
                onChange={(e) => setReminderNote(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          {liveBmi && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] text-emerald-300 font-semibold">Indeks Massa Tubuh (BMI WHO)</p>
                <p className="text-xl font-extrabold text-white">{liveBmi.bmi} kg/m²</p>
              </div>
              <span className="rounded-lg bg-emerald-600/25 border border-emerald-400/50 px-3 py-1 text-xs font-bold text-emerald-200">
                {liveBmi.cat}
              </span>
            </div>
          )}

          {errorMsg && (
            <p className="rounded-xl border border-red-500/40 bg-red-950/30 p-2.5 text-xs text-red-200">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSave('manual')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Simpan Pengukuran Terukur
            </button>
            <button
              type="button"
              onClick={handleConnectBleScale}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Bluetooth className="w-4 h-4" />
              Hubungkan Timbangan Pintar (BLE)
            </button>
            <button
              type="button"
              onClick={toggleCamera}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-950/40 hover:bg-amber-900/50 px-3.5 py-2 text-xs font-bold text-amber-200 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              {cameraActive ? 'Tutup Kamera' : 'Mode Estimasi Kamera'}
            </button>
          </div>

          {bleStatus && (
            <p className="text-[11px] text-sky-300 bg-[#060E1F] rounded-xl border border-slate-800 p-2.5">
              {bleStatus}
            </p>
          )}

          {cameraActive && (
            <div className="rounded-xl border border-amber-500/50 bg-[#060E1F] p-3 space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-extrabold text-amber-300">
                  LABEL WAJIB: ESTIMASI KAMERA (BUKAN TIMBANGAN MEDIS)
                </span>
              </div>
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-44 rounded-lg object-cover bg-black"
              />
              <button
                type="button"
                onClick={async () => {
                  setCameraSnapshotLabel(
                    'Frame kamera dipotret. Simpan nilai konfirmasi Anda dengan label ESTIMASI KAMERA.'
                  );
                  await handleSave('camera_estimate');
                }}
                className="rounded-lg bg-amber-500 hover:bg-amber-400 text-[#060E1F] font-bold px-3.5 py-1.5 text-xs cursor-pointer"
              >
                Simpan sebagai ESTIMASI KAMERA
              </button>
              {cameraSnapshotLabel && (
                <p className="text-[11px] text-amber-200">{cameraSnapshotLabel}</p>
              )}
            </div>
          )}
        </div>

        {/* Progress Chart & History */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#08152E] p-5 space-y-4">
          <h3 className="text-sm font-bold text-white">Grafik Progres & Riwayat Pribadi</h3>
          <div className="rounded-xl border border-slate-800 bg-[#060E1F] p-3">
            {chartPoints ? (
              <svg viewBox="0 0 300 100" className="w-full h-32">
                <polyline
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2.5"
                  points={chartPoints}
                />
              </svg>
            ) : (
              <p className="text-xs text-slate-400 text-center py-8">
                Belum ada riwayat pengukuran tersimpan untuk digambarkan pada grafik.
              </p>
            )}
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {measurements.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-slate-800 bg-[#060E1F] p-3 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">
                      {m.weightKg} kg • {m.heightCm} cm (BMI {m.bmiValue})
                    </span>
                    {m.isEstimated && (
                      <span className="rounded bg-amber-500/20 border border-amber-400/50 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                        ESTIMASI KAMERA
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-emerald-300">{m.bmiCategory}</p>
                  <p className="text-[10px] text-slate-400">
                    {new Date(m.recordedAt).toLocaleString('id-ID')}
                    {m.reminderTime ? ` • Pengingat ${m.reminderTime}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteMeasurement(m.id)}
                  className="text-slate-400 hover:text-red-400 p-1 cursor-pointer"
                  aria-label="Hapus pengukuran"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 3. ENCRYPTED MEDICAL RECORDS & PRIVACY VAULT
// ==========================================

export const MedicalRecordsVaultView: React.FC<{
  isAuthenticated: boolean;
  consent: HealthUserConsentItem | null;
  records: HealthMedicalRecordItem[];
  countryRegulations: HealthCountryRegulationItem[];
  onUpdateConsent: (patch: Partial<HealthUserConsentItem>) => Promise<void>;
  onCreateRecord: (payload: {
    recordType: string;
    title: string;
    facilityOrDoctor: string;
    recordDate: string;
    notes: string;
    countryComplianceCode: string;
  }) => Promise<void>;
  onDeleteRecord: (id: number) => Promise<void>;
  onExportAllData: () => Promise<void>;
  onEraseAllData: () => Promise<void>;
}> = ({
  isAuthenticated,
  consent,
  records,
  countryRegulations,
  onUpdateConsent,
  onCreateRecord,
  onDeleteRecord,
  onExportAllData,
  onEraseAllData,
}) => {
  const [title, setTitle] = useState('');
  const [recordType, setRecordType] = useState('checkup');
  const [facilityOrDoctor, setFacilityOrDoctor] = useState('');
  const [recordDate, setRecordDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [countryComplianceCode, setCountryComplianceCode] = useState('ID-UU-PDP');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [confirmErase, setConfirmErase] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="rounded-2xl border border-blue-500/40 bg-[#08152E] p-6 text-center space-y-3">
        <FileLock2 className="w-10 h-10 text-emerald-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Brankas Rekam Medis Pribadi Terenkripsi</h2>
        <p className="text-xs text-slate-300 max-w-lg mx-auto">
          Demi keamanan tingkat tinggi, data rekam medis pribadi bersifat privat mutlak, dienkripsi AES-256-GCM di server, dan hanya dapat diakses setelah Anda masuk ke akun resmi PT GENVAR WORLD.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Consent Governance Card */}
      <div className="rounded-2xl border border-emerald-500/35 bg-[#08152E] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              Kontrol Persetujuan (User Consent), Enkripsi & Hak Penghapusan Data
            </h2>
            <p className="text-xs text-slate-300">
              Sesuai UU PDP (ID), HIPAA (US), dan GDPR (EU): Anda memiliki kendali penuh atas penyimpanan, ekspor backup, dan penghapusan permanen data kesehatan Anda.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExportAllData}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Backup JSON Pribadi
            </button>
            <button
              type="button"
              onClick={() => setConfirmErase((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/50 bg-red-950/40 hover:bg-red-900/50 px-3 py-1.5 text-xs font-bold text-red-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus Semua Data Pribadi
            </button>
          </div>
        </div>

        {confirmErase && (
          <div className="rounded-xl border border-red-500/60 bg-red-950/50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-red-100">
            <span>Konfirmasi: Hapus permanen seluruh rekam medis, Body Measure, dan riwayat Health AI Anda?</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onEraseAllData();
                  setConfirmErase(false);
                  setMsg('Seluruh data kesehatan pribadi Anda telah dihapus permanen.');
                }}
                className="rounded-lg bg-red-600 px-3 py-1 font-bold text-white cursor-pointer"
              >
                Ya, Hapus Permanen
              </button>
              <button
                type="button"
                onClick={() => setConfirmErase(false)}
                className="rounded-lg bg-slate-800 px-3 py-1 font-semibold text-slate-200 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <label className="rounded-xl border border-slate-800 bg-[#060E1F] p-3 flex items-start gap-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(consent?.consentMedicalRecords)}
              onChange={(e) => onUpdateConsent({ consentMedicalRecords: e.target.checked })}
              className="mt-0.5 accent-emerald-500"
            />
            <span>
              <strong className="text-white block">Persetujuan Rekam Medis</strong>
              <span className="text-slate-400">Izinkan penyimpanan brankas catatan checkup terenkripsi AES-256-GCM.</span>
            </span>
          </label>
          <label className="rounded-xl border border-slate-800 bg-[#060E1F] p-3 flex items-start gap-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(consent?.consentLocationMap)}
              onChange={(e) => onUpdateConsent({ consentLocationMap: e.target.checked })}
              className="mt-0.5 accent-emerald-500"
            />
            <span>
              <strong className="text-white block">Persetujuan Peta Lokasi</strong>
              <span className="text-slate-400">Izinkan penggunaan GPS browser untuk menemukan RS/Apotek terdekat.</span>
            </span>
          </label>
          <label className="rounded-xl border border-slate-800 bg-[#060E1F] p-3 flex items-start gap-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(consent?.consentAiEducation)}
              onChange={(e) => onUpdateConsent({ consentAiEducation: e.target.checked })}
              className="mt-0.5 accent-emerald-500"
            />
            <span>
              <strong className="text-white block">Persetujuan Riwayat AI</strong>
              <span className="text-slate-400">Izinkan penyimpanan riwayat tanya-jawab edukasi GENVAR Health AI.</span>
            </span>
          </label>
        </div>
      </div>

      {/* Create & List Encrypted Records */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim() || !notes.trim()) return;
            setBusy(true);
            setMsg('');
            try {
              await onCreateRecord({
                recordType,
                title: title.trim(),
                facilityOrDoctor: facilityOrDoctor.trim(),
                recordDate,
                notes: notes.trim(),
                countryComplianceCode,
              });
              setTitle('');
              setFacilityOrDoctor('');
              setNotes('');
              setMsg('Catatan medis berhasil dienkripsi AES-256-GCM dan disimpan khusus untuk akun Anda.');
            } catch (err) {
              setMsg(err instanceof Error ? err.message : 'Gagal menyimpan catatan medis.');
            } finally {
              setBusy(false);
            }
          }}
          className="lg:col-span-5 rounded-2xl border border-blue-500/30 bg-[#08152E] p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-white">Tambah Catatan Rekam Medis Pribadi</h3>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul (mis. Hasil Lab Darah Tahunan / Alergi Obat)"
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={recordType}
              onChange={(e) => setRecordType(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white"
            >
              <option value="checkup">Medical Checkup</option>
              <option value="lab_note">Catatan Lab / Radiologi</option>
              <option value="vaccination">Riwayat Vaksinasi</option>
              <option value="allergy">Catatan Alergi</option>
              <option value="visit_summary">Ringkasan Kunjungan Dokter</option>
            </select>
            <input
              type="date"
              value={recordDate}
              onChange={(e) => setRecordDate(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white"
            />
          </div>
          <input
            type="text"
            value={facilityOrDoctor}
            onChange={(e) => setFacilityOrDoctor(e.target.value)}
            placeholder="Nama RS / Klinik / Dokter pemeriksa (opsional)"
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white"
          />
          <select
            value={countryComplianceCode}
            onChange={(e) => setCountryComplianceCode(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white"
          >
            {countryRegulations.map((r) => (
              <option key={r.code} value={r.code}>
                {r.country} — {r.code} ({r.dataProtectionLaw})
              </option>
            ))}
          </select>
          <textarea
            rows={4}
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Isi catatan klinis pribadi (akan dienkripsi AES-256-GCM sebelum disimpan ke PostgreSQL)..."
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] p-3 text-xs text-white"
          />
          {msg && <p className="text-xs text-emerald-300">{msg}</p>}
          <button
            type="submit"
            disabled={busy || !consent?.consentMedicalRecords}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            {consent?.consentMedicalRecords
              ? busy
                ? 'Mengenkripsi...'
                : 'Simpan Terenkripsi (AES-256-GCM)'
              : 'Aktifkan Checkbox Consent Rekam Medis Dahulu'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#08152E] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Arsip Rekam Medis Pribadi Anda ({records.length})
          </h3>
          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {!records.length && (
              <p className="text-xs text-slate-400 py-8 text-center">
                Belum ada rekam medis tersimpan. Seluruh data hanya dapat dibaca oleh akun Anda.
              </p>
            )}
            {records.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-800 bg-[#060E1F] p-3.5 text-xs space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded bg-blue-950 border border-blue-500/40 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                      {rec.recordType} • {rec.countryComplianceCode}
                    </span>
                    <h4 className="font-bold text-white mt-1.5">{rec.title}</h4>
                    <p className="text-[11px] text-slate-400">
                      {rec.recordDate} {rec.facilityOrDoctor ? `• ${rec.facilityOrDoctor}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteRecord(rec.id)}
                    className="text-slate-400 hover:text-red-400 p-1 cursor-pointer"
                    aria-label="Hapus catatan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-slate-200 whitespace-pre-wrap border-t border-slate-800 pt-2">
                  {rec.decryptedNotes}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
