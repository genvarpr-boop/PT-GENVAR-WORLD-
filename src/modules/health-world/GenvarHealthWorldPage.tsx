import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bot,
  Building2,
  CalendarPlus,
  FileLock2,
  Globe,
  HeartPulse,
  Hospital,
  Languages,
  LayoutGrid,
  MapPin,
  Pill,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { getHealthI18n } from './health-i18n.ts';
import { HealthRobot3D } from './HealthRobot3D.tsx';
import { GlobalHealthcareCentersView } from './GlobalHealthcareCentersView.tsx';
import { GlobalHealthMapView } from './GlobalHealthMapView.tsx';
import {
  BodyMeasureView,
  HealthAiAssistantView,
  MedicalRecordsVaultView,
} from './HealthToolsViews.tsx';
import {
  DigitalHospitalView,
  GlobalHospitalsView,
  GlobalMedicinesView,
  GlobalProfessionalsView,
  HealthAdminCenterView,
} from './HealthDirectoriesAndHospitalViews.tsx';
import type {
  HealthAiSessionItem,
  HealthAppointmentItem,
  HealthAuditLogItem,
  HealthBodyMeasurementItem,
  HealthDigitalHospitalRecordItem,
  HealthHospitalItem,
  HealthLanguageCode,
  HealthMedicalRecordItem,
  HealthProfessionalItem,
  HealthUserConsentItem,
  HealthWorldBootstrapPayload,
} from '../../types/ecosystem.ts';

type HealthWorldTab =
  | 'overview'
  | 'centers50'
  | 'hospitals'
  | 'professionals'
  | 'medicines'
  | 'digitalHospital'
  | 'healthAi'
  | 'bodyMeasure'
  | 'healthMap'
  | 'medicalRecords'
  | 'adminCenter';

interface GenvarHealthWorldPageProps {
  onBackHome: () => void;
}

