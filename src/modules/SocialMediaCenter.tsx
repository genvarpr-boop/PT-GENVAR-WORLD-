import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  Edit3,
  Trash2,
  Plus,
  Check,
  ShieldCheck,
  Save,
} from 'lucide-react';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { SocialLinkItem } from '../types/ecosystem.ts';

const DEFAULT_PLATFORMS = [
  { platform: 'WhatsApp', placeholder: 'https://wa.me/628xxxxxxxxxx', color: '#10B981' },
  { platform: 'TikTok', placeholder: 'https://www.tiktok.com/@gjtv_official', color: '#E2E8F0' },
  { platform: 'YouTube', placeholder: 'https://www.youtube.com/@gjtv_hd', color: '#EF4444' },
  { platform: 'Facebook', placeholder: 'https://www.facebook.com/gjtv.official', color: '#2563EB' },
  { platform: 'Instagram', placeholder: 'https://www.instagram.com/gjtv_official', color: '#EC4899' },
  { platform: 'Telegram', placeholder: 'https://t.me/gjtv_official', color: '#38BDF8' },
  { platform: 'X', placeholder: 'https://x.com/gjtv_official', color: '#CBD5E1' },
  { platform: 'Threads', placeholder: 'https://www.threads.net/@gjtv_official', color: '#F8FAFC' },
  { platform: 'Pinterest', placeholder: 'https://www.pinterest.com/gjtv_official', color: '#DC2626' },
  { platform: 'LinkedIn', placeholder: 'https://www.linkedin.com/company/pt-genvar-world', color: '#0284C7' },
];

const PlatformIcon: React.FC<{ platform: string }> = ({ platform }) => {
  const key = platform.toLowerCase();
  const abbr =
    key === 'whatsapp'
      ? 'WA'
      : key === 'tiktok'
      ? 'TT'
      : key === 'youtube'
      ? 'YT'
      : key === 'facebook'
      ? 'FB'
      : key === 'instagram'
      ? 'IG'
      : key === 'telegram'
      ? 'TG'
      : key === 'x'
      ? 'X'
      : key === 'threads'
      ? '@'
      : key === 'pinterest'
      ? 'PT'
      : key === 'linkedin'
      ? 'IN'
      : platform.slice(0, 2).toUpperCase();

  return (
    <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-xs font-extrabold font-display text-white shrink-0">
      {abbr}
    </div>
  );
};

