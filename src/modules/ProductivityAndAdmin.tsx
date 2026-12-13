import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckSquare,
  Cloud,
  Download,
  FolderKanban,
  HelpCircle,
  Image as ImageIcon,
  LifeBuoy,
  Plus,
  Search,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import type { DbUser, NewsArticleItem, StudioProjectItem } from '../types/ecosystem.ts';

interface ProductivityAndAdminProps {
  initialView?: 'productivity' | 'admin';
}

const RBAC_ROLES = [
  'super_admin',
  'admin_gjtv',
  'news_editor',
  'studio_editor',
  'video_producer',
  'animation_creator',
  'content_creator',
  'finance_admin',
  'user',
];

const GJTV_TIERS = [
  'Standard Creator',
  'Official GJTV',
  'Verified Creator',
  'Professional Creator',
  'Affiliate Partner',
  'Official Partner',
];

export const ProductivityAndAdmin: React.FC<ProductivityAndAdminProps> = ({
  initialView = 'productivity',
}) => {
  const { firebaseUser, isOwner, isAdmin, authFetch } = useAuth();
  const [subTab, setSubTab] = useState<
    'media_card' | 'cloud' | 'tasks' | 'calendar' | 'support' | 'search' | 'admin'
  >(initialView === 'admin' ? 'admin' : 'media_card');

  useEffect(() => {
    if (initialView === 'admin') {
      setSubTab('admin');
    } else if (subTab === 'admin') {
      setSubTab('media_card');
    }
  }, [initialView]);

  // Shared projects & news for Search / Cloud / Tasks / Calendar
  const [projects, setProjects] = useState<StudioProjectItem[]>([]);
  const [news, setNews] = useState<NewsArticleItem[]>([]);

  const loadWorkspaceData = useCallback(async () => {
    try {
      const [pRes, nRes] = await Promise.all([
        authFetch('/api/projects'),
        fetch('/api/news?status=published'),
      ]);
      if (pRes.ok) {
        const d = await pRes.json();
        setProjects(d.projects || []);
      }
      if (nRes.ok) {
        const d = await nRes.json();
        setNews(d.articles || []);
      }
    } catch (err) {
      console.error('Workspace data load error:', err);
    }
  }, [authFetch]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  // 1. Thumbnail / Poster / Presentation Card Studio
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [preset, setPreset] = useState<'thumbnail' | 'poster' | 'slide'>('thumbnail');
  const [cardTitle, setCardTitle] = useState('GJTV SPECIAL BROADCAST');
  const [cardSubtitle, setCardSubtitle] = useState(
    'PT GENVAR WORLD · ONE WORLD. ONE VISION.'
  );
  const [bgPrimary, setBgPrimary] = useState('#0B1A33');
  const [accentColor, setAccentColor] = useState('#2563EB');
  const [photoSrc, setPhotoSrc] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const dims =
    preset === 'thumbnail'
      ? { w: 1280, h: 720 }
      : preset === 'poster'
      ? { w: 1080, h: 1350 }
      : { w: 1280, h: 720 };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, bgPrimary);
      grad.addColorStop(1, '#071224');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Accent geometric band
      ctx.fillStyle = accentColor;
      ctx.fillRect(0, canvas.height - 24, canvas.width, 24);
      ctx.fillStyle = '#10B981';
      ctx.fillRect(64, 64, 140, 8);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold ${preset === 'poster' ? 68 : 60}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(cardTitle.slice(0, 36), 64, canvas.height * 0.48);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 28px "DM Sans", sans-serif';
      ctx.fillText(cardSubtitle.slice(0, 60), 64, canvas.height * 0.57);

      ctx.fillStyle = '#38BDF8';
      ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('GJTV TELEVISIÓN HD', 64, canvas.height - 64);
    };

    if (photoSrc) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(7, 18, 36, 0.62)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = accentColor;
        ctx.fillRect(0, canvas.height - 24, canvas.width, 24);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `bold ${preset === 'poster' ? 68 : 60}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(cardTitle.slice(0, 36), 64, canvas.height * 0.48);
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '500 28px "DM Sans", sans-serif';
        ctx.fillText(cardSubtitle.slice(0, 60), 64, canvas.height * 0.57);
      };
      img.src = photoSrc;
    } else {
      render();
    }
  }, [preset, cardTitle, cardSubtitle, bgPrimary, accentColor, photoSrc]);

  const exportCardPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `gjtv-${preset}-${Date.now()}.png`;
    a.click();
  };

  const saveProjectItem = async (
    module: string,
    title: string,
    category: string,
    summary: string,
    dataJson: Record<string, unknown> = {}
  ) => {
    if (!firebaseUser) {
      setStatusMsg('Masuk dengan Google terlebih dahulu untuk menyimpan ke Cloud SQL.');
      return;
    }
    const res = await authFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        module,
        title,
        category,
        summary,
        dataJson,
        visibility: 'public',
      }),
    });
    if (res.ok) {
      setStatusMsg(`Tersimpan ke Cloud SQL: ${title}`);
      await loadWorkspaceData();
    }
  };

  const deleteProject = async (id: number) => {
    const res = await authFetch(`/api/projects/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }
  };

  // 2. Tasks & Calendar state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskStatus, setTaskStatus] = useState('Production');
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [supportSubject, setSupportSubject] = useState('');
  const [supportBody, setSupportBody] = useState('');

  // 3. Global Search
  const [query, setQuery] = useState('');
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { articles: news.slice(0, 5), projs: projects.slice(0, 5) };
    return {
      articles: news.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q) ||
          n.body.toLowerCase().includes(q)
      ),
      projs: projects.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.module.toLowerCase().includes(q) ||
          p.summary.toLowerCase().includes(q)
      ),
    };
  }, [query, news, projects]);

  // 4. Admin RBAC Console
  const [adminData, setAdminData] = useState<{
    users: DbUser[];
    logs: Array<{
      id: number;
      userEmail: string;
      action: string;
      module: string;
      details: string;
      createdAt: string;
    }>;
    counts: { users: number; projects: number; articles: number; transactions: number };
  } | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);

  const loadAdminOverview = useCallback(async () => {
    if (!firebaseUser || (!isOwner && !isAdmin)) return;
    try {
      const res = await authFetch('/api/admin/overview');
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Gagal memuat Admin Console.');
      }
      setAdminData(await res.json());
    } catch (err: unknown) {
      setAdminError(err instanceof Error ? err.message : 'Admin error');
    }
  }, [firebaseUser, isOwner, isAdmin, authFetch]);

  useEffect(() => {
    if (subTab === 'admin') {
      loadAdminOverview();
    }
  }, [subTab, loadAdminOverview]);

  const updateUserRbac = async (id: number, role: string, creatorTier: string) => {
    const res = await authFetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ role, creatorTier }),
    });
    if (res.ok) {
      await loadAdminOverview();
    }
  };

  const downloadFullBackup = async () => {
    const res = await authFetch('/api/admin/backup');
    if (!res.ok) return;
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pt-genvar-world-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title={
          subTab === 'admin'
            ? 'ADMIN CONSOLE & RBAC SECURITY'
            : 'WORKSPACE, MEDIA UTILITIES & PROJECT HUB'
        }
        subtitle="Thumbnail/Poster Maker, Cloud File Manager, Project Kanban, Kalender Produksi, Pencarian Global, Dukungan Tim, serta Manajemen RBAC 9 Peran."
        stepsId={[
          'Gunakan tab Pembuat Thumbnail & Poster untuk merancang aset promosi siaran HD lalu unduh PNG.',
          'Kelola jadwal produksi, tugas tim, dan seluruh file proyek tersimpan di Cloud File Manager.',
          'Admin & Owner dapat mengatur 9 hak akses RBAC dan mengunduh cadangan lengkap ekosistem JSON.',
        ]}
        stepsEn={[
          'Use the Thumbnail & Poster Studio tab to design broadcast assets and export crisp PNG files.',
          'Manage production tasks, schedules, and saved cloud projects from one unified workspace.',
          'Authorized Admins & Owners can assign 9 RBAC roles and export full ecosystem JSON backups.',
        ]}
      />

      {statusMsg && (
        <div className="rounded-xl border border-emerald-800 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'media_card', label: 'Thumbnail / Poster / Slide', icon: ImageIcon },
          { id: 'cloud', label: 'Cloud File Manager', icon: Cloud },
          { id: 'tasks', label: 'Project Manager', icon: FolderKanban },
          { id: 'calendar', label: 'Kalender Produksi', icon: CalendarIcon },
          { id: 'support', label: 'Tim & Customer Support', icon: LifeBuoy },
          { id: 'search', label: 'Global Search', icon: Search },
          ...(isOwner || isAdmin
            ? [{ id: 'admin', label: 'Admin & RBAC Console', icon: Shield }]
            : []),
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() =>
                setSubTab(
                  t.id as
                    | 'media_card'
                    | 'cloud'
                    | 'tasks'
                    | 'calendar'
                    | 'support'
                    | 'search'
                    | 'admin'
                )
              }
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                subTab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'media_card' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Desain Thumbnail, Poster & Presentasi
            </h3>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Format Kanvas</label>
              <select
                value={preset}
                onChange={(e) =>
                  setPreset(e.target.value as 'thumbnail' | 'poster' | 'slide')
                }
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
              >
                <option value="thumbnail">YouTube / Video Thumbnail (1280×720)</option>
                <option value="poster">Poster Promosi (1080×1350)</option>
                <option value="slide">Slide Presentasi 16:9 (1280×720)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Judul Utama</label>
              <input
                value={cardTitle}
                onChange={(e) => setCardTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Subjudul / Tagline</label>
              <input
                value={cardSubtitle}
                onChange={(e) => setCardSubtitle(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Warna Latar</label>
                <input
                  type="color"
                  value={bgPrimary}
                  onChange={(e) => setBgPrimary(e.target.value)}
                  className="w-full h-9 rounded-lg bg-transparent cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Warna Aksen</label>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-full h-9 rounded-lg bg-transparent cursor-pointer"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Latar Foto Opsional
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const r = new FileReader();
                  r.onload = () => typeof r.result === 'string' && setPhotoSrc(r.result);
                  r.readAsDataURL(file);
                }}
                className="text-xs text-slate-300"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={exportCardPng}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh PNG
              </button>
              <button
                onClick={() =>
                  saveProjectItem(
                    'media_utility',
                    cardTitle || 'GJTV Graphic Asset',
                    preset,
                    cardSubtitle
                  )
                }
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                Simpan Cloud
              </button>
            </div>
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={dims.w}
              height={dims.h}
              className="max-w-full max-h-[460px] rounded-xl border border-slate-700 object-contain"
            />
          </div>
        </div>
      )}

      {subTab === 'cloud' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">
              Cloud Storage & File Manager ({projects.length} Proyek Tersimpan)
            </h3>
          </div>
          {projects.length === 0 ? (
            <p className="text-sm text-slate-400">
              Belum ada proyek cloud. Proyek dari seluruh modul studio akan terindeks di sini.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-800 bg-[#071224] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <p className="text-[11px] font-semibold text-blue-400 uppercase">
                      {p.module} · {p.category}
                    </p>
                    <h4 className="text-sm font-bold text-white mt-0.5">{p.title}</h4>
                    {p.summary && (
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                        {p.summary}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{new Date(p.updatedAt).toLocaleDateString('id-ID')}</span>
                    <button
                      onClick={() => deleteProject(p.id)}
                      className="text-red-400 hover:text-red-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-emerald-400" />
              Tambah Tugas Produksi
            </h3>
            <input
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Nama tugas proyek..."
              className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
            />
            <select
              value={taskStatus}
              onChange={(e) => setTaskStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
            >
              <option value="Planning">Planning</option>
              <option value="Production">Production</option>
              <option value="Review">Review</option>
              <option value="Published">Published</option>
            </select>
            <button
              onClick={() => {
                if (!taskTitle.trim()) return;
                saveProjectItem('productivity_task', taskTitle.trim(), taskStatus, 'Tugas tim GJTV');
                setTaskTitle('');
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Simpan Tugas
            </button>
          </div>
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Daftar Tugas Aktif</h3>
            <div className="space-y-2">
              {projects
                .filter((p) => p.module === 'productivity_task')
                .map((task) => (
                  <div
                    key={task.id}
                    className="rounded-xl border border-slate-800 bg-[#071224] px-4 py-3 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">{task.title}</p>
                      <p className="text-[11px] text-emerald-400">Tahap: {task.category}</p>
                    </div>
                    <button
                      onClick={() => deleteProject(task.id)}
                      className="text-slate-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Jadwalkan Produksi / Siaran</h3>
            <input
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="Agenda syuting atau liputan..."
              className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
            />
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white font-mono-tabular"
            />
            <button
              onClick={() => {
                if (!eventTitle.trim()) return;
                saveProjectItem('calendar_event', eventTitle.trim(), eventDate, 'Agenda Produksi GJTV');
                setEventTitle('');
              }}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
            >
              Simpan Agenda
            </button>
          </div>
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
            <h3 className="text-sm font-bold text-white mb-2">Kalender Agenda Terjadwal</h3>
            {projects
              .filter((p) => p.module === 'calendar_event')
              .map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-slate-800 bg-[#071224] px-4 py-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-mono-tabular text-blue-400">{ev.category}</p>
                    <p className="text-sm font-semibold text-white">{ev.title}</p>
                  </div>
                  <button
                    onClick={() => deleteProject(ev.id)}
                    className="text-slate-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {subTab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <LifeBuoy className="w-5 h-5 text-blue-400" />
              Customer Support & Tiket Tim
            </h3>
            <input
              value={supportSubject}
              onChange={(e) => setSupportSubject(e.target.value)}
              placeholder="Subjek pertanyaan atau koordinasi tim..."
              className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
            />
            <textarea
              rows={4}
              value={supportBody}
              onChange={(e) => setSupportBody(e.target.value)}
              placeholder="Jelaskan kebutuhan teknis, redaksi, atau kemitraan..."
              className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
            />
            <button
              onClick={() => {
                if (!supportSubject.trim()) return;
                saveProjectItem('support_ticket', supportSubject.trim(), 'Support', supportBody);
                setSupportSubject('');
                setSupportBody('');
              }}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
            >
              Kirim Tiket Bantuan
            </button>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-emerald-400" />
              Pusat Panduan & Tutorial Cepat
            </h3>
            <ul className="space-y-2 text-xs text-slate-300 leading-relaxed list-disc list-inside">
              <li>Setiap modul memiliki tombol Petunjuk / Guide dwibahasa (Indonesia & English) di bagian atas layar.</li>
              <li>Simpan proyek studio ke Cloud SQL agar dapat dibuka kembali dari Cloud File Manager.</li>
              <li>Konten privat seperti GJTV Museum dan Genvar Private Business terlindung di balik autentikasi Owner/Admin.</li>
            </ul>
          </div>
        </div>
      )}

      {subTab === 'search' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari berita GJTV News atau proyek studio tersimpan..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-10 pr-4 py-2.5 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase text-blue-400">
                Berita GJTV News ({searchResults.articles.length})
              </h4>
              {searchResults.articles.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-800 bg-[#071224] p-3"
                >
                  <p className="text-[11px] text-emerald-400">{a.category}</p>
                  <p className="text-sm font-semibold text-white">{a.title}</p>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase text-emerald-400">
                Proyek Studio ({searchResults.projs.length})
              </h4>
              {searchResults.projs.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-800 bg-[#071224] p-3"
                >
                  <p className="text-[11px] text-blue-400">{p.module}</p>
                  <p className="text-sm font-semibold text-white">{p.title}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'admin' && (isOwner || isAdmin) && (
        <div className="space-y-6">
          {adminError && (
            <div className="rounded-xl border border-red-800 bg-red-950/60 px-4 py-3 text-xs text-red-200">
              {adminError}
            </div>
          )}

          {adminData && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
                  <p className="text-xs text-slate-400">Pengguna</p>
                  <p className="text-2xl font-bold font-mono-tabular text-white">
                    {adminData.counts.users}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
                  <p className="text-xs text-slate-400">Proyek Studio</p>
                  <p className="text-2xl font-bold font-mono-tabular text-blue-400">
                    {adminData.counts.projects}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
                  <p className="text-xs text-slate-400">Artikel Berita</p>
                  <p className="text-2xl font-bold font-mono-tabular text-emerald-400">
                    {adminData.counts.articles}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-400">Cadangan DB</p>
                    <p className="text-xs font-semibold text-white mt-1">Full JSON</p>
                  </div>
                  <button
                    onClick={downloadFullBackup}
                    className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    Unduh
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-400" />
                  <h3 className="text-base font-bold text-white">
                    Manajemen Pengguna & RBAC (9 Peran Resmi)
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2 pr-3">Nama & Email</th>
                        <th className="py-2 pr-3">Peran RBAC</th>
                        <th className="py-2">Lencana Verifikasi GJTV</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {adminData.users.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-white">{u.displayName}</p>
                            <p className="text-[11px] text-slate-400">{u.email}</p>
                          </td>
                          <td className="py-3 pr-3">
                            <select
                              value={u.role}
                              onChange={(e) =>
                                updateUserRbac(u.id, e.target.value, u.creatorTier)
                              }
                              className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
                            >
                              {RBAC_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3">
                            <select
                              value={u.creatorTier}
                              onChange={(e) =>
                                updateUserRbac(u.id, u.role, e.target.value)
                              }
                              className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-emerald-300"
                            >
                              {GJTV_TIERS.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-3">
                <h3 className="text-base font-bold text-white">
                  Log Aktivitas Audit Sistem ({adminData.logs.length})
                </h3>
                <div className="max-h-72 overflow-y-auto space-y-2">
                  {adminData.logs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-slate-800 bg-[#071224] px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                    >
                      <div>
                        <span className="font-semibold text-blue-400">{log.action}</span>{' '}
                        <span className="text-slate-300">· {log.module}</span> —{' '}
                        <span className="text-slate-400">{log.details}</span>
                      </div>
                      <span className="text-[11px] font-mono-tabular text-slate-500">
                        {log.userEmail}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
