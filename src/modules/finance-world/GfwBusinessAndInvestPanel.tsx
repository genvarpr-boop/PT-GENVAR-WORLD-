import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  Calculator,
  FileSpreadsheet,
  Plus,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { formatIdr, megaApiFetch } from '../../components/mega/mega-types.ts';
import type { GfwBusinessRecordItem, GfwInvestmentItem } from '../../types/ecosystem.ts';

interface GfwBusinessAndInvestPanelProps {
  mode: 'invest' | 'business';
  isDark: boolean;
  lang: 'id' | 'en';
  isAuthenticated: boolean;
  investments: GfwInvestmentItem[];
  businessRecords: GfwBusinessRecordItem[];
  onRefreshBootstrap: () => void;
  onNotify: (msg: string) => void;
}

const BUSINESS_TOOLS = [
  { key: 'dashboard', label: '1. Dashboard Perusahaan' },
  { key: 'capital', label: '2. Manajemen Modal' },
  { key: 'journal', label: '3. Jurnal Akuntansi' },
  { key: 'bookkeeping', label: '4. Pembukuan Bisnis' },
  { key: 'invoice_b2b', label: '5. Invoice Bisnis B2B' },
  { key: 'payroll', label: '6. Penggajian (Payroll)' },
  { key: 'income_statement', label: '7. Laporan Laba Rugi' },
  { key: 'balance_sheet', label: '8. Neraca Keuangan' },
  { key: 'cash_flow', label: '9. Arus Kas (Cash Flow)' },
  { key: 'tax', label: '10. Pajak Bisnis' },
  { key: 'expense', label: '11. Pengeluaran Perusahaan' },
  { key: 'budget', label: '12. Anggaran Bisnis' },
  { key: 'ratios', label: '13. Analisis Rasio Keuangan' },
  { key: 'partner', label: '14. Manajemen Mitra Bisnis' },
];

