import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Layers,
  Plus,
  Power,
  Shield,
  Trash2,
} from 'lucide-react';
import type { MegaModuleConfigItem, MegaRole, ModuleId } from '../types/ecosystem.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { MEGA_ROLE_LABELS, megaApiFetch, MegaModuleIcon } from '../components/mega/mega-types.ts';

const ALL_ROLES: MegaRole[] = [
  'super_admin',
  'admin_genvar_world',
  'admin_gjtv',
  'admin_modul',
  'moderator',
  'editor',
  'mitra',
  'user',
];

const AUTO_TEMPLATES: Array<{
  template: 'catalog' | 'gallery' | 'article_hub' | 'booking_desk' | 'community_board';
  label: string;
}> = [
  { template: 'catalog', label: 'Template Katalog Produk / Layanan' },
  { template: 'gallery', label: 'Template Galeri Foto & Video' },
  { template: 'article_hub', label: 'Template Pusat Edukasi & Artikel' },
  { template: 'booking_desk', label: 'Template Reservasi & Jadwal' },
  { template: 'community_board', label: 'Template Forum & Komunitas' },
];

export const MegaModuleManager: React.FC<{
  onModulesChanged?: () => void;
  onOpenModule?: (mod: ModuleId) => void;
}> = ({ onModulesChanged, onOpenModule }) => {
  const { isAdmin, isOwner, dbUser } = useAuth();
  const [modules, setModules] = useState<MegaModuleConfigItem[]>([]);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // New Module / Submodule Form
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [categoryGroup, setCategoryGroup] = useState('Modul Ekspansi');
  const [parentSlug, setParentSlug] = useState('');
  const [iconKey, setIconKey] = useState('sparkles');
  const [primaryColor, setPrimaryColor] = useState('#1D4ED8');
  const [accentColor, setAccentColor] = useState('#059669');
  const [templateChoice, setTemplateChoice] = useState<'catalog' | 'gallery' | 'article_hub' | 'booking_desk' | 'community_board'>('catalog');
  const [selectedRoles, setSelectedRoles] = useState<MegaRole[]>([...ALL_ROLES]);

  // Edit Existing Module
  const [editingMod, setEditingMod] = useState<MegaModuleConfigItem | null>(null);

  const loadModules = async () => {
    try {
      const data = await megaApiFetch<{ modules: MegaModuleConfigItem[] }>('/api/mega/modules');
      setModules(data.modules || []);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    loadModules();
  }, []);

  const canManage = isOwner || isAdmin || dbUser?.role === 'admin_modul';

  const createModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNotice('');
    if (!canManage) {
      setErrorMsg('Membutuhkan akun Super Admin atau Admin Modul.');
      return;
    }
    try {
      const extraPage = {
        slug: `page-${Date.now().toString(36)}`,
        title: `Halaman Utama (${AUTO_TEMPLATES.find((t) => t.template === templateChoice)?.label})`,
        template: templateChoice,
        summary: description || `Halaman otomatis untuk ${name}`,
      };
      await megaApiFetch('/api/mega/modules', {
        method: 'POST',
        body: JSON.stringify({
          name,
          tagline,
          description,
          categoryGroup,
          parentSlug,
          iconKey,
          primaryColor,
          accentColor,
          sortOrder: modules.length + 1,
          allowedRolesJson: selectedRoles,
          extraPagesJson: [extraPage],
        }),
      });
      setName('');
      setTagline('');
      setDescription('');
      setNotice('Modul baru berhasil dibuat dan langsung terintegrasi ke navigasi!');
      loadModules();
      onModulesChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah modul.');
    }
  };

  const toggleEnabled = async (m: MegaModuleConfigItem) => {
    try {
      await megaApiFetch(`/api/mega/modules/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled: !m.isEnabled }),
      });
      loadModules();
      onModulesChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status modul.');
    }
  };

  const saveEditedModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMod) return;
    try {
      await megaApiFetch(`/api/mega/modules/${editingMod.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editingMod),
      });
      setNotice(`Modul "${editingMod.name}" berhasil diperbarui.`);
      setEditingMod(null);
      loadModules();
      onModulesChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui modul.');
    }
  };

  const deleteCustomModule = async (m: MegaModuleConfigItem) => {
    if (m.isCorePermanent) return;
    try {
      await megaApiFetch(`/api/mega/modules/${m.id}`, { method: 'DELETE' });
      loadModules();
      onModulesChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus modul.');
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#071224] via-[#0B1A33] to-emerald-950/40 p-6 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
          GENVAR MODULE MANAGER — EKSPANSI TANPA BATAS
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white">
          Manajer Modul, Submodul, Template Halaman & Hak Akses 8 Role
        </h1>
        <p className="text-xs text-slate-300 max-w-3xl">
          Tambahkan modul atau submodul tanpa batas, edit ikon, warna, posisi urutan, halaman template otomatis, serta kontrol aktif/nonaktif dan izin per role. 20 modul inti terlindungi sebagai fitur permanen.
        </p>
      </section>

      {errorMsg && (
        <div className="rounded-xl border border-rose-700 bg-rose-950/60 px-4 py-2.5 text-xs text-rose-200">{errorMsg}</div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {notice}
        </div>
      )}

      {/* Create Unlimited Module / Submodule */}
      {canManage && (
        <form onSubmit={createModule} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-400" />
            Buat Modul Baru atau Submodul Tanpa Batas
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama Modul Baru (mis. GENVAR LOGISTICS)"
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Slogan / Tagline Modul"
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <select
              value={parentSlug}
              onChange={(e) => setParentSlug(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            >
              <option value="">-- Modul Induk Utama (Standalone) --</option>
              {modules.map((m) => (
                <option key={m.slug} value={m.slug}>
                  Submodul di bawah: {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={categoryGroup}
              onChange={(e) => setCategoryGroup(e.target.value)}
              placeholder="Kategori Grup"
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <select
              value={templateChoice}
              onChange={(e) => setTemplateChoice(e.target.value as typeof templateChoice)}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            >
              {AUTO_TEMPLATES.map((t) => (
                <option key={t.template} value={t.template}>{t.label}</option>
              ))}
            </select>
            <select
              value={iconKey}
              onChange={(e) => setIconKey(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            >
              {['sparkles', 'store', 'cpu', 'globe', 'graduation_cap', 'stethoscope', 'plane', 'utensils', 'briefcase', 'landmark', 'building_2', 'car', 'sprout', 'trophy', 'ticket', 'users', 'cloud', 'bot', 'shield_check', 'orbit'].map((k) => (
                <option key={k} value={k}>Ikon: {k}</option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="w-9 h-9 rounded border border-slate-700 bg-transparent" title="Warna Utama" />
              <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="w-9 h-9 rounded border border-slate-700 bg-transparent" title="Warna Aksen" />
            </div>
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="Deskripsi lengkap modul baru..."
            className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
          />

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-blue-300 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" /> Hak Akses Role yang Diizinkan:
            </p>
            <div className="flex flex-wrap gap-2">
              {ALL_ROLES.map((r) => {
                const checked = selectedRoles.includes(r);
                return (
                  <button
                    type="button"
                    key={r}
                    onClick={() =>
                      setSelectedRoles((prev) =>
                        checked ? prev.filter((x) => x !== r) : [...prev, r]
                      )
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                      checked ? 'bg-blue-600 text-white' : 'border border-slate-700 bg-[#071224] text-slate-400'
                    }`}
                  >
                    {MEGA_ROLE_LABELS[r]}
                  </button>
                );
              })}
            </div>
          </div>

          <button type="submit" className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer">
            Buat Modul & Generate Halaman Otomatis
          </button>
        </form>
      )}

      {/* Edit Modal */}
      {editingMod && (
        <form onSubmit={saveEditedModule} className="rounded-2xl border border-blue-500 bg-[#0B1A33] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Edit Modul: {editingMod.name}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={editingMod.name}
              onChange={(e) => setEditingMod({ ...editingMod, name: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={editingMod.tagline}
              onChange={(e) => setEditingMod({ ...editingMod, tagline: e.target.value })}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              value={editingMod.sortOrder}
              onChange={(e) => setEditingMod({ ...editingMod, sortOrder: Number(e.target.value) || 10 })}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white font-mono-tabular"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer">
              Simpan Perubahan
            </button>
            <button type="button" onClick={() => setEditingMod(null)} className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 cursor-pointer">
              Batal
            </button>
          </div>
        </form>
      )}

      {/* Module Registry List */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-400" />
          Seluruh Modul Terdaftar ({modules.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {modules.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-slate-800 bg-[#071224] p-4 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: m.primaryColor }}
                >
                  <MegaModuleIcon iconKey={m.iconKey} customIconUrl={m.customIconUrl} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onOpenModule?.(m.slug as ModuleId)}
                      className="text-xs font-bold text-white hover:text-blue-400 truncate cursor-pointer text-left"
                    >
                      {m.name}
                    </button>
                    {m.isCorePermanent && (
                      <span className="text-[10px] font-semibold text-emerald-400">Inti</span>
                    )}
                    {m.parentSlug && (
                      <span className="text-[10px] text-blue-300">Sub: {m.parentSlug}</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">{m.tagline}</p>
                  <p className="text-[10px] font-mono-tabular text-slate-500 mt-1">
                    Urutan #{m.sortOrder} · {m.categoryGroup}
                  </p>
                </div>
              </div>

              {canManage && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => setEditingMod(m)}
                    className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-blue-400 cursor-pointer"
                    title="Edit Modul"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => toggleEnabled(m)}
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      m.isEnabled
                        ? 'border-emerald-700 text-emerald-400 bg-emerald-950/40'
                        : 'border-slate-700 text-slate-500'
                    }`}
                    title={m.isEnabled ? 'Aktif (Klik untuk Nonaktifkan)' : 'Nonaktif (Klik untuk Aktifkan)'}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  {!m.isCorePermanent && (
                    <button
                      onClick={() => deleteCustomModule(m)}
                      className="p-1.5 rounded-lg border border-rose-800 text-rose-400 hover:bg-rose-950 cursor-pointer"
                      title="Hapus Modul Kustom"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
