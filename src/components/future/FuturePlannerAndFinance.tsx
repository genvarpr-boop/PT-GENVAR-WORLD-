import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  CheckCircle2,
  Coins,
  Compass,
  Edit3,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  formatIdr,
  futureApiFetch,
  type FutureBusinessItem,
  type FutureDream,
  type FutureFinancialRecord,
  type FutureOverviewResponse,
  type FuturePlan,
} from './future-types.ts';
import { FUTURE_PLANNER_CATEGORIES } from '../../lib/future-seed-data.ts';

interface Props {
  activeSection: 'dreams' | 'planner' | 'business' | 'finance';
  overview: FutureOverviewResponse | null;
  customPlannerCategories: string[];
  isAuthenticated: boolean;
  onRequireLogin: () => void;
  onRefresh: () => Promise<void>;
}

export const FuturePlannerAndFinance: React.FC<Props> = ({
  activeSection,
  overview,
  customPlannerCategories,
  isAuthenticated,
  onRequireLogin,
  onRefresh,
}) => {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  // Dreams state
  const [editingDreamId, setEditingDreamId] = useState<number | null>(null);
  const [dreamTitle, setDreamTitle] = useState('');
  const [dreamCategory, setDreamCategory] = useState('Masa Depan');
  const [dreamMilestone, setDreamMilestone] = useState('');
  const [dreamDeadline, setDreamDeadline] = useState('');
  const [dreamProgress, setDreamProgress] = useState(0);
  const [dreamNotes, setDreamNotes] = useState('');
  const [dreamPhoto, setDreamPhoto] = useState('');

  // Plans state
  const allPlanCategories = useMemo(
    () => Array.from(new Set([...FUTURE_PLANNER_CATEGORIES, ...customPlannerCategories])),
    [customPlannerCategories]
  );
  const [planCategoryFilter, setPlanCategoryFilter] = useState('Semua');
  const [editingPlanId, setEditingPlanId] = useState<number | null>(null);
  const [planCategory, setPlanCategory] = useState('Kehidupan');
  const [planTitle, setPlanTitle] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planDate, setPlanDate] = useState('');
  const [planPriority, setPlanPriority] = useState<'high' | 'medium' | 'low'>('medium');

  // Business state
  const [bizKind, setBizKind] = useState<'business_plan' | 'idea' | 'customer' | 'product' | 'report' | 'template'>('business_plan');
  const [bizTitle, setBizTitle] = useState('');
  const [bizIndustry, setBizIndustry] = useState('Perdagangan & Jasa');
  const [bizCapital, setBizCapital] = useState('0');
  const [bizRevenue, setBizRevenue] = useState('0');
  const [bizExpense, setBizExpense] = useState('0');
  const [bizTarget, setBizTarget] = useState('0');
  const [bizMarketing, setBizMarketing] = useState('');
  const [bizCustomer, setBizCustomer] = useState('');
  const [bizGrowth, setBizGrowth] = useState('');
  const [bizMonth, setBizMonth] = useState(() => new Date().toISOString().slice(0, 7));

  // Finance state
  const [finType, setFinType] = useState<FutureFinancialRecord['recordType']>('income');
  const [finCategory, setFinCategory] = useState('Operasional');
  const [finTitle, setFinTitle] = useState('');
  const [finAmount, setFinAmount] = useState('');
  const [finDate, setFinDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [finDue, setFinDue] = useState('');
  const [finNotes, setFinNotes] = useState('');

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3_500_000) {
      setNotice('Ukuran foto maksimal 3.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setDreamPhoto(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const guardAuth = () => {
    if (!isAuthenticated) {
      onRequireLogin();
      return false;
    }
    return true;
  };

  // --- DREAMS HANDLERS ---
  const saveDream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardAuth() || !dreamTitle.trim()) return;
    setBusy(true);
    setNotice('');
    try {
      const payload = {
        title: dreamTitle,
        category: dreamCategory,
        photoUrl: dreamPhoto,
        targetMilestone: dreamMilestone,
        deadlineDate: dreamDeadline,
        progressPercent: dreamProgress,
        journeyNotes: dreamNotes,
      };
      if (editingDreamId) {
        await futureApiFetch(`/dreams/${editingDreamId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setNotice('Impian berhasil diperbarui.');
      } else {
        await futureApiFetch('/dreams', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotice('Impian baru berhasil disimpan ke pusat masa depan.');
      }
      setEditingDreamId(null);
      setDreamTitle('');
      setDreamMilestone('');
      setDreamDeadline('');
      setDreamProgress(0);
      setDreamNotes('');
      setDreamPhoto('');
      await onRefresh();
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan impian.');
    } finally {
      setBusy(false);
    }
  };

  const startEditDream = (d: FutureDream) => {
    setEditingDreamId(d.id);
    setDreamTitle(d.title);
    setDreamCategory(d.category);
    setDreamMilestone(d.targetMilestone);
    setDreamDeadline(d.deadlineDate);
    setDreamProgress(d.progressPercent);
    setDreamNotes(d.journeyNotes);
    setDreamPhoto(d.photoUrl);
  };

  const deleteDream = async (id: number) => {
    if (!guardAuth()) return;
    setBusy(true);
    try {
      await futureApiFetch(`/dreams/${id}`, { method: 'DELETE' });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  // --- PLANS HANDLERS ---
  const savePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardAuth() || !planTitle.trim()) return;
    setBusy(true);
    setNotice('');
    try {
      const payload = {
        category: planCategory,
        title: planTitle,
        description: planDesc,
        targetDate: planDate,
        priority: planPriority,
      };
      if (editingPlanId) {
        await futureApiFetch(`/plans/${editingPlanId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setNotice('Rencana sukses diperbarui.');
      } else {
        await futureApiFetch('/plans', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotice('Rencana sukses baru ditambahkan.');
      }
      setEditingPlanId(null);
      setPlanTitle('');
      setPlanDesc('');
      setPlanDate('');
      await onRefresh();
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan rencana.');
    } finally {
      setBusy(false);
    }
  };

  const togglePlanStatus = async (p: FuturePlan) => {
    if (!guardAuth()) return;
    const nextStatus = p.status === 'completed' ? 'in_progress' : 'completed';
    await futureApiFetch(`/plans/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    await onRefresh();
  };

  const movePlan = async (index: number, dir: -1 | 1) => {
    if (!guardAuth() || !overview) return;
    const list = [...overview.plans];
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(target, 0, moved);
    await futureApiFetch('/plans/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: list.map((x) => x.id) }),
    });
    await onRefresh();
  };

  const deletePlan = async (id: number) => {
    if (!guardAuth()) return;
    await futureApiFetch(`/plans/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  // --- BUSINESS HANDLERS ---
  const saveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardAuth() || !bizTitle.trim()) return;
    setBusy(true);
    setNotice('');
    try {
      await futureApiFetch('/business', {
        method: 'POST',
        body: JSON.stringify({
          entryKind: bizKind,
          title: bizTitle,
          industry: bizIndustry,
          capitalIdr: Number(bizCapital) || 0,
          revenueIdr: Number(bizRevenue) || 0,
          expenseIdr: Number(bizExpense) || 0,
          salesTargetIdr: Number(bizTarget) || 0,
          marketingStrategy: bizMarketing,
          customerNotes: bizCustomer,
          growthNotes: bizGrowth,
          isTemplate: bizKind === 'template',
          recordMonth: bizMonth,
        }),
      });
      setBizTitle('');
      setBizMarketing('');
      setBizCustomer('');
      setBizGrowth('');
      setNotice(bizKind === 'template' ? 'Templat bisnis kustom berhasil disimpan.' : 'Data kesuksesan bisnis berhasil dicatat.');
      await onRefresh();
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan data usaha.');
    } finally {
      setBusy(false);
    }
  };

  const applyBizTemplate = (tpl: FutureBusinessItem) => {
    setBizKind('business_plan');
    setBizTitle(`${tpl.title} (Proyek Baru)`);
    setBizIndustry(tpl.industry);
    setBizCapital(String(tpl.capitalIdr));
    setBizTarget(String(tpl.salesTargetIdr));
    setBizMarketing(tpl.marketingStrategy);
    setBizCustomer(tpl.customerNotes);
    setBizGrowth(tpl.growthNotes);
    setNotice(`Templat "${tpl.title}" dimuat ke formulir. Silakan sesuaikan lalu simpan.`);
  };

  const deleteBusiness = async (id: number) => {
    if (!guardAuth()) return;
    await futureApiFetch(`/business/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  // --- FINANCE HANDLERS ---
  const saveFinance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardAuth() || !finTitle.trim()) return;
    setBusy(true);
    setNotice('');
    try {
      await futureApiFetch('/finance', {
        method: 'POST',
        body: JSON.stringify({
          recordType: finType,
          category: finCategory,
          title: finTitle,
          amountIdr: Number(finAmount) || 0,
          recordDate: finDate,
          dueDate: finDue,
          notes: finNotes,
        }),
      });
      setFinTitle('');
      setFinAmount('');
      setFinNotes('');
      setNotice('Catatan keuangan nyata tersimpan.');
      await onRefresh();
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setBusy(false);
    }
  };

  const toggleFinanceSettled = async (r: FutureFinancialRecord) => {
    if (!guardAuth()) return;
    await futureApiFetch(`/finance/${r.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isSettled: !r.isSettled }),
    });
    await onRefresh();
  };

  const deleteFinance = async (id: number) => {
    if (!guardAuth()) return;
    await futureApiFetch(`/finance/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  const dreams = overview?.dreams || [];
  const plans = (overview?.plans || []).filter(
    (p) => planCategoryFilter === 'Semua' || p.category === planCategoryFilter
  );
  const businesses = overview?.businesses || [];
  const finances = overview?.finances || [];
  const m = overview?.metrics;

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl border border-emerald-700/70 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="text-emerald-300 font-bold cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {/* 2. GENVAR DREAM CENTER */}
      {activeSection === 'dreams' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={saveDream}
            className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 h-fit"
          >
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              {editingDreamId ? 'Edit Kartu Impian' : 'Tambah Impian Baru'}
            </h3>
            <p className="text-xs text-slate-400">
              Setiap impian memiliki kartu, target pencapaian, tenggat, foto visual, dan catatan progres nyata.
            </p>
            <input
              value={dreamTitle}
              onChange={(e) => setDreamTitle(e.target.value)}
              placeholder="Judul impian (mis. Membangun Perusahaan Mandiri)"
              required
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={dreamCategory}
                onChange={(e) => setDreamCategory(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                {allPlanCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="date"
                value={dreamDeadline}
                onChange={(e) => setDreamDeadline(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
            </div>
            <input
              value={dreamMilestone}
              onChange={(e) => setDreamMilestone(e.target.value)}
              placeholder="Target pencapaian utama (contoh: Dana Rp 100 Juta / Lulus S2)"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Progres Nyata Saat Ini</span>
                <span className="font-mono tabular-nums font-bold text-emerald-400">{dreamProgress}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={dreamProgress}
                onChange={(e) => setDreamProgress(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] text-slate-400 block">Foto Impian (Upload atau URL)</label>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-slate-200 hover:border-blue-500 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-blue-400" />
                  <span>Unggah Foto</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                <input
                  value={dreamPhoto}
                  onChange={(e) => setDreamPhoto(e.target.value)}
                  placeholder="https://... (opsional)"
                  className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>
            <textarea
              rows={3}
              value={dreamNotes}
              onChange={(e) => setDreamNotes(e.target.value)}
              placeholder="Catatan perjalanan & langkah nyata yang sudah dicapai..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {editingDreamId ? 'Simpan Perubahan' : '+ Tambah Impian'}
              </button>
              {editingDreamId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDreamId(null);
                    setDreamTitle('');
                  }}
                  className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-400">Grafik Pencapaian Impian (Nyata)</p>
                <p className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
                  {m?.dreamAvgPct ?? 0}% Rata-rata · {m?.achievedDreams ?? 0}/{dreams.length} Tercapai
                </p>
              </div>
              <div className="w-full sm:w-64 h-3 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${m?.dreamAvgPct ?? 0}%` }}
                />
              </div>
            </div>

            {dreams.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B1A33] p-8 text-center space-y-2">
                <p className="text-sm font-bold text-white">Daftar Impian Masa Depan Masih Kosong</p>
                <p className="text-xs text-slate-400">
                  Tambahkan kartu impian pertama Anda di formulir sebelah kiri untuk melacak target dan progres nyata.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dreams.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden flex flex-col"
                  >
                    {d.photoUrl && (
                      <img
                        src={d.photoUrl}
                        alt={d.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-36 object-cover bg-slate-900"
                      />
                    )}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                          <span className="font-semibold text-blue-400">{d.category}</span>
                          <span className="font-mono tabular-nums">
                            {d.deadlineDate ? `Target: ${d.deadlineDate}` : 'Tanpa tenggat'}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-white">{d.title}</h4>
                        {d.targetMilestone && (
                          <p className="text-xs text-emerald-300">Milestone: {d.targetMilestone}</p>
                        )}
                        {d.journeyNotes && (
                          <p className="text-xs text-slate-300 whitespace-pre-line">{d.journeyNotes}</p>
                        )}
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-800">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">Status: {d.status}</span>
                          <span className="font-mono tabular-nums font-bold text-emerald-400">
                            {d.progressPercent}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-blue-500"
                            style={{ width: `${d.progressPercent}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            onClick={() => startEditDream(d)}
                            className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            onClick={() => deleteDream(d.id)}
                            className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. GENVAR SUCCESS PLANNER (8 Categories + Reorder) */}
      {activeSection === 'planner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={savePlan}
            className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 h-fit"
          >
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Compass className="w-4 h-4 text-blue-400" />
              {editingPlanId ? 'Edit Rencana Sukses' : 'Tambah Rencana Sukses'}
            </h3>
            <select
              value={planCategory}
              onChange={(e) => setPlanCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            >
              {allPlanCategories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <input
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              placeholder="Judul target / rencana aksi"
              required
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={3}
              value={planDesc}
              onChange={(e) => setPlanDesc(e.target.value)}
              placeholder="Langkah strategis & ukuran keberhasilan..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={planDate}
                onChange={(e) => setPlanDate(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <select
                value={planPriority}
                onChange={(e) => setPlanPriority(e.target.value as 'high' | 'medium' | 'low')}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                <option value="high">Prioritas Tinggi</option>
                <option value="medium">Prioritas Sedang</option>
                <option value="low">Prioritas Normal</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              {editingPlanId ? 'Simpan Perubahan' : '+ Tambah ke Perencana'}
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap gap-2">
              {['Semua', ...allPlanCategories].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setPlanCategoryFilter(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer border ${
                    planCategoryFilter === cat
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#0B1A33] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {plans.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B1A33] p-8 text-center text-xs text-slate-400">
                Belum ada rencana pada kategori ini. Buat rencana baru untuk mulai melacak eksekusi & urutan prioritas Anda.
              </div>
            ) : (
              <div className="space-y-2.5">
                {plans.map((p, idx) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        onClick={() => togglePlanStatus(p)}
                        className={`mt-0.5 cursor-pointer ${
                          p.status === 'completed' ? 'text-emerald-400' : 'text-slate-500 hover:text-blue-400'
                        }`}
                        title="Tandai selesai / aktif"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                          <span className="font-bold text-blue-400">{p.category}</span>
                          <span>·</span>
                          <span>Prioritas {p.priority}</span>
                          {p.targetDate && (
                            <>
                              <span>·</span>
                              <span className="font-mono tabular-nums">{p.targetDate}</span>
                            </>
                          )}
                        </div>
                        <p
                          className={`text-sm font-bold ${
                            p.status === 'completed' ? 'line-through text-slate-400' : 'text-white'
                          }`}
                        >
                          {p.title}
                        </p>
                        {p.description && <p className="text-xs text-slate-300 mt-1">{p.description}</p>}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {planCategoryFilter === 'Semua' && (
                        <>
                          <button
                            onClick={() => movePlan(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                            title="Geser ke atas"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => movePlan(idx, 1)}
                            disabled={idx === plans.length - 1}
                            className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                            title="Geser ke bawah"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => {
                          setEditingPlanId(p.id);
                          setPlanCategory(p.category);
                          setPlanTitle(p.title);
                          setPlanDesc(p.description);
                          setPlanDate(p.targetDate);
                          setPlanPriority(p.priority);
                        }}
                        className="p-1.5 rounded-lg border border-slate-700 text-blue-400 hover:text-white cursor-pointer"
                        title="Edit rencana"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deletePlan(p.id)}
                        className="p-1.5 rounded-lg border border-slate-700 text-rose-400 hover:text-white cursor-pointer"
                        title="Hapus rencana"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. GENVAR BUSINESS SUCCESS */}
      {activeSection === 'business' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              { label: 'Total Modal Usaha', val: formatIdr(m?.businessCapitalIdr || 0), color: 'text-white' },
              { label: 'Total Omzet Nyata', val: formatIdr(m?.businessRevenueIdr || 0), color: 'text-emerald-400' },
              { label: 'Total Biaya / Rugi', val: formatIdr(m?.businessExpenseIdr || 0), color: 'text-amber-400' },
              {
                label: 'Laba / Rugi Bersih',
                val: formatIdr(m?.businessNetProfitIdr || 0),
                color: (m?.businessNetProfitIdr || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400',
              },
              { label: 'Pencapaian Target Jual', val: `${m?.businessTargetPct || 0}%`, color: 'text-blue-400' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4">
                <p className="text-[11px] text-slate-400">{stat.label}</p>
                <p className={`text-base font-bold font-mono tabular-nums mt-1 ${stat.color}`}>
                  {stat.val}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={saveBusiness}
              className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
            >
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-emerald-400" />
                Catat Usaha, Laporan, atau Templat Kustom
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={bizKind}
                  onChange={(e) => setBizKind(e.target.value as typeof bizKind)}
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="business_plan">Rencana & Laporan Usaha</option>
                  <option value="idea">Ide Bisnis Baru</option>
                  <option value="product">Produk & Jasa</option>
                  <option value="customer">Catatan Pelanggan</option>
                  <option value="report">Analisis Pertumbuhan</option>
                  <option value="template">Simpan sebagai Templat Kustom</option>
                </select>
                <input
                  type="month"
                  value={bizMonth}
                  onChange={(e) => setBizMonth(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
              </div>
              <input
                value={bizTitle}
                onChange={(e) => setBizTitle(e.target.value)}
                placeholder="Nama usaha / produk / templat bisnis"
                required
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <input
                value={bizIndustry}
                onChange={(e) => setBizIndustry(e.target.value)}
                placeholder="Bidang usaha (Kuliner, Agribisnis, Media, Teknologi...)"
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-400">Modal Awal (IDR)</label>
                  <input
                    type="number"
                    min={0}
                    value={bizCapital}
                    onChange={(e) => setBizCapital(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">Target Penjualan (IDR)</label>
                  <input
                    type="number"
                    min={0}
                    value={bizTarget}
                    onChange={(e) => setBizTarget(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">Omzet / Pendapatan (IDR)</label>
                  <input
                    type="number"
                    min={0}
                    value={bizRevenue}
                    onChange={(e) => setBizRevenue(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">Biaya / Rugi (IDR)</label>
                  <input
                    type="number"
                    min={0}
                    value={bizExpense}
                    onChange={(e) => setBizExpense(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
                  />
                </div>
              </div>
              <input
                value={bizMarketing}
                onChange={(e) => setBizMarketing(e.target.value)}
                placeholder="Strategi pemasaran (konten GJTV, reseller, WhatsApp...)"
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <textarea
                rows={2}
                value={bizCustomer}
                onChange={(e) => setBizCustomer(e.target.value)}
                placeholder="Catatan pelanggan, produk & layanan..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <textarea
                rows={2}
                value={bizGrowth}
                onChange={(e) => setBizGrowth(e.target.value)}
                placeholder="Analisis pertumbuhan & catatan evaluasi laporan..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 inline mr-1" />
                {bizKind === 'template' ? 'Simpan Templat Bisnis' : 'Simpan Data Bisnis'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {businesses.some((b) => b.isTemplate) && (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
                  <h4 className="text-xs font-bold text-blue-300 uppercase tracking-wider">
                    Templat Bisnis Buatan Anda
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {businesses
                      .filter((b) => b.isTemplate)
                      .map((tpl) => (
                        <button
                          key={tpl.id}
                          onClick={() => applyBizTemplate(tpl)}
                          className="rounded-lg border border-blue-600/50 bg-[#071224] px-3 py-1.5 text-xs text-white hover:border-blue-400 cursor-pointer"
                        >
                          Gunakan: {tpl.title}
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {businesses.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B1A33] p-8 text-center text-xs text-slate-400">
                  Belum ada data bisnis tercatat. Catat ide usaha, modal, omzet, strategi pemasaran, atau buat templat bisnis sendiri.
                </div>
              ) : (
                <div className="space-y-3">
                  {businesses.map((b) => {
                    const net = b.revenueIdr - b.expenseIdr;
                    return (
                      <div key={b.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] text-blue-400 font-semibold">
                              {b.isTemplate ? 'TEMPLAT KUSTOM' : b.entryKind.toUpperCase()} · {b.industry} · {b.recordMonth}
                            </p>
                            <h4 className="text-sm font-bold text-white">{b.title}</h4>
                          </div>
                          <button
                            onClick={() => deleteBusiness(b.id)}
                            className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums bg-[#071224] rounded-xl p-3">
                          <div>
                            <span className="text-[10px] text-slate-400 block font-sans">Modal</span>
                            <span className="text-white">{formatIdr(b.capitalIdr)}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block font-sans">Omzet</span>
                            <span className="text-emerald-400">{formatIdr(b.revenueIdr)}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block font-sans">Biaya</span>
                            <span className="text-amber-300">{formatIdr(b.expenseIdr)}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block font-sans">Laba Bersih</span>
                            <span className={net >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                              {formatIdr(net)}
                            </span>
                          </div>
                        </div>
                        {b.marketingStrategy && (
                          <p className="text-xs text-slate-300">
                            <strong className="text-slate-200">Pemasaran:</strong> {b.marketingStrategy}
                          </p>
                        )}
                        {b.customerNotes && (
                          <p className="text-xs text-slate-300">
                            <strong className="text-slate-200">Pelanggan & Produk:</strong> {b.customerNotes}
                          </p>
                        )}
                        {b.growthNotes && (
                          <p className="text-xs text-slate-400">{b.growthNotes}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. GENVAR FINANCIAL PLANNER (STRICT ZERO FAKE BALANCES) */}
      {activeSection === 'finance' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400">Total Pemasukan Nyata</p>
              <p className="text-lg font-bold font-mono tabular-nums text-emerald-400 mt-1">
                {formatIdr(m?.totalIncomeIdr || 0)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400">Total Pengeluaran</p>
              <p className="text-lg font-bold font-mono tabular-nums text-rose-400 mt-1">
                {formatIdr(m?.totalExpenseIdr || 0)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400">Tabungan Tercatat</p>
              <p className="text-lg font-bold font-mono tabular-nums text-blue-400 mt-1">
                {formatIdr(m?.totalSavingsIdr || 0)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400">Utang / Piutang Aktif</p>
              <p className="text-xs font-mono tabular-nums text-white mt-1.5">
                Utang: <span className="text-amber-400">{formatIdr(m?.totalDebtIdr || 0)}</span>
                <br />
                Piutang: <span className="text-emerald-300">{formatIdr(m?.totalReceivableIdr || 0)}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={saveFinance}
              className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 h-fit"
            >
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Coins className="w-4 h-4 text-emerald-400" />
                Catat Keuangan Pribadi / Usaha
              </h3>
              <p className="text-[11px] text-slate-400">
                Seluruh angka dimulai dari Rp 0 dan hanya dihitung dari catatan yang Anda masukkan sendiri.
              </p>
              <select
                value={finType}
                onChange={(e) => setFinType(e.target.value as FutureFinancialRecord['recordType'])}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                <option value="income">Pemasukan</option>
                <option value="expense">Pengeluaran</option>
                <option value="saving">Tabungan / Investasi</option>
                <option value="budget">Anggaran Bulanan</option>
                <option value="debt">Utang (Kewajiban)</option>
                <option value="receivable">Piutang (Tagihan)</option>
                <option value="wealth_target">Target Kekayaan</option>
              </select>
              <input
                value={finTitle}
                onChange={(e) => setFinTitle(e.target.value)}
                placeholder="Keterangan transaksi atau target"
                required
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={0}
                value={finAmount}
                onChange={(e) => setFinAmount(e.target.value)}
                placeholder="Nominal (IDR)"
                required
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs font-mono tabular-nums text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={finCategory}
                  onChange={(e) => setFinCategory(e.target.value)}
                  placeholder="Kategori (Gaji, Bisnis...)"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <input
                  type="date"
                  value={finDate}
                  onChange={(e) => setFinDate(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
              </div>
              {(finType === 'debt' || finType === 'receivable' || finType === 'wealth_target') && (
                <input
                  type="date"
                  value={finDue}
                  onChange={(e) => setFinDue(e.target.value)}
                  placeholder="Tanggal jatuh tempo / target"
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
              )}
              <textarea
                rows={2}
                value={finNotes}
                onChange={(e) => setFinNotes(e.target.value)}
                placeholder="Catatan tambahan..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                + Simpan Catatan Keuangan
              </button>
            </form>

            <div className="lg:col-span-8 space-y-4">
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-blue-400" />
                    Laporan Otomatis Arus Kas & Target Kekayaan
                  </p>
                  <p className="text-sm font-bold text-white mt-1 font-mono tabular-nums">
                    Arus Kas Bersih: {formatIdr(m?.netCashflowIdr || 0)} · Target Kekayaan:{' '}
                    {formatIdr(m?.wealthTargetIdr || 0)} ({m?.wealthProgressPct || 0}%)
                  </p>
                </div>
                <span className="text-xs text-slate-400 font-mono tabular-nums">
                  Anggaran Bulanan: {formatIdr(m?.monthlyBudgetIdr || 0)}
                </span>
              </div>

              {finances.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B1A33] p-8 text-center text-xs text-slate-400">
                  Belum ada catatan keuangan. Tambahkan pemasukan, pengeluaran, tabungan, anggaran, utang/piutang, atau target kekayaan Anda.
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-[11px] text-slate-400 bg-[#071224]">
                      <tr>
                        <th className="py-2.5 px-3">Tanggal</th>
                        <th className="py-2.5 px-3">Jenis & Kategori</th>
                        <th className="py-2.5 px-3">Keterangan</th>
                        <th className="py-2.5 px-3 text-right">Nominal</th>
                        <th className="py-2.5 px-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {finances.map((f) => (
                        <tr key={f.id} className="hover:bg-[#071224]/60">
                          <td className="py-2.5 px-3 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {f.recordDate}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-blue-300 uppercase text-[10px]">
                              {f.recordType}
                            </span>{' '}
                            <span className="text-slate-400">· {f.category}</span>
                          </td>
                          <td className="py-2.5 px-3 text-white">
                            {f.title}
                            {(f.recordType === 'debt' || f.recordType === 'receivable') && (
                              <button
                                onClick={() => toggleFinanceSettled(f)}
                                className={`ml-2 text-[10px] underline cursor-pointer ${
                                  f.isSettled ? 'text-emerald-400' : 'text-amber-300'
                                }`}
                              >
                                {f.isSettled ? 'Lunas' : 'Tandai Lunas'}
                              </button>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-white whitespace-nowrap">
                            {formatIdr(f.amountIdr)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => deleteFinance(f.id)}
                              className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
