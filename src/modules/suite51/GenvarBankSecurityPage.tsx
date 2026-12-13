import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Landmark,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { SuiteModuleShell } from '../../components/suite51/SuiteModuleShell.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type { ModuleId } from '../../types/ecosystem.ts';

interface FxRatesResponse {
  base: string;
  date: string;
  rates: Record<string, number>;
  source: string;
  isLive: boolean;
  fetchedAtIso: string;
}

export const GenvarBankSecurityPage: React.FC<{
  onBackHome: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
}> = ({ onBackHome, onNavigateEcosystem }) => {
  const [fx, setFx] = useState<FxRatesResponse | null>(null);
  const [fxLoading, setFxLoading] = useState(false);
  const [amount, setAmount] = useState(100);
  const [fromCur, setFromCur] = useState('USD');
  const [toCur, setToCur] = useState('IDR');

  const loadFx = async () => {
    setFxLoading(true);
    try {
      const res = await megaApiFetch<FxRatesResponse>('/api/suite51/fx-rates');
      setFx(res);
    } catch {
      // Handled gracefully
    } finally {
      setFxLoading(false);
    }
  };

  useEffect(() => {
    loadFx();
  }, []);

  const convertedAmount = (() => {
    if (!fx?.rates) return 0;
    const rateFrom = fx.rates[fromCur] || 1;
    const rateTo = fx.rates[toCur] || 1;
    return (Number(amount) || 0) * (rateTo / rateFrom);
  })();

  const currencyList = Object.keys(fx?.rates || { USD: 1, IDR: 15850, EUR: 0.92, SGD: 1.34 });

  return (
    <SuiteModuleShell
      moduleSlug="genvar_bank_security"
      onBackHome={onBackHome}
      onNavigateEcosystem={onNavigateEcosystem}
      extraTabs={[{ id: 'fx_security', label: 'Kurs Mata Uang & Anti-Penipuan' }]}
      renderWorkspace={({ data, activeExtraTab, openDetail }) => {
        if (activeExtraTab === 'fx_security') {
          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Currency Converter */}
              <section className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <ArrowLeftRight className="w-5 h-5 text-emerald-400" />
                      Konverter Kurs Mata Uang
                    </h2>
                    <p className="text-xs text-slate-400">
                      {fx?.source || 'Memuat sumber kurs...'}
                    </p>
                  </div>
                  <button
                    onClick={loadFx}
                    disabled={fxLoading}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-cyan-300 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${fxLoading ? 'animate-spin' : ''}`} />
                    Perbarui
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-300 font-semibold">Nominal</span>
                    <input
                      type="number"
                      min="0"
                      value={amount}
                      onChange={(e) => setAmount(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300 font-semibold">Dari</span>
                    <select
                      value={fromCur}
                      onChange={(e) => setFromCur(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    >
                      {currencyList.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300 font-semibold">Ke</span>
                    <select
                      value={toCur}
                      onChange={(e) => setToCur(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    >
                      {currencyList.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="rounded-xl border border-emerald-700/50 bg-[#071224] p-4">
                  <p className="text-xs text-slate-400">Hasil Estimasi Konversi</p>
                  <p className="text-2xl font-extrabold text-emerald-300 font-mono-tabular mt-1">
                    {convertedAmount.toLocaleString('id-ID', { maximumFractionDigits: 2 })} {toCur}
                  </p>
                  {fx && (
                    <p className="text-[11px] text-slate-400 mt-1">
                      Status: {fx.isLive ? 'LIVE ECB/Frankfurter' : 'Referensi Fallback'} • Tanggal kurs:{' '}
                      {fx.date} • Diambil: {new Date(fx.fetchedAtIso).toLocaleTimeString('id-ID')}
                    </p>
                  )}
                </div>
              </section>

              {/* Anti-Fraud & Consumer Complaint Center */}
              <section className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-amber-400" />
                  Perlindungan Nasabah & Kanal Pengaduan Resmi
                </h2>
                <div className="rounded-xl border border-rose-700/60 bg-rose-950/30 p-3.5 text-xs text-rose-100 space-y-1">
                  <p className="font-bold">JANGAN PERNAH MEMBAGIKAN DATA RAHASIA!</p>
                  <p>
                    PT GENVAR WORLD, Bank, OJK, maupun BI tidak pernah meminta PIN ATM, kode OTP SMS, CVV kartu, atau kata sandi mobile banking Anda.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                    <p className="font-bold text-cyan-300 flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5" />
                      Kontak OJK 157
                    </p>
                    <p className="text-slate-300 mt-1">Cek legalitas bank/pinjol/investasi & pengaduan layanan jasa keuangan.</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                    <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5" />
                      BI BICARA 131 & LPS 154
                    </p>
                    <p className="text-slate-300 mt-1">Informasi sistem pembayaran QRIS/BI-FAST serta penjaminan simpanan bank.</p>
                  </div>
                </div>
              </section>
            </div>
          );
        }

        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-blue-700/50 bg-[#0B1A33] p-4 space-y-1">
                <Landmark className="w-5 h-5 text-cyan-400" />
                <p className="text-sm font-bold text-white">Bank Indonesia, OJK & LPS</p>
                <p className="text-xs text-slate-300">
                  Direktori regulasi perbankan nasional, sistem pembayaran QRIS/BI-FAST & penjaminan simpanan.
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-700/50 bg-[#0B1A33] p-4 space-y-1">
                <Building2 className="w-5 h-5 text-emerald-400" />
                <p className="text-sm font-bold text-white">Bank Nasional & Global</p>
                <p className="text-xs text-slate-300">
                  Referensi call center resmi BRI, Mandiri, BNI, BCA, BSI serta bank sentral dunia.
                </p>
              </div>
              <div className="rounded-2xl border border-amber-700/50 bg-[#0B1A33] p-4 space-y-1">
                <ShieldCheck className="w-5 h-5 text-amber-400" />
                <p className="text-sm font-bold text-white">Nol Penyimpanan Kredensial</p>
                <p className="text-xs text-slate-300">
                  Sistem tidak pernah mengumpulkan nomor rekening, PIN, CVV, OTP, atau password perbankan.
                </p>
              </div>
            </div>

            <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <h2 className="text-base font-bold text-white">
                Direktori Institusi Keuangan & Edukasi Keamanan Finansial
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-800 bg-[#071224] p-4 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <span className="text-[11px] font-semibold text-cyan-400">{item.category}</span>
                      <h3 className="text-sm font-bold text-white mt-0.5">{item.title}</h3>
                      <p className="text-xs text-slate-300 mt-1 line-clamp-2">{item.summary}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-[11px] text-slate-400">{item.sourceName}</span>
                      <button
                        onClick={() => openDetail(item)}
                        className="text-xs font-bold text-cyan-400 hover:underline cursor-pointer"
                      >
                        Lihat Panduan →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        );
      }}
    />
  );
};