export const GfwBusinessAndInvestPanel: React.FC<GfwBusinessAndInvestPanelProps> = ({
  mode,
  isDark,
  lang,
  isAuthenticated,
  investments,
  businessRecords,
  onRefreshBootstrap,
  onNotify,
}) => {
  // Investment states
  const [assetFilter, setAssetFilter] = useState('all');
  const [selectedAsset, setSelectedAsset] = useState<GfwInvestmentItem | null>(investments[0] || null);
  const [principalIdr, setPrincipalIdr] = useState('10000000');
  const [monthlyTopupIdr, setMonthlyTopupIdr] = useState('1000000');
  const [annualReturnPct, setAnnualReturnPct] = useState('8');
  const [years, setYears] = useState('5');

  // Business finance states
  const [activeBizTool, setActiveBizTool] = useState('dashboard');
  const [companyName, setCompanyName] = useState('PT Usaha Mandiri Nusantara');
  const [bizTitle, setBizTitle] = useState('');
  const [bizCategory, setBizCategory] = useState('Pendapatan Penjualan');
  const [bizCounterparty, setBizCounterparty] = useState('');
  const [bizAmount, setBizAmount] = useState('0');
  const [bizPeriod, setBizPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [savingBiz, setSavingBiz] = useState(false);

  // Payroll & Tax helper inputs
  const [grossSalary, setGrossSalary] = useState('12000000');
  const [employeeCount, setEmployeeCount] = useState('5');

  const cardClass = isDark
    ? 'border-slate-800 bg-[#0B1A33] text-slate-100'
    : 'border-slate-200 bg-white text-slate-900 shadow-sm';
  const subBoxClass = isDark
    ? 'border-slate-800 bg-slate-950/60 text-slate-200'
    : 'border-slate-200 bg-slate-50 text-slate-800';
  const inputClass = isDark
    ? 'border-slate-700 bg-slate-950 text-white'
    : 'border-slate-300 bg-white text-slate-900';

  const investSim = useMemo(() => {
    const p = Math.max(0, Number(principalIdr) || 0);
    const m = Math.max(0, Number(monthlyTopupIdr) || 0);
    const r = (Number(annualReturnPct) || 0) / 100 / 12;
    const n = Math.max(1, Math.min(40, Number(years) || 1)) * 12;
    let total = p;
    for (let i = 0; i < n; i++) {
      total = total * (1 + r) + m;
    }
    const contributed = p + m * n;
    return {
      contributed,
      projected: Math.round(total),
      gain: Math.round(total - contributed),
    };
  }, [principalIdr, monthlyTopupIdr, annualReturnPct, years]);

  const bizMetrics = useMemo(() => {
    let capital = 0;
    let revenue = 0;
    let expenses = 0;
    let liabilities = 0;
    let taxRecorded = 0;

    for (const r of businessRecords) {
      const amt = Number(r.amountIdr) || 0;
      if (r.recordKind === 'capital') capital += amt;
      else if (r.recordKind === 'income_statement' || r.category.toLowerCase().includes('pendapatan') || r.recordKind === 'invoice_b2b') {
        revenue += amt;
      } else if (['expense', 'payroll'].includes(r.recordKind) || r.category.toLowerCase().includes('biaya')) {
        expenses += amt;
      } else if (r.recordKind === 'tax') {
        taxRecorded += amt;
      } else if (r.recordKind === 'balance_sheet' && r.category.toLowerCase().includes('utang')) {
        liabilities += amt;
      }
    }

    const netIncome = revenue - expenses - taxRecorded;
    const equity = capital + netIncome;
    const assets = Math.max(0, equity + liabilities);
    const netMarginPct = revenue > 0 ? (netIncome / revenue) * 100 : 0;
    const currentRatio = liabilities > 0 ? assets / liabilities : assets > 0 ? 99 : 0;

    return {
      capital,
      revenue,
      expenses,
      taxRecorded,
      netIncome,
      assets,
      liabilities,
      equity,
      netMarginPct,
      currentRatio,
    };
  }, [businessRecords]);

  const handleSaveBusinessRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onNotify('Harap login terlebih dahulu untuk menyimpan data keuangan bisnis.');
      return;
    }
    if (!bizTitle.trim()) return;
    setSavingBiz(true);
    try {
      await megaApiFetch('/api/finance-world/business', {
        method: 'POST',
        body: JSON.stringify({
          recordKind: activeBizTool === 'dashboard' || activeBizTool === 'ratios' ? 'journal' : activeBizTool,
          companyName,
          category: bizCategory,
          title: bizTitle.trim(),
          counterparty: bizCounterparty.trim(),
          amountIdr: Number(bizAmount) || 0,
          periodLabel: bizPeriod,
        }),
      });
      setBizTitle('');
      setBizCounterparty('');
      onNotify('Catatan keuangan bisnis tersimpan permanen di PostgreSQL.');
      onRefreshBootstrap();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan catatan bisnis.');
    } finally {
      setSavingBiz(false);
    }
  };

  const handleDeleteBusinessRecord = async (id: number) => {
    try {
      await megaApiFetch(`/api/finance-world/business/${id}`, { method: 'DELETE' });
      onRefreshBootstrap();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus catatan.');
    }
  };

  if (mode === 'invest') {
    const filtered = investments.filter((i) => assetFilter === 'all' || i.assetClass === assetFilter);
    const active = selectedAsset || filtered[0] || null;
    const series = active?.chartSeriesJson || [];
    const minP = series.length ? Math.min(...series) : 0;
    const maxP = series.length ? Math.max(...series) : 1;
    const spanP = Math.max(1e-6, maxP - minP);
    const poly = series
      .map((val, idx) => {
        const x = series.length > 1 ? (idx / (series.length - 1)) * 460 + 20 : 250;
        const y = 115 - ((val - minP) / spanP) * 85;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return (
      <div className="space-y-6">
        <div className={`rounded-2xl border p-5 space-y-4 ${cardClass}`}>
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Penafian Regulasi Investasi:</strong> Data instrumen saham, obligasi, reksa dana, emas, komoditas, dan indeks pasar dunia disediakan untuk <strong>informasi & edukasi</strong>. PT GENVAR WORLD tidak menjanjikan keuntungan pasti dan bukan broker/manajer investasi. Transaksi efek riil hanya melalui perusahaan efek berizin OJK/SEC/Regulator lokal.
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { key: 'all', label: 'Semua Instrumen' },
              { key: 'stock', label: 'Saham' },
              { key: 'bond', label: 'Obligasi' },
              { key: 'mutual_fund', label: 'Reksa Dana' },
              { key: 'gold', label: 'Emas' },
              { key: 'commodity', label: 'Komoditas' },
              { key: 'world_index', label: 'Indeks Pasar Dunia' },
              { key: 'public_company', label: 'Perusahaan Terbuka' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setAssetFilter(tab.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  assetFilter === tab.key ? 'bg-blue-600 text-white' : subBoxClass
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {filtered.map((item) => (
                <button
                  key={item.symbol}
                  type="button"
                  onClick={() => setSelectedAsset(item)}
                  className={`w-full text-left rounded-xl border p-3.5 transition cursor-pointer ${
                    active?.symbol === item.symbol ? 'border-emerald-500 bg-emerald-600/15' : subBoxClass
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-extrabold text-sm">{item.symbol} — {item.name}</p>
                      <p className="text-[11px] opacity-75">
                        {item.exchangeName} · Risiko: {item.riskLevel}
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p className="font-bold">
                        {item.currency} {item.referencePrice.toLocaleString('id-ID')}
                      </p>
                      <p className={`text-[11px] font-bold ${item.dailyChangePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {item.dailyChangePct >= 0 ? '+' : ''}{item.dailyChangePct}%
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="lg:col-span-6 space-y-4">
              {active && (
                <div className={`rounded-xl border p-4 space-y-3 ${subBoxClass}`}>
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-sm flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-emerald-500" />
                      Grafik Referensi: {active.symbol}
                    </h3>
                    <span className="text-[11px] font-semibold opacity-75">{active.exchangeName}</span>
                  </div>
                  <svg viewBox="0 0 500 135" className="w-full h-36 rounded-lg bg-[#061024] border border-slate-800">
                    {poly && (
                      <polyline
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={poly}
                      />
                    )}
                  </svg>
                  <p className="text-xs opacity-85">{active.description}</p>
                  <p className="text-[11px] text-amber-400 font-semibold">{active.regulatorNote}</p>
                </div>
              )}

              {/* Profit & Risk Calculator */}
              <div className={`rounded-xl border p-4 space-y-3 text-xs ${subBoxClass}`}>
                <h3 className="font-extrabold text-sm flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-blue-500" />
                  Kalkulator Simulasi Pertumbuhan & Risiko Investasi (Non-Garansi)
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block opacity-75 mb-1">Modal Awal (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={principalIdr}
                      onChange={(e) => setPrincipalIdr(e.target.value)}
                      className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputClass}`}
                    />
                  </div>
                  <div>
                    <label className="block opacity-75 mb-1">Setoran Bulanan (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={monthlyTopupIdr}
                      onChange={(e) => setMonthlyTopupIdr(e.target.value)}
                      className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputClass}`}
                    />
                  </div>
                  <div>
                    <label className="block opacity-75 mb-1">Asumsi Return/Tahun (%)</label>
                    <input
                      type="number"
                      min="-30"
                      max="40"
                      step="0.5"
                      value={annualReturnPct}
                      onChange={(e) => setAnnualReturnPct(e.target.value)}
                      className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputClass}`}
                    />
                  </div>
                  <div>
                    <label className="block opacity-75 mb-1">Durasi (Tahun)</label>
                    <input
                      type="number"
                      min="1"
                      max="40"
                      value={years}
                      onChange={(e) => setYears(e.target.value)}
                      className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputClass}`}
                    />
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${cardClass} font-mono tabular-nums grid grid-cols-3 gap-2`}>
                  <div>
                    <p className="text-[10px] opacity-70">Total Pokok Setoran</p>
                    <p className="font-bold">{formatIdr(investSim.contributed)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] opacity-70">Proyeksi Nilai Akhir</p>
                    <p className="font-extrabold text-emerald-500">{formatIdr(investSim.projected)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] opacity-70">Selisih Simulasi</p>
                    <p className="font-bold text-blue-400">{formatIdr(investSim.gain)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // BUSINESS FINANCE (14 Tools)
  return (
    <div className="space-y-6">
      <div className={`rounded-2xl border p-5 space-y-5 ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">
              GENVAR BUSINESS FINANCE · 14 ALAT AKUNTANSI & KORPORASI
            </p>
            <h2 className="text-xl font-extrabold mt-0.5">
              Akuntansi, Jurnal, Payroll, Laba Rugi, Neraca, Arus Kas, Pajak & Rasio Keuangan
            </h2>
          </div>
          <input
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Nama Perusahaan"
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${inputClass}`}
          />
        </div>

        {/* Dynamic Live Financial Statements Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono tabular-nums">
          <div className={`rounded-xl border p-3 ${subBoxClass}`}>
            <p className="text-[10px] opacity-70 font-sans">Modal (Ekuitas Awal)</p>
            <p className="text-sm font-extrabold text-blue-400 mt-1">{formatIdr(bizMetrics.capital)}</p>
          </div>
          <div className={`rounded-xl border p-3 ${subBoxClass}`}>
            <p className="text-[10px] opacity-70 font-sans">Pendapatan (Laba Rugi)</p>
            <p className="text-sm font-extrabold text-emerald-400 mt-1">{formatIdr(bizMetrics.revenue)}</p>
          </div>
          <div className={`rounded-xl border p-3 ${subBoxClass}`}>
            <p className="text-[10px] opacity-70 font-sans">Beban & Payroll</p>
            <p className="text-sm font-extrabold text-rose-400 mt-1">{formatIdr(bizMetrics.expenses)}</p>
          </div>
          <div className={`rounded-xl border p-3 ${subBoxClass}`}>
            <p className="text-[10px] opacity-70 font-sans">Laba Bersih (Net Profit)</p>
            <p className="text-sm font-extrabold text-emerald-500 mt-1">{formatIdr(bizMetrics.netIncome)}</p>
          </div>
          <div className={`rounded-xl border p-3 ${subBoxClass}`}>
            <p className="text-[10px] opacity-70 font-sans">Total Aset (Neraca)</p>
            <p className="text-sm font-extrabold mt-1">{formatIdr(bizMetrics.assets)}</p>
          </div>
          <div className={`rounded-xl border p-3 ${subBoxClass}`}>
            <p className="text-[10px] opacity-70 font-sans">Net Margin / Current Ratio</p>
            <p className="text-sm font-extrabold text-blue-400 mt-1">
              {bizMetrics.netMarginPct.toFixed(1)}% · {bizMetrics.currentRatio.toFixed(1)}x
            </p>
          </div>
        </div>

        {/* 14 Business Tools Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {BUSINESS_TOOLS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveBizTool(t.key)}
              className={`rounded-xl border px-2.5 py-2 text-left text-[11px] font-bold cursor-pointer ${
                activeBizTool === t.key ? 'bg-blue-600 text-white border-blue-500' : subBoxClass
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSaveBusinessRecord} className={`lg:col-span-5 rounded-xl border p-4 space-y-3 text-xs ${subBoxClass}`}>
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-500" />
              Input Pembukuan / {BUSINESS_TOOLS.find((t) => t.key === activeBizTool)?.label}
            </h3>
            <select
              value={bizCategory}
              onChange={(e) => setBizCategory(e.target.value)}
              className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
            >
              <option>Pendapatan Penjualan</option>
              <option>Modal Disetor</option>
              <option>Biaya Operasional</option>
              <option>Gaji & Tunjangan Karyawan</option>
              <option>Pajak (PPN / PPh Badan)</option>
              <option>Utang / Liabilitas</option>
              <option>Anggaran Proyek</option>
              <option>Tagihan Mitra B2B</option>
            </select>
            <input
              value={bizTitle}
              onChange={(e) => setBizTitle(e.target.value)}
              placeholder="Uraian akun / nomor faktur / nama mitra..."
              required
              className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={bizCounterparty}
                onChange={(e) => setBizCounterparty(e.target.value)}
                placeholder="Pihak Terkait / Vendor"
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              />
              <input
                type="month"
                value={bizPeriod}
                onChange={(e) => setBizPeriod(e.target.value)}
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              />
            </div>
            <input
              type="number"
              min="0"
              value={bizAmount}
              onChange={(e) => setBizAmount(e.target.value)}
              placeholder="Nominal (IDR)"
              className={`w-full rounded-xl border px-3 py-2 font-mono ${inputClass}`}
            />
            <button
              type="submit"
              disabled={savingBiz}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 font-bold cursor-pointer"
            >
              {savingBiz ? 'Menyimpan...' : 'Simpan Catatan Akuntansi Bisnis'}
            </button>

            {/* Quick Payroll & Tax Estimator */}
            <div className={`rounded-xl border p-3 mt-2 space-y-2 ${cardClass}`}>
              <p className="font-bold flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-blue-500" />
                Kalkulator Cepat Payroll & Estimasi PPN (11%)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={grossSalary}
                  onChange={(e) => setGrossSalary(e.target.value)}
                  placeholder="Gaji Bruto/Org"
                  className={`rounded-lg border px-2 py-1 font-mono ${inputClass}`}
                />
                <input
                  type="number"
                  value={employeeCount}
                  onChange={(e) => setEmployeeCount(e.target.value)}
                  placeholder="Jumlah Staf"
                  className={`rounded-lg border px-2 py-1 font-mono ${inputClass}`}
                />
              </div>
              <p className="font-mono text-[11px] text-emerald-500">
                Total Beban Payroll/Bln: {formatIdr((Number(grossSalary) || 0) * (Number(employeeCount) || 0))} · PPN 11% atas Omzet: {formatIdr(bizMetrics.revenue * 0.11)}
              </p>
            </div>
          </form>

          {/* Persisted Business Records Table */}
          <div className={`lg:col-span-7 rounded-xl border p-4 space-y-3 text-xs ${subBoxClass}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-blue-500" />
                Buku Besar, Jurnal, Invoice & Laporan Tersimpan ({businessRecords.length})
              </h3>
              <Briefcase className="w-4 h-4 opacity-50" />
            </div>

            <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-700/40 text-left opacity-70">
                    <th className="py-2">Ref & Jenis</th>
                    <th className="py-2">Keterangan & Kategori</th>
                    <th className="py-2">Nominal</th>
                    <th className="py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {businessRecords.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center opacity-70">
                        Belum ada jurnal atau catatan perusahaan. Mulai tambahkan dari formulir di samping (dimulai dari Rp 0).
                      </td>
                    </tr>
                  ) : (
                    businessRecords.map((rec) => (
                      <tr key={rec.id} className="border-b border-slate-800/30">
                        <td className="py-2 font-mono">
                          <div className="font-bold text-blue-400">{rec.referenceCode}</div>
                          <div className="text-[10px] uppercase opacity-70">{rec.recordKind} · {rec.periodLabel}</div>
                        </td>
                        <td className="py-2">
                          <div className="font-bold">{rec.title}</div>
                          <div className="text-[11px] opacity-70">{rec.category} {rec.counterparty ? `· ${rec.counterparty}` : ''}</div>
                        </td>
                        <td className="py-2 font-mono font-bold text-emerald-500">
                          {formatIdr(rec.amountIdr)}
                        </td>
                        <td className="py-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteBusinessRecord(rec.id)}
                            className="text-rose-400 hover:text-rose-300 cursor-pointer"
                            title="Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
