import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Calculator,
  CalendarDays,
  CheckCircle2,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  formatIdr,
  futureApiFetch,
  type FutureCalculatorDef,
  type FutureCalendarEvent,
  type FutureOverviewResponse,
} from './future-types.ts';

interface Props {
  activeSection: 'calculators' | 'calendar';
  overview: FutureOverviewResponse | null;
  customCalculators: FutureCalculatorDef[];
  isAuthenticated: boolean;
  onRequireLogin: () => void;
  onRefresh: () => Promise<void>;
}

const BUILTIN_CALCULATORS = [
  { id: 'standard', name: '1. Kalkulator Standar', group: 'Dasar' },
  { id: 'scientific', name: '2. Kalkulator Ilmiah', group: 'Dasar' },
  { id: 'percentage', name: '3. Kalkulator Persentase', group: 'Dasar' },
  { id: 'finance', name: '4. Kalkulator Keuangan (Bunga Majemuk)', group: 'Keuangan' },
  { id: 'business', name: '5. Kalkulator Bisnis (BEP & Margin)', group: 'Bisnis' },
  { id: 'profit', name: '6. Kalkulator Keuntungan Bersih', group: 'Bisnis' },
  { id: 'capital', name: '7. Kalkulator Modal Usaha', group: 'Bisnis' },
  { id: 'savings', name: '8. Kalkulator Tabungan Berkala', group: 'Keuangan' },
  { id: 'target', name: '9. Kalkulator Target Waktu Impian', group: 'Target' },
  { id: 'time', name: '10. Kalkulator Waktu & Durasi Kerja', group: 'Produktivitas' },
  { id: 'area', name: '11. Kalkulator Luas Lahan / Ruangan', group: 'Teknik' },
  { id: 'volume', name: '12. Kalkulator Volume & Kapasitas', group: 'Teknik' },
  { id: 'agriculture', name: '13. Kalkulator Pertanian Presisi', group: 'Agribisnis' },
  { id: 'selling_price', name: '14. Kalkulator Harga Jual Optimal', group: 'Bisnis' },
] as const;

type BuiltinCalcId = (typeof BUILTIN_CALCULATORS)[number]['id'];

function safeClientMathEval(expr: string): number {
  const cleaned = expr.replace(/\s+/g, '');
  if (!/^[0-9.+\-*/()%^]+$/.test(cleaned)) {
    throw new Error('Gunakan hanya angka dan operator + - * / ( ) ^');
  }
  let pos = 0;
  const parseExpr = (): number => {
    let v = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
      const op = cleaned[pos++];
      const r = parseTerm();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  const parseTerm = (): number => {
    let v = parsePow();
    while (pos < cleaned.length && (cleaned[pos] === '*' || cleaned[pos] === '/' || cleaned[pos] === '%')) {
      const op = cleaned[pos++];
      const r = parsePow();
      if (op === '*') v *= r;
      else if (op === '/') v /= r;
      else v %= r;
    }
    return v;
  };
  const parsePow = (): number => {
    let v = parseAtom();
    if (pos < cleaned.length && cleaned[pos] === '^') {
      pos++;
      v = Math.pow(v, parsePow());
    }
    return v;
  };
  const parseAtom = (): number => {
    if (cleaned[pos] === '(') {
      pos++;
      const v = parseExpr();
      if (cleaned[pos] === ')') pos++;
      return v;
    }
    if (cleaned[pos] === '-' || cleaned[pos] === '+') {
      const sign = cleaned[pos++] === '-' ? -1 : 1;
      return sign * parseAtom();
    }
    let s = '';
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) {
      s += cleaned[pos++];
    }
    const n = Number(s);
    if (!Number.isFinite(n) || s === '') throw new Error('Ekspresi tidak valid');
    return n;
  };
  const res = parseExpr();
  if (!Number.isFinite(res)) throw new Error('Hasil tidak terdefinisi');
  return res;
}

