import React, { useState } from 'react';
import {
  Calculator,
  Factory,
  Package,
  ShieldCheck,
  Utensils,
} from 'lucide-react';
import { SuiteModuleShell } from '../../components/suite51/SuiteModuleShell.tsx';
import { formatIdr } from '../../components/mega/mega-types.ts';
import type { ModuleId } from '../../types/ecosystem.ts';

const FNB_14_CATEGORIES = [
  'Food Production',
  'Beverage Production',
  'Bakery Industry',
  'Snack Industry',
  'Traditional Food',
  'Modern Food',
  'Dairy Industry',
  'Agricultural Processing',
  'Fish Processing',
  'Meat Processing',
  'Food Packaging',
  'Production Machinery',
  'Factory Equipment',
  'Food Distribution',
];

export const GenvarFnbIndustryPage: React.FC<{
  onBackHome: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
}> = ({ onBackHome, onNavigateEcosystem }) => {
  const [selectedSector, setSelectedSector] = useState('Semua');

  // 1. Kalkulator Bahan Baku (Scaling Resep)
  const [basePortions, setBasePortions] = useState(10);
  const [targetPortions, setTargetPortions] = useState(250);
  const [flourGramBase, setFlourGramBase] = useState(1000);
  const [sugarGramBase, setSugarGramBase] = useState(200);
  const [waterMlBase, setWaterMlBase] = useState(600);

  // 2. Kalkulator Biaya Produksi (HPP)
  const [rawCostBatch, setRawCostBatch] = useState(1500000);
  const [packagingCostBatch, setPackagingCostBatch] = useState(350000);
  const [laborOverheadBatch, setLaborOverheadBatch] = useState(450000);
  const [outputUnits, setOutputUnits] = useState(200);

  // 3. Kalkulator Harga Jual
  const [hppPerUnitInput, setHppPerUnitInput] = useState(11500);
  const [desiredMarginPct, setDesiredMarginPct] = useState(40);
  const [taxPct, setTaxPct] = useState(11);

  // 4. Kalkulator Keuntungan & BEP
  const [monthlyFixedCost, setMonthlyFixedCost] = useState(12000000);
  const [sellPriceCalc, setSellPriceCalc] = useState(18000);
  const [varCostCalc, setVarCostCalc] = useState(11500);
  const [monthlyUnitsSold, setMonthlyUnitsSold] = useState(3000);

  const scaleFactor = basePortions > 0 ? targetPortions / basePortions : 1;
  const totalBatchCost = rawCostBatch + packagingCostBatch + laborOverheadBatch;
  const hppUnit = outputUnits > 0 ? totalBatchCost / outputUnits : 0;

  const baseSellPrice = hppPerUnitInput * (1 + desiredMarginPct / 100);
  const finalSellPrice = baseSellPrice * (1 + taxPct / 100);

  const unitContribution = Math.max(0, sellPriceCalc - varCostCalc);
  const bepUnits = unitContribution > 0 ? Math.ceil(monthlyFixedCost / unitContribution) : 0;
  const netProfit = monthlyUnitsSold * unitContribution - monthlyFixedCost;

  return (
    <SuiteModuleShell
      moduleSlug="genvar_fnb_industry"
      onBackHome={onBackHome}
      onNavigateEcosystem={onNavigateEcosystem}
      extraTabs={[{ id: 'fnb_calculators', label: '4 Kalkulator Industri F&B' }]}
      renderWorkspace={({ data, activeExtraTab, openDetail, openCreateModal }) => {
        if (activeExtraTab === 'fnb_calculators') {
          return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* 1. Kalkulator Bahan Baku */}
              <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-amber-400" />
                  1. Kalkulator Skala Bahan Baku Produksi
                </h2>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-400">Porsi Resep Dasar</span>
                    <input
                      type="number"
                      min="1"
                      value={basePortions}
                      onChange={(e) => setBasePortions(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Target Produksi (Unit)</span>
                    <input
                      type="number"
                      min="1"
                      value={targetPortions}
                      onChange={(e) => setTargetPortions(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Tepung / Bahan Utama (gr)</span>
                    <input
                      type="number"
                      value={flourGramBase}
                      onChange={(e) => setFlourGramBase(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Gula / Bumbu (gr)</span>
                    <input
                      type="number"
                      value={sugarGramBase}
                      onChange={(e) => setSugarGramBase(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1 col-span-2">
                    <span className="text-slate-400">Cairan / Air (ml)</span>
                    <input
                      type="number"
                      value={waterMlBase}
                      onChange={(e) => setWaterMlBase(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                </div>
                <div className="rounded-xl border border-amber-700/40 bg-[#071224] p-3 text-xs space-y-1 font-mono-tabular">
                  <p className="text-amber-300 font-bold">Faktor Skala: {scaleFactor.toFixed(2)}x</p>
                  <p className="text-white">Bahan Utama: {((flourGramBase * scaleFactor) / 1000).toFixed(2)} kg</p>
                  <p className="text-white">Gula / Bumbu: {((sugarGramBase * scaleFactor) / 1000).toFixed(2)} kg</p>
                  <p className="text-white">Cairan / Air: {((waterMlBase * scaleFactor) / 1000).toFixed(2)} liter</p>
                </div>
              </section>

              {/* 2. Kalkulator Biaya Produksi & HPP */}
              <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Factory className="w-4 h-4 text-cyan-400" />
                  2. Kalkulator Biaya Produksi & HPP per Unit
                </h2>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-400">Biaya Bahan Baku (Rp)</span>
                    <input
                      type="number"
                      value={rawCostBatch}
                      onChange={(e) => setRawCostBatch(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Biaya Kemasan (Rp)</span>
                    <input
                      type="number"
                      value={packagingCostBatch}
                      onChange={(e) => setPackagingCostBatch(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Tenaga Kerja & Energi (Rp)</span>
                    <input
                      type="number"
                      value={laborOverheadBatch}
                      onChange={(e) => setLaborOverheadBatch(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Jumlah Output (Unit)</span>
                    <input
                      type="number"
                      min="1"
                      value={outputUnits}
                      onChange={(e) => setOutputUnits(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                </div>
                <div className="rounded-xl border border-cyan-700/40 bg-[#071224] p-3 text-xs space-y-1 font-mono-tabular">
                  <p className="text-slate-300">Total Biaya Batch: {formatIdr(totalBatchCost)}</p>
                  <p className="text-lg font-extrabold text-cyan-300">HPP per Unit: {formatIdr(hppUnit)}</p>
                </div>
              </section>

              {/* 3. Kalkulator Harga Jual */}
              <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Package className="w-4 h-4 text-emerald-400" />
                  3. Kalkulator Penentuan Harga Jual
                </h2>
                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-400">HPP / Unit (Rp)</span>
                    <input
                      type="number"
                      value={hppPerUnitInput}
                      onChange={(e) => setHppPerUnitInput(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Markup (%)</span>
                    <input
                      type="number"
                      value={desiredMarginPct}
                      onChange={(e) => setDesiredMarginPct(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Pajak / PPN (%)</span>
                    <input
                      type="number"
                      value={taxPct}
                      onChange={(e) => setTaxPct(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                </div>
                <div className="rounded-xl border border-emerald-700/40 bg-[#071224] p-3 text-xs space-y-1 font-mono-tabular">
                  <p className="text-slate-300">Harga Sebelum Pajak: {formatIdr(baseSellPrice)}</p>
                  <p className="text-lg font-extrabold text-emerald-300">Harga Jual Final: {formatIdr(finalSellPrice)}</p>
                </div>
              </section>

              {/* 4. Kalkulator Keuntungan & BEP */}
              <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-400" />
                  4. Kalkulator Laba Bersih & Break-Even Point (BEP)
                </h2>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-400">Biaya Tetap Bulanan (Rp)</span>
                    <input
                      type="number"
                      value={monthlyFixedCost}
                      onChange={(e) => setMonthlyFixedCost(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Penjualan / Bulan (Unit)</span>
                    <input
                      type="number"
                      value={monthlyUnitsSold}
                      onChange={(e) => setMonthlyUnitsSold(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Harga Jual / Unit (Rp)</span>
                    <input
                      type="number"
                      value={sellPriceCalc}
                      onChange={(e) => setSellPriceCalc(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Biaya Variabel / Unit (Rp)</span>
                    <input
                      type="number"
                      value={varCostCalc}
                      onChange={(e) => setVarCostCalc(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-white"
                    />
                  </label>
                </div>
                <div className="rounded-xl border border-blue-700/40 bg-[#071224] p-3 text-xs space-y-1 font-mono-tabular">
                  <p className="text-cyan-300">Titik Impas (BEP): {bepUnits.toLocaleString('id-ID')} unit/bulan</p>
                  <p className={`text-lg font-extrabold ${netProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                    Estimasi Laba Bersih: {formatIdr(netProfit)}
                  </p>
                </div>
              </section>
            </div>
          );
        }

        const visibleFnbItems = data.items.filter(
          (i) => selectedSector === 'Semua' || i.category === selectedSector
        );

        return (
          <div className="space-y-5">
            {/* 14 Categories Matrix */}
            <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-amber-400" />
                  14 Sektor Industri Makanan & Minuman PT GENVAR WORLD
                </h2>
                <button
                  onClick={() => openCreateModal(selectedSector)}
                  className="text-xs font-bold text-emerald-400 hover:underline cursor-pointer"
                >
                  + Tambah Produk / Mesin / Pemasok
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Semua', ...FNB_14_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedSector(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      selectedSector === cat
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-[#071224] text-slate-300 border border-slate-800 hover:border-amber-500/60'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </section>

            {/* Items */}
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleFnbItems.map((item) => {
                const meta = (item.metadataJson || {}) as {
                  stockUnit?: string;
                  unitCostIdr?: number;
                  sellPriceIdr?: number;
                };
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold text-amber-300">{item.category}</span>
                      <h3 className="text-sm font-bold text-white">{item.title}</h3>
                      <p className="text-xs text-blue-300">{item.subtitle}</p>
                      <p className="text-xs text-slate-300 line-clamp-3">{item.summary}</p>
                      {(meta.unitCostIdr || meta.sellPriceIdr) && (
                        <div className="pt-1 text-[11px] text-emerald-300 font-mono-tabular">
                          {meta.stockUnit ? `${meta.stockUnit} • ` : ''}
                          {meta.unitCostIdr ? `HPP ${formatIdr(meta.unitCostIdr)}` : ''}
                          {meta.sellPriceIdr ? ` → Jual ${formatIdr(meta.sellPriceIdr)}` : ''}
                        </div>
                      )}
                    </div>
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                      <span className="text-slate-400">{item.sourceName}</span>
                      <button
                        onClick={() => openDetail(item)}
                        className="font-bold text-cyan-400 hover:underline cursor-pointer"
                      >
                        Detail Standar →
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          </div>
        );
      }}
    />
  );
};