export const SocialMediaCenter: React.FC = () => {
  const { firebaseUser, authFetch, signInWithGoogle } = useAuth();
  const [items, setItems] = useState<SocialLinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { username: string; profileUrl: string; oauthConnected: boolean }>>({});
  const [newPlatform, setNewPlatform] = useState('Custom Platform');
  const [newUsername, setNewUsername] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadLinks = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/social-links');
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLinks();
  }, []);

  const handleSavePlatform = async (
    platform: string,
    username: string,
    profileUrl: string,
    oauthConnected: boolean,
    existingId?: number
  ) => {
    if (!firebaseUser) {
      setFeedback('Silakan masuk dengan Google Sign-In untuk menyimpan perubahan akun resmi.');
      return;
    }
    if (!username.trim() || !profileUrl.trim()) {
      setFeedback('Username dan URL profil wajib diisi.');
      return;
    }
    try {
      const url = existingId ? `/api/social-links/${existingId}` : '/api/social-links';
      const method = existingId ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        body: JSON.stringify({ platform, username, profileUrl, oauthConnected }),
      });
      if (res.ok) {
        setFeedback(`Tautan ${platform} berhasil disimpan ke database.`);
        setEditingId(null);
        await loadLinks();
      } else {
        const err = await res.json();
        setFeedback(err.error || 'Gagal menyimpan tautan.');
      }
    } catch {
      setFeedback('Terjadi gangguan jaringan saat menyimpan.');
    }
  };

  const handleDelete = async (id: number) => {
    if (!firebaseUser) return;
    const res = await authFetch(`/api/social-links/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setFeedback('Tautan media sosial dihapus.');
      await loadLinks();
    }
  };

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSavePlatform(newPlatform, newUsername, newUrl, false);
    setNewUsername('');
    setNewUrl('');
    setShowAddForm(false);
  };

  const byPlatform = new Map<string, SocialLinkItem>();
  items.forEach((it) => byPlatform.set(it.platform.toLowerCase(), it));

  const customItems = items.filter(
    (it) =>
      !DEFAULT_PLATFORMS.some(
        (d) => d.platform.toLowerCase() === it.platform.toLowerCase()
      )
  );

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="OFFICIAL GJTV SOCIAL MEDIA"
        subtitle="Pusat tautan resmi PT GENVAR WORLD & GJTV TELEVISIÓN HD dengan integrasi OAuth berbasis persetujuan pemilik akun."
        stepsId={[
          'Isi username dan URL profil resmi untuk setiap platform media sosial.',
          'Klik Simpan untuk mencatat ke database PostgreSQL. Klik OPEN PROFILE untuk membuka akun resmi secara langsung.',
          'Aktifkan OAuth hanya atas persetujuan pemilik akun resmi (tidak ada login otomatis tanpa izin).',
          'Gunakan tombol + ADD SOCIAL MEDIA untuk menambahkan kanal baru di luar daftar utama.',
        ]}
        stepsEn={[
          'Enter the official username and profile URL for each social platform.',
          'Click Save to persist to PostgreSQL. Click OPEN PROFILE to navigate directly to the verified profile.',
          'Enable OAuth strictly with owner authorization (no automatic login without permission).',
          'Use + ADD SOCIAL MEDIA to register additional official channels.',
        ]}
        onCreateClick={() => setShowAddForm((v) => !v)}
        createLabel="ADD SOCIAL MEDIA"
      />

      {!firebaseUser && (
        <div className="rounded-xl border border-blue-800/60 bg-blue-950/40 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="text-xs text-blue-200">
            Masuk dengan akun Google resmi untuk menambah, menyunting, atau menghapus tautan media sosial GJTV.
          </p>
          <button
            onClick={signInWithGoogle}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            Sign In with Google
          </button>
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="underline ml-4 cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddCustom}
          className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-slate-400 mb-1">Nama Platform</label>
            <input
              value={newPlatform}
              onChange={(e) => setNewPlatform(e.target.value)}
              placeholder="Contoh: SnackVideo / Bilibili"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Username</label>
            <input
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="@gjtv_official"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">URL Profil Resmi</label>
            <input
              type="url"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              required
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Simpan Kanal Baru
          </button>
        </form>
      )}

      {loading ? (
        <div className="text-xs text-slate-400 py-8 text-center">
          Memuat direktori media sosial resmi GJTV...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DEFAULT_PLATFORMS.map((plat) => {
            const saved = byPlatform.get(plat.platform.toLowerCase());
            const draft = drafts[plat.platform] || {
              username: saved?.username || '',
              profileUrl: saved?.profileUrl || '',
              oauthConnected: saved?.oauthConnected || false,
            };
            const isEditing = !saved || editingId === saved.id;

            return (
              <div
                key={plat.platform}
                className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlatformIcon platform={plat.platform} />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white truncate">
                        {plat.platform}
                      </h3>
                      <p className="text-[11px] text-slate-400 truncate">
                        {saved ? saved.username : 'Belum ditautkan'}
                      </p>
                    </div>
                  </div>

                  {saved?.profileUrl && (
                    <a
                      href={saved.profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap shrink-0"
                    >
                      OPEN PROFILE
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        value={draft.username}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [plat.platform]: { ...draft, username: e.target.value },
                          }))
                        }
                        placeholder="Username (cth: @gjtv_hd)"
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      />
                      <input
                        type="url"
                        value={draft.profileUrl}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [plat.platform]: { ...draft, profileUrl: e.target.value },
                          }))
                        }
                        placeholder={plat.placeholder}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.oauthConnected}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [plat.platform]: {
                                ...draft,
                                oauthConnected: e.target.checked,
                              },
                            }))
                          }
                          className="rounded border-slate-600"
                        />
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        Otorisasi OAuth Pemilik Akun
                      </label>

                      <div className="flex items-center gap-2">
                        {saved && (
                          <button
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
                          >
                            Batal
                          </button>
                        )}
                        <button
                          onClick={() =>
                            handleSavePlatform(
                              plat.platform,
                              draft.username,
                              draft.profileUrl,
                              draft.oauthConnected,
                              saved?.id
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          Simpan
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                    <span className="text-slate-400 truncate max-w-[60%]">
                      {saved.oauthConnected ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Check className="w-3.5 h-3.5" /> OAuth Authorized
                        </span>
                      ) : (
                        'Tautan Langsung Resmi'
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setDrafts((prev) => ({
                            ...prev,
                            [plat.platform]: {
                              username: saved.username,
                              profileUrl: saved.profileUrl,
                              oauthConnected: saved.oauthConnected,
                            },
                          }));
                          setEditingId(saved.id);
                        }}
                        className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => handleDelete(saved.id)}
                        className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Hapus
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {customItems.map((saved) => (
            <div
              key={saved.id}
              className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <PlatformIcon platform={saved.platform} />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white truncate">
                      {saved.platform}
                    </h3>
                    <p className="text-[11px] text-slate-400 truncate">
                      {saved.username}
                    </p>
                  </div>
                </div>
                <a
                  href={saved.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  OPEN PROFILE <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="flex justify-end gap-3 pt-2 border-t border-slate-800 text-xs">
                <button
                  onClick={() => handleDelete(saved.id)}
                  className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
