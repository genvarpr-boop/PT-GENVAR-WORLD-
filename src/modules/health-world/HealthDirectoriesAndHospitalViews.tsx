import React, { useMemo, useState } from 'react';
import {
  Ambulance,
  BadgeCheck,
  Building2,
  Check,
  Download,
  Hospital,
  Pill,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  HealthApiIntegrationStatusItem,
  HealthAppointmentItem,
  HealthAuditLogItem,
  HealthCountryRegulationItem,
  HealthDigitalHospitalRecordItem,
  HealthHospitalItem,
  HealthMedicineItem,
  HealthProfessionalItem,
} from '../../types/ecosystem.ts';

// ==========================================
// 1. GLOBAL HOSPITAL NETWORK VIEW
// ==========================================

export const GlobalHospitalsView: React.FC<{
  hospitals: HealthHospitalItem[];
  isAuthenticated: boolean;
  onSubmitHospital: (payload: {
    name: string;
    facilityType: string;
    country: string;
    province: string;
    city: string;
    address: string;
    phone: string;
    website: string;
    email: string;
    serviceSchedule: string;
    hasEmergencyIgd: boolean;
    hasAmbulance: boolean;
    specialtiesText: string;
  }) => Promise<void>;
  onJumpToMap: () => void;
}> = ({ hospitals, isAuthenticated, onSubmitHospital, onJumpToMap }) => {
  const [query, setQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({
    name: '',
    facilityType: 'Hospital',
    country: 'Indonesia',
    province: '',
    city: '',
    address: '',
    phone: '',
    website: '',
    email: '',
    serviceSchedule: '',
    hasEmergencyIgd: false,
    hasAmbulance: false,
    specialtiesText: '',
  });

  const countries = useMemo(() => {
    const s = new Set<string>();
    hospitals.forEach((h) => s.add(h.country));
    return ['all', ...Array.from(s)];
  }, [hospitals]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hospitals.filter((h) => {
      if (countryFilter !== 'all' && h.country !== countryFilter) return false;
      if (!q) return true;
      return `${h.name} ${h.country} ${h.province} ${h.city} ${h.address} ${(h.specialtiesJson || []).join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [hospitals, countryFilter, query]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-blue-500/30 bg-[#08152E] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Hospital className="w-5 h-5 text-emerald-400" />
              Global Hospital Network — Direktori Rumah Sakit & Portal Resmi
            </h2>
            <p className="text-xs text-slate-300">
              Menampilkan portal registri resmi nasional/global serta rumah sakit mitra terverifikasi (tanpa alamat atau nomor telepon rekaan). Gunakan Peta Google Maps untuk lokasi RS fisik terdekat.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onJumpToMap}
              className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 hover:bg-emerald-900/60 px-3.5 py-2 text-xs font-bold text-emerald-200 cursor-pointer"
            >
              Cari RS Fisik di Peta
            </button>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Daftarkan RS / Klinik Resmi
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari negara, provinsi, kota, spesialisasi, atau portal resmi..."
              className="w-full rounded-xl border border-slate-700 bg-[#060E1F] pl-9 pr-3 py-2 text-xs text-white"
            />
          </div>
          <select
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white"
          >
            {countries.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? 'Semua Negara / Cakupan' : c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!isAuthenticated) {
              setMsg('Masuk akun terlebih dahulu untuk mengajukan fasilitas kesehatan.');
              return;
            }
            setBusy(true);
            setMsg('');
            try {
              await onSubmitHospital(form);
              setMsg('Pengajuan fasilitas kesehatan dikirim untuk verifikasi Admin.');
              setShowForm(false);
              setForm({
                name: '',
                facilityType: 'Hospital',
                country: 'Indonesia',
                province: '',
                city: '',
                address: '',
                phone: '',
                website: '',
                email: '',
                serviceSchedule: '',
                hasEmergencyIgd: false,
                hasAmbulance: false,
                specialtiesText: '',
              });
            } catch (err) {
              setMsg(err instanceof Error ? err.message : 'Gagal mengirim pengajuan.');
            } finally {
              setBusy(false);
            }
          }}
          className="rounded-2xl border border-emerald-500/40 bg-[#08152E] p-5 space-y-3 text-xs"
        >
          <h3 className="text-sm font-bold text-white">Formulir Pengajuan Fasilitas Kesehatan Resmi</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              required
              placeholder="Nama Resmi Rumah Sakit / Klinik"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <select
              value={form.facilityType}
              onChange={(e) => setForm({ ...form, facilityType: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            >
              <option value="Hospital">Rumah Sakit (Hospital)</option>
              <option value="Clinic">Klinik</option>
              <option value="Laboratory">Laboratorium</option>
              <option value="Pharmacy">Apotek</option>
              <option value="Blood Bank">Bank Darah</option>
            </select>
            <input
              required
              placeholder="Negara"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              placeholder="Provinsi / State"
              value={form.province}
              onChange={(e) => setForm({ ...form, province: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              placeholder="Kota / Kabupaten"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              placeholder="Telepon Resmi"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              required
              placeholder="Alamat Lengkap Resmi"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="sm:col-span-2 rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              placeholder="Website Resmi (https://...)"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              placeholder="Spesialisasi (pisahkan koma)"
              value={form.specialtiesText}
              onChange={(e) => setForm({ ...form, specialtiesText: e.target.value })}
              className="sm:col-span-2 rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              placeholder="Jadwal Layanan"
              value={form.serviceSchedule}
              onChange={(e) => setForm({ ...form, serviceSchedule: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
          </div>
          <div className="flex flex-wrap gap-4 text-slate-200">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.hasEmergencyIgd}
                onChange={(e) => setForm({ ...form, hasEmergencyIgd: e.target.checked })}
              />
              Memiliki IGD / UGD 24 Jam
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.hasAmbulance}
                onChange={(e) => setForm({ ...form, hasAmbulance: e.target.checked })}
              />
              Memiliki Armada Ambulans
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 font-bold text-white cursor-pointer"
          >
            {busy ? 'Mengirim...' : 'Ajukan untuk Verifikasi Admin'}
          </button>
        </form>
      )}

      {msg && <p className="text-xs text-emerald-300">{msg}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((h) => (
          <div
            key={h.id}
            className="rounded-2xl border border-slate-800 bg-[#08152E] p-4 sm:p-5 space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="inline-block rounded bg-blue-950 border border-blue-500/40 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                  {h.facilityType} • {h.country}
                </span>
                <h3 className="text-sm font-bold text-white mt-1.5">{h.name}</h3>
              </div>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  h.verificationStatus === 'pending'
                    ? 'bg-amber-950 text-amber-300 border border-amber-500/40'
                    : h.verificationStatus === 'rejected'
                    ? 'bg-red-950 text-red-300 border border-red-500/40'
                    : 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                }`}
              >
                {h.verificationStatus}
              </span>
            </div>

            <div className="space-y-1 text-slate-300">
              <p>
                <strong className="text-slate-200">Lokasi:</strong> {h.city || '-'}, {h.province || '-'}{' '}
                — {h.address}
              </p>
              {h.phone && (
                <p>
                  <strong className="text-slate-200">Kontak Darurat/Resmi:</strong> {h.phone}
                </p>
              )}
              {h.website && (
                <p>
                  <strong className="text-slate-200">Portal Resmi:</strong>{' '}
                  <a
                    href={h.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-400 underline"
                  >
                    {h.website}
                  </a>
                </p>
              )}
              <p>
                <strong className="text-slate-200">IGD / Inap / Jalan:</strong> {h.igdInfo || h.serviceSchedule}
              </p>
            </div>

            {(h.specialtiesJson || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {h.specialtiesJson.map((sp, i) => (
                  <span
                    key={i}
                    className="rounded-md bg-[#060E1F] border border-slate-700 px-2 py-0.5 text-[10px] text-slate-200"
                  >
                    {sp}
                  </span>
                ))}
              </div>
            )}

            <div className="rounded-xl border border-slate-800 bg-[#060E1F] p-2.5 text-[10px] text-slate-400 space-y-0.5">
              <p>
                <strong>Sumber:</strong> {h.sourceName} • <strong>API:</strong>{' '}
                <span className="text-amber-300 font-bold">{h.apiIntegrationStatus}</span> •{' '}
                <strong>Update:</strong> {h.updatedDate}
              </p>
              <p>{h.accuracyNote}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ==========================================
// 2. GLOBAL MEDICAL PROFESSIONAL NETWORK VIEW
// ==========================================

export const GlobalProfessionalsView: React.FC<{
  professionals: HealthProfessionalItem[];
  isAuthenticated: boolean;
  onSubmitProfessional: (payload: {
    fullName: string;
    title: string;
    specialty: string;
    professionType: string;
    country: string;
    facilityName: string;
    practiceAddress: string;
    scheduleText: string;
    registrationNumber: string;
    licenseAuthority: string;
  }) => Promise<void>;
}> = ({ professionals, isAuthenticated, onSubmitProfessional }) => {
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({
    fullName: '',
    title: '',
    specialty: '',
    professionType: 'doctor',
    country: 'Indonesia',
    facilityName: '',
    practiceAddress: '',
    scheduleText: '',
    registrationNumber: '',
    licenseAuthority: 'Konsil Kedokteran Indonesia (KKI)',
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return professionals.filter((p) => {
      if (!q) return true;
      return `${p.fullName} ${p.title} ${p.specialty} ${p.country} ${p.licenseAuthority}`
        .toLowerCase()
        .includes(q);
    });
  }, [professionals, query]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-blue-500/30 bg-[#08152E] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-emerald-400" />
              Global Medical Professional Network & Otoritas Verifikasi Lisensi
            </h2>
            <p className="text-xs text-slate-300">
              Platform tidak pernah menampilkan nama dokter atau nomor STR fiktif. Hanya portal verifikasi resmi negara dan tenaga medis nyata yang disetujui Admin/otoritas lisensi yang berstatus Terverifikasi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            Daftar Sebagai Tenaga Medis
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari otoritas lisensi (KKI, KTKI, GMC, FSMB), dokter, bidan, perawat, apoteker..."
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] pl-9 pr-3 py-2 text-xs text-white"
          />
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!isAuthenticated) {
              setMsg('Silakan masuk akun untuk mendaftarkan profil tenaga medis.');
              return;
            }
            setBusy(true);
            setMsg('');
            try {
              await onSubmitProfessional(form);
              setMsg('Profil tenaga medis diajukan dengan status Menunggu Verifikasi Admin.');
              setShowForm(false);
            } catch (err) {
              setMsg(err instanceof Error ? err.message : 'Gagal mengirim pengajuan.');
            } finally {
              setBusy(false);
            }
          }}
          className="rounded-2xl border border-blue-500/40 bg-[#08152E] p-5 space-y-3 text-xs"
        >
          <h3 className="text-sm font-bold text-white">Pendaftaran Tenaga Medis Nyata (Verifikasi Ketat)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              required
              placeholder="Nama Lengkap & Gelar"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <select
              value={form.professionType}
              onChange={(e) => setForm({ ...form, professionType: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            >
              <option value="doctor">Dokter Umum / Spesialis</option>
              <option value="midwife">Bidan</option>
              <option value="nurse">Perawat</option>
              <option value="pharmacist">Apoteker</option>
              <option value="physiotherapist">Fisioterapis</option>
            </select>
            <input
              placeholder="Spesialisasi"
              value={form.specialty}
              onChange={(e) => setForm({ ...form, specialty: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              required
              placeholder="Negara Praktik"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              required
              placeholder="Nomor Registrasi / STR Resmi"
              value={form.registrationNumber}
              onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              required
              placeholder="Otoritas Penerbit Lisensi (KKI/KTKI/GMC/FSMB)"
              value={form.licenseAuthority}
              onChange={(e) => setForm({ ...form, licenseAuthority: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              placeholder="Nama Rumah Sakit / Klinik Tempat Praktik"
              value={form.facilityName}
              onChange={(e) => setForm({ ...form, facilityName: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              placeholder="Jadwal Praktik Resmi"
              value={form.scheduleText}
              onChange={(e) => setForm({ ...form, scheduleText: e.target.value })}
              className="sm:col-span-2 rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 font-bold text-white cursor-pointer"
          >
            {busy ? 'Mengirim...' : 'Kirim untuk Verifikasi Admin'}
          </button>
        </form>
      )}

      {msg && <p className="text-xs text-emerald-300">{msg}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((p) => (
          <div key={p.id} className="rounded-2xl border border-slate-800 bg-[#08152E] p-4 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="rounded bg-blue-950 border border-blue-500/40 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                  {p.professionType} • {p.country}
                </span>
                <h3 className="text-sm font-bold text-white mt-1.5">{p.fullName}</h3>
                <p className="text-emerald-300 text-[11px] font-semibold">{p.specialty || p.title}</p>
              </div>
              <span className="rounded px-2 py-0.5 text-[10px] font-bold bg-slate-900 border border-slate-700 text-amber-300">
                {p.verificationStatus}
              </span>
            </div>
            <div className="text-slate-300 space-y-1">
              <p>
                <strong>Otoritas Lisensi:</strong> {p.licenseAuthority}
              </p>
              <p>
                <strong>No. Registrasi/Ref:</strong> {p.registrationNumber}
              </p>
              <p>
                <strong>Fasilitas:</strong> {p.facilityName}
              </p>
              {p.practiceAddress && (
                <p>
                  <strong>Alamat/Portal:</strong> {p.practiceAddress}
                </p>
              )}
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#060E1F] p-2.5 text-[10px] text-slate-400">
              <p>
                <strong>Sumber:</strong> {p.sourceName} • <strong>API:</strong>{' '}
                <span className="text-amber-300 font-bold">{p.apiIntegrationStatus}</span>
              </p>
              <p className="mt-0.5">{p.accuracyNote}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ==========================================
// 3. GLOBAL MEDICINE DATABASE VIEW
// ==========================================

export const GlobalMedicinesView: React.FC<{
  medicines: HealthMedicineItem[];
  isAdmin: boolean;
  onCreateMedicine: (payload: Record<string, string>) => Promise<void>;
}> = ({ medicines, isAdmin, onCreateMedicine }) => {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<HealthMedicineItem | null>(medicines[0] || null);
  const [showAdd, setShowAdd] = useState(false);
  const [genericName, setGenericName] = useState('');
  const [activeIngredient, setActiveIngredient] = useState('');
  const [usesSummary, setUsesSummary] = useState('');
  const [warnings, setWarnings] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return medicines.filter((m) =>
      !q
        ? true
        : `${m.genericName} ${m.brandNames} ${m.activeIngredient} ${m.usesSummary}`
            .toLowerCase()
            .includes(q)
    );
  }, [medicines, query]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-amber-500/40 bg-amber-950/30 p-3.5 text-xs text-amber-100 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
        <span>
          <strong>Peringatan Farmakologi:</strong> Basis data obat dunia ini bersifat edukatif berdasarkan daftar obat esensial WHO / referensi regulator. GENVAR HEALTH WORLD <strong>TIDAK menerbitkan resep atau dosis individual</strong> — selalu konsultasikan ke dokter atau apoteker berlisensi.
        </span>
      </div>

      <div className="rounded-2xl border border-blue-500/30 bg-[#08152E] p-4 flex flex-col sm:flex-row gap-2 justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama generik, zat aktif, atau kegunaan obat (contoh: Paracetamol, Amoxicillin, Metformin)..."
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] pl-9 pr-3 py-2 text-xs text-white"
          />
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            + Tambah Monografi Obat (Admin)
          </button>
        )}
      </div>

      {showAdd && isAdmin && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!genericName.trim()) return;
            await onCreateMedicine({ genericName, activeIngredient, usesSummary, warnings });
            setGenericName('');
            setActiveIngredient('');
            setUsesSummary('');
            setWarnings('');
            setShowAdd(false);
          }}
          className="rounded-2xl border border-blue-500/40 bg-[#08152E] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
        >
          <input
            required
            placeholder="Nama Generik"
            value={genericName}
            onChange={(e) => setGenericName(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
          />
          <input
            placeholder="Zat Aktif"
            value={activeIngredient}
            onChange={(e) => setActiveIngredient(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
          />
          <input
            placeholder="Ringkasan Kegunaan Klinis"
            value={usesSummary}
            onChange={(e) => setUsesSummary(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
          />
          <input
            placeholder="Peringatan Keamanan Utama"
            value={warnings}
            onChange={(e) => setWarnings(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
          />
          <button
            type="submit"
            className="sm:col-span-2 rounded-xl bg-emerald-600 py-2 font-bold text-white cursor-pointer"
          >
            Simpan Monografi Obat
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 space-y-2 max-h-[520px] overflow-y-auto pr-1">
          {filtered.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelected(m)}
              className={`w-full text-left rounded-xl border p-3 text-xs transition-colors cursor-pointer ${
                selected?.id === m.id
                  ? 'border-emerald-400 bg-emerald-950/35'
                  : 'border-slate-800 bg-[#08152E] hover:border-blue-500/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <Pill className="w-3.5 h-3.5 text-emerald-400" />
                  {m.genericName}
                </span>
              </div>
              <p className="text-[11px] text-sky-300 mt-1">{m.activeIngredient}</p>
              <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-2">{m.usesSummary}</p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#08152E] p-5 text-xs space-y-3">
          {selected ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <span className="rounded bg-blue-950 border border-blue-500/40 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                    {selected.regulatorRef}
                  </span>
                  <h3 className="text-lg font-extrabold text-white mt-1.5">{selected.genericName}</h3>
                  <p className="text-emerald-300 font-semibold">{selected.brandNames}</p>
                </div>
                <span className="rounded-lg bg-amber-950/70 border border-amber-500/40 px-2.5 py-1 text-[11px] font-bold text-amber-200">
                  {selected.prescriptionStatus}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#060E1F] border border-slate-800 p-3 space-y-1">
                  <strong className="text-sky-300 block">Zat Aktif & Bentuk Sediaan</strong>
                  <p className="text-slate-200">{selected.activeIngredient}</p>
                  <p className="text-slate-400 mt-1">{selected.dosageForm}</p>
                </div>
                <div className="rounded-xl bg-[#060E1F] border border-slate-800 p-3 space-y-1">
                  <strong className="text-emerald-300 block">Kegunaan Umum</strong>
                  <p className="text-slate-200">{selected.usesSummary}</p>
                </div>
                <div className="rounded-xl bg-[#060E1F] border border-slate-800 p-3 space-y-1">
                  <strong className="text-amber-300 block">Efek Samping Umum</strong>
                  <p className="text-slate-200">{selected.sideEffects}</p>
                </div>
                <div className="rounded-xl bg-[#060E1F] border border-slate-800 p-3 space-y-1">
                  <strong className="text-amber-300 block">Interaksi Obat</strong>
                  <p className="text-slate-200">{selected.drugInteractions}</p>
                </div>
                <div className="rounded-xl bg-[#060E1F] border border-red-500/30 p-3 space-y-1">
                  <strong className="text-red-300 block">Peringatan & Kontraindikasi</strong>
                  <p className="text-slate-200">{selected.warnings}</p>
                  <p className="text-red-200 mt-1">Kontraindikasi: {selected.contraindications}</p>
                </div>
                <div className="rounded-xl bg-[#060E1F] border border-slate-800 p-3 space-y-1">
                  <strong className="text-slate-200 block">Penyimpanan & Produsen</strong>
                  <p className="text-slate-300">{selected.storageInfo}</p>
                  <p className="text-slate-400 mt-1">Produsen: {selected.manufacturer}</p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#060E1F] p-3 text-[10px] text-slate-400">
                <strong>Sumber:</strong> {selected.sourceName} • <strong>Status API BPOM/FDA:</strong>{' '}
                <span className="text-amber-300 font-bold">{selected.apiIntegrationStatus}</span> •{' '}
                <strong>Update:</strong> {selected.updatedDate}
              </div>
            </>
          ) : (
            <p className="text-slate-400">Pilih obat untuk melihat monografi lengkap.</p>
          )}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 4. GENVAR DIGITAL HOSPITAL (20 AREAS)
// ==========================================

const DIGITAL_HOSPITAL_AREAS = [
  { key: 'dashboard_overview', label: '1. Dashboard RS' },
  { key: 'patient_registration', label: '2. Pendaftaran Pasien' },
  { key: 'doctor_schedule', label: '3. Jadwal Dokter' },
  { key: 'midwife_schedule', label: '4. Jadwal Bidan' },
  { key: 'nurse_schedule', label: '5. Jadwal Perawat' },
  { key: 'hospital_rooms', label: '6. Kamar RS' },
  { key: 'bed_management', label: '7. Tempat Tidur' },
  { key: 'outpatient', label: '8. Rawat Jalan' },
  { key: 'inpatient', label: '9. Rawat Inap' },
  { key: 'igd_emergency', label: '10. IGD / UGD' },
  { key: 'laboratory', label: '11. Laboratorium' },
  { key: 'pharmacy', label: '12. Farmasi RS' },
  { key: 'radiology', label: '13. Radiologi' },
  { key: 'surgery_schedule', label: '14. Jadwal Operasi' },
  { key: 'staff_schedule', label: '15. Jadwal Staf' },
  { key: 'administration', label: '16. Administrasi RS' },
  { key: 'billing', label: '17. Penagihan / Billing' },
  { key: 'reports', label: '18. Laporan RS' },
  { key: 'medical_equipment', label: '19. Inventaris Alat Medis' },
  { key: 'ambulance_fleet', label: '20. Manajemen Ambulans' },
];

export const DigitalHospitalView: React.FC<{
  isAuthenticated: boolean;
  records: HealthDigitalHospitalRecordItem[];
  countryRegulations: HealthCountryRegulationItem[];
  onCreateRecord: (payload: {
    hospitalName: string;
    countryRegulationCode: string;
    recordKind: string;
    title: string;
    department: string;
    assignedStaff: string;
    note: string;
  }) => Promise<void>;
  onToggleStatus: (id: number, status: string) => Promise<void>;
}> = ({ isAuthenticated, records, countryRegulations, onCreateRecord, onToggleStatus }) => {
  const [activeKind, setActiveKind] = useState('all');
  const [hospitalName, setHospitalName] = useState('Unit Mitra Digital Hospital');
  const [regCode, setRegCode] = useState('ID-UU-PDP');
  const [recordKind, setRecordKind] = useState('patient_registration');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [assignedStaff, setAssignedStaff] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="rounded-2xl border border-blue-500/40 bg-[#08152E] p-6 text-center space-y-2">
        <Building2 className="w-10 h-10 text-emerald-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">GENVAR Digital Hospital — Sistem Manajemen Rumah Sakit Partner</h2>
        <p className="text-xs text-slate-300 max-w-lg mx-auto">
          Area operasional terproteksi RBAC & kepatuhan regulasi kesehatan negara. Silakan masuk sebagai akun terautentikasi atau mitra rumah sakit untuk mengelola 20 unit operasional Digital Hospital.
        </p>
      </div>
    );
  }

  const visible =
    activeKind === 'all' ? records : records.filter((r) => r.recordKind === activeKind);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-blue-500/30 bg-[#08152E] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-emerald-400" />
              GENVAR Digital Hospital (20 Modul Operasional RS Mitra)
            </h2>
            <p className="text-xs text-slate-300">
              Seluruh catatan operasional tersimpan ke PostgreSQL dengan penanda regulasi kesehatan per negara.
            </p>
          </div>
          <span className="rounded-lg bg-emerald-950/70 border border-emerald-500/40 px-3 py-1 text-xs font-bold text-emerald-300">
            {records.length} Catatan Operasional
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveKind('all')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
              activeKind === 'all'
                ? 'bg-emerald-600 border-emerald-400 text-white'
                : 'bg-[#060E1F] border-slate-700 text-slate-300'
            }`}
          >
            Semua (20 Area)
          </button>
          {DIGITAL_HOSPITAL_AREAS.map((area) => (
            <button
              key={area.key}
              type="button"
              onClick={() => setActiveKind(area.key)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                activeKind === area.key
                  ? 'bg-blue-600 border-blue-400 text-white'
                  : 'bg-[#060E1F] border-slate-700 text-slate-300'
              }`}
            >
              {area.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim()) return;
            setBusy(true);
            try {
              await onCreateRecord({
                hospitalName,
                countryRegulationCode: regCode,
                recordKind,
                title: title.trim(),
                department: department.trim(),
                assignedStaff: assignedStaff.trim(),
                note: note.trim(),
              });
              setTitle('');
              setNote('');
            } finally {
              setBusy(false);
            }
          }}
          className="lg:col-span-5 rounded-2xl border border-blue-500/30 bg-[#08152E] p-4 space-y-3 text-xs"
        >
          <h3 className="text-sm font-bold text-white">Tambah Catatan Operasional RS</h3>
          <input
            value={hospitalName}
            onChange={(e) => setHospitalName(e.target.value)}
            placeholder="Nama Rumah Sakit Mitra"
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
          />
          <select
            value={regCode}
            onChange={(e) => setRegCode(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
          >
            {countryRegulations.map((r) => (
              <option key={r.code} value={r.code}>
                {r.country} ({r.code} — {r.authority})
              </option>
            ))}
          </select>
          <select
            value={recordKind}
            onChange={(e) => setRecordKind(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
          >
            {DIGITAL_HOSPITAL_AREAS.map((a) => (
              <option key={a.key} value={a.key}>
                {a.label}
              </option>
            ))}
          </select>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul entri (mis. Jadwal Shift IGD / Kalibrasi Monitor EKG)"
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Unit / Poli"
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
            <input
              value={assignedStaff}
              onChange={(e) => setAssignedStaff(e.target.value)}
              placeholder="Penanggung Jawab"
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            />
          </div>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Detail operasional / protokol kepatuhan..."
            className="w-full rounded-xl border border-slate-700 bg-[#060E1F] p-3 text-white"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2 font-bold text-white cursor-pointer"
          >
            {busy ? 'Menyimpan...' : 'Simpan Catatan Operasional'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#08152E] p-4 space-y-2.5 max-h-[520px] overflow-y-auto">
          {!visible.length && (
            <p className="text-xs text-slate-400 text-center py-8">
              Belum ada catatan pada unit operasional ini.
            </p>
          )}
          {visible.map((rec) => (
            <div
              key={rec.id}
              className="rounded-xl border border-slate-800 bg-[#060E1F] p-3 text-xs flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="rounded bg-blue-950 border border-blue-500/40 px-2 py-0.5 font-bold text-sky-300">
                    {rec.recordKind}
                  </span>
                  <span className="rounded bg-slate-900 border border-slate-700 px-2 py-0.5 text-emerald-300">
                    {rec.countryRegulationCode}
                  </span>
                </div>
                <p className="font-bold text-white mt-1">{rec.title}</p>
                <p className="text-slate-400 text-[11px]">
                  {rec.hospitalName} {rec.department ? `• ${rec.department}` : ''}{' '}
                  {rec.assignedStaff ? `• ${rec.assignedStaff}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onToggleStatus(rec.id, rec.status === 'active' ? 'completed' : 'active')
                }
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  rec.status === 'active'
                    ? 'bg-emerald-950 border border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-800 border border-slate-600 text-slate-300'
                }`}
              >
                {rec.status}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 5. HEALTH ADMINISTRATION CENTER (STRICT ADMIN RBAC)
// ==========================================

export const HealthAdminCenterView: React.FC<{
  isAdmin: boolean;
  adminOverview: {
    stats: Record<string, number>;
    pendingHospitals: HealthHospitalItem[];
    pendingProfessionals: HealthProfessionalItem[];
    appointments: HealthAppointmentItem[];
    auditLogs: HealthAuditLogItem[];
  } | null;
  apiIntegrations: HealthApiIntegrationStatusItem[];
  countryRegulations: HealthCountryRegulationItem[];
  onVerifyHospital: (id: number, status: 'verified_partner' | 'rejected') => Promise<void>;
  onVerifyProfessional: (id: number, status: 'verified_practitioner' | 'rejected') => Promise<void>;
  onSaveGlobalSettings: (payload: {
    defaultLanguage: string;
    strictMedicalDisclaimer: boolean;
    enforceCountryCompliance: boolean;
  }) => Promise<void>;
}> = ({
  isAdmin,
  adminOverview,
  apiIntegrations,
  countryRegulations,
  onVerifyHospital,
  onVerifyProfessional,
  onSaveGlobalSettings,
}) => {
  const [defaultLang, setDefaultLang] = useState('id');
  const [strictDisclaimer, setStrictDisclaimer] = useState(true);
  const [enforceCompliance, setEnforceCompliance] = useState(true);

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-red-500/40 bg-red-950/25 p-6 text-center space-y-2">
        <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Akses Dibatasi — Health Administration Center</h2>
        <p className="text-xs text-slate-300 max-w-md mx-auto">
          Hanya Super Admin / Owner / Admin Kesehatan berizin RBAC yang dapat memverifikasi lisensi rumah sakit & tenaga medis, mengaudit log, dan mengubah pengaturan global.
        </p>
      </div>
    );
  }

  const exportAdminReportJson = () => {
    if (!adminOverview) return;
    const blob = new Blob([JSON.stringify(adminOverview, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `genvar-health-admin-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-blue-500/40 bg-[#08152E] p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            Health Administration Center (RBAC Admin & Audit Governance)
          </h2>
          <p className="text-xs text-slate-300">
            Kelola antrean verifikasi RS, STR dokter/bidan/perawat, integrasi API global, regulasi negara, serta log audit.
          </p>
        </div>
        <button
          type="button"
          onClick={exportAdminReportJson}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Ekspor Laporan Admin JSON
        </button>
      </div>

      {/* KPI Metrics */}
      {adminOverview && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl border border-slate-800 bg-[#08152E] p-3.5">
            <p className="text-slate-400">50 Pusat Kesehatan</p>
            <p className="text-2xl font-extrabold text-white mt-1">{adminOverview.stats.totalCenters}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#08152E] p-3.5">
            <p className="text-slate-400">RS Pending Verifikasi</p>
            <p className="text-2xl font-extrabold text-amber-300 mt-1">
              {adminOverview.stats.pendingHospitals}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#08152E] p-3.5">
            <p className="text-slate-400">Tenaga Medis Pending</p>
            <p className="text-2xl font-extrabold text-sky-300 mt-1">
              {adminOverview.stats.pendingProfessionals}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#08152E] p-3.5">
            <p className="text-slate-400">Catatan Digital Hospital</p>
            <p className="text-2xl font-extrabold text-emerald-300 mt-1">
              {adminOverview.stats.totalDigitalHospitalRecords}
            </p>
          </div>
        </div>
      )}

      {/* Verification Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-[#08152E] p-4 space-y-2.5 text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Ambulance className="w-4 h-4 text-emerald-400" />
            Antrean Verifikasi Rumah Sakit ({adminOverview?.pendingHospitals.length || 0})
          </h3>
          {!adminOverview?.pendingHospitals.length && (
            <p className="text-slate-400 py-4">Tidak ada pengajuan RS yang menunggu verifikasi.</p>
          )}
          {adminOverview?.pendingHospitals.map((h) => (
            <div
              key={h.id}
              className="rounded-xl border border-slate-800 bg-[#060E1F] p-3 flex items-center justify-between gap-2"
            >
              <div>
                <p className="font-bold text-white">{h.name}</p>
                <p className="text-slate-400">
                  {h.country} • {h.address}
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onVerifyHospital(h.id, 'verified_partner')}
                  className="rounded-lg bg-emerald-600 p-1.5 text-white cursor-pointer"
                  title="Verifikasi"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onVerifyHospital(h.id, 'rejected')}
                  className="rounded-lg bg-red-600 p-1.5 text-white cursor-pointer"
                  title="Tolak"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#08152E] p-4 space-y-2.5 text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <BadgeCheck className="w-4 h-4 text-sky-400" />
            Antrean Verifikasi STR / Lisensi Medis ({adminOverview?.pendingProfessionals.length || 0})
          </h3>
          {!adminOverview?.pendingProfessionals.length && (
            <p className="text-slate-400 py-4">Tidak ada pengajuan tenaga medis yang menunggu verifikasi.</p>
          )}
          {adminOverview?.pendingProfessionals.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-800 bg-[#060E1F] p-3 flex items-center justify-between gap-2"
            >
              <div>
                <p className="font-bold text-white">{p.fullName}</p>
                <p className="text-slate-400">
                  {p.licenseAuthority} • STR: {p.registrationNumber} ({p.country})
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onVerifyProfessional(p.id, 'verified_practitioner')}
                  className="rounded-lg bg-emerald-600 p-1.5 text-white cursor-pointer"
                  title="Verifikasi"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onVerifyProfessional(p.id, 'rejected')}
                  className="rounded-lg bg-red-600 p-1.5 text-white cursor-pointer"
                  title="Tolak"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* API Integration & Country Compliance Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="rounded-2xl border border-slate-800 bg-[#08152E] p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-white">Status Koneksi API Kesehatan Dunia</h3>
          {apiIntegrations.map((api) => (
            <div
              key={api.code}
              className="rounded-xl border border-slate-800 bg-[#060E1F] p-3 flex items-start justify-between gap-3"
            >
              <div>
                <p className="font-bold text-white">{api.name}</p>
                <p className="text-slate-400 text-[11px]">{api.note}</p>
              </div>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                  api.status === 'TERINTEGRASI'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                }`}
              >
                {api.status}
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#08152E] p-4 space-y-3">
          <h3 className="text-sm font-bold text-white">Pengaturan Global & Kepatuhan Regulasi</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={defaultLang}
              onChange={(e) => setDefaultLang(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
            >
              <option value="id">Bahasa Default: Indonesia (id)</option>
              <option value="en">Bahasa Default: English (en)</option>
              <option value="ar">Bahasa Default: Arabic (ar)</option>
            </select>
            <button
              type="button"
              onClick={() =>
                onSaveGlobalSettings({
                  defaultLanguage: defaultLang,
                  strictMedicalDisclaimer: strictDisclaimer,
                  enforceCountryCompliance: enforceCompliance,
                })
              }
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 font-bold text-white cursor-pointer"
            >
              Simpan Kebijakan Global
            </button>
          </div>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={strictDisclaimer}
              onChange={(e) => setStrictDisclaimer(e.target.checked)}
            />
            Wajibkan Disclaimer Medis Non-Diagnosis di seluruh halaman
          </label>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={enforceCompliance}
              onChange={(e) => setEnforceCompliance(e.target.checked)}
            />
            Terapkan Aturan Privasi per Negara ({countryRegulations.length} Yurisdiksi Aktif)
          </label>

          <h4 className="text-xs font-bold text-sky-300 pt-2">Audit Log Terbaru</h4>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {adminOverview?.auditLogs.map((log) => (
              <div key={log.id} className="rounded-lg bg-[#060E1F] border border-slate-800 px-2.5 py-2 text-[11px]">
                <span className="font-bold text-emerald-300">{log.action}</span> •{' '}
                <span className="text-slate-300">{log.actorEmail || 'system'}</span> •{' '}
                <span className="text-slate-400">{log.details}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