export const GenvarHealthWorldPage: React.FC<GenvarHealthWorldPageProps> = ({ onBackHome }) => {
  const { firebaseUser, isAuthenticated, isAdmin, isOwner } = useAuth();
  const canAdmin = isAdmin || isOwner;

  const [tab, setTab] = useState<HealthWorldTab>('overview');
  const [language, setLanguage] = useState<HealthLanguageCode>('id');
  const [bootstrap, setBootstrap] = useState<HealthWorldBootstrapPayload | null>(null);
  const [mapsApiKey, setMapsApiKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Authenticated personal/partner datasets
  const [consent, setConsent] = useState<HealthUserConsentItem | null>(null);
  const [medicalRecords, setMedicalRecords] = useState<HealthMedicalRecordItem[]>([]);
  const [measurements, setMeasurements] = useState<HealthBodyMeasurementItem[]>([]);
  const [aiSessions, setAiSessions] = useState<HealthAiSessionItem[]>([]);
  const [digitalRecords, setDigitalRecords] = useState<HealthDigitalHospitalRecordItem[]>([]);
  const [appointments, setAppointments] = useState<HealthAppointmentItem[]>([]);
  const [adminOverview, setAdminOverview] = useState<{
    stats: Record<string, number>;
    pendingHospitals: HealthHospitalItem[];
    pendingProfessionals: HealthProfessionalItem[];
    appointments: HealthAppointmentItem[];
    auditLogs: HealthAuditLogItem[];
  } | null>(null);

  // Appointment quick modal state
  const [bookingModal, setBookingModal] = useState<{ centerSlug: string; label: string } | null>(
    null
  );
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bookingNotes, setBookingNotes] = useState('');

  const getBearerToken = useCallback(async (): Promise<string> => {
    try {
      const portalTok = localStorage.getItem('ptgw_portal_session_token');
      if (portalTok) return portalTok;
    } catch {
      // Ignore storage access errors
    }
    if (firebaseUser) {
      return await firebaseUser.getIdToken();
    }
    return '';
  }, [firebaseUser]);

  const apiFetch = useCallback(
    async <T,>(url: string, init?: RequestInit): Promise<T> => {
      const token = await getBearerToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...((init?.headers as Record<string, string>) || {}),
      };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request gagal (${res.status})`);
      }
      return data as T;
    },
    [getBearerToken]
  );

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [boot, pubCfg] = await Promise.all([
        apiFetch<HealthWorldBootstrapPayload>('/api/health-world/bootstrap'),
        fetch('/api/public-config')
          .then((r) => r.json())
          .catch(() => ({ mapsApiKey: '' })),
      ]);
      setBootstrap(boot);
      setMapsApiKey(String(pubCfg?.mapsApiKey || ''));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat GENVAR HEALTH WORLD.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  const loadAuthenticatedData = useCallback(async () => {
    if (!isAuthenticated) {
      setConsent(null);
      setMedicalRecords([]);
      setMeasurements([]);
      setAiSessions([]);
      setDigitalRecords([]);
      setAppointments([]);
      setAdminOverview(null);
      return;
    }
    try {
      const [cRes, mrRes, bmRes, aiRes, dhRes, apRes] = await Promise.allSettled([
        apiFetch<{ consent: HealthUserConsentItem }>('/api/health-world/consent'),
        apiFetch<{ records: HealthMedicalRecordItem[] }>('/api/health-world/medical-records'),
        apiFetch<{ measurements: HealthBodyMeasurementItem[] }>('/api/health-world/body-measure'),
        apiFetch<{ sessions: HealthAiSessionItem[] }>('/api/health-world/ai/history'),
        apiFetch<{ records: HealthDigitalHospitalRecordItem[] }>('/api/health-world/digital-hospital'),
        apiFetch<{ appointments: HealthAppointmentItem[] }>('/api/health-world/appointments'),
      ]);
      if (cRes.status === 'fulfilled') setConsent(cRes.value.consent);
      if (mrRes.status === 'fulfilled') setMedicalRecords(mrRes.value.records || []);
      if (bmRes.status === 'fulfilled') setMeasurements(bmRes.value.measurements || []);
      if (aiRes.status === 'fulfilled') setAiSessions(aiRes.value.sessions || []);
      if (dhRes.status === 'fulfilled') setDigitalRecords(dhRes.value.records || []);
      if (apRes.status === 'fulfilled') setAppointments(apRes.value.appointments || []);

      if (canAdmin) {
        const adm = await apiFetch<{
          stats: Record<string, number>;
          pendingHospitals: HealthHospitalItem[];
          pendingProfessionals: HealthProfessionalItem[];
          appointments: HealthAppointmentItem[];
          auditLogs: HealthAuditLogItem[];
        }>('/api/health-world/admin/overview');
        setAdminOverview(adm);
      }
    } catch {
      // Partial auth loads handled gracefully
    }
  }, [apiFetch, canAdmin, isAuthenticated]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    loadAuthenticatedData();
  }, [loadAuthenticatedData]);

  const i18n = getHealthI18n(language);
  const isRtl = language === 'ar';

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 4500);
  };

  if (loading && !bootstrap) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-8 text-center">
        <div className="space-y-3">
          <HeartPulse className="w-10 h-10 text-emerald-400 animate-pulse mx-auto" />
          <p className="text-sm font-bold text-white">Memuat GENVAR HEALTH WORLD...</p>
        </div>
      </div>
    );
  }

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-5 pb-10">
      {/* Top Hero Banner (Royal Blue + Emerald Green + Silver + Dark Navy) */}
      <section className="rounded-3xl border border-blue-500/40 bg-gradient-to-br from-[#060E1F] via-[#0B1F4D] to-[#064E3B]/75 p-5 sm:p-7 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300/25 bg-white/10 hover:bg-white/15 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {i18n.backHome}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/50 bg-red-950/70 px-3 py-1.5 text-xs font-extrabold text-red-200">
              <ShieldAlert className="w-4 h-4 text-red-400" />
              {i18n.emergencyLabel}
            </span>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-blue-400/40 bg-[#060E1F]/80 px-2.5 py-1.5">
              <Languages className="w-4 h-4 text-emerald-400" />
              <select
                aria-label="Pilih Bahasa Global Health World"
                value={language}
                onChange={(e) => setLanguage(e.target.value as HealthLanguageCode)}
                className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
              >
                {(bootstrap?.supportedLanguages || []).map((l) => (
                  <option key={l.code} value={l.code} className="bg-[#060E1F] text-white">
                    {l.nativeName} ({l.code.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-8 space-y-3">
            <p className="text-[11px] font-bold tracking-widest uppercase text-emerald-300">
              {i18n.companyName}
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              {i18n.brandTitle}
            </h1>
            <p className="text-sm sm:text-base font-bold text-sky-300">{i18n.tagline}</p>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
              Pusat induk ekosistem kesehatan digital internasional: 50 pusat layanan kesehatan terpadu, jaringan rumah sakit & tenaga medis terverifikasi, ensiklopedia obat global, GENVAR Digital Hospital, Body Measure, Peta Kesehatan Dunia, dan Asisten Edukasi Kesehatan AI multibahasa.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
              <span className="rounded-lg bg-emerald-950/75 border border-emerald-400/40 px-3 py-1 font-semibold text-emerald-200">
                50 Pusat Layanan Aktif
              </span>
              <span className="rounded-lg bg-blue-950/75 border border-blue-400/40 px-3 py-1 font-semibold text-blue-100">
                {i18n.privacyBadge}
              </span>
            </div>
          </div>

          <div className="lg:col-span-4">
            <HealthRobot3D heightClass="h-48 sm:h-56" label="GENVAR Health AI • 3D Unit" />
          </div>
        </div>

        {/* Strict Medical Guardrail */}
        <div className="mt-4 rounded-xl border border-amber-400/45 bg-amber-950/40 p-3 text-xs text-amber-100 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>{i18n.medicalGuardrailBanner}</span>
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
          {errorMsg}
        </div>
      )}
      {toastMsg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/60 p-3 text-xs font-semibold text-emerald-200">
          {toastMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <nav className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-800 bg-[#08152E] p-2">
        {(
          [
            { id: 'overview', label: i18n.tabs.overview, icon: Activity },
            { id: 'centers50', label: i18n.tabs.centers50, icon: LayoutGrid },
            { id: 'hospitals', label: i18n.tabs.hospitals, icon: Hospital },
            { id: 'professionals', label: i18n.tabs.professionals, icon: Stethoscope },
            { id: 'medicines', label: i18n.tabs.medicines, icon: Pill },
            { id: 'digitalHospital', label: i18n.tabs.digitalHospital, icon: Building2 },
            { id: 'healthAi', label: i18n.tabs.healthAi, icon: Bot },
            { id: 'bodyMeasure', label: i18n.tabs.bodyMeasure, icon: Scale },
            { id: 'healthMap', label: i18n.tabs.healthMap, icon: MapPin },
            { id: 'medicalRecords', label: i18n.tabs.medicalRecords, icon: FileLock2 },
            ...(canAdmin
              ? [{ id: 'adminCenter' as const, label: i18n.tabs.adminCenter, icon: ShieldCheck }]
              : []),
          ] as Array<{ id: HealthWorldTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-blue-600 to-emerald-600 text-white shadow'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Tab Content */}
      {tab === 'overview' && bootstrap && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <button
              type="button"
              onClick={() => setTab('centers50')}
              className="text-left rounded-2xl border border-blue-500/35 bg-[#08152E] hover:border-emerald-400 p-4 cursor-pointer"
            >
              <p className="text-slate-400">Pusat Kesehatan Global</p>
              <p className="text-2xl font-extrabold text-white mt-1">{bootstrap.centers.length}</p>
              <p className="text-[11px] text-emerald-300 mt-1">Lihat seluruh 50 pusat →</p>
            </button>
            <button
              type="button"
              onClick={() => setTab('hospitals')}
              className="text-left rounded-2xl border border-blue-500/35 bg-[#08152E] hover:border-emerald-400 p-4 cursor-pointer"
            >
              <p className="text-slate-400">Node Portal & RS Terdaftar</p>
              <p className="text-2xl font-extrabold text-white mt-1">{bootstrap.hospitals.length}</p>
              <p className="text-[11px] text-sky-300 mt-1">Buka direktori RS →</p>
            </button>
            <button
              type="button"
              onClick={() => setTab('medicines')}
              className="text-left rounded-2xl border border-blue-500/35 bg-[#08152E] hover:border-emerald-400 p-4 cursor-pointer"
            >
              <p className="text-slate-400">Monografi Obat WHO/BPOM</p>
              <p className="text-2xl font-extrabold text-white mt-1">{bootstrap.medicines.length}</p>
              <p className="text-[11px] text-emerald-300 mt-1">Buka ensiklopedia obat →</p>
            </button>
            <button
              type="button"
              onClick={() => setTab('healthMap')}
              className="text-left rounded-2xl border border-blue-500/35 bg-[#08152E] hover:border-emerald-400 p-4 cursor-pointer"
            >
              <p className="text-slate-400">Peta Kesehatan Google Maps</p>
              <p className="text-sm font-extrabold text-emerald-300 mt-2">
                {bootstrap.mapsConfigured ? 'TERINTEGRASI LIVE' : 'BELUM TERINTEGRASI'}
              </p>
              <p className="text-[11px] text-sky-300 mt-1">Buka Peta 8 Kategori →</p>
            </button>
          </div>

          {/* Country Regulations & API Status Transparency Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="rounded-2xl border border-slate-800 bg-[#08152E] p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-400" />
                Matriks Regulasi Kesehatan & Privasi Data Global
              </h3>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {bootstrap.countryRegulations.map((reg) => (
                  <div
                    key={reg.code}
                    className="rounded-xl border border-slate-800 bg-[#060E1F] p-3 space-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <strong className="text-white">
                        {reg.country} ({reg.code})
                      </strong>
                      <span className="text-red-300 font-bold">Darurat: {reg.emergencyNumber}</span>
                    </div>
                    <p className="text-sky-300">{reg.authority}</p>
                    <p className="text-slate-300">{reg.dataProtectionLaw}</p>
                    <p className="text-slate-400">{reg.verificationRule}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#08152E] p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Transparansi Status Integrasi API Eksternal
              </h3>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {bootstrap.apiIntegrations.map((api) => (
                  <div
                    key={api.code}
                    className="rounded-xl border border-slate-800 bg-[#060E1F] p-3 flex items-start justify-between gap-2"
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
            </div>
          </div>

          {isAuthenticated && appointments.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-[#08152E] p-4 space-y-2 text-xs">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <CalendarPlus className="w-4 h-4 text-emerald-400" />
                Permintaan Konsultasi / Jadwal Anda ({appointments.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {appointments.slice(0, 6).map((a) => (
                  <div key={a.id} className="rounded-xl border border-slate-800 bg-[#060E1F] p-3">
                    <p className="font-bold text-white">{a.facilityLabel}</p>
                    <p className="text-emerald-300 text-[11px]">
                      {a.preferredDate} • {a.status}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'centers50' && bootstrap && (
        <GlobalHealthcareCentersView
          centers={bootstrap.centers}
          isAdmin={canAdmin}
          onSaveCenterConfig={async (slug, payload) => {
            await apiFetch(`/api/health-world/centers/${encodeURIComponent(slug)}/config`, {
              method: 'PUT',
              body: JSON.stringify(payload),
            });
            await loadBootstrap();
            showToast(`Konfigurasi pusat ${slug} disimpan.`);
          }}
          onBookAppointment={(centerSlug, label) => setBookingModal({ centerSlug, label })}
          onJumpToTab={(target) => setTab(target)}
        />
      )}

      {tab === 'hospitals' && bootstrap && (
        <GlobalHospitalsView
          hospitals={bootstrap.hospitals}
          isAuthenticated={isAuthenticated}
          onSubmitHospital={async (payload) => {
            await apiFetch('/api/health-world/hospitals', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            await loadBootstrap();
            if (canAdmin) await loadAuthenticatedData();
            showToast('Pengajuan rumah sakit berhasil dicatat.');
          }}
          onJumpToMap={() => setTab('healthMap')}
        />
      )}

      {tab === 'professionals' && bootstrap && (
        <GlobalProfessionalsView
          professionals={bootstrap.professionals}
          isAuthenticated={isAuthenticated}
          onSubmitProfessional={async (payload) => {
            await apiFetch('/api/health-world/professionals', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            await loadBootstrap();
            if (canAdmin) await loadAuthenticatedData();
            showToast('Pendaftaran tenaga medis diajukan ke antrean verifikasi Admin.');
          }}
        />
      )}

      {tab === 'medicines' && bootstrap && (
        <GlobalMedicinesView
          medicines={bootstrap.medicines}
          isAdmin={canAdmin}
          onCreateMedicine={async (payload) => {
            await apiFetch('/api/health-world/medicines', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            await loadBootstrap();
            showToast('Monografi obat berhasil ditambahkan.');
          }}
        />
      )}

      {tab === 'digitalHospital' && bootstrap && (
        <DigitalHospitalView
          isAuthenticated={isAuthenticated}
          records={digitalRecords}
          countryRegulations={bootstrap.countryRegulations}
          onCreateRecord={async (payload) => {
            await apiFetch('/api/health-world/digital-hospital', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            await loadAuthenticatedData();
            showToast('Catatan Digital Hospital disimpan.');
          }}
          onToggleStatus={async (id, status) => {
            await apiFetch(`/api/health-world/digital-hospital/${id}`, {
              method: 'PATCH',
              body: JSON.stringify({ status }),
            });
            await loadAuthenticatedData();
          }}
        />
      )}

      {tab === 'healthAi' && bootstrap && (
        <HealthAiAssistantView
          language={language}
          geminiConfigured={bootstrap.geminiConfigured}
          isAuthenticated={isAuthenticated}
          sessions={aiSessions}
          onSendAiMessage={async (mode, message) => {
            const res = await apiFetch<{ reply: string; modelUsed: string }>(
              '/api/health-world/ai/chat',
              {
                method: 'POST',
                body: JSON.stringify({ mode, language, message }),
              }
            );
            if (isAuthenticated) {
              loadAuthenticatedData();
            }
            return res;
          }}
        />
      )}

      {tab === 'bodyMeasure' && (
        <BodyMeasureView
          isAuthenticated={isAuthenticated}
          measurements={measurements}
          onSaveMeasurement={async (payload) => {
            await apiFetch('/api/health-world/body-measure', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            await loadAuthenticatedData();
            showToast('Pengukuran tubuh berhasil disimpan.');
          }}
          onDeleteMeasurement={async (id) => {
            await apiFetch(`/api/health-world/body-measure/${id}`, { method: 'DELETE' });
            await loadAuthenticatedData();
          }}
        />
      )}

      {tab === 'healthMap' && bootstrap && (
        <GlobalHealthMapView
          mapsApiKey={mapsApiKey}
          hospitals={bootstrap.hospitals}
          locationConsent={Boolean(consent?.consentLocationMap)}
          onRequestConsent={async () => {
            if (!isAuthenticated) {
              showToast('Masuk akun untuk menyimpan preferensi consent lokasi.');
              return;
            }
            const res = await apiFetch<{ consent: HealthUserConsentItem }>(
              '/api/health-world/consent',
              {
                method: 'PUT',
                body: JSON.stringify({ consentLocationMap: true }),
              }
            );
            setConsent(res.consent);
            showToast('Persetujuan lokasi diaktifkan.');
          }}
        />
      )}

      {tab === 'medicalRecords' && bootstrap && (
        <MedicalRecordsVaultView
          isAuthenticated={isAuthenticated}
          consent={consent}
          records={medicalRecords}
          countryRegulations={bootstrap.countryRegulations}
          onUpdateConsent={async (patch) => {
            const res = await apiFetch<{ consent: HealthUserConsentItem }>(
              '/api/health-world/consent',
              {
                method: 'PUT',
                body: JSON.stringify(patch),
              }
            );
            setConsent(res.consent);
            showToast('Preferensi privasi & consent diperbarui.');
          }}
          onCreateRecord={async (payload) => {
            await apiFetch('/api/health-world/medical-records', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            await loadAuthenticatedData();
          }}
          onDeleteRecord={async (id) => {
            await apiFetch(`/api/health-world/medical-records/${id}`, { method: 'DELETE' });
            await loadAuthenticatedData();
          }}
          onExportAllData={async () => {
            const bundle = await apiFetch<Record<string, unknown>>('/api/health-world/my-data/export');
            const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `genvar-health-personal-backup-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
          }}
          onEraseAllData={async () => {
            await apiFetch('/api/health-world/my-data/erase-all', { method: 'DELETE' });
            await loadAuthenticatedData();
          }}
        />
      )}

      {tab === 'adminCenter' && bootstrap && (
        <HealthAdminCenterView
          isAdmin={canAdmin}
          adminOverview={adminOverview}
          apiIntegrations={bootstrap.apiIntegrations}
          countryRegulations={bootstrap.countryRegulations}
          onVerifyHospital={async (id, status) => {
            await apiFetch(`/api/health-world/admin/verify-hospital/${id}`, {
              method: 'PATCH',
              body: JSON.stringify({ status }),
            });
            await Promise.all([loadBootstrap(), loadAuthenticatedData()]);
            showToast(`Status rumah sakit diperbarui (${status}).`);
          }}
          onVerifyProfessional={async (id, status) => {
            await apiFetch(`/api/health-world/admin/verify-professional/${id}`, {
              method: 'PATCH',
              body: JSON.stringify({ status }),
            });
            await Promise.all([loadBootstrap(), loadAuthenticatedData()]);
            showToast(`Status tenaga medis diperbarui (${status}).`);
          }}
          onSaveGlobalSettings={async (payload) => {
            await apiFetch('/api/health-world/admin/settings', {
              method: 'PUT',
              body: JSON.stringify(payload),
            });
            await loadBootstrap();
            showToast('Pengaturan global kesehatan disimpan.');
          }}
        />
      )}

      {/* Appointment Request Modal */}
      {bookingModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!isAuthenticated) {
                showToast('Masuk akun terlebih dahulu untuk mengajukan jadwal konsultasi.');
                return;
              }
              await apiFetch('/api/health-world/appointments', {
                method: 'POST',
                body: JSON.stringify({
                  centerSlug: bookingModal.centerSlug,
                  facilityLabel: bookingModal.label,
                  preferredDate: bookingDate,
                  notes: bookingNotes,
                }),
              });
              setBookingModal(null);
              setBookingNotes('');
              await loadAuthenticatedData();
              showToast('Permintaan jadwal konsultasi berhasil dicatat.');
            }}
            className="w-full max-w-md rounded-2xl border border-blue-500/40 bg-[#08152E] p-5 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-white">Ajukan Jadwal — {bookingModal.label}</h3>
            <div>
              <label className="text-slate-300 font-semibold block mb-1">Tanggal Pilihan</label>
              <input
                type="date"
                required
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060E1F] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-300 font-semibold block mb-1">Catatan Keluhan / Keperluan</label>
              <textarea
                rows={3}
                value={bookingNotes}
                onChange={(e) => setBookingNotes(e.target.value)}
                placeholder="Ringkasan keperluan konsultasi (opsional)..."
                className="w-full rounded-xl border border-slate-700 bg-[#060E1F] p-3 text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBookingModal(null)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 font-semibold text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 font-bold text-white cursor-pointer"
              >
                Kirim Permintaan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
