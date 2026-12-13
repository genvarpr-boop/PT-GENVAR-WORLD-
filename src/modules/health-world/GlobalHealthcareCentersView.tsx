import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  Search,
  Settings2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { HealthCenterItem } from '../../types/ecosystem.ts';

interface GlobalHealthcareCentersViewProps {
  centers: HealthCenterItem[];
  isAdmin: boolean;
  onSaveCenterConfig: (
    slug: string,
    payload: { defaultLanguage?: string; isEnabled?: boolean; settingsJson?: Record<string, unknown> }
  ) => Promise<void>;
  onBookAppointment: (centerSlug: string, label: string) => void;
  onJumpToTab: (
    tab:
      | 'hospitals'
      | 'professionals'
      | 'medicines'
      | 'digitalHospital'
      | 'healthAi'
      | 'bodyMeasure'
      | 'healthMap'
      | 'medicalRecords'
  ) => void;
}

function getLinkedTabForCenter(
  slug: string
):
  | 'hospitals'
  | 'professionals'
  | 'medicines'
  | 'digitalHospital'
  | 'healthAi'
  | 'bodyMeasure'
  | 'healthMap'
  | 'medicalRecords' {
  if (slug === 'hospital-center' || slug === 'clinic-center') return 'hospitals';
  if (slug === 'doctor-center' || slug === 'midwife-center' || slug === 'nurse-center' || slug === 'physiotherapy-center')
    return 'professionals';
  if (slug === 'medicine-center' || slug === 'pharmacy-center' || slug === 'traditional-medicine-center')
    return 'medicines';
  if (slug === 'body-measure') return 'bodyMeasure';
  if (slug === 'global-health-ai') return 'healthAi';
  if (slug === 'medical-records-center') return 'medicalRecords';
  if (slug === 'emergency-center' || slug === 'ambulance-center' || slug === 'blood-bank-center' || slug === 'laboratory-center')
    return 'healthMap';
  return 'digitalHospital';
}