export const FutureCalculatorsAndCalendar: React.FC<Props> = ({
  activeSection,
  overview,
  customCalculators,
  isAuthenticated,
  onRequireLogin,
  onRefresh,
}) => {
  // === 14 BUILT-IN + CUSTOM CALCULATORS ===
  const [selectedCalc, setSelectedCalc] = useState<string>('standard');
  const [stdInput, setStdInput] = useState('125000 * 12');
  const [stdResult, setStdResult] = useState('1500000');

  const [sciOp, setSciOp] = useState<'sqrt' | 'sin' | 'cos' | 'tan' | 'log' | 'ln' | 'pow'>('sqrt');
  const [sciA, setSciA] = useState(144);
  const [sciB, setSciB] = useState(2);

  // Shared numeric parameters for domain calculators
  const [numA, setNumA] = useState(10000000);
  const [numB, setNumB] = useState(12);
  const [numC, setNumC] = useState(10);
  const [numD, setNumD] = useState(0);

  // Admin custom calculator runner state
  const [customVars, setCustomVars] = useState<Record<string, number>>({});
  const [customResult, setCustomResult] = useState<string>('');
  const [customError, setCustomError] = useState<string>('');

  // === CALENDAR ===
  const detectedTimezone = useMemo(
    () => (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Asia/Jakarta'),
    []
  );
  const [calView, setCalView] = useState<'day' | 'week' | 'month' | 'year'>('month');
  const [anchorDate, setAnchorDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [evTitle, setEvTitle] = useState('');
  const [evCat, setEvCat] = useState('activity');
  const [evDate, setEvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [evTime, setEvTime] = useState('09:00');
  const [evReminder, setEvReminder] = useState(30);
  const [evNotes, setEvNotes] = useState('');
  const [calNotice, setCalNotice] = useState('');

  const activeCustomCalc = useMemo(
    () => customCalculators.find((c) => c.slug === selectedCalc) || null,
    [customCalculators, selectedCalc]
  );

  const runStandardCalc = () => {
    try {
      const val = safeClientMathEval(stdInput);
      setStdResult(String(Number(val.toFixed(6))));
    } catch (e: unknown) {
      setStdResult(e instanceof Error ? e.message : 'Error');
    }
  };

  const sciResult = useMemo(() => {
    switch (sciOp) {
      case 'sqrt': return sciA >= 0 ? Math.sqrt(sciA) : NaN;
      case 'sin': return Math.sin((sciA * Math.PI) / 180);
      case 'cos': return Math.cos((sciA * Math.PI) / 180);
      case 'tan': return Math.tan((sciA * Math.PI) / 180);
      case 'log': return sciA > 0 ? Math.log10(sciA) : NaN;
      case 'ln': return sciA > 0 ? Math.log(sciA) : NaN;
      case 'pow': return Math.pow(sciA, sciB);
    }
  }, [sciOp, sciA, sciB]);

  const runCustomCalculator = async (calc: FutureCalculatorDef) => {
    setCustomError('');
    const vars: Record<string, number> = {};
    for (const inp of calc.inputsJson) {
      vars[inp.key] = customVars[inp.key] !== undefined ? customVars[inp.key] : inp.defaultVal;
    }
    try {
      const res = await futureApiFetch<{ ok: boolean; result: number }>('/calculators/evaluate', {
        method: 'POST',
        body: JSON.stringify({ formulaExpr: calc.formulaExpr, variables: vars }),
      });
      setCustomResult(`${res.result.toLocaleString('id-ID', { maximumFractionDigits: 2 })} ${calc.resultUnit}`);
    } catch (err: unknown) {
      setCustomError(err instanceof Error ? err.message : 'Gagal menghitung rumus.');
    }
  };

  const renderBuiltinCalculator = (id: BuiltinCalcId) => {
    if (id === 'standard') {
      return (
        <div className="space-y-3">
          <p className="text-xs text-slate-400">Hitung operasi aritmatika cepat (+, -, *, /, ^, kurung).</p>
          <input
            value={stdInput}
            onChange={(e) => setStdInput(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#071224] px-4 py-3 text-base font-mono tabular-nums text-white"
          />
          <div className="flex flex-wrap gap-2">
            {['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '(', ')', '+', '^'].map((btn) => (
              <button
                key={btn}
                type="button"
                onClick={() => setStdInput((prev) => prev + btn)}
                className="w-10 h-10 rounded-lg border border-slate-700 bg-[#071224] text-sm font-mono font-bold text-white hover:bg-blue-600 cursor-pointer"
              >
                {btn}
              </button>
            ))}
            <button
              type="button"
              onClick={() => { setStdInput(''); setStdResult('0'); }}
              className="px-3 h-10 rounded-lg border border-slate-700 bg-rose-950/60 text-xs font-bold text-rose-300 cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={runStandardCalc}
              className="px-5 h-10 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
            >
              Hitung (=)
            </button>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#071224] p-4">
            <p className="text-xs text-slate-400">Hasil</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-400">{stdResult}</p>
          </div>
        </div>
      );
    }

    if (id === 'scientific') {
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={sciOp}
              onChange={(e) => setSciOp(e.target.value as typeof sciOp)}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            >
              <option value="sqrt">Akar Kuadrat (√x)</option>
              <option value="pow">Pangkat (x^y)</option>
              <option value="sin">Sinus (derajat)</option>
              <option value="cos">Cosinus (derajat)</option>
              <option value="tan">Tangen (derajat)</option>
              <option value="log">Logaritma Basis 10</option>
              <option value="ln">Logaritma Natural (ln)</option>
            </select>
            <input
              type="number"
              value={sciA}
              onChange={(e) => setSciA(Number(e.target.value))}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
              placeholder="Nilai X"
            />
            {sciOp === 'pow' && (
              <input
                type="number"
                value={sciB}
                onChange={(e) => setSciB(Number(e.target.value))}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
                placeholder="Pangkat Y"
              />
            )}
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#071224] p-4">
            <p className="text-xs text-slate-400">Hasil Ilmiah</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-blue-400">
              {Number.isFinite(sciResult) ? sciResult.toFixed(6) : 'Input di luar domain matematika'}
            </p>
          </div>
        </div>
      );
    }

    // Domain Calculators 3..14
    const configs: Record<
      Exclude<BuiltinCalcId, 'standard' | 'scientific'>,
      {
        labels: [string, string, string?, string?];
        compute: () => Array<{ label: string; value: string }>;
      }
    > = {
      percentage: {
        labels: ['Nilai Awal / Harga', 'Persentase (%)'],
        compute: () => [
          { label: 'Nilai Persentase', value: formatIdr((numA * numB) / 100) },
          { label: 'Setelah Diskon (-%)', value: formatIdr(numA - (numA * numB) / 100) },
          { label: 'Setelah Kenaikan (+%)', value: formatIdr(numA + (numA * numB) / 100) },
        ],
      },
      finance: {
        labels: ['Dana Awal (IDR)', 'Durasi (Bulan)', 'Imbal Hasil / Bunga Tahunan (%)'],
        compute: () => {
          const r = numC / 100 / 12;
          const futureVal = numA * Math.pow(1 + r, numB);
          return [
            { label: 'Nilai Masa Depan (Bunga Majemuk)', value: formatIdr(futureVal) },
            { label: 'Pertumbuhan Bersih', value: formatIdr(futureVal - numA) },
          ];
        },
      },
      business: {
        labels: ['Biaya Tetap Bulanan (IDR)', 'Harga Jual / Unit', 'Modal Variabel / Unit'],
        compute: () => {
          const margin = Math.max(1, numB - numC);
          const bepUnit = Math.ceil(numA / margin);
          return [
            { label: 'Margin per Unit', value: formatIdr(numB - numC) },
            { label: 'Titik Impas (BEP)', value: `${bepUnit.toLocaleString('id-ID')} Unit` },
            { label: 'Omzet BEP', value: formatIdr(bepUnit * numB) },
          ];
        },
      },
      profit: {
        labels: ['Total Omzet Penjualan (IDR)', 'Total HPP & Modal', 'Biaya Operasional & Pemasaran'],
        compute: () => {
          const gross = numA - numB;
          const net = gross - numC;
          const roi = numB + numC > 0 ? (net / (numB + numC)) * 100 : 0;
          return [
            { label: 'Laba Kotor', value: formatIdr(gross) },
            { label: 'Laba Bersih', value: formatIdr(net) },
            { label: 'ROI Usaha', value: `${roi.toFixed(1)}%` },
          ];
        },
      },
      capital: {
        labels: ['Biaya Peralatan / Awal (IDR)', 'Stok / Bahan Baku', 'Dana Cadangan Operasional (Bulan × Biaya)', 'Jumlah Bulan Cadangan'],
        compute: () => {
          const totalCap = numA + numB + numC * Math.max(1, numD || 3);
          return [
            { label: 'Total Kebutuhan Modal Awal', value: formatIdr(totalCap) },
            { label: 'Cadangan Operasional Aman', value: formatIdr(numC * Math.max(1, numD || 3)) },
          ];
        },
      },
      savings: {
        labels: ['Setoran Bulanan (IDR)', 'Lama Menabung (Bulan)', 'Estimasi Bagi Hasil / Tahun (%)'],
        compute: () => {
          const r = numC / 100 / 12;
          const total = r > 0 ? numA * ((Math.pow(1 + r, numB) - 1) / r) : numA * numB;
          const principal = numA * numB;
          return [
            { label: 'Total Pokok Disetor', value: formatIdr(principal) },
            { label: 'Proyeksi Akhir Tabungan', value: formatIdr(total) },
          ];
        },
      },
      target: {
        labels: ['Target Dana Impian (IDR)', 'Tabungan Sudah Ada', 'Kemampuan Sisih / Bulan'],
        compute: () => {
          const remaining = Math.max(0, numA - numB);
          const months = numC > 0 ? Math.ceil(remaining / numC) : 0;
          return [
            { label: 'Kekurangan Target', value: formatIdr(remaining) },
            { label: 'Estimasi Waktu Tercapai', value: `${months} Bulan (${(months / 12).toFixed(1)} Tahun)` },
          ];
        },
      },
      time: {
        labels: ['Total Menit / Jam Fokus per Hari', 'Hari Kerja per Minggu', 'Jumlah Minggu'],
        compute: () => {
          const totalHours = numA * numB * numC;
          return [
            { label: 'Total Jam Produktif', value: `${totalHours.toLocaleString('id-ID')} Jam` },
            { label: 'Setara Hari Kerja 8 Jam', value: `${(totalHours / 8).toFixed(1)} Hari` },
          ];
        },
      },
      area: {
        labels: ['Panjang (Meter)', 'Lebar (Meter)'],
        compute: () => [
          { label: 'Luas Area', value: `${(numA * numB).toLocaleString('id-ID')} m²` },
          { label: 'Konversi Hektar', value: `${((numA * numB) / 10000).toFixed(4)} Ha` },
        ],
      },
      volume: {
        labels: ['Panjang (Meter)', 'Lebar (Meter)', 'Tinggi / Kedalaman (Meter)'],
        compute: () => {
          const m3 = numA * numB * numC;
          return [
            { label: 'Volume (m³)', value: `${m3.toLocaleString('id-ID')} m³` },
            { label: 'Kapasitas Liter', value: `${(m3 * 1000).toLocaleString('id-ID')} Liter` },
          ];
        },
      },
      agriculture: {
        labels: ['Luas Lahan (m²)', 'Jarak Tanam Antar Tanaman (cm)', 'Harga Jual Panen / Kg (IDR)', 'Estimasi Hasil per Tanaman (Kg)'],
        compute: () => {
          const spacingM = Math.max(0.1, numB / 100);
          const pop = Math.floor(numA / (spacingM * spacingM));
          const yieldKg = pop * Math.max(0.05, numD || 0.5);
          return [
            { label: 'Estimasi Populasi Bibit', value: `${pop.toLocaleString('id-ID')} Tanaman` },
            { label: 'Kebutuhan Pupuk Dasar (~25g/tanaman)', value: `${((pop * 25) / 1000).toFixed(1)} Kg` },
            { label: 'Proyeksi Hasil & Nilai Panen', value: `${yieldKg.toFixed(0)} Kg · ${formatIdr(yieldKg * numC)}` },
          ];
        },
      },
      selling_price: {
        labels: ['HPP / Biaya Produk per Unit (IDR)', 'Target Margin Keuntungan (%)', 'Biaya Platform / Pajak (%)'],
        compute: () => {
          const denom = Math.max(0.05, 1 - (numB + numC) / 100);
          const sellPrice = Math.ceil(numA / denom);
          const netProfitUnit = sellPrice * (numB / 100);
          return [
            { label: 'Rekomendasi Harga Jual', value: formatIdr(sellPrice) },
            { label: 'Laba Bersih per Unit', value: formatIdr(netProfitUnit) },
          ];
        },
      },
    };

    const cfg = configs[id];
    const results = cfg.compute();
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] text-slate-400">{cfg.labels[0]}</label>
            <input
              type="number"
              value={numA}
              onChange={(e) => setNumA(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-400">{cfg.labels[1]}</label>
            <input
              type="number"
              value={numB}
              onChange={(e) => setNumB(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
            />
          </div>
          {cfg.labels[2] && (
            <div>
              <label className="text-[11px] text-slate-400">{cfg.labels[2]}</label>
              <input
                type="number"
                value={numC}
                onChange={(e) => setNumC(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
              />
            </div>
          )}
          {cfg.labels[3] && (
            <div>
              <label className="text-[11px] text-slate-400">{cfg.labels[3]}</label>
              <input
                type="number"
                value={numD}
                onChange={(e) => setNumD(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {results.map((r) => (
            <div key={r.label} className="rounded-xl border border-slate-800 bg-[#071224] p-4">
              <p className="text-[11px] text-slate-400">{r.label}</p>
              <p className="text-base font-bold font-mono tabular-nums text-emerald-400 mt-1">
                {r.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // === CALENDAR FILTERED EVENTS ===
  const events = overview?.events || [];
  const filteredEvents = useMemo(() => {
    const anchor = new Date(`${anchorDate}T00:00:00`);
    return events.filter((ev) => {
      if (calView === 'day') return ev.eventDate === anchorDate;
      if (calView === 'month') return ev.eventDate.slice(0, 7) === anchorDate.slice(0, 7);
      if (calView === 'year') return ev.eventDate.slice(0, 4) === anchorDate.slice(0, 4);
      // week
      const evD = new Date(`${ev.eventDate}T00:00:00`);
      const diffDays = (evD.getTime() - anchor.getTime()) / 86400000;
      return diffDays >= -3 && diffDays <= 7;
    });
  }, [events, calView, anchorDate]);

  const addCalendarEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    if (!evTitle.trim()) return;
    setCalNotice('');
    try {
      await futureApiFetch('/calendar', {
        method: 'POST',
        body: JSON.stringify({
          title: evTitle,
          eventCategory: evCat,
          eventDate: evDate,
          eventTime: evTime,
          timezone: detectedTimezone,
          reminderMinutesBefore: evReminder,
          notes: evNotes,
        }),
      });
      setEvTitle('');
      setEvNotes('');
      setCalNotice('Jadwal & pengingat kalender berhasil disimpan.');
      await onRefresh();
    } catch (err: unknown) {
      setCalNotice(err instanceof Error ? err.message : 'Gagal menambah jadwal.');
    }
  };

  const toggleEventDone = async (ev: FutureCalendarEvent) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    await futureApiFetch(`/calendar/${ev.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isDone: !ev.isDone }),
    });
    await onRefresh();
  };

  const deleteEvent = async (id: number) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    await futureApiFetch(`/calendar/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {activeSection === 'calculators' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2 max-h-[600px] overflow-y-auto">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-2">
              <Calculator className="w-4 h-4 text-blue-400" />
              14 Kalkulator Pintar + Kustom Admin
            </h3>
            {BUILTIN_CALCULATORS.map((calc) => (
              <button
                key={calc.id}
                onClick={() => setSelectedCalc(calc.id)}
                className={`w-full text-left rounded-xl px-3 py-2 text-xs flex items-center justify-between cursor-pointer ${
                  selectedCalc === calc.id
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-[#071224] text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span>{calc.name}</span>
                <span className="text-[10px] opacity-80">{calc.group}</span>
              </button>
            ))}

            {customCalculators.length > 0 && (
              <div className="pt-3 mt-3 border-t border-slate-800 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Kalkulator Tambahan Admin ({customCalculators.length})
                </p>
                {customCalculators.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setSelectedCalc(c.slug);
                      setCustomResult('');
                      setCustomError('');
                    }}
                    className={`w-full text-left rounded-xl px-3 py-2 text-xs flex items-center justify-between cursor-pointer ${
                      selectedCalc === c.slug
                        ? 'bg-emerald-600 text-white font-bold'
                        : 'bg-[#071224] text-emerald-200 hover:bg-slate-800'
                    }`}
                  >
                    <span>{c.name}</span>
                    <span className="text-[10px] opacity-80">{c.category}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
            {activeCustomCalc ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-emerald-400 font-semibold">{activeCustomCalc.category}</p>
                  <h3 className="text-lg font-bold text-white">{activeCustomCalc.name}</h3>
                  <p className="text-xs text-slate-400 mt-1">{activeCustomCalc.description}</p>
                  <p className="text-[11px] font-mono text-blue-300 mt-1">
                    Rumus: {activeCustomCalc.formulaExpr}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeCustomCalc.inputsJson.map((inp) => (
                    <div key={inp.key}>
                      <label className="text-[11px] text-slate-300">
                        {inp.label} ({inp.unit})
                      </label>
                      <input
                        type="number"
                        value={customVars[inp.key] ?? inp.defaultVal}
                        onChange={(e) =>
                          setCustomVars((prev) => ({ ...prev, [inp.key]: Number(e.target.value) }))
                        }
                        className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
                      />
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => runCustomCalculator(activeCustomCalc)}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  Hitung Rumus Kustom
                </button>
                {customError && <p className="text-xs text-rose-400">{customError}</p>}
                {customResult && (
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-4">
                    <p className="text-xs text-slate-400">Hasil Perhitungan</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
                      {customResult}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <>
                <h3 className="text-lg font-bold text-white">
                  {BUILTIN_CALCULATORS.find((b) => b.id === selectedCalc)?.name}
                </h3>
                {renderBuiltinCalculator(selectedCalc as BuiltinCalcId)}
              </>
            )}
          </div>
        </div>
      )}

      {activeSection === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={addCalendarEvent}
            className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 h-fit"
          >
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-blue-400" />
              Tambah Jadwal & Pengingat
            </h3>
            <p className="text-[11px] text-emerald-400 font-mono">Zona Waktu: {detectedTimezone}</p>
            {calNotice && <p className="text-xs text-emerald-300">{calNotice}</p>}
            <input
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="Nama agenda, rapat, ulang tahun, atau hari penting"
              required
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <select
              value={evCat}
              onChange={(e) => setEvCat(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            >
              <option value="activity">Jadwal Aktivitas</option>
              <option value="business">Jadwal Bisnis</option>
              <option value="meeting">Jadwal Rapat</option>
              <option value="personal">Jadwal Pribadi</option>
              <option value="birthday">Ulang Tahun</option>
              <option value="important">Hari Penting</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                required
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <input
                type="time"
                value={evTime}
                onChange={(e) => setEvTime(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Pengingat Otomatis (menit sebelum acara)</label>
              <input
                type="number"
                min={0}
                value={evReminder}
                onChange={(e) => setEvReminder(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <textarea
              rows={2}
              value={evNotes}
              onChange={(e) => setEvNotes(e.target.value)}
              placeholder="Catatan agenda / tautan rapat..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 inline mr-1" /> Simpan ke Kalender
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {(['day', 'week', 'month', 'year'] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setCalView(v)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      calView === v ? 'bg-blue-600 text-white' : 'bg-[#071224] text-slate-300'
                    }`}
                  >
                    {v === 'day' ? 'Harian' : v === 'week' ? 'Mingguan' : v === 'month' ? 'Bulanan' : 'Tahunan'}
                  </button>
                ))}
              </div>
              <input
                type="date"
                value={anchorDate}
                onChange={(e) => setAnchorDate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white"
              />
            </div>

            {filteredEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B1A33] p-8 text-center text-xs text-slate-400">
                Belum ada agenda pada rentang kalender ini.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        onClick={() => toggleEventDone(ev)}
                        className={`mt-0.5 cursor-pointer ${
                          ev.isDone ? 'text-emerald-400' : 'text-slate-500 hover:text-blue-400'
                        }`}
                      >
                        <CheckCircle2 className="w-5 h-5" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                          <span className="font-mono tabular-nums text-emerald-400">
                            {ev.eventDate} · {ev.eventTime}
                          </span>
                          <span>·</span>
                          <span className="uppercase text-blue-300 font-semibold">{ev.eventCategory}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <BellRing className="w-3 h-3 text-amber-400" />
                            -{ev.reminderMinutesBefore} mnt
                          </span>
                        </div>
                        <p className={`text-sm font-bold ${ev.isDone ? 'line-through text-slate-400' : 'text-white'}`}>
                          {ev.title}
                        </p>
                        {ev.notes && <p className="text-xs text-slate-300 mt-0.5">{ev.notes}</p>}
                      </div>
                    </div>
                    <button
                      onClick={() => deleteEvent(ev.id)}
                      className="text-rose-400 hover:text-rose-300 p-1.5 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
