import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  PhoneCall,
  Printer,
  Search,
  ShieldCheck,
  Siren,
} from 'lucide-react';
import { SuiteModuleShell } from '../../components/suite51/SuiteModuleShell.tsx';
import { Super2DChart, Super3DBarChart, type ChartDatum } from '../../components/mega/SuperEcosystem3DCharts.tsx';
import { WORLD_COUNTRIES_195 } from '../../lib/world-countries.ts';
import type { ModuleId } from '../../types/ecosystem.ts';

export const GenvarDomain57To70Page: React.FC<{
  moduleSlug: ModuleId;
  onBackHome: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
}> = ({ moduleSlug, onBackHome, onNavigateEcosystem }) => {
  // World Map (58) country search
  const [countrySearch, setCountrySearch] = useState('');

  // Document Center (67) quick print draft
  const [docTitle, setDocTitle] = useState('SURAT KETERANGAN RESMI / NOTA KERJASAMA');
  const [docPartyA, setDocPartyA] = useState('PT GENVAR WORLD — GJTV TELEVISIÓN HD');
  const [docPartyB, setDocPartyB] = useState('Mitra / Pemohon');
  const [docBody, setDocBody] = useState(
    'Dengan ini menyatakan dokumen kerja sama/administrasi telah disusun untuk keperluan resmi sesuai ketentuan hukum yang berlaku.'
  );

  // World Data (68) chart selection
  const [datasetIdx, setDatasetIdx] = useState(0);

  // Verification (70) quick lookup
  const [verifyQuery, setVerifyQuery] = useState('');

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return WORLD_COUNTRIES_195;
    return WORLD_COUNTRIES_195.filter(
      (c) =>
        c.nameId.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.isoCode.toLowerCase().includes(q) ||
        c.dialCode.includes(q)
    );
  }, [countrySearch]);

  const handlePrintCustomDocument = () => {
    const w = window.open('', '_blank', 'width=840,height=900');
    if (!w) return;
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    w.document.write(`<!DOCTYPE html>
<html><head><title>${esc(docTitle)}</title>
<style>
  body { font-family: Arial, sans-serif; padding: 48px; color: #0f172a; line-height: 1.6; }
  .hdr { border-bottom: 3px solid #1d4ed8; padding-bottom: 12px; margin-bottom: 24px; }
  .brand { font-size: 13px; font-weight: bold; color: #1d4ed8; letter-spacing: 1px; }
  h1 { font-size: 20px; margin: 6px 0 0; }
  .box { margin: 18px 0; padding: 14px; border: 1px solid #cbd5e1; border-radius: 6px; }
  .sig { display: flex; justify-content: space-between; margin-top: 64px; }
  .sig div { width: 42%; text-align: center; border-top: 1px solid #334155; padding-top: 8px; font-size: 13px; }
</style></head><body>
  <div class="hdr">
    <div class="brand">PT GENVAR WORLD — DOCUMENT CENTER (ONE WORLD. ONE VISION.)</div>
    <h1>${esc(docTitle)}</h1>
  </div>
  <div class="box">
    <p><strong>Pihak Pertama:</strong> ${esc(docPartyA)}</p>
    <p><strong>Pihak Kedua:</strong> ${esc(docPartyB)}</p>
    <p><strong>Tanggal:</strong> ${new Date().toLocaleDateString('id-ID')}</p>
  </div>
  <p>${esc(docBody).replace(/\n/g, '<br/>')}</p>
  <div class="sig">
    <div>${esc(docPartyA)}</div>
    <div>${esc(docPartyB)}</div>
  </div>
</body></html>`);
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <SuiteModuleShell
      moduleSlug={moduleSlug}
      onBackHome={onBackHome}
      onNavigateEcosystem={onNavigateEcosystem}
      renderWorkspace={({ data, openDetail, openCreateModal }) => {
        // 58: GENVAR WORLD MAP — 195 Countries Explorer + Geographic Highlights
        if (moduleSlug === 'genvar_world_map') {
          return (
            <div className="space-y-5">
              <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <Globe className="w-5 h-5 text-cyan-400" />
                      Direktori Peta & Negara Dunia ({WORLD_COUNTRIES_195.length} Negara)
                    </h2>
                    <p className="text-xs text-slate-400">
                      Cari nama negara, kode ISO, atau kode panggilan internasional (+62, +1, +81).
                    </p>
                  </div>
                  <button
                    onClick={() => onNavigateEcosystem?.('map_3d')}
                    className="rounded-xl bg-teal-600 hover:bg-teal-500 px-4 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  >
                    Buka Peta 3D Interaktif →
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    placeholder="Cari negara (Indonesia, Jepang, +62, JP, US...)"
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-10 pr-4 py-2.5 text-sm text-white"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {filteredCountries.map((c) => (
                    <div
                      key={c.isoCode}
                      className="rounded-xl border border-slate-800 bg-[#071224] p-2.5 text-xs space-y-0.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-base">{c.flagEmoji}</span>
                        <span className="font-mono-tabular text-[11px] text-cyan-400">{c.dialCode}</span>
                      </div>
                      <p className="font-bold text-white truncate">{c.nameId}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {c.nameEn} ({c.isoCode})
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <span className="text-[11px] text-emerald-400 font-semibold">{item.category}</span>
                      <h3 className="text-sm font-bold text-white mt-0.5">{item.title}</h3>
                      <p className="text-xs text-slate-300 mt-1">{item.summary}</p>
                    </div>
                    <button
                      onClick={() => openDetail(item)}
                      className="text-left text-xs font-bold text-cyan-400 hover:underline cursor-pointer"
                    >
                      Buka Fakta Geografi →
                    </button>
                  </div>
                ))}
              </section>
            </div>
          );
        }

        // 67: GENVAR DOCUMENT CENTER — Printable Form Builder + Repository
        if (moduleSlug === 'genvar_document_center') {
          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <section className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-cyan-400" />
                  Generator Dokumen Siap Cetak (A4 / Print PDF)
                </h2>
                <div className="space-y-2.5 text-xs">
                  <label className="block space-y-1">
                    <span className="text-slate-300 font-semibold">Judul Dokumen</span>
                    <input
                      type="text"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold">Pihak Pertama</span>
                      <input
                        type="text"
                        value={docPartyA}
                        onChange={(e) => setDocPartyA(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold">Pihak Kedua</span>
                      <input
                        type="text"
                        value={docPartyB}
                        onChange={(e) => setDocPartyB(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-slate-300 font-semibold">Isi Dokumen</span>
                    <textarea
                      rows={5}
                      value={docBody}
                      onChange={(e) => setDocBody(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handlePrintCustomDocument}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    Cetak / Simpan PDF
                  </button>
                  <button
                    onClick={() => openCreateModal('Arsip Pribadi')}
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    + Upload File Dokumen
                  </button>
                </div>
              </section>

              <section className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Template & Arsip Tersimpan</h3>
                <div className="space-y-2.5">
                  {data.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 space-y-1"
                    >
                      <span className="text-[11px] text-cyan-400 font-semibold">{item.category}</span>
                      <p className="text-sm font-bold text-white">{item.title}</p>
                      <p className="text-xs text-slate-300 line-clamp-2">{item.summary}</p>
                      <div className="pt-1 flex gap-3 text-xs">
                        <button
                          onClick={() => {
                            setDocTitle(item.title);
                            setDocBody(item.body || item.summary);
                          }}
                          className="text-emerald-400 font-bold hover:underline cursor-pointer"
                        >
                          Muat ke Editor
                        </button>
                        <button
                          onClick={() => openDetail(item)}
                          className="text-cyan-400 font-bold hover:underline cursor-pointer"
                        >
                          Lihat Detail
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          );
        }

        // 68: GENVAR WORLD DATA — 2D + Three.js 3D Charts
        if (moduleSlug === 'genvar_world_data') {
          const datasets = data.items.filter((i) =>
            Array.isArray((i.metadataJson as { chartSeries?: unknown })?.chartSeries)
          );
          const activeDataset = datasets[datasetIdx] || datasets[0] || data.items[0];
          const series = (
            (activeDataset?.metadataJson as {
              chartSeries?: Array<{ label: string; value: number; unit?: string }>;
            })?.chartSeries || []
          ).map((s, idx) => ({
            label: s.label,
            value: s.value,
            color: ['#2563EB', '#10B981', '#06B6D4', '#F59E0B', '#6366F1', '#EC4899'][idx % 6],
          })) satisfies ChartDatum[];

          return (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                {datasets.map((ds, i) => (
                  <button
                    key={ds.id}
                    onClick={() => setDatasetIdx(i)}
                    className={`rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                      i === datasetIdx
                        ? 'bg-blue-600 text-white'
                        : 'bg-[#0B1A33] border border-slate-700 text-slate-300'
                    }`}
                  >
                    {ds.title}
                  </button>
                ))}
              </div>

              {series.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-cyan-400" />
                      Grafik 2D — {activeDataset.title}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Sumber: {activeDataset.sourceName} ({activeDataset.periodLabel})
                    </p>
                    <Super2DChart items={series} title={activeDataset.title} />
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-emerald-400" />
                      Visualisasi 3D Interaktif (Three.js)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Putar/amati grafik statistik 3D berbasis data rujukan resmi
                    </p>
                    <Super3DBarChart items={series} title={activeDataset.title} />
                  </div>
                </div>
              )}

              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.items.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1.5">
                    <span className="text-[11px] text-cyan-400 font-semibold">{item.category}</span>
                    <h3 className="text-sm font-bold text-white">{item.title}</h3>
                    <p className="text-xs text-slate-300">{item.summary}</p>
                    <button
                      onClick={() => openDetail(item)}
                      className="text-xs font-bold text-emerald-400 hover:underline cursor-pointer"
                    >
                      Lihat Metodologi & Sumber →
                    </button>
                  </div>
                ))}
              </section>
            </div>
          );
        }

        // 69: GENVAR EMERGENCY — Official Quick Dial Grid + Disaster Protocols
        if (moduleSlug === 'genvar_emergency') {
          const officialNumbers = [
            { code: '112', label: 'Darurat Nasional Terpadu', desc: 'Bebas pulsa 24 jam (seluruh Indonesia)' },
            { code: '110', label: 'Polri (Kepolisian RI)', desc: 'Kriminalitas, keamanan & lalu lintas' },
            { code: '113', label: 'Pemadam Kebakaran', desc: 'Kebakaran gedung, hutan & penyelamatan' },
            { code: '115', label: 'BASARNAS (SAR)', desc: 'Pencarian & pertolongan darat/laut/udara' },
            { code: '118 / 119', label: 'Ambulans & PSC Kemenkes', desc: 'Gawat darurat medis nasional' },
            { code: '129', label: 'BNPB Bencana Alam', desc: 'Tanggap darurat gempa, banjir & erupsi' },
          ];

          return (
            <div className="space-y-5">
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {officialNumbers.map((n) => (
                  <div
                    key={n.code}
                    className="rounded-2xl border border-rose-700/60 bg-gradient-to-br from-rose-950/70 to-[#0B1A33] p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-2xl font-extrabold font-mono-tabular text-amber-300">
                        {n.code}
                      </span>
                      <Siren className="w-5 h-5 text-rose-400" />
                    </div>
                    <h3 className="text-sm font-bold text-white">{n.label}</h3>
                    <p className="text-xs text-slate-300">{n.desc}</p>
                    <a
                      href={`tel:${n.code.split('/')[0].trim()}`}
                      className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-cyan-300 hover:underline"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      Panggil {n.code.split('/')[0].trim()}
                    </a>
                  </div>
                ))}
              </section>

              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.items.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
                    <span className="text-[11px] font-bold text-amber-400">{item.category}</span>
                    <h3 className="text-sm font-bold text-white">{item.title}</h3>
                    <p className="text-xs text-slate-300 whitespace-pre-line">{item.summary}</p>
                    <button
                      onClick={() => openDetail(item)}
                      className="text-xs font-bold text-cyan-400 hover:underline cursor-pointer"
                    >
                      Buka Prosedur Lengkap →
                    </button>
                  </div>
                ))}
              </section>
            </div>
          );
        }

        // 70: GENVAR VERIFICATION — Official Registry Checker + Authenticity Lookup
        if (moduleSlug === 'genvar_verification') {
          const vq = verifyQuery.trim().toLowerCase();
          const matched = data.items.filter(
            (i) =>
              !vq ||
              i.title.toLowerCase().includes(vq) ||
              i.summary.toLowerCase().includes(vq) ||
              i.sourceName.toLowerCase().includes(vq)
          );

          return (
            <div className="space-y-5">
              <section className="rounded-2xl border border-emerald-700/50 bg-[#0B1A33] p-5 space-y-3">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <BadgeCheck className="w-5 h-5 text-emerald-400" />
                  Pemeriksaan Keaslian Informasi & Registri Publik Resmi
                </h2>
                <p className="text-xs text-slate-300">
                  Masukkan kata kunci badan usaha, nomor izin, atau layanan untuk mencari direktori verifikasi resmi & tautan pengecekan pemerintah.
                </p>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={verifyQuery}
                    onChange={(e) => setVerifyQuery(e.target.value)}
                    placeholder="Cari: AHU, BPOM, Halal, OJK, PSE Komdigi, atau PT GENVAR WORLD..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-10 pr-4 py-2.5 text-sm text-white"
                  />
                </div>
              </section>

              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {matched.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-emerald-400 font-bold">
                        <span>{item.category}</span>
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Terverifikasi Rujukan
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{item.title}</h3>
                      <p className="text-xs text-slate-300">{item.summary}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                      {item.sourceUrl ? (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-cyan-400 hover:underline font-bold"
                        >
                          Portal Cek Resmi <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <span className="text-emerald-300 font-semibold">Resmi PT GENVAR WORLD</span>
                      )}
                      <button
                        onClick={() => openDetail(item)}
                        className="text-slate-300 hover:text-white cursor-pointer"
                      >
                        Detail →
                      </button>
                    </div>
                  </div>
                ))}
              </section>
            </div>
          );
        }

        // Standard Curated Workspace for Modules 57, 59, 60, 61, 62, 63, 64, 65, 66
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-800 bg-[#0B1A33] hover:border-blue-500/60 transition-colors p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-cyan-300">
                      <span>{item.category}</span>
                      <span>{item.periodLabel || item.region}</span>
                    </div>
                    <h3 className="text-sm font-bold text-white">{item.title}</h3>
                    {item.subtitle && <p className="text-xs text-blue-300">{item.subtitle}</p>}
                    <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">{item.summary}</p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 truncate">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      {item.sourceName}
                    </span>
                    <button
                      onClick={() => openDetail(item)}
                      className="font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer whitespace-nowrap"
                    >
                      Buka Detail →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        );
      }}
    />
  );
};