export const GlobalHealthcareCentersView: React.FC<GlobalHealthcareCentersViewProps> = ({
  centers,
  isAdmin,
  onSaveCenterConfig,
  onBookAppointment,
  onJumpToTab,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    centers.forEach((c) => set.add(c.categoryGroup));
    return ['all', ...Array.from(set)];
  }, [centers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return centers.filter((c) => {
      if (categoryFilter !== 'all' && c.categoryGroup !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.tagline.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.categoryGroup.toLowerCase().includes(q)
      );
    });
  }, [centers, categoryFilter, query]);

  const activeCenter = useMemo(
    () => centers.find((c) => c.slug === selectedSlug) || null,
    [centers, selectedSlug]
  );

  if (activeCenter) {
    const linkedTab = getLinkedTabForCenter(activeCenter.slug);
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedSlug(null)}
          className="inline-flex items-center gap-2 rounded-xl border border-blue-500/40 bg-[#08152E] hover:bg-blue-900/50 px-3.5 py-2 text-xs font-bold text-blue-100 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke 50 Pusat Layanan Kesehatan Global
        </button>

        <div className="rounded-2xl border border-blue-500/40 bg-gradient-to-br from-[#08152E] via-[#0B1D42] to-[#064E3B]/40 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-block rounded-md bg-blue-950/90 border border-blue-500/40 px-2.5 py-1 text-[11px] font-bold text-sky-300">
                #{String(activeCenter.sortOrder).padStart(2, '0')} • {activeCenter.categoryGroup}
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-2">
                {activeCenter.name}
              </h2>
              <p className="text-sm text-emerald-300 font-semibold mt-0.5">{activeCenter.tagline}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onJumpToTab(linkedTab)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Buka Modul Terkait
              </button>
              <button
                type="button"
                onClick={() => onBookAppointment(activeCenter.slug, activeCenter.name)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4" />
                Ajukan Jadwal / Konsultasi
              </button>
            </div>
          </div>

          <p className="text-sm text-slate-200 leading-relaxed">{activeCenter.description}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#060E1F]/80 p-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-emerald-400" />
                Kemampuan & Layanan Pusat Ini
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-200">
                {(activeCenter.capabilitiesJson || []).map((cap, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                Peringatan Keselamatan Klinis
              </h3>
              <p className="text-xs text-amber-100 leading-relaxed">{activeCenter.safetyNotice}</p>
            </div>
          </div>

          {/* Provenance Metadata */}
          <div className="rounded-xl border border-slate-800 bg-[#060E1F] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-[11px]">
            <div>
              <span className="text-slate-400 block">Sumber Resmi</span>
              <span className="text-white font-semibold">{activeCenter.sourceName}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Status Verifikasi</span>
              <span className="text-emerald-300 font-semibold">{activeCenter.verificationStatus}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Status Integrasi API Eksternal</span>
              <span
                className={
                  activeCenter.apiIntegrationStatus === 'TERINTEGRASI'
                    ? 'text-emerald-400 font-bold'
                    : 'text-amber-300 font-bold'
                }
              >
                {activeCenter.apiIntegrationStatus}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Tanggal Pembaruan</span>
              <span className="text-slate-200">{activeCenter.updatedDate}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Asal Negara / Cakupan</span>
              <span className="text-slate-200">{activeCenter.countryOrigin}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Catatan Akurasi</span>
              <span className="text-slate-300">{activeCenter.accuracyNote}</span>
            </div>
          </div>

          {isAdmin && (
            <div className="rounded-xl border border-blue-500/40 bg-[#060E1F] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-blue-100">
                <Settings2 className="w-4 h-4 text-blue-400" />
                <span>
                  Kontrol Admin Pusat: Status saat ini{' '}
                  <strong>{activeCenter.isEnabled ? 'AKTIF' : 'NONAKTIF'}</strong>
                </span>
              </div>
              <button
                type="button"
                disabled={savingConfig}
                onClick={async () => {
                  setSavingConfig(true);
                  try {
                    await onSaveCenterConfig(activeCenter.slug, {
                      isEnabled: !activeCenter.isEnabled,
                    });
                  } finally {
                    setSavingConfig(false);
                  }
                }}
                className="rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                {savingConfig
                  ? 'Menyimpan...'
                  : activeCenter.isEnabled
                  ? 'Nonaktifkan Sementara'
                  : 'Aktifkan Pusat'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-blue-500/30 bg-[#08152E] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              Global Healthcare Center — 50 Pusat Layanan Kesehatan Terintegrasi
            </h2>
            <p className="text-xs text-slate-300">
              Setiap pusat memiliki halaman, ringkasan layanan, standar keselamatan medis, dan metadata sumber yang terpisah.
            </p>
          </div>
          <span className="rounded-lg bg-emerald-950/70 border border-emerald-500/40 px-3 py-1.5 text-xs font-bold text-emerald-300">
            {filtered.length} / {centers.length} Pusat
          </span>
        </div>

        <div className="flex flex-col md:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari pusat layanan (contoh: Hospital, Midwife, Pharmacy, Body Measure, Dental, Mental)..."
              className="w-full rounded-xl border border-slate-700 bg-[#060E1F] pl-9 pr-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'Semua Kategori Layanan' : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {filtered.map((center) => (
          <button
            key={center.slug}
            type="button"
            onClick={() => setSelectedSlug(center.slug)}
            className="group text-left rounded-2xl border border-slate-800 bg-[#08152E] hover:border-emerald-400/70 hover:bg-[#0B1D42] transition-all p-4 flex flex-col justify-between gap-3 cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="font-mono font-bold text-sky-300">
                  #{String(center.sortOrder).padStart(2, '0')}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-semibold ${
                    center.isEnabled
                      ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {center.categoryGroup}
                </span>
              </div>
              <h3 className="text-sm font-bold text-white group-hover:text-emerald-300 mt-2">
                {center.name}
              </h3>
              <p className="text-xs text-slate-300 mt-1 line-clamp-2">{center.tagline}</p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[10px] text-slate-400">
              <span>{center.apiIntegrationStatus}</span>
              <span className="text-sky-300 font-semibold group-hover:translate-x-0.5 transition-transform">
                Buka Halaman →
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
