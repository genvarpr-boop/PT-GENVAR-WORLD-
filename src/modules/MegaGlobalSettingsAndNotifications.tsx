import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Download,
  Eye,
  Palette,
  Save,
  Send,
  Shield,
  Sliders,
  Upload,
} from 'lucide-react';
import type {
  DbUser,
  MegaGlobalAppearanceItem,
  MegaNotificationItem,
} from '../types/ecosystem.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { MEGA_ROLE_LABELS, megaApiFetch } from '../components/mega/mega-types.ts';

const NOTIFICATION_CATEGORIES = [
  { id: 'all', label: 'Semua' },
  { id: 'message', label: 'Pesan' },
  { id: 'order', label: 'Pesanan' },
  { id: 'schedule', label: 'Jadwal' },
  { id: 'activity', label: 'Aktivitas' },
  { id: 'announcement', label: 'Pengumuman' },
  { id: 'module_update', label: 'Pembaruan Modul' },
  { id: 'security', label: 'Keamanan Akun' },
  { id: 'admin_audit', label: 'Aktivitas Admin' },
];

export const MegaNotificationsCenter: React.FC = () => {
  const { firebaseUser, isAdmin, isOwner } = useAuth();
  const [notifications, setNotifications] = useState<MegaNotificationItem[]>([]);
  const [filterCat, setFilterCat] = useState('all');
  const [broadcastCat, setBroadcastCat] = useState('announcement');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [notice, setNotice] = useState('');

  const loadNotifications = async () => {
    try {
      const data = await megaApiFetch<{ notifications: MegaNotificationItem[] }>(
        `/api/mega/notifications?category=${encodeURIComponent(filterCat)}`
      );
      setNotifications(data.notifications || []);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [filterCat, firebaseUser]);

  const markRead = async (id: number | 'all') => {
    if (!firebaseUser) return;
    try {
      await megaApiFetch(`/api/mega/notifications/${id}/read`, { method: 'PATCH' });
      loadNotifications();
    } catch {
      // Ignore
    }
  };

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMsg.trim()) return;
    try {
      await megaApiFetch('/api/mega/notifications/broadcast', {
        method: 'POST',
        body: JSON.stringify({
          category: broadcastCat,
          title: broadcastTitle.trim(),
          message: broadcastMsg.trim(),
        }),
      });
      setBroadcastTitle('');
      setBroadcastMsg('');
      setNotice('Pengumuman global terkirim ke seluruh ekosistem.');
      loadNotifications();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal mengirim pengumuman.');
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#071224] via-[#0B1A33] to-blue-950/50 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
            PUSAT NOTIFIKASI PT GENVAR WORLD
          </p>
          <h1 className="text-2xl font-extrabold font-display text-white flex items-center gap-2 mt-1">
            <Bell className="w-6 h-6 text-blue-400" />
            Notifikasi Terintegrasi (8 Kategori)
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Pesan, pesanan, jadwal, aktivitas, pengumuman, pembaruan modul, keamanan akun, dan aktivitas admin.
          </p>
        </div>
        {firebaseUser && (
          <button
            onClick={() => markRead('all')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" /> Tandai Semua Dibaca
          </button>
        )}
      </section>

      <div className="flex flex-wrap gap-1.5">
        {NOTIFICATION_CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setFilterCat(c.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              filterCat === c.id ? 'bg-blue-600 text-white' : 'border border-slate-800 bg-[#0B1A33] text-slate-300'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {(isAdmin || isOwner) && (
        <form onSubmit={sendBroadcast} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-blue-300">
            Kirim Pengumuman / Notifikasi Global (Admin)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={broadcastCat}
              onChange={(e) => setBroadcastCat(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            >
              {NOTIFICATION_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <input
              type="text"
              value={broadcastTitle}
              onChange={(e) => setBroadcastTitle(e.target.value)}
              placeholder="Judul Notifikasi Global"
              className="sm:col-span-2 rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={broadcastMsg}
              onChange={(e) => setBroadcastMsg(e.target.value)}
              placeholder="Isi pesan pengumuman..."
              className="flex-1 rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">
              <Send className="w-3.5 h-3.5" /> Kirim
            </button>
          </div>
          {notice && <p className="text-xs text-emerald-300">{notice}</p>}
        </form>
      )}

      <div className="space-y-2.5">
        {notifications.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 text-center text-xs text-slate-400">
            Belum ada notifikasi pada kategori ini.
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${
                n.isRead ? 'border-slate-800 bg-[#0B1A33]/70' : 'border-blue-500/60 bg-[#0B1A33]'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  <span>{n.category}</span>
                  {n.moduleSlug && <span className="text-blue-300">· {n.moduleSlug}</span>}
                </div>
                <h4 className="text-sm font-bold text-white">{n.title}</h4>
                <p className="text-xs text-slate-300">{n.message}</p>
                <p className="text-[10px] font-mono-tabular text-slate-500">
                  {new Date(n.createdAt).toLocaleString('id-ID')}
                </p>
              </div>
              {!n.isRead && firebaseUser && (
                <button
                  onClick={() => markRead(n.id)}
                  className="p-2 rounded-lg border border-slate-700 text-emerald-400 hover:bg-emerald-950/50 cursor-pointer shrink-0"
                  title="Tandai Dibaca"
                >
                  <Check className="w-4 h-4" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const MegaGlobalSettingsAndRbac: React.FC<{
  onAppearanceSaved?: (next: MegaGlobalAppearanceItem) => void;
  onPreviewAppearance?: (draft: MegaGlobalAppearanceItem | null) => void;
}> = ({ onAppearanceSaved, onPreviewAppearance }) => {
  const { isOwner, isAdmin } = useAuth();
  const [tab, setTab] = useState<'appearance' | 'rbac' | 'backup'>('appearance');

  const [appearance, setAppearance] = useState<MegaGlobalAppearanceItem | null>(null);
  const [previewActive, setPreviewActive] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  // RBAC Data
  const [rbacUsers, setRbacUsers] = useState<DbUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: number; userEmail: string; action: string; module: string; details: string; createdAt: string }>
  >([]);

  const loadData = async () => {
    try {
      const appRes = await megaApiFetch<{ appearance: MegaGlobalAppearanceItem }>('/api/mega/appearance');
      if (appRes.appearance) setAppearance(appRes.appearance);

      if (isOwner || isAdmin) {
        const rbacRes = await megaApiFetch<{
          users: DbUser[];
          auditLogs: typeof auditLogs;
        }>('/api/mega/rbac/overview');
        setRbacUsers(rbacRes.users || []);
        setAuditLogs(rbacRes.auditLogs || []);
      }
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    loadData();
  }, [isOwner, isAdmin]);

  const handleImagePick = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoUrl' | 'backgroundUrl' | 'heroBannerUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file || !appearance) return;
    if (file.size > 3 * 1024 * 1024) {
      setErrMsg('Ukuran gambar maksimal 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAppearance({ ...appearance, [field]: String(reader.result || '') });
    };
    reader.readAsDataURL(file);
  };

  const toggleLivePreview = () => {
    if (!appearance) return;
    if (previewActive) {
      setPreviewActive(false);
      onPreviewAppearance?.(null);
    } else {
      setPreviewActive(true);
      onPreviewAppearance?.(appearance);
    }
  };

  const saveAppearance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appearance) return;
    setErrMsg('');
    setSaveMsg('');
    try {
      const res = await megaApiFetch<{ appearance: MegaGlobalAppearanceItem }>('/api/mega/appearance', {
        method: 'PATCH',
        body: JSON.stringify(appearance),
      });
      setAppearance(res.appearance);
      setPreviewActive(false);
      onPreviewAppearance?.(null);
      onAppearanceSaved?.(res.appearance);
      setSaveMsg('Pengaturan tampilan global berhasil disimpan dan diterapkan!');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan tampilan.');
    }
  };

  const changeUserRole = async (userId: number, nextRole: string) => {
    try {
      await megaApiFetch(`/api/mega/rbac/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      setSaveMsg(`Role pengguna #${userId} diperbarui ke ${nextRole}.`);
      loadData();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal mengubah role.');
    }
  };

  const downloadBackup = async () => {
    try {
      const data = await megaApiFetch('/api/admin/backup');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pt-genvar-world-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal mengunduh cadangan.');
    }
  };

  if (!isOwner && !isAdmin) {
    return (
      <div className="rounded-2xl border border-amber-700 bg-amber-950/40 p-6 text-xs text-amber-100">
        Halaman Pengaturan Tampilan Global & Konsol RBAC 8-Role hanya dapat diakses oleh Super Admin / Pemilik PT GENVAR WORLD.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#071224] via-[#0B1A33] to-blue-950/50 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
            PUSAT KENDALI TAMPILAN, IDENTITAS & 8 ROLE RBAC
          </p>
          <h1 className="text-2xl font-extrabold font-display text-white flex items-center gap-2 mt-1">
            <Sliders className="w-6 h-6 text-blue-400" />
            Pengaturan Tampilan Global & Hak Akses
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setTab('appearance')}
            className={`rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              tab === 'appearance' ? 'bg-blue-600 text-white' : 'border border-slate-700 bg-[#071224] text-slate-300'
            }`}
          >
            <Palette className="w-3.5 h-3.5 inline mr-1.5" /> Tampilan Global
          </button>
          <button
            onClick={() => setTab('rbac')}
            className={`rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              tab === 'rbac' ? 'bg-emerald-600 text-white' : 'border border-slate-700 bg-[#071224] text-slate-300'
            }`}
          >
            <Shield className="w-3.5 h-3.5 inline mr-1.5" /> 9 Role RBAC & Audit
          </button>
          <button
            onClick={downloadBackup}
            className="rounded-xl border border-slate-700 bg-[#071224] px-4 py-2 text-xs font-bold text-blue-300 hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 inline mr-1.5" /> Ekspor Backup JSON
          </button>
        </div>
      </section>

      {errMsg && <div className="rounded-xl border border-rose-700 bg-rose-950/60 px-4 py-2.5 text-xs text-rose-200">{errMsg}</div>}
      {saveMsg && <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200">{saveMsg}</div>}

      {tab === 'appearance' && appearance && (
        <form onSubmit={saveAppearance} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs text-slate-300 space-y-1">
              <span>Nama Resmi Perusahaan</span>
              <input
                type="text"
                value={appearance.brandName}
                onChange={(e) => setAppearance({ ...appearance, brandName: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
              />
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>Slogan Resmi</span>
              <input
                type="text"
                value={appearance.slogan}
                onChange={(e) => setAppearance({ ...appearance, slogan: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
              />
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>Email Kontak Perusahaan</span>
              <input
                type="email"
                value={appearance.companyEmail}
                onChange={(e) => setAppearance({ ...appearance, companyEmail: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
              />
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>Alamat Kantor Pusat</span>
              <input
                type="text"
                value={appearance.companyAddress}
                onChange={(e) => setAppearance({ ...appearance, companyAddress: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="text-xs text-slate-300 space-y-1">
              <span>Tema Antarmuka</span>
              <select
                value={appearance.themeMode}
                onChange={(e) => setAppearance({ ...appearance, themeMode: e.target.value as typeof appearance.themeMode })}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
              >
                <option value="dark_navy">Dark Navy Eksekutif (#071224)</option>
                <option value="midnight_royal">Midnight Royal Blue</option>
                <option value="crystal_light">Crystal Executive Blue</option>
              </select>
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>Font Global Website</span>
              <select
                value={appearance.fontFamily}
                onChange={(e) => setAppearance({ ...appearance, fontFamily: e.target.value as typeof appearance.fontFamily })}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
              >
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="DM Sans">DM Sans</option>
                <option value="Playfair Display">Playfair Display</option>
                <option value="Space Grotesk">Space Grotesk</option>
              </select>
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>Layout Navigasi</span>
              <select
                value={appearance.layoutMode}
                onChange={(e) => setAppearance({ ...appearance, layoutMode: e.target.value as typeof appearance.layoutMode })}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
              >
                <option value="sidebar_classic">Sidebar Penuh Klasik</option>
                <option value="sidebar_compact">Sidebar Ringkas</option>
                <option value="topbar_wide">Layar Lebar Terfokus</option>
              </select>
            </label>
          </div>

          {/* Colors */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Royal Blue', key: 'royalBlueColor' as const },
              { label: 'Electric Blue', key: 'electricBlueColor' as const },
              { label: 'Emerald Green', key: 'emeraldGreenColor' as const },
              { label: 'Silver Accent', key: 'silverColor' as const },
            ].map((c) => (
              <label key={c.key} className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex items-center justify-between text-xs text-slate-200">
                <span>{c.label}</span>
                <input
                  type="color"
                  value={appearance[c.key]}
                  onChange={(e) => setAppearance({ ...appearance, [c.key]: e.target.value })}
                  className="w-8 h-8 rounded bg-transparent border border-slate-700 cursor-pointer"
                />
              </label>
            ))}
          </div>

          {/* Upload Logo, Background, Hero Banner from Phone/PC Gallery */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: 'Logo Perusahaan (Galeri HP/PC)', field: 'logoUrl' as const },
              { label: 'Background Global (Galeri HP/PC)', field: 'backgroundUrl' as const },
              { label: 'Banner Utama (Galeri HP/PC)', field: 'heroBannerUrl' as const },
            ].map((item) => (
              <div key={item.field} className="rounded-xl border border-slate-800 bg-[#071224] p-3 space-y-2">
                <p className="text-xs font-bold text-white">{item.label}</p>
                {appearance[item.field] && (
                  <img src={appearance[item.field]} alt={item.label} className="w-full h-24 object-cover rounded-lg border border-slate-700" />
                )}
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Pilih Foto
                  <input type="file" accept="image/*" onChange={(e) => handleImagePick(e, item.field)} className="hidden" />
                </label>
                <input
                  type="text"
                  value={appearance[item.field]}
                  onChange={(e) => setAppearance({ ...appearance, [item.field]: e.target.value })}
                  placeholder="atau tempel URL..."
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1 text-[11px] text-white"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={toggleLivePreview}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer ${
                previewActive ? 'bg-cyan-500 text-slate-950' : 'border border-cyan-600 text-cyan-300'
              }`}
            >
              <Eye className="w-4 h-4" />
              {previewActive ? 'Matikan Live Preview' : 'Live Preview Sebelum Simpan'}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Simpan Pengaturan Tampilan Permanen
            </button>
          </div>
        </form>
      )}

      {tab === 'rbac' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Manajemen 9 Role Pengguna PT GENVAR WORLD</h3>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {rbacUsers.map((u) => (
                <div key={u.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-white">{u.displayName} <span className="text-slate-400">({u.email})</span></p>
                    <p className="text-[11px] text-blue-300">Program: {u.creatorProgram} · Tier: {u.creatorTier}</p>
                  </div>
                  <select
                    value={u.role}
                    onChange={(e) => changeUserRole(u.id, e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs text-white"
                  >
                    {Object.entries(MEGA_ROLE_LABELS).map(([roleKey, roleLabel]) => (
                      <option key={roleKey} value={roleKey}>{roleLabel}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-white">Log Audit Aktivitas Sistem ({auditLogs.length})</h3>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {auditLogs.map((l) => (
                <div key={l.id} className="rounded-lg bg-[#071224] border border-slate-800 px-3 py-2 text-[11px] flex flex-wrap justify-between gap-2">
                  <span className="text-white font-semibold">{l.action} · {l.module}</span>
                  <span className="text-slate-400">{l.userEmail} — {l.details}</span>
                  <span className="font-mono-tabular text-slate-500">{new Date(l.createdAt).toLocaleString('id-ID')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
