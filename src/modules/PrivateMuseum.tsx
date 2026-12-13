import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Landmark,
  Lock,
  Plus,
  Trash2,
  Download,
  LogIn,
  ShieldAlert,
  Image as ImageIcon,
  Calendar,
  FolderOpen,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import type { MuseumArtifact } from '../types/ecosystem.ts';

const MUSEUM_CATEGORIES = [
  'Semua',
  'Photos',
  'Certificates',
  'Awards',
  'Documents',
  'Personal Notes',
  'History Timeline',
];

export const PrivateMuseum: React.FC = () => {
  const { firebaseUser, isOwner, isAdmin, signInWithGoogle, authFetch } = useAuth();
  const [items, setItems] = useState<MuseumArtifact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState('Semua');
  const [activeAlbum, setActiveAlbum] = useState('Semua Album');
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Photos');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [albumName, setAlbumName] = useState('Primary Archive');
  const [description, setDescription] = useState('');
  const [personalNote, setPersonalNote] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const canAccess = Boolean(firebaseUser && (isOwner || isAdmin));

  const loadMuseum = useCallback(async () => {
    if (!canAccess) return;
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/museum');
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Gagal memuat arsip museum privat.');
      }
      const data = await res.json();
      setItems(data.items || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat arsip.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, canAccess]);

  useEffect(() => {
    loadMuseum();
  }, [loadMuseum]);

  const albums = useMemo(() => {
    const set = new Set<string>(['Semua Album']);
    items.forEach((i) => {
      if (i.albumName) set.add(i.albumName);
    });
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const catOk = activeCategory === 'Semua' || item.category === activeCategory;
      const albOk = activeAlbum === 'Semua Album' || item.albumName === activeAlbum;
      return catOk && albOk;
    });
  }, [items, activeCategory, activeAlbum]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMediaUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await authFetch('/api/museum', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          year,
          albumName,
          description,
          personalNote,
          mediaUrl,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Gagal menyimpan koleksi museum.');
      }
      setTitle('');
      setDescription('');
      setPersonalNote('');
      setMediaUrl('');
      setShowForm(false);
      await loadMuseum();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await authFetch(`/api/museum/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setItems((prev) => prev.filter((i) => i.id !== id));
      }
    } catch (err) {
      console.error('Delete museum item failed:', err);
    }
  };

  const exportArchiveJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            archive: 'GJTV MUSEUM — PRIVATE COLLECTION',
            exportedAt: new Date().toISOString(),
            totalItems: items.length,
            items,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gjtv-museum-private-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="GJTV MUSEUM — Private Heritage & Curatorial Archive"
        subtitle="Galeri dan arsip sejarah privat milik PT GENVAR WORLD. Dilindungi autentikasi khusus Owner & Admin."
        stepsId={[
          'Masuk dengan akun Google resmi Owner atau Admin GJTV untuk membuka brankas arsip museum.',
          'Klik Tambah Koleksi (+) untuk menyimpan foto bersejarah, sertifikat, penghargaan, atau dokumen penting.',
          'Kelompokkan berdasarkan Album dan Kategori, lalu unduh cadangan JSON kapan saja.',
        ]}
        stepsEn={[
          'Sign in with an authorized Owner or GJTV Admin Google account to unlock the museum vault.',
          'Click Add Collection (+) to store archival photos, certificates, awards, or key milestones.',
          'Organize artifacts by Album and Category, and export a full JSON backup anytime.',
        ]}
        onCreateClick={canAccess ? () => setShowForm((v) => !v) : undefined}
        createLabel="Tambah Koleksi"
      />

      {!firebaseUser ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-5 relative min-h-[220px] bg-slate-900">
              <img
                src="/src/assets/images/gjtv_museum_gallery_1794926041426.jpg"
                alt="GJTV Private Museum Gallery"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071224] via-transparent to-transparent" />
            </div>
            <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
                <Lock className="w-4 h-4" />
                AKSES TERPROTEKSI · KOLEKSI PRIVAT
              </div>
              <h3 className="text-2xl font-editorial font-bold text-white">
                GJTV Museum — Private Collection
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Ruang kuratorial ini menyimpan artefak pribadi, piagam penghargaan, dokumen pendirian, serta memori perjalanan PT GENVAR WORLD. Konten tidak pernah dipublikasikan ke pengunjung umum.
              </p>
              <div>
                <button
                  onClick={signInWithGoogle}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  Masuk dengan Google Owner/Admin
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : !canAccess ? (
        <div className="rounded-2xl border border-amber-800/50 bg-[#0B1A33] p-8 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-amber-400 mx-auto" />
          <h3 className="text-lg font-editorial font-bold text-white">
            Akses Museum Dibatasi untuk Owner & Admin Resmi
          </h3>
          <p className="text-sm text-slate-300 max-w-lg mx-auto">
            Akun Anda ({firebaseUser.email}) saat ini tidak memiliki hak akses brankas privat GJTV Museum. Hubungi Super Admin PT GENVAR WORLD bila Anda memerlukan otorisasi kurator.
          </p>
        </div>
      ) : (
        <>
          {/* Curatorial Banner */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-4 relative min-h-[180px] bg-slate-900">
                <img
                  src="/src/assets/images/gjtv_museum_gallery_1794926041426.jpg"
                  alt="GJTV Private Museum Exhibition Hall"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs tracking-widest uppercase text-emerald-400 font-semibold">
                    PRIVATE ARCHIVE · OWNER VERIFIED
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-editorial font-bold text-white mt-1">
                    Ruang Kurasi & Sejarah PT GENVAR WORLD
                  </h3>
                  <p className="text-sm text-slate-300 mt-2">
                    Total tersimpan:{' '}
                    <span className="font-mono-tabular font-semibold text-white">
                      {items.length}
                    </span>{' '}
                    artefak privat di Cloud SQL PostgreSQL.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => setShowForm((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Artefak Museum
                  </button>
                  <button
                    onClick={exportArchiveJson}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    Ekspor Backup JSON
                  </button>
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-800 bg-red-950/60 px-4 py-3 text-xs text-red-200">
              {error}
            </div>
          )}

          {showForm && (
            <form
              onSubmit={handleCreate}
              className="rounded-2xl border border-blue-800/60 bg-[#0B1A33] p-6 space-y-4"
            >
              <h4 className="text-base font-editorial font-bold text-white">
                Catat Koleksi Baru ke Arsip Privat
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Judul Koleksi *</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Piagam Pendirian PT GENVAR WORLD"
                    className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                  >
                    {MUSEUM_CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Tahun</label>
                    <input
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Album</label>
                    <input
                      value={albumName}
                      onChange={(e) => setAlbumName(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Deskripsi Kuratorial</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Latar belakang sejarah, tempat, atau makna artefak..."
                    className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Catatan Pribadi Owner</label>
                  <textarea
                    rows={3}
                    value={personalNote}
                    onChange={(e) => setPersonalNote(e.target.value)}
                    placeholder="Refleksi atau catatan khusus internal..."
                    className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Unggah Foto / Scan Dokumen atau Masukkan URL
                  </label>
                  <input
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="https://... atau unggah file di sebelah"
                    className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer">
                    <ImageIcon className="w-4 h-4 text-blue-400" />
                    Pilih File Gambar
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan ke Museum'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {MUSEUM_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-slate-400" />
              <select
                value={activeAlbum}
                onChange={(e) => setActiveAlbum(e.target.value)}
                className="rounded-lg border border-slate-800 bg-[#0B1A33] px-3 py-1.5 text-xs text-slate-200"
              >
                {albums.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Museum Grid */}
          {loading ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-8 text-center text-sm text-slate-400">
              Memuat koleksi museum privat...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-10 text-center space-y-2">
              <Landmark className="w-10 h-10 text-slate-500 mx-auto" />
              <p className="text-sm font-medium text-white">
                Belum ada koleksi pada filter ini.
              </p>
              <p className="text-xs text-slate-400">
                Gunakan tombol “Tambah Koleksi” untuk mendokumentasikan artefak sejarah privat pertama Anda.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredItems.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden flex flex-col"
                >
                  {item.mediaUrl ? (
                    <div className="h-48 bg-slate-950 overflow-hidden">
                      <img
                        src={item.mediaUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="h-32 bg-gradient-to-br from-slate-900 to-[#071224] flex items-center justify-center border-b border-slate-800">
                      <Landmark className="w-8 h-8 text-slate-600" />
                    </div>
                  )}

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                        <span>
                          {item.category} · {item.albumName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-emerald-400">
                          <Calendar className="w-3 h-3" />
                          {item.year}
                        </span>
                      </div>
                      <h4 className="text-base font-editorial font-bold text-white">
                        {item.title}
                      </h4>
                      {item.description && (
                        <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                      {item.personalNote && (
                        <p className="text-xs text-blue-300/90 mt-2 pt-2 border-t border-slate-800/80 italic">
                          Catatan: {item.personalNote}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end pt-2">
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
