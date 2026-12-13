import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Building,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Landmark,
  Printer,
  QrCode,
  Receipt,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { formatIdr, megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GfwBankPartnerItem,
  GfwCountryItem,
  GfwFxRatesPayload,
  GfwLedgerEntryItem,
} from '../../types/ecosystem.ts';

interface GfwBankingAndPaymentPanelProps {
  mode: 'banking' | 'money' | 'payment';
  isDark: boolean;
  lang: 'id' | 'en';
  isAuthenticated: boolean;
  gatewayConfigured: boolean;
  fx: GfwFxRatesPayload;
  countries: GfwCountryItem[];
  banks: GfwBankPartnerItem[];
  ledgerEntries: GfwLedgerEntryItem[];
  onSwitchFxPair: (pair: string) => void;
  onRefreshBootstrap: () => void;
  onNotify: (msg: string) => void;
}

const BANKING_SERVICES = [
  '1. Personal Banking',
  '2. Business Banking',
  '3. Corporate Banking',
  '4. Digital Banking',
  '5. International Banking',
  '6. Savings Information',
  '7. Account Management',
  '8. Bank Transfer',
  '9. International Transfer',
  '10. Bank Statement',
  '11. Transaction History',
  '12. Banking Directory',
  '13. Banking Comparison',
  '14. Bank Partnership',
];

const PAYMENT_CHANNELS = [
  { key: 'qr_payment', label: '1. QR Payment (QRIS / Cross-Border)', cat: 'QR' },
  { key: 'payment_intent', label: '2. Online Payment Checkout', cat: 'Online' },
  { key: 'merchant', label: '3. Merchant Payment', cat: 'Merchant' },
  { key: 'invoice_payment', label: '4. Business Payment & B2B', cat: 'Business' },
  { key: 'international_transfer_intent', label: '5. International Payment', cat: 'Global' },
  { key: 'gateway_status', label: '6. Payment Gateway Status', cat: 'Gateway' },
  { key: 'invoice_gen', label: '7. Invoice Generator', cat: 'Invoice' },
  { key: 'digital_receipt', label: '8. Digital Receipt', cat: 'Receipt' },
  { key: 'payment_history', label: '9. Payment History', cat: 'History' },
  { key: 'subscription', label: '10. Subscription Payment', cat: 'Subscription' },
  { key: 'utility', label: '11. Utility Payment (Listrik/Air/Telko)', cat: 'Utility' },
  { key: 'marketplace', label: '12. Marketplace Payment', cat: 'Marketplace' },
];

