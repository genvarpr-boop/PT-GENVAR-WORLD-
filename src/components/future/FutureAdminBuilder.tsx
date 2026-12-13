import React, { useState } from 'react';
import {
  Calculator,
  Edit3,
  Eye,
  FolderPlus,
  Layers,
  LayoutGrid,
  Plus,
  Rocket,
  Save,
  Sliders,
  Trash2,
} from 'lucide-react';
import {
  futureApiFetch,
  type FutureCalculatorDef,
  type FutureCustomModule,
  type FutureSettingsData,
} from './future-types.ts';

interface Props {
  settings: FutureSettingsData | null;
  customModules: FutureCustomModule[];
  customCalculators: FutureCalculatorDef[];
  onRefresh: () => Promise<void>;
  onJumpToCollections: () => void;
}

export const FutureAdminBuilder: React.FC<Props> = ({
  settings,
  customModules,
  customCalculators,
  onRefresh,
  onJumpToCollections,
}) => {
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Module Builder State
  const [editingModId, setEditingModId] = useState<number | null>(null);
  const [modTitle, setModTitle] = useState('');
  const [modSubtitle, setModSubtitle] = useState('');
  const [modIcon, setModIcon] = useState('sparkles');
  const [modColor, setModColor] = useState('#1D4ED8');
  const [modImage, setModImage] = useState('');
  const [modSort, setModSort] = useState(10);
  const [modAccess, setModAccess] = useState<'all' | 'authenticated' | 'admin'>('all');
  const [modPages, setModPages] = useState<FutureCustomModule['pagesJson']>([
    {
      id: 'page-1',
      title: 'Halaman Utama Modul',
      description: 'Ruang kerja khusus yang dibuat melalui Admin Module Builder.',
      features: [
        {
          id: 'feat-1',
          title: 'Kotak Fitur Awal',
          kind: 'text',
          body: 'Tambahkan ringkasan, daftar cek, atau tautan kerja di kotak fitur ini.',
          accentColor: '#1D4ED8',
        },
      ],
    },
  ]);
  const [previewMode, setPreviewMode] = useState(false);

  // New Page & New Feature inputs
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newFeatPageIdx, setNewFeatPageIdx] = useState(0);
  const [newFeatTitle, setNewFeatTitle] = useState('');
  const [newFeatKind, setNewFeatKind] = useState<'text' | 'checklist' | 'metric_card' | 'link_box'>('text');
  const [newFeatBody, setNewFeatBody] = useState('');

  // Custom Category Builder
  const [catGroup, setCatGroup] = useState<'planner' | 'knowledge' | 'collection' | 'calendar'>('planner');
  const [catName, setCatName] = useState('');

  // Custom Calculator Builder
  const [calcName, setCalcName] = useState('');
  const [calcCat, setCalcCat] = useState('Bisnis');
  const [calcDesc, setCalcDesc] = useState('');
  const [calcInputsText, setCalcInputsText] = useState('omzet:Omzet Bulanan:10000000:IDR, biaya:Total Biaya:6500000:IDR');
  const [calcFormula, setCalcFormula] = useState('omzet - biaya');
  const [calcUnit, setCalcUnit] = useState('IDR');

  // Theme / Branding Settings
  const [brandName, setBrandName] = useState(settings?.brandName || 'GENVAR FUTURE & SUCCESS CENTER');
  const [slogan, setSlogan] = useState(settings?.slogan || 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.');
  const [primaryColor, setPrimaryColor] = useState(settings?.primaryColor || '#1D4ED8');
  const [emeraldColor, setEmeraldColor] = useState(settings?.emeraldColor || '#059669');

  const addPageToModule = () => {
    const title = newPageTitle.trim() || `Halaman Baru ${modPages.length + 1}`;
    setModPages((prev) => [
      ...prev,
      {
        id: `page-${Date.now()}`,
        title,
        description: 'Halaman dinamis buatan Super Admin PT GENVAR WORLD.',
        features: [],
      },
    ]);
    setNewPageTitle('');
  };

  const addFeatureToPage = () => {
    if (!newFeatTitle.trim()) return;
    setModPages((prev) =>
      prev.map((pg, idx) =>
        idx === newFeatPageIdx
          ? {
              ...pg,
              features: [
                ...pg.features,
                {
                  id: `feat-${Date.now()}`,
                  title: newFeatTitle.trim(),
                  kind: newFeatKind,
                  body: newFeatBody.trim() || 'Konten fitur baru',
                  accentColor: modColor,
                },
              ],
            }
          : pg
      )
    );
    setNewFeatTitle('');
    setNewFeatBody('');
  };

  const saveCustomModule = async (publishNow: boolean) => {
    if (!modTitle.trim()) {
      setNotice('Nama modul wajib diisi.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const payload = {
        title: modTitle,
        subtitle: modSubtitle,
        iconName: modIcon,
        imageUrl: modImage,
        primaryColor: modColor,
        sortOrder: modSort,
        roleAccess: modAccess,
        isActive: true,
        isPublished: publishNow,
        pagesJson: modPages,
      };
      if (editingModId) {
        await futureApiFetch(`/admin/modules/${editingModId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setNotice(publishNow ? 'Modul diperbarui & diterbitkan ke ekosistem!' : 'Draf modul disimpan.');
      } else {
        const res = await futureApiFetch<{ module: FutureCustomModule }>('/admin/modules', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setEditingModId(res.module.id);
        setNotice(publishNow ? 'Modul baru berhasil dibuat & diterbitkan!' : 'Draf modul baru disimpan.');
      }
      await onRefresh();
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan modul.');
    } finally {
      setBusy(false);
    }
  };

  const toggleModuleFlags = async (mod: FutureCustomModule, patch: Partial<FutureCustomModule>) => {
    await futureApiFetch(`/admin/modules/${mod.id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    await onRefresh();
  };

  const deleteCustomModule = async (id: number) => {
    await futureApiFetch(`/admin/modules/${id}`, { method: 'DELETE' });
    if (editingModId === id) setEditingModId(null);
    await onRefresh();
  };

  const addCustomCategory = async () => {
    if (!catName.trim()) return;
    const prevCats = settings?.customCategoriesJson || [];
    await futureApiFetch('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        customCategoriesJson: [
          ...prevCats,
          { id: `cat-${Date.now()}`, group: catGroup, name: catName.trim(), color: '#2563EB' },
        ],
      }),
    });
    setCatName('');
    setNotice(`Kategori "${catName.trim()}" ditambahkan ke grup ${catGroup}.`);
    await onRefresh();
  };

  const saveThemeSettings = async () => {
    await futureApiFetch('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({ brandName, slogan, primaryColor, emeraldColor }),
    });
    setNotice('Identitas, warna & tema Future Center berhasil disimpan.');
    await onRefresh();
  };

  const createCustomCalculator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calcName.trim() || !calcFormula.trim()) return;
    setNotice('');
    try {
      const inputsJson = calcInputsText
        .split(',')
        .map((chunk) => chunk.trim())
        .filter(Boolean)
        .map((chunk) => {
          const [key, label, defVal, unit] = chunk.split(':').map((s) => s.trim());
          return {
            key: key || 'x',
            label: label || key || 'Nilai',
            defaultVal: Number(defVal) || 0,
            unit: unit || 'IDR',
          };
        });

      await futureApiFetch('/admin/calculators', {
        method: 'POST',
        body: JSON.stringify({
          name: calcName,
          category: calcCat,
          description: calcDesc,
          inputsJson,
          formulaExpr: calcFormula,
          resultUnit: calcUnit,
        }),
      });
      setCalcName('');
      setCalcDesc('');
      setNotice('Kalkulator kustom baru aktif di menu 14+ Kalkulator Pintar!');
      await onRefresh();
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'Gagal membuat kalkulator kustom.');
    }
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="font-bold cursor-pointer">Tutup</button>
        </div>
      )}

      {/* Quick Super Admin Action Bar */}
      <div className="rounded-2xl border border-blue-700/60 bg-[#0B1A33] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sliders className="w-5 h-5 text-cyan-400" />
              GENVAR Super Admin & Dynamic Module Builder
            </h3>
            <p className="text-xs text-slate-400">
              Tambah modul baru, halaman baru, kotak fitur, kategori, kalkulator kustom, serta atur izin akses tanpa merusak modul PT GENVAR WORLD yang sudah ada.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                setEditingModId(null);
                setModTitle('');
                setModSubtitle('');
              }}
              className="rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              + ADD NEW MODULE
            </button>
            <button
              onClick={addPageToModule}
              className="rounded-lg border border-blue-500/60 bg-[#071224] px-3 py-1.5 text-xs font-bold text-blue-300 cursor-pointer"
            >
              + ADD NEW PAGE
            </button>
            <button
              onClick={onJumpToCollections}
              className="rounded-lg border border-emerald-500/60 bg-[#071224] px-3 py-1.5 text-xs font-bold text-emerald-300 cursor-pointer"
            >
              + ADD NEW COLLECTION
            </button>
          </div>
        </div>

        {/* Module Builder Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-slate-800">
          <div className="lg:col-span-6 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300">
              {editingModId ? 'EDIT MODUL DINAMIS' : 'BUAT MODUL BARU'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                value={modTitle}
                onChange={(e) => setModTitle(e.target.value)}
                placeholder="Nama modul baru (mis. Pusat Ekspor UMKM)"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <input
                value={modSubtitle}
                onChange={(e) => setModSubtitle(e.target.value)}
                placeholder="Subjudul modul"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <select
                value={modIcon}
                onChange={(e) => setModIcon(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                <option value="sparkles">Ikon: Sparkles</option>
                <option value="rocket">Ikon: Rocket</option>
                <option value="layers">Ikon: Layers</option>
                <option value="briefcase">Ikon: Briefcase</option>
                <option value="globe">Ikon: Globe</option>
              </select>
              <select
                value={modAccess}
                onChange={(e) => setModAccess(e.target.value as 'all' | 'authenticated' | 'admin')}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                <option value="all">Akses: Semua Pengguna</option>
                <option value="authenticated">Akses: Pengguna Terdaftar</option>
                <option value="admin">Akses: Hanya Admin</option>
              </select>
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-slate-400">Warna:</label>
                <input
                  type="color"
                  value={modColor}
                  onChange={(e) => setModColor(e.target.value)}
                  className="h-9 w-16 rounded-lg border border-slate-700 bg-[#071224]"
                />
                <input
                  type="number"
                  value={modSort}
                  onChange={(e) => setModSort(Number(e.target.value))}
                  placeholder="Urutan"
                  className="flex-1 rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono text-white"
                />
              </div>
              <input
                value={modImage}
                onChange={(e) => setModImage(e.target.value)}
                placeholder="URL Gambar Banner (opsional)"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
            </div>

            {/* + ADD NEW PAGE & + ADD NEW FEATURE */}
            <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 space-y-2.5">
              <div className="flex gap-2">
                <input
                  value={newPageTitle}
                  onChange={(e) => setNewPageTitle(e.target.value)}
                  placeholder="Judul halaman baru di dalam modul..."
                  className="flex-1 rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={addPageToModule}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  + ADD NEW PAGE
                </button>
              </div>

              <div className="pt-2 border-t border-slate-800 space-y-2">
                <p className="text-[11px] font-bold text-emerald-400">+ ADD NEW FEATURE ke Halaman:</p>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newFeatPageIdx}
                    onChange={(e) => setNewFeatPageIdx(Number(e.target.value))}
                    className="rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-xs text-white"
                  >
                    {modPages.map((pg, idx) => (
                      <option key={pg.id} value={idx}>{pg.title}</option>
                    ))}
                  </select>
                  <select
                    value={newFeatKind}
                    onChange={(e) => setNewFeatKind(e.target.value as typeof newFeatKind)}
                    className="rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="text">Kotak Informasi</option>
                    <option value="checklist">Daftar Cek Kerja</option>
                    <option value="metric_card">Kartu Target / Metrik</option>
                    <option value="link_box">Kotak Tautan</option>
                  </select>
                </div>
                <input
                  value={newFeatTitle}
                  onChange={(e) => setNewFeatTitle(e.target.value)}
                  placeholder="Judul kotak fitur baru"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs text-white"
                />
                <textarea
                  rows={2}
                  value={newFeatBody}
                  onChange={(e) => setNewFeatBody(e.target.value)}
                  placeholder="Isi fitur (untuk daftar cek, pisahkan baris)"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={addFeatureToPage}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  + ADD NEW FEATURE
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => saveCustomModule(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> SAVE DRAFT
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-600 px-4 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-950/50 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" /> {previewMode ? 'TUTUP PREVIEW' : 'PREVIEW'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => saveCustomModule(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" /> PUBLISH
              </button>
            </div>
          </div>

          {/* Live Builder Preview + Saved Modules */}
          <div className="lg:col-span-6 space-y-4">
            {previewMode && (
              <div className="rounded-2xl border border-cyan-500/60 bg-[#071224] p-4 space-y-3">
                <p className="text-[11px] font-bold text-cyan-400">PRATINJAU LANGSUNG MODUL:</p>
                <h4 className="text-base font-bold text-white" style={{ color: modColor }}>
                  {modTitle || 'Nama Modul Baru'}
                </h4>
                <p className="text-xs text-slate-300">{modSubtitle}</p>
                {modPages.map((pg) => (
                  <div key={pg.id} className="rounded-xl border border-slate-800 bg-[#0B1A33] p-3 space-y-2">
                    <p className="text-xs font-bold text-white">{pg.title}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {pg.features.map((f) => (
                        <div key={f.id} className="rounded-lg border border-slate-700 bg-[#071224] p-2.5 text-xs">
                          <p className="font-bold text-blue-300">{f.title}</p>
                          <p className="text-slate-300 mt-0.5 whitespace-pre-line">{f.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-2.5">
              <h4 className="text-xs font-bold text-white flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-blue-400" />
                Daftar Modul Kustom Tersimpan ({customModules.length})
              </h4>
              {customModules.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada modul tambahan. Buat melalui formulir di sebelah kiri.</p>
              ) : (
                customModules.map((mod) => (
                  <div
                    key={mod.id}
                    className="rounded-xl border border-slate-800 bg-[#0B1A33] p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {mod.title}{' '}
                        <span className="text-[10px] text-slate-400 font-normal">
                          · {mod.pagesJson.length} Halaman · Akses: {mod.roleAccess}
                        </span>
                      </p>
                      <p className="text-[11px] text-emerald-400">
                        {mod.isPublished ? 'Terbit (Aktif di Menu)' : 'Draf Privat'} ·{' '}
                        {mod.isActive ? 'Aktif' : 'Nonaktif'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => toggleModuleFlags(mod, { isActive: !mod.isActive })}
                        className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 cursor-pointer"
                      >
                        {mod.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                      <button
                        onClick={() => {
                          setEditingModId(mod.id);
                          setModTitle(mod.title);
                          setModSubtitle(mod.subtitle);
                          setModIcon(mod.iconName);
                          setModColor(mod.primaryColor);
                          setModImage(mod.imageUrl);
                          setModSort(mod.sortOrder);
                          setModAccess(mod.roleAccess);
                          setModPages(mod.pagesJson);
                        }}
                        className="p-1.5 rounded-lg border border-slate-700 text-blue-400 cursor-pointer"
                        title="EDIT"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteCustomModule(mod.id)}
                        className="p-1.5 rounded-lg border border-slate-700 text-rose-400 cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Category, Calculator & Theme Builders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* + ADD NEW CATEGORY */}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-400" />
            + ADD NEW CATEGORY
          </h4>
          <select
            value={catGroup}
            onChange={(e) => setCatGroup(e.target.value as typeof catGroup)}
            className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
          >
            <option value="planner">Grup: Perencana Sukses</option>
            <option value="knowledge">Grup: Pengetahuan & Inspirasi</option>
            <option value="collection">Grup: Kotak Koleksi</option>
            <option value="calendar">Grup: Kalender</option>
          </select>
          <input
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Nama kategori baru"
            className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
          />
          <button
            onClick={addCustomCategory}
            className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 inline mr-1" /> Tambah Kategori
          </button>
          <div className="space-y-1 pt-2 border-t border-slate-800 max-h-32 overflow-y-auto">
            {(settings?.customCategoriesJson || []).map((c) => (
              <div key={c.id} className="text-[11px] text-slate-300 flex justify-between">
                <span>{c.name}</span>
                <span className="text-slate-500">{c.group}</span>
              </div>
            ))}
          </div>
        </div>

        {/* + ADD NEW CALCULATOR */}
        <form
          onSubmit={createCustomCalculator}
          className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5"
        >
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Calculator className="w-4 h-4 text-emerald-400" />
            + ADD NEW CALCULATOR
          </h4>
          <input
            value={calcName}
            onChange={(e) => setCalcName(e.target.value)}
            placeholder="Nama kalkulator baru"
            required
            className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={calcCat}
              onChange={(e) => setCalcCat(e.target.value)}
              placeholder="Kategori"
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <input
              value={calcUnit}
              onChange={(e) => setCalcUnit(e.target.value)}
              placeholder="Satuan Hasil (IDR / %)"
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
          </div>
          <input
            value={calcInputsText}
            onChange={(e) => setCalcInputsText(e.target.value)}
            placeholder="var1:Label1:Default:Unit, var2:..."
            className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono text-white"
          />
          <input
            value={calcFormula}
            onChange={(e) => setCalcFormula(e.target.value)}
            placeholder="Rumus matematika aman (mis. omzet - biaya)"
            required
            className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono text-emerald-300"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-bold text-white cursor-pointer"
          >
            + Simpan Kalkulator Baru
          </button>
          <p className="text-[10px] text-slate-400">
            Total kalkulator kustom aktif: {customCalculators.length}
          </p>
        </form>

        {/* Identitas & Tema */}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-cyan-400" />
            Ubah Nama, Warna & Tema Modul
          </h4>
          <input
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Nama modul utama"
            className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
          />
          <input
            value={slogan}
            onChange={(e) => setSlogan(e.target.value)}
            placeholder="Slogan resmi"
            className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
          />
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <label className="flex items-center gap-1.5">
              Royal Blue
              <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
            </label>
            <label className="flex items-center gap-1.5">
              Emerald
              <input type="color" value={emeraldColor} onChange={(e) => setEmeraldColor(e.target.value)} />
            </label>
          </div>
          <button
            onClick={saveThemeSettings}
            className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 text-xs font-bold text-white cursor-pointer"
          >
            SAVE PERUBAHAN TEMA
          </button>
        </div>
      </div>
    </div>
  );
};
