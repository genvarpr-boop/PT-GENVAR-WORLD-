import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Gamepad2,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  GameCategoryItem,
  GamePlatformItem,
  GamingCatalogItem,
  GamingChatItem,
  GamingStreamItem,
  GamingUserItem,
} from '../../types/ecosystem.ts';

interface AdminOverviewData {
  kpis: {
    totalGames: number;
    publishedGames: number;
    totalUsers: number;
    onlinePlayers: number;
    liveStreams: number;
    totalMatches: number;
    activeRooms: number;
  };
  games: GamingCatalogItem[];
  categories: GameCategoryItem[];
  platforms: GamePlatformItem[];
  users: GamingUserItem[];
  streams: GamingStreamItem[];
  chats: GamingChatItem[];
  logs: Array<{
    id: number;
    actorEmail: string;
    action: string;
    module: string;
    details: string;
    createdAt: string;
  }>;
}

interface GamingAdminPanelProps {
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  isAdmin: boolean;
  categories: GameCategoryItem[];
  onRefreshBootstrap: () => Promise<void>;
}

const EMPTY_GAME_FORM = {
  title: '',
  gameIdCode: '',
  logoUrl: '/src/assets/images/ps_hub_game_icon_1795058099049.jpg',
  coverUrl: '/src/assets/images/ps_cyber_arena_cover_1795058097831.jpg',
  description: '',
  categorySlug: 'action',
  consoleGen: 'PS2',
  releaseYear: '2026',
  developer: 'PT GENVAR WORLD',
  platformList: 'Browser, Android, Windows',
  allowedFileFormats: '.bin,.cue,.iso,.chd',
  officialUrl: '',
  emulatorType: 'browser_canvas_60fps',
  defaultGameCode: '',
  playableEngineKey: 'cyber_arena_ps',
  compatibilityStatus: 'playable_browser',
  supportsMultiplayer: true,
  isPublished: true,
  isFeatured: false,
};