export const GfwBankingAndPaymentPanel: React.FC<GfwBankingAndPaymentPanelProps> = ({
  mode,
  isDark,
  lang,
  isAuthenticated,
  gatewayConfigured,
  fx,
  countries,
  banks,
  ledgerEntries,
  onSwitchFxPair,
  onRefreshBootstrap,
  onNotify,
}) => {
  // Banking state
  const [selectedBankService, setSelectedBankService] = useState(BANKING_SERVICES[0]);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [bankFilterCountry, setBankFilterCountry] = useState('ALL');
  const [partnerName, setPartnerName] = useState('');
  const [partnerType, setPartnerType] = useState('bank');
  const [partnerCountry, setPartnerCountry] = useState('ID');
  const [partnerRegulator, setPartnerRegulator] = useState('');
  const [partnerUrl, setPartnerUrl] = useState('');
  const [partnerNotes, setPartnerNotes] = useState('');

  // FX / Money state
  const [fxAmount, setFxAmount] = useState('1000');
  const [fxFrom, setFxFrom] = useState('USD');
  const [fxTo, setFxTo] = useState('IDR');
  const [fxSpreadPct, setFxSpreadPct] = useState('0.5');

  // Transfer / Payment / Invoice state
  const [selectedPayChannel, setSelectedPayChannel] = useState(PAYMENT_CHANNELS[0].key);
  const [txTitle, setTxTitle] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [targetBank, setTargetBank] = useState('Bank Mandiri / BI-FAST');
  const [txCurrency, setTxCurrency] = useState('IDR');
  const [txAmount, setTxAmount] = useState('250000');
  const [invoiceNumber, setInvoiceNumber] = useState(`INV-GFW-${Date.now().toString().slice(-5)}`);
  const [dueDate, setDueDate] = useState('2026-12-15');
  const [simulateMode, setSimulateMode] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [receiptEntry, setReceiptEntry] = useState<GfwLedgerEntryItem | null>(null);

  const cardClass = isDark
    ? 'border-slate-800 bg-[#0B1A33] text-slate-100'
    : 'border-slate-200 bg-white text-slate-900 shadow-sm';
  const subBoxClass = isDark
    ? 'border-slate-800 bg-slate-950/60 text-slate-200'
    : 'border-slate-200 bg-slate-50 text-slate-800';
  const inputClass = isDark
    ? 'border-slate-700 bg-slate-950 text-white'
    : 'border-slate-300 bg-white text-slate-900';

  const currencies = useMemo(() => Object.keys(fx.rates || { USD: 1, IDR: 15850 }), [fx.rates]);
  const convertedAmount = useMemo(() => {
    const amt = Math.max(0, Number(fxAmount) || 0);
    const fromRate = fx.rates[fxFrom] || 1;
    const toRate = fx.rates[fxTo] || 1;
    const mid = (amt / fromRate) * toRate;
    const spread = Math.max(0, Number(fxSpreadPct) || 0) / 100;
    return {
      mid,
      netAfterSpread: mid * (1 - spread),
      unitRate: toRate / fromRate,
    };
  }, [fxAmount, fxFrom, fxTo, fxSpreadPct, fx.rates]);

  const handleSubmitIntent = async (entryKind: string, serviceCategory: string) => {
    if (!isAuthenticated) {
      onNotify(lang === 'id' ? 'Harap login terlebih dahulu untuk mencatat/simulasi transaksi.' : 'Please sign in first.');
      return;
    }
    if (!txTitle.trim()) {
      onNotify(lang === 'id' ? 'Harap isi keterangan/judul transaksi.' : 'Please enter a transaction title.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await megaApiFetch<{ entry: GfwLedgerEntryItem }>('/api/finance-world/ledger', {
        method: 'POST',
        body: JSON.stringify({
          entryKind,
          serviceCategory,
          subChannel: targetBank,
          title: txTitle.trim(),
          counterpartyName: counterparty.trim(),
          counterpartyBank: targetBank.trim(),
          countryCode: partnerCountry,
          currency: txCurrency,
          amount: Math.max(0, Number(txAmount) || 0),
          invoiceNumber,
          dueDate,
          simulateMode,
        }),
      });
      setTxTitle('');
      setCounterparty('');
      setReceiptEntry(res.entry);
      onNotify(
        simulateMode
          ? lang === 'id'
            ? 'Simulasi transaksi tersimpan (status: Simulasi).'
            : 'Transaction simulation saved.'
          : lang === 'id'
          ? 'Permintaan dicatat dengan status Menunggu Konfirmasi Gateway/Bank Berizin.'
          : 'Intent recorded as Pending Official Gateway/Bank Confirmation.'
      );
      onRefreshBootstrap();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memproses entri.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePartnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onNotify('Harap login untuk mengajukan kemitraan bank/payment.');
      return;
    }
    try {
      await megaApiFetch('/api/finance-world/partners/apply', {
        method: 'POST',
        body: JSON.stringify({
          name: partnerName,
          partnerType,
          countryCode: partnerCountry,
          regulatorName: partnerRegulator,
          officialUrl: partnerUrl,
          notes: partnerNotes,
        }),
      });
      setPartnerName('');
      setPartnerUrl('');
      setPartnerNotes('');
      onNotify('Pengajuan mitra berhasil dikirim untuk tinjauan kepatuhan & legalitas.');
      onRefreshBootstrap();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengirim pengajuan mitra.');
    }
  };

  const handleDownloadCsvStatement = async () => {
    try {
      const res = await fetch('/api/finance-world/export?format=csv', {
        headers: {
          Authorization: `Bearer ${await (await import('../../lib/firebase.ts')).auth.currentUser?.getIdToken() || ''}`,
        },
      });
      if (!res.ok) throw new Error('Harap login untuk mengunduh mutasi CSV.');
      const text = await res.text();
      const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gfw-bank-statement-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengunduh CSV.');
    }
  };

  if (mode === 'money') {
    const historyPts = fx.history || [];
    const minVal = historyPts.length ? Math.min(...historyPts.map((p) => p.rate)) : 0;
    const maxVal = historyPts.length ? Math.max(...historyPts.map((p) => p.rate)) : 1;
    const span = Math.max(1e-6, maxVal - minVal);
    const polyPoints = historyPts
      .map((p, i) => {
        const x = historyPts.length > 1 ? (i / (historyPts.length - 1)) * 560 + 20 : 300;
        const y = 145 - ((p.rate - minVal) / span) * 110;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return (
      <div className="space-y-6">
        {/* Live FX Banner */}
        <div className={`rounded-2xl border p-5 space-y-4 ${cardClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                GENVAR GLOBAL MONEY · WORLD CURRENCIES
              </p>
              <h2 className="text-xl font-extrabold mt-0.5">
                {lang === 'id'
                  ? 'Konverter Kurs Mata Uang Dunia, Grafik Historis & Direktori Bank Sentral'
                  : 'World Currency FX Converter, Historical Chart & Central Bank Directory'}
              </h2>
              <p className="text-xs opacity-75 mt-0.5">
                Sumber: {fx.source} · Tanggal: {fx.date} ({fx.isLive ? 'LIVE ECB/FRANKFURTER' : 'REFERENSI FALLBACK'})
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['USD_IDR', 'EUR_IDR', 'GBP_IDR', 'SGD_IDR', 'JPY_IDR'].map((pair) => (
                <button
                  key={pair}
                  type="button"
                  onClick={() => onSwitchFxPair(pair)}
                  className="px-2.5 py-1 rounded-lg border border-blue-500/40 bg-blue-600/15 text-blue-400 text-[11px] font-bold hover:bg-blue-600 hover:text-white cursor-pointer"
                >
                  {pair.replace('_', '/')}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* FX Calculator */}
            <div className={`lg:col-span-5 rounded-xl border p-4 space-y-3 text-xs ${subBoxClass}`}>
              <h3 className="font-bold text-sm flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-emerald-500" />
                {lang === 'id' ? 'Kalkulator & Simulasi Biaya Kurs' : 'FX Converter & Spread Calculator'}
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-1">
                  <label className="block opacity-75 mb-1">Jumlah</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={fxAmount}
                    onChange={(e) => setFxAmount(e.target.value)}
                    className={`w-full rounded-lg border px-2.5 py-2 font-mono ${inputClass}`}
                  />
                </div>
                <div>
                  <label className="block opacity-75 mb-1">Dari</label>
                  <select
                    value={fxFrom}
                    onChange={(e) => setFxFrom(e.target.value)}
                    className={`w-full rounded-lg border px-2.5 py-2 font-bold ${inputClass}`}
                  >
                    {currencies.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block opacity-75 mb-1">Ke</label>
                  <select
                    value={fxTo}
                    onChange={(e) => setFxTo(e.target.value)}
                    className={`w-full rounded-lg border px-2.5 py-2 font-bold ${inputClass}`}
                  >
                    {currencies.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block opacity-75 mb-1">Simulasi Spread / Biaya Bank (%)</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.1"
                  value={fxSpreadPct}
                  onChange={(e) => setFxSpreadPct(e.target.value)}
                  className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputClass}`}
                />
              </div>
              <div className={`rounded-xl border p-3.5 ${cardClass} font-mono tabular-nums`}>
                <p className="text-[11px] opacity-70">Nilai Tukar Tengah (1 {fxFrom})</p>
                <p className="text-base font-bold text-blue-500">
                  {convertedAmount.unitRate.toLocaleString('id-ID', { maximumFractionDigits: 4 })} {fxTo}
                </p>
                <p className="text-[11px] opacity-70 mt-2">Hasil Konversi Kotor</p>
                <p className="text-xl font-extrabold text-emerald-500">
                  {convertedAmount.mid.toLocaleString('id-ID', { maximumFractionDigits: 2 })} {fxTo}
                </p>
                <p className="text-[11px] opacity-70 mt-1">
                  Estimasi Bersih (setelah spread {fxSpreadPct}%):{' '}
                  <strong>{convertedAmount.netAfterSpread.toLocaleString('id-ID', { maximumFractionDigits: 2 })} {fxTo}</strong>
                </p>
              </div>
            </div>

            {/* 30-Day Historical Chart */}
            <div className={`lg:col-span-7 rounded-xl border p-4 space-y-2 ${subBoxClass}`}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-blue-500" />
                  Grafik Riwayat Nilai Tukar 30 Hari ({historyPts.length} titik data)
                </span>
                <span className="font-mono text-[11px] opacity-75">
                  Min: {minVal.toLocaleString('id-ID', { maximumFractionDigits: 2 })} · Max: {maxVal.toLocaleString('id-ID', { maximumFractionDigits: 2 })}
                </span>
              </div>
              <svg viewBox="0 0 600 175" className="w-full h-44 rounded-lg bg-[#061024] border border-slate-800">
                <line x1="20" y1="35" x2="580" y2="35" stroke="#1E293B" strokeDasharray="4 4" />
                <line x1="20" y1="90" x2="580" y2="90" stroke="#1E293B" strokeDasharray="4 4" />
                <line x1="20" y1="145" x2="580" y2="145" stroke="#1E293B" strokeDasharray="4 4" />
                {polyPoints && (
                  <polyline
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polyPoints}
                  />
                )}
              </svg>
              {historyPts.length > 0 && (
                <div className="flex justify-between text-[11px] opacity-70 font-mono">
                  <span>{historyPts[0]?.date}</span>
                  <span>{historyPts[historyPts.length - 1]?.date}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Currency Comparison Table & Central Bank Directory */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className={`rounded-2xl border p-5 space-y-3 ${cardClass}`}>
            <h3 className="text-base font-extrabold">Perbandingan Mata Uang Dunia (vs 1 USD & Nilai ke IDR)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-slate-700/40 text-left opacity-70">
                    <th className="py-2">Kode</th>
                    <th className="py-2">1 USD =</th>
                    <th className="py-2">1 Unit dalam IDR</th>
                  </tr>
                </thead>
                <tbody>
                  {currencies.map((code) => {
                    const rateFromUsd = fx.rates[code] || 1;
                    const inIdr = (fx.rates.IDR || 15850) / rateFromUsd;
                    return (
                      <tr key={code} className="border-b border-slate-800/30">
                        <td className="py-2 font-bold text-blue-500">{code}</td>
                        <td className="py-2">{rateFromUsd.toLocaleString('id-ID', { maximumFractionDigits: 4 })}</td>
                        <td className="py-2 text-emerald-500 font-bold">
                          Rp {inIdr.toLocaleString('id-ID', { maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className={`rounded-2xl border p-5 space-y-3 ${cardClass}`}>
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <Landmark className="w-4 h-4 text-blue-500" />
              Direktori Bank Sentral Dunia
            </h3>
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1 text-xs">
              {countries.map((c) => (
                <div key={c.countryCode} className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${subBoxClass}`}>
                  <div>
                    <p className="font-bold">
                      {c.flagEmoji} {c.centralBankName}
                    </p>
                    <p className="opacity-75 text-[11px]">
                      {c.countryName} · {c.currencyCode} ({c.currencySymbol})
                    </p>
                  </div>
                  {c.centralBankUrl && (
                    <a
                      href={c.centralBankUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 text-white px-2.5 py-1 text-[11px] font-semibold"
                    >
                      Resmi <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'payment') {
    const paymentRows = ledgerEntries.filter((e) =>
      [
        'qr_payment',
        'payment_intent',
        'merchant',
        'invoice_payment',
        'international_transfer_intent',
        'subscription',
        'utility',
        'marketplace',
      ].includes(e.entryKind)
    );

    return (
      <div className="space-y-6">
        <div className={`rounded-2xl border p-5 space-y-4 ${cardClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                GENVAR GLOBAL PAYMENT · 12 LAYANAN PEMBAYARAN
              </p>
              <h2 className="text-xl font-extrabold mt-0.5">
                QR Payment, Checkout Online, Merchant, Invoice Generator & Digital Receipt
              </h2>
            </div>
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                gatewayConfigured
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400'
                  : 'border-amber-500/50 bg-amber-500/10 text-amber-400'
              }`}
            >
              Gateway Status: {gatewayConfigured ? 'Server Credentials Active' : 'Mode Simulasi / Menunggu Kredensial Partner'}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {PAYMENT_CHANNELS.map((ch) => (
              <button
                key={ch.key}
                type="button"
                onClick={() => setSelectedPayChannel(ch.key)}
                className={`rounded-xl border p-2.5 text-left text-xs font-semibold cursor-pointer transition ${
                  selectedPayChannel === ch.key
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : subBoxClass
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className={`lg:col-span-6 rounded-xl border p-4 space-y-3 text-xs ${subBoxClass}`}>
              <h3 className="font-bold text-sm flex items-center gap-2">
                <QrCode className="w-4 h-4 text-blue-500" />
                Formulir Pembayaran / Pembuat Invoice Resmi
              </h3>
              <p className="text-[11px] opacity-80 flex items-center gap-1.5 text-amber-400">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                Keamanan: Jangan pernah memasukkan nomor kartu utuh, PIN, CVV, atau kode OTP di form ini.
              </p>
              <input
                value={txTitle}
                onChange={(e) => setTxTitle(e.target.value)}
                placeholder="Deskripsi pembayaran / produk / langganan / tagihan..."
                className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={counterparty}
                  onChange={(e) => setCounterparty(e.target.value)}
                  placeholder="Nama Merchant / Penerima"
                  className={`rounded-xl border px-3 py-2 ${inputClass}`}
                />
                <input
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="Nomor Invoice"
                  className={`rounded-xl border px-3 py-2 font-mono ${inputClass}`}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={txCurrency}
                  onChange={(e) => setTxCurrency(e.target.value)}
                  className={`rounded-xl border px-3 py-2 font-bold ${inputClass}`}
                >
                  {currencies.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="Nominal"
                  className={`col-span-2 rounded-xl border px-3 py-2 font-mono ${inputClass}`}
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={simulateMode}
                  onChange={(e) => setSimulateMode(e.target.checked)}
                />
                <span>
                  {simulateMode
                    ? 'Mode Simulasi Edukatif (status: simulation)'
                    : 'Buat Permintaan Gateway Partner (status: pending_gateway hingga webhook resmi terverifikasi)'}
                </span>
              </label>
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  handleSubmitIntent(
                    ['qr_payment', 'payment_intent', 'merchant', 'invoice_payment', 'international_transfer_intent', 'subscription', 'utility', 'marketplace'].includes(
                      selectedPayChannel
                    )
                      ? selectedPayChannel
                      : 'payment_intent',
                    selectedPayChannel
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 font-bold cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                {submitting ? 'Memproses...' : 'Buat Invoice & Catat Permintaan Pembayaran'}
              </button>
            </div>

            {/* Digital Receipt & Printable Invoice Preview */}
            <div className={`lg:col-span-6 rounded-xl border p-4 space-y-3 text-xs ${subBoxClass}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-emerald-500" />
                  Digital Receipt & Invoice Preview
                </h3>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-600 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                >
                  <Printer className="w-3 h-3" /> Cetak / PDF
                </button>
              </div>
              {receiptEntry ? (
                <div className={`rounded-xl border p-4 space-y-2 ${cardClass}`}>
                  <div className="flex justify-between border-b border-slate-700/30 pb-2">
                    <div>
                      <p className="text-[11px] font-bold text-emerald-500">GENVAR FINANCE WORLD · PT GENVAR WORLD</p>
                      <p className="font-mono font-extrabold text-sm">{receiptEntry.txCode}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-blue-600/20 text-blue-400 font-bold uppercase text-[10px] self-start">
                      {receiptEntry.status}
                    </span>
                  </div>
                  <p><strong>Judul:</strong> {receiptEntry.title}</p>
                  <p><strong>Penerima:</strong> {receiptEntry.counterpartyName || '-'}</p>
                  <p><strong>Invoice:</strong> {receiptEntry.invoiceNumber || '-'}</p>
                  <p className="font-mono text-base font-extrabold text-emerald-500">
                    {receiptEntry.currency} {receiptEntry.amount.toLocaleString('id-ID')} (≈ {formatIdr(receiptEntry.amountIdrEquiv)})
                  </p>
                  <p className="text-[11px] opacity-70">
                    Mode: {receiptEntry.executionMode} · {receiptEntry.gatewayProvider}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-600 p-6 text-center opacity-75">
                  Pilih transaksi dari riwayat di bawah atau buat invoice/pembayaran baru untuk menampilkan Digital Receipt resmi.
                </div>
              )}
            </div>
          </div>

          {/* Payment History */}
          <div className="space-y-2">
            <h3 className="font-bold text-sm">Riwayat Pembayaran & Invoice ({paymentRows.length})</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-700/40 text-left opacity-70">
                    <th className="py-2">Kode</th>
                    <th className="py-2">Judul & Penerima</th>
                    <th className="py-2">Nominal</th>
                    <th className="py-2">Status</th>
                    <th className="py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-center opacity-65">
                        Belum ada riwayat pembayaran pada akun ini.
                      </td>
                    </tr>
                  ) : (
                    paymentRows.map((p) => (
                      <tr key={p.id} className="border-b border-slate-800/30">
                        <td className="py-2 font-mono font-semibold">{p.txCode}</td>
                        <td className="py-2">
                          <div className="font-bold">{p.title}</div>
                          <div className="opacity-70 text-[11px]">{p.counterpartyName || p.serviceCategory}</div>
                        </td>
                        <td className="py-2 font-mono font-bold">
                          {p.currency} {p.amount.toLocaleString('id-ID')}
                        </td>
                        <td className="py-2">
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-400 font-semibold text-[11px]">
                            {p.status}
                          </span>
                        </td>
                        <td className="py-2">
                          <button
                            type="button"
                            onClick={() => setReceiptEntry(p)}
                            className="text-blue-400 hover:underline font-semibold cursor-pointer"
                          >
                            Lihat Struk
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
    );
  }

  // BANKING CENTER (14 services)
  const filteredBanks = banks.filter((b) => bankFilterCountry === 'ALL' || b.countryCode === bankFilterCountry);
  const comparedBanks = banks.filter((b) => compareIds.includes(b.id));

  return (
    <div className="space-y-6">
      <div className={`rounded-2xl border p-5 space-y-4 ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">
              GLOBAL BANKING CENTER · 14 LAYANAN TERINTEGRASI
            </p>
            <h2 className="text-xl font-extrabold mt-0.5">
              Personal, Business, Corporate, Digital & International Banking Directory
            </h2>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsvStatement}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" /> Export Bank Statement (CSV)
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {BANKING_SERVICES.map((srv) => (
            <button
              key={srv}
              type="button"
              onClick={() => setSelectedBankService(srv)}
              className={`rounded-xl border px-3 py-2 text-left text-[11px] font-bold cursor-pointer transition ${
                selectedBankService === srv
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : subBoxClass
              }`}
            >
              {srv}
            </button>
          ))}
        </div>

        {/* Active Banking Sub-Tool Panel */}
        <div className={`rounded-xl border p-4 space-y-4 text-xs ${subBoxClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/30 pb-2">
            <span className="font-extrabold text-sm text-blue-500">{selectedBankService}</span>
            <span className="text-[11px] opacity-80">
              Transparansi: Pembukaan rekening riil & penyelesaian dana dilakukan melalui bank berizin OJK/BI/Regulator resmi.
            </span>
          </div>

          {selectedBankService.includes('Transfer') ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <p className="font-bold">
                  {selectedBankService.includes('International')
                    ? 'Permintaan / Simulasi Transfer Internasional (SWIFT / Corridor FX)'
                    : 'Permintaan / Simulasi Transfer Bank Domestik (BI-FAST / RTGS)'}
                </p>
                <input
                  value={txTitle}
                  onChange={(e) => setTxTitle(e.target.value)}
                  placeholder="Berita transfer / tujuan transaksi..."
                  className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
                />
                <input
                  value={counterparty}
                  onChange={(e) => setCounterparty(e.target.value)}
                  placeholder="Nama Penerima (tanpa PIN/password)"
                  className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={targetBank}
                    onChange={(e) => setTargetBank(e.target.value)}
                    placeholder="Bank Tujuan"
                    className={`rounded-xl border px-3 py-2 ${inputClass}`}
                  />
                  <select
                    value={txCurrency}
                    onChange={(e) => setTxCurrency(e.target.value)}
                    className={`rounded-xl border px-3 py-2 font-bold ${inputClass}`}
                  >
                    {currencies.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <input
                  type="number"
                  min="0"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="Nominal Transfer"
                  className={`w-full rounded-xl border px-3 py-2 font-mono ${inputClass}`}
                />
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simulateMode}
                    onChange={(e) => setSimulateMode(e.target.checked)}
                  />
                  <span>Jalankan sebagai Simulasi Edukasi (non-riil)</span>
                </label>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() =>
                    handleSubmitIntent(
                      selectedBankService.includes('International')
                        ? 'international_transfer_intent'
                        : 'transfer_intent',
                      selectedBankService
                    )
                  }
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 font-bold cursor-pointer"
                >
                  {submitting ? 'Memproses...' : 'Catat Simulasi / Permintaan Transfer'}
                </button>
              </div>

              <div className={`rounded-xl border p-4 space-y-2 ${cardClass}`}>
                <p className="font-bold text-emerald-500">Estimasi Konversi & Kepatuhan AML/KYC</p>
                <p>
                  Nilai Setara IDR:{' '}
                  <strong className="font-mono">
                    {formatIdr(
                      ((Number(txAmount) || 0) / (fx.rates[txCurrency] || 1)) * (fx.rates.IDR || 15850)
                    )}
                  </strong>
                </p>
                <p className="opacity-80 leading-relaxed">
                  • Setiap transfer dana riil diwajibkan melewati proses verifikasi nasabah (KYC/CDD) dan otorisasi langsung pada sistem perbankan berizin.
                  <br />• Platform ini tidak pernah meminta PIN ATM, password mobile banking, ataupun kode OTP Anda.
                </p>
              </div>
            </div>
          ) : selectedBankService.includes('Partnership') ? (
            <form onSubmit={handlePartnerSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="Nama Bank / Institusi Keuangan / Fintech Berizin"
                required
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              />
              <select
                value={partnerType}
                onChange={(e) => setPartnerType(e.target.value)}
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              >
                <option value="bank">Bank Umum Berizin</option>
                <option value="digital_bank">Bank Digital Berizin</option>
                <option value="payment_gateway">Payment Gateway / PJP</option>
                <option value="b2b_partner">Mitra Lembaga Keuangan B2B</option>
              </select>
              <select
                value={partnerCountry}
                onChange={(e) => setPartnerCountry(e.target.value)}
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              >
                {countries.map((c) => (
                  <option key={c.countryCode} value={c.countryCode}>
                    {c.flagEmoji} {c.countryName}
                  </option>
                ))}
              </select>
              <input
                value={partnerRegulator}
                onChange={(e) => setPartnerRegulator(e.target.value)}
                placeholder="Otoritas Pengawas (mis. OJK, BI, MAS)"
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              />
              <input
                value={partnerUrl}
                onChange={(e) => setPartnerUrl(e.target.value)}
                placeholder="Website Resmi (https://...)"
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              />
              <input
                value={partnerNotes}
                onChange={(e) => setPartnerNotes(e.target.value)}
                placeholder="Rencana integrasi / layanan yang diajukan"
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              />
              <button
                type="submit"
                className="md:col-span-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 font-bold cursor-pointer justify-self-start"
              >
                Ajukan Kemitraan Bank Resmi ke PT GENVAR WORLD
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold">
                  Direktori & Perbandingan Bank Terdaftar ({filteredBanks.length} institusi)
                </p>
                <select
                  value={bankFilterCountry}
                  onChange={(e) => setBankFilterCountry(e.target.value)}
                  className={`rounded-lg border px-2.5 py-1 text-xs ${inputClass}`}
                >
                  <option value="ALL">Semua Negara</option>
                  {countries.map((c) => (
                    <option key={c.countryCode} value={c.countryCode}>
                      {c.flagEmoji} {c.countryName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredBanks.map((b) => {
                  const selected = compareIds.includes(b.id);
                  return (
                    <div key={b.id} className={`rounded-xl border p-3.5 space-y-2 ${cardClass}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-extrabold text-sm flex items-center gap-1.5">
                            <Building className="w-4 h-4 text-blue-500 shrink-0" />
                            {b.name}
                          </p>
                          <p className="text-[11px] text-emerald-500 font-semibold mt-0.5">
                            {b.countryCode} · {b.regulatorName}
                          </p>
                        </div>
                        {b.isOfficial && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                      </div>
                      <p className="text-[11px] opacity-80">{b.savingsRateInfo || b.licenseStatus}</p>
                      <div className="flex flex-wrap gap-1">
                        {(b.servicesJson || []).map((s) => (
                          <span key={s} className={`px-2 py-0.5 rounded border text-[10px] ${subBoxClass}`}>
                            {s}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setCompareIds((prev) =>
                              prev.includes(b.id) ? prev.filter((x) => x !== b.id) : [...prev.slice(-2), b.id]
                            )
                          }
                          className={`text-[11px] font-bold cursor-pointer ${
                            selected ? 'text-emerald-400' : 'text-blue-400 hover:underline'
                          }`}
                        >
                          {selected ? '✓ Dipilih Bandingkan' : '+ Bandingkan Bank'}
                        </button>
                        {b.officialUrl && (
                          <a
                            href={b.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-blue-500 hover:underline"
                          >
                            Website <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {comparedBanks.length > 0 && (
                <div className={`rounded-xl border p-4 ${cardClass}`}>
                  <p className="font-bold mb-2">Tabel Perbandingan Bank Dipilih ({comparedBanks.length})</p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {comparedBanks.map((cb) => (
                      <div key={cb.id} className={`rounded-lg border p-3 ${subBoxClass}`}>
                        <p className="font-bold">{cb.name}</p>
                        <p className="text-[11px] opacity-80 mt-1">Regulator: {cb.regulatorName}</p>
                        <p className="text-[11px] opacity-80 mt-1">Biaya: {cb.feeSummary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
