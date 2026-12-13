import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, Globe, Layers, Plus, Shield, Sliders } from 'lucide-react';
import type {
  WeddingBookingItem,
  WeddingPaymentItem,
  WeddingSettingsItem,
  WeddingTemplateItem,
  WeddingVendorItem,
} from '../../types/ecosystem.ts';
import { useAuth } from '../../context/AuthContext.tsx';

interface AdminCenterProps {
  settings: WeddingSettingsItem | null;
  templates: WeddingTemplateItem[];
  onRefresh: () => Promise<void>;
}

export const WeddingAdminCenter: React.FC<AdminCenterProps> = ({
  settings,
  templates,
  onRefresh,
}) => {
  const { authFetch } = useAuth();
  const [brandName, setBrandName] = useState(settings?.brandName || 'GENVAR WEDDING');
  const [slogan, setSlogan] = useState(settings?.slogan || 'YOUR LOVE, YOUR STORY, YOUR FOREVER.');
  const [logoUrl, setLogoUrl] = useState(settings?.logoUrl || '');
  const [motionEnabled, setMotionEnabled] = useState(settings?.motionEnabled ?? true);
  const [petalsEnabled, setPetalsEnabled] = useState(settings?.floatingPetalsEnabled ?? true);

  // Add unlimited template
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState('Custom Adat');
  const [tplOrigin, setTplOrigin] = useState('Nusantara');
  const [tplImage, setTplImage] = useState('/assets/aistudio/Screenshot_20261125-093033_6e0cc925.png');
  const [tplPrimary, setTplPrimary] = useState('#1D4ED8');
  const [tplGold, setTplGold] = useState('#D4AF37');

  // Add Custom Language
  const [langCode, setLangCode] = useState('');
  const [langLabel, setLangLabel] = useState('');

  // Overview data
  const [overview, setOverview] = useState<{
    bookings: WeddingBookingItem[];
    payments: WeddingPaymentItem[];
    vendors: WeddingVendorItem[];
  }>({ bookings: [], payments: [], vendors: [] });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadOverview = async () => {
    const res = await authFetch('/api/wedding/admin/overview');
    if (res.ok) {
      const d = await res.json();
      setOverview({ bookings: d.bookings || [], payments: d.payments || [], vendors: d.vendors || [] });
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/wedding/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        brandName,
        slogan,
        logoUrl,
        motionEnabled,
        floatingPetalsEnabled: petalsEnabled,
      }),
    });
    if (res.ok) {
      setStatusMsg('Pengaturan global GENVAR WEDDING disimpan.');
      await onRefresh();
    }
  };

  const addTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) return;
    const res = await authFetch('/api/wedding/admin/templates', {
      method: 'POST',
      body: JSON.stringify({
        name: tplName.trim(),
        category: tplCategory,
        cultureOrigin: tplOrigin,
        previewImageUrl: tplImage,
        paletteJson: {
          primary: tplPrimary,
          secondary: '#FFFFFF',
          gold: tplGold,
          bg: '#FAF8F5',
          surface: '#FFFFFF',
          text: '#0F172A',
          accent: '#059669',
        },
      }),
    });
    if (res.ok) {
      setTplName('');
      setStatusMsg('Template undangan baru ditambahkan ke galeri!');
      await onRefresh();
    }
  };

  const addCustomLanguage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!langCode.trim() || !langLabel.trim()) return;
    const existing = settings?.customLanguagesJson || [];
    const next = [
      ...existing,
      {
        code: langCode.trim().toLowerCase(),
        name: langLabel.trim(),
        strings: { openInvitation: 'Open Invitation', rsvpNow: 'RSVP' },
      },
    ];
    const res = await authFetch('/api/wedding/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({ customLanguagesJson: next }),
    });
    if (res.ok) {
      setLangCode('');
      setLangLabel('');
      setStatusMsg(`Bahasa ${langLabel} berhasil ditambahkan!`);
      await onRefresh();
    }
  };

  const verifyPayment = async (id: number) => {
    const res = await authFetch(`/api/wedding/admin/payments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ paymentStatus: 'paid_verified' }),
    });
    if (res.ok) await loadOverview();
  };

  const exportBackup = async () => {
    const res = await authFetch('/api/wedding/admin/backup');
    if (!res.ok) return;
    const blob = new Blob([JSON.stringify(await res.json(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `genvar-wedding-backup-${Date.now()}.json`;
    a.click();
  };

  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" /> Administrator Control Center — GENVAR WEDDING
          </h3>
          <p className="text-slate-300">Kelola logo, tema tak terbatas, bahasa internasional, booking, verifikasi amplop/transaksi & backup data.</p>
        </div>
        <button onClick={exportBackup} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 font-extrabold text-slate-950 cursor-pointer">
          <Download className="w-4 h-4" /> Export Backup JSON
        </button>
      </div>

      {statusMsg && <p className="text-emerald-300 font-bold">{statusMsg}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={saveSettings} className="lg:col-span-6 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3">
          <h4 className="text-sm font-extrabold text-white flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-blue-400" /> Identitas & Animasi Modul
          </h4>
          <input value={brandName} onChange={(e) => setBrandName(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
          <input value={slogan} onChange={(e) => setSlogan(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
          <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="URL Logo Kustom (Opsional)" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
          <div className="flex gap-4 pt-1">
            <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
              <input type="checkbox" checked={motionEnabled} onChange={(e) => setMotionEnabled(e.target.checked)} />
              Animasi Slide Aktif
            </label>
            <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
              <input type="checkbox" checked={petalsEnabled} onChange={(e) => setPetalsEnabled(e.target.checked)} />
              Partikel Kelopak & Cahaya Hidup
            </label>
          </div>
          <button type="submit" className="w-full rounded-xl bg-blue-600 py-2.5 font-bold text-white cursor-pointer">
            Simpan Pengaturan Modul
          </button>
        </form>

        <form onSubmit={addTemplate} className="lg:col-span-6 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3">
          <h4 className="text-sm font-extrabold text-white flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-amber-400" /> Tambah Template Undangan Tanpa Batas (Saat ini: {templates.length})
          </h4>
          <input value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="Nama Template Baru (misal: Minang Songket Gold)" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
          <div className="grid grid-cols-2 gap-2">
            <input value={tplCategory} onChange={(e) => setTplCategory(e.target.value)} placeholder="Kategori" className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
            <input value={tplOrigin} onChange={(e) => setTplOrigin(e.target.value)} placeholder="Asal Budaya / Negara" className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input value={tplImage} onChange={(e) => setTplImage(e.target.value)} placeholder="URL Gambar Preview" className="col-span-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
            <input type="color" value={tplPrimary} onChange={(e) => setTplPrimary(e.target.value)} className="w-full h-9 rounded bg-transparent" />
            <input type="color" value={tplGold} onChange={(e) => setTplGold(e.target.value)} className="w-full h-9 rounded bg-transparent" />
          </div>
          <button type="submit" className="w-full rounded-xl bg-emerald-600 py-2.5 font-bold text-white cursor-pointer">
            <Plus className="w-4 h-4 inline mr-1" /> Tambah Template ke Katalog
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={addCustomLanguage} className="lg:col-span-4 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3">
          <h4 className="text-sm font-extrabold text-white flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-sky-400" /> Tambah Bahasa Internasional
          </h4>
          <input value={langCode} onChange={(e) => setLangCode(e.target.value)} placeholder="Kode Bahasa (misal: ms, th, pt)" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
          <input value={langLabel} onChange={(e) => setLangLabel(e.target.value)} placeholder="Nama Bahasa (misal: Bahasa Melayu)" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
          <button type="submit" className="w-full rounded-xl bg-slate-800 border border-slate-600 py-2 font-bold text-white cursor-pointer">
            Tambahkan Bahasa
          </button>
        </form>

        <div className="lg:col-span-8 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3">
          <h4 className="text-sm font-extrabold text-white">Transaksi, Amplop Digital & Booking Masuk ({overview.payments.length})</h4>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {overview.payments.map((p) => (
              <div key={p.id} className="rounded-xl bg-[#071224] border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-white">{p.senderOrPayerName} ({p.paymentKind})</p>
                  <p className="text-slate-400 font-mono">{p.referenceCode} · Rp {p.amountIdr.toLocaleString('id-ID')}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-amber-300 font-bold">{p.paymentStatus}</span>
                  {p.paymentStatus !== 'paid_verified' && (
                    <button onClick={() => verifyPayment(p.id)} className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white cursor-pointer">
                      <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" /> Verifikasi
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