export const GamingAdminPanel: React.FC<GamingAdminPanelProps> = ({
  authFetch,
  isAdmin,
  categories,
  onRefreshBootstrap,
}) => {
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_GAME_FORM);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [subTab, setSubTab] = useState<'form' | 'catalog' | 'users' | 'platforms' | 'logs'>('form');

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await authFetch('/api/gaming/admin/overview');
      if (res.ok) {
        const data = (await res.json()) as AdminOverviewData;
        setOverview(data);
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch, isAdmin]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-amber-500/40 bg-[#070B16] p-8 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-amber-400 mx-auto" />
        <h3 className="text-lg font-bold font-display text-white">
          Area Khusus Administrator GENVAR GAMING
        </h3>
        <p className="text-xs text-slate-300 max-w-md mx-auto">
          Fitur + TAMBAH GAME, edit katalog, moderasi pengguna, dan statistik dashboard dilindungi oleh RBAC Administrator PT GENVAR WORLD.
        </p>
      </div>
    );
  }

  const handleSaveGame = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    const url = editingId ? `/api/gaming/admin/games/${editingId}` : '/api/gaming/admin/games';
    const method = editingId ? 'PUT' : 'POST';
    const res = await authFetch(url, {
      method,
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data.error || 'Gagal menyimpan game.');
      return;
    }
    setStatusMsg(
      editingId
        ? `Game "${data.game.title}" berhasil diperbarui.`
        : `Game baru "${data.game.title}" berhasil disimpan.`
    );
    setEditingId(null);
    setForm(EMPTY_GAME_FORM);
    await Promise.all([loadOverview(), onRefreshBootstrap()]);
  };

  const handleEditSelect = (g: GamingCatalogItem) => {
    setEditingId(g.id);
    setForm({
      title: g.title,
      gameIdCode: g.gameIdCode,
      logoUrl: g.logoUrl,
      coverUrl: g.coverUrl,
      description: g.description,
      categorySlug: g.categorySlug,
      consoleGen: g.consoleGen,
      releaseYear: g.releaseYear,
      developer: g.developer,
      platformList: g.platformList,
      allowedFileFormats: g.allowedFileFormats,
      officialUrl: g.officialUrl,
      emulatorType: g.emulatorType,
      defaultGameCode: g.defaultGameCode,
      playableEngineKey: g.playableEngineKey,
      compatibilityStatus: g.compatibilityStatus,
      supportsMultiplayer: g.supportsMultiplayer,
      isPublished: g.isPublished,
      isFeatured: g.isFeatured,
    });
    setSubTab('form');
  };

  const handleTogglePublish = async (g: GamingCatalogItem) => {
    const res = await authFetch(`/api/gaming/admin/games/${g.id}/publish`, {
      method: 'PATCH',
      body: JSON.stringify({ isPublished: !g.isPublished }),
    });
    if (res.ok) {
      setStatusMsg(
        `Status publikasi "${g.title}" diubah menjadi ${!g.isPublished ? 'Dipublikasikan' : 'Draft'}.`
      );
      await Promise.all([loadOverview(), onRefreshBootstrap()]);
    }
  };

  const handleDeleteGame = async (g: GamingCatalogItem) => {
    const res = await authFetch(`/api/gaming/admin/games/${g.id}`, { method: 'DELETE' });
    if (res.ok) {
      setStatusMsg(`Game "${g.title}" dihapus.`);
      await Promise.all([loadOverview(), onRefreshBootstrap()]);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const res = await authFetch('/api/gaming/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name: newCatName, description: newCatDesc }),
    });
    if (res.ok) {
      setNewCatName('');
      setNewCatDesc('');
      setStatusMsg('Kategori baru berhasil ditambahkan.');
      await Promise.all([loadOverview(), onRefreshBootstrap()]);
    }
  };

  const handleToggleBanUser = async (u: GamingUserItem) => {
    const res = await authFetch(`/api/gaming/admin/users/${u.userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isBanned: !u.isBanned }),
    });
    if (res.ok) {
      setStatusMsg(`Pemain ${u.gamerTag} ${!u.isBanned ? 'diblokir' : 'diaktifkan kembali'}.`);
      await loadOverview();
    }
  };

  const handleModerateChat = async (chatId: number) => {
    const res = await authFetch(`/api/gaming/admin/chat/${chatId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isDeleted: true }),
    });
    if (res.ok) {
      setStatusMsg('Pesan chat dihapus oleh moderator.');
      await loadOverview();
    }
  };

  const handleDownloadBackup = async () => {
    const res = await authFetch('/api/gaming/admin/backup');
    if (!res.ok) return;
    const json = await res.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `genvar-gaming-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* KPI Statistics Row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Total Game', val: overview?.kpis.totalGames ?? 0, icon: Gamepad2 },
          { label: 'Total Pemain', val: overview?.kpis.totalUsers ?? 0, icon: Users },
          { label: 'Pemain Online', val: overview?.kpis.onlinePlayers ?? 0, icon: Activity },
          { label: 'Live Stream Aktif', val: overview?.kpis.liveStreams ?? 0, icon: Eye },
          { label: 'Total Sesi / Match', val: overview?.kpis.totalMatches ?? 0, icon: Database },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-[#0070F3]/35 bg-[#070B16] p-4 flex items-center justify-between gap-2"
            >
              <div>
                <p className="text-[11px] text-slate-400 font-medium">{kpi.label}</p>
                <p className="text-xl font-extrabold font-mono-tabular text-white mt-0.5">
                  {kpi.val}
                </p>
              </div>
              <Icon className="w-5 h-5 text-[#00B4FF] shrink-0" />
            </div>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'form', label: editingId ? 'EDIT GAME' : '+ TAMBAH GAME' },
            { id: 'catalog', label: `Katalog (${overview?.games.length ?? 0})` },
            { id: 'users', label: `Pengguna & Chat (${overview?.users.length ?? 0})` },
            { id: 'platforms', label: 'Kategori & Emulator' },
            { id: 'logs', label: 'Log Aktivitas' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === tab.id
                  ? 'bg-[#0070F3] text-white'
                  : 'border border-slate-700 bg-[#070B16] text-slate-300 hover:border-[#0070F3]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070B16] px-3 py-2 text-xs text-slate-200 hover:border-[#0070F3] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/60 bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Backup JSON
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#0070F3]/60 bg-[#0B162C] px-4 py-2.5 text-xs text-cyan-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#00B4FF] shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* + TAMBAH GAME / EDIT GAME FORM */}
      {subTab === 'form' && (
        <form
          onSubmit={handleSaveGame}
          className="rounded-2xl border border-[#0070F3]/40 bg-[#070B16] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold font-display text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#00B4FF]" />
                {editingId ? `Edit Data Game (#${editingId})` : '+ TAMBAH GAME BARU KE KATALOG'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Lengkapi informasi resmi, emulator/engine kompatibel, dan status publikasi.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_GAME_FORM);
                }}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                Batal Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">Nama Game *</span>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Contoh: Neon Drift Circuit X"
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">Kategori Game</span>
              <select
                value={form.categorySlug}
                onChange={(e) => setForm({ ...form, categorySlug: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">Generasi Konsol / Platform Utama</span>
              <select
                value={form.consoleGen}
                onChange={(e) => setForm({ ...form, consoleGen: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              >
                {['PS1', 'PS2', 'PS3', 'PS4', 'PS5', 'PS6', 'Browser', 'PC', 'Android', 'Cloud'].map(
                  (g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">Game ID</span>
              <input
                value={form.gameIdCode}
                onChange={(e) => setForm({ ...form, gameIdCode: e.target.value })}
                placeholder="SLUS-20946 / GNV-001"
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white font-mono-tabular"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">Game Code / Cheat Awal</span>
              <input
                value={form.defaultGameCode}
                onChange={(e) => setForm({ ...form, defaultGameCode: e.target.value })}
                placeholder="NITRO-2026"
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white font-mono-tabular"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">Developer / Penerbit</span>
              <input
                value={form.developer}
                onChange={(e) => setForm({ ...form, developer: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">Tahun Rilis</span>
              <input
                value={form.releaseYear}
                onChange={(e) => setForm({ ...form, releaseYear: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">Platform Didukung</span>
              <input
                value={form.platformList}
                onChange={(e) => setForm({ ...form, platformList: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">Format File</span>
              <input
                value={form.allowedFileFormats}
                onChange={(e) => setForm({ ...form, allowedFileFormats: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">Status Kompatibilitas</span>
              <select
                value={form.compatibilityStatus}
                onChange={(e) => setForm({ ...form, compatibilityStatus: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              >
                <option value="playable_browser">Playable di Browser (60 FPS)</option>
                <option value="user_file_required">File Disk Pribadi (.bin/.iso/.chd)</option>
                <option value="remote_play_required">PS Remote Play Resmi Sony</option>
                <option value="external_emulator">Emulator Desktop Resmi (RPCS3)</option>
                <option value="official_store_available">Tautan Resmi Store / Penerbit</option>
                <option value="upcoming_not_available">Akan Datang (Belum Dirilis)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">Engine Browser (Jika Playable)</span>
              <select
                value={form.playableEngineKey}
                onChange={(e) => setForm({ ...form, playableEngineKey: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              >
                <option value="">Tidak Ada (File/Remote Play/Store)</option>
                <option value="neon_drift_ps">Neon Drift Racing</option>
                <option value="cyber_arena_ps">Cyber Sentinel Shooter</option>
                <option value="football_arena_ps">Super Striker Football</option>
                <option value="dojo_fighter_ps">Shadow Dojo Fighting</option>
                <option value="rpg_quest_ps">Crystal Grid RPG</option>
                <option value="retro_orbit_ps">Starfighter Orbit Arcade</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">URL Resmi / Panduan</span>
              <input
                value={form.officialUrl}
                onChange={(e) => setForm({ ...form, officialUrl: e.target.value })}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">URL Cover Banner</span>
              <input
                value={form.coverUrl}
                onChange={(e) => setForm({ ...form, coverUrl: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">URL Logo Game</span>
              <input
                value={form.logoUrl}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              />
            </label>

            <div className="flex items-center gap-4 pt-4">
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                />
                Publikasikan
              </label>
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.supportsMultiplayer}
                  onChange={(e) => setForm({ ...form, supportsMultiplayer: e.target.checked })}
                />
                Multiplayer
              </label>
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                />
                Unggulan
              </label>
            </div>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="text-slate-300 font-semibold">Deskripsi & Catatan Legal / Kompatibilitas</span>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Jelaskan gameplay, tombol kontrol, atau cara menjalankan dengan emulator resmi/Remote Play..."
              className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
            />
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="rounded-xl bg-[#0070F3] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0060D5] cursor-pointer"
            >
              {editingId ? 'UPDATE GAME' : 'SIMPAN GAME'}
            </button>
          </div>
        </form>
      )}

      {/* CATALOG CRUD TABLE */}
      {subTab === 'catalog' && overview && (
        <div className="rounded-2xl border border-slate-800 bg-[#070B16] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="p-3">Game</th>
                <th className="p-3">Konsol</th>
                <th className="p-3">Kategori</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Aksi Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {overview.games.map((g) => (
                <tr key={g.id} className="hover:bg-[#0B1221]">
                  <td className="p-3">
                    <p className="font-bold text-white">{g.title}</p>
                    <p className="text-[11px] font-mono-tabular text-slate-400">{g.gameIdCode}</p>
                  </td>
                  <td className="p-3 text-[#00B4FF] font-semibold">{g.consoleGen}</td>
                  <td className="p-3 text-slate-300">{g.categorySlug}</td>
                  <td className="p-3">
                    <span
                      className={`text-[11px] font-semibold ${
                        g.isPublished ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {g.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(g)}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:border-[#0070F3] cursor-pointer"
                      title={g.isPublished ? 'Sembunyikan' : 'Publikasikan Game'}
                    >
                      {g.isPublished ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      {g.isPublished ? 'Draft' : 'Publikasikan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditSelect(g)}
                      className="inline-flex items-center gap-1 rounded border border-[#0070F3]/60 px-2 py-1 text-[11px] text-[#00B4FF] hover:bg-[#0070F3]/20 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGame(g)}
                      className="inline-flex items-center gap-1 rounded border border-rose-700/60 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* USERS & CHAT MODERATION */}
      {subTab === 'users' && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#070B16] p-4 space-y-3">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#00B4FF]" />
              Manajemen Pengguna Gaming ({overview.users.length})
            </h4>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {overview.users.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#050811] p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-white">
                      {u.gamerTag} · <span className="text-[#00B4FF]">{u.rankPoints} PTS</span>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Role: {u.role} · Match: {u.matchesCount} · {u.isBanned ? 'DIBLOKIR' : 'Aktif'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleBanUser(u)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                      u.isBanned
                        ? 'bg-emerald-700 text-white'
                        : 'border border-rose-700/60 text-rose-300 hover:bg-rose-950/60'
                    }`}
                  >
                    <Ban className="w-3 h-3" />
                    {u.isBanned ? 'Aktifkan' : 'Blokir'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#070B16] p-4 space-y-3">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#00B4FF]" />
              Moderasi Live Chat ({overview.chats.length})
            </h4>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {overview.chats.map((c) => (
                <div
                  key={c.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-slate-800 bg-[#050811] p-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#00B4FF] truncate">
                      {c.senderTag} <span className="text-slate-500">({c.channelType}:{c.channelId})</span>
                    </p>
                    <p className="text-slate-200 mt-0.5 break-words">{c.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleModerateChat(c.id)}
                    className="rounded border border-rose-700/60 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/60 shrink-0 cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CATEGORIES & PLATFORMS */}
      {subTab === 'platforms' && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleAddCategory}
            className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#070B16] p-4 space-y-3 text-xs"
          >
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#00B4FF]" />
              Tambah Kategori Game Baru
            </h4>
            <input
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Nama kategori (mis. Strategy & Simulation)"
              className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
            />
            <input
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              placeholder="Deskripsi singkat"
              className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#0070F3] px-4 py-2 font-bold text-white hover:bg-[#0060D5] cursor-pointer"
            >
              Simpan Kategori
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#070B16] p-4 space-y-2 text-xs">
            <h4 className="text-sm font-bold text-white mb-2">
              Pengaturan Platform & Emulator ({overview.platforms.length})
            </h4>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {overview.platforms.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-800 bg-[#050811] p-3 space-y-1"
                >
                  <p className="font-bold text-white">
                    {p.code} — {p.name}{' '}
                    <span className="text-[#00B4FF]">({p.generationLabel})</span>
                  </p>
                  <p className="text-slate-300">{p.emulatorEngine}</p>
                  <p className="text-[11px] text-slate-400">{p.legalGuidance}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LOGS */}
      {subTab === 'logs' && overview && (
        <div className="rounded-2xl border border-slate-800 bg-[#070B16] p-4 space-y-2 max-h-96 overflow-y-auto text-xs">
          {overview.logs.map((l) => (
            <div
              key={l.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 pb-2"
            >
              <div>
                <span className="font-mono-tabular text-[#00B4FF] font-semibold">{l.action}</span>{' '}
                <span className="text-slate-300">· {l.details}</span>
              </div>
              <span className="text-[11px] text-slate-500">
                {l.actorEmail} · {new Date(l.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
