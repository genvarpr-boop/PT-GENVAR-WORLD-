import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Calculator,
  Calendar,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Lock,
  Plus,
  Printer,
  Search,
  Send,
  Settings,
  Shield,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type {
  MegaActivityLogItem,
  MegaModuleConfigItem,
  MegaModuleRecordItem,
  MegaNotificationItem,
  ModuleId,
} from '../types/ecosystem.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { MegaModuleDomainTools } from '../components/mega/MegaModuleDomainTools.tsx';
import { MEGA_ROLE_LABELS, formatIdr, megaApiFetch, MegaModuleIcon } from '../components/mega/mega-types.ts';
import { Super2DChart, Super3DBarChart, type ChartDatum } from '../components/mega/SuperEcosystem3DCharts.tsx';

interface GenvarMegaModulePageProps {
  moduleSlug: string;
  onBackHome: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
}

type ModuleTab =
  | 'workspace'
  | 'catalog'
  | 'gallery'
  | 'stats'
  | 'calendar_calc'
  | 'history'
  | 'help'
  | 'pages'
  | 'settings';

export const GenvarMegaModulePage: React.FC<GenvarMegaModulePageProps> = ({
  moduleSlug,
  onBackHome,
  onNavigateEcosystem,
}) => {
  const { firebaseUser, dbUser, isAdmin, isOwner } = useAuth();
  const [moduleConfig, setModuleConfig] = useState<MegaModuleConfigItem | null>(null);
  const [records, setRecords] = useState<MegaModuleRecordItem[]>([]);
  const [activityLogs, setActivityLogs] = useState<MegaActivityLogItem[]>([]);
  const [moduleNotifs, setModuleNotifs] = useState<MegaNotificationItem[]>([]);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<ModuleTab>('workspace');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubcat, setSelectedSubcat] = useState('Semua');

  // Add / Edit Modal (Image + Video + Document Upload)
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formKind, setFormKind] = useState<'catalog' | 'gallery_photo' | 'gallery_video' | 'document'>('catalog');
  const [formTitle, setFormTitle] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formCategory, setFormCategory] = useState('Umum');
  const [formAmount, setFormAmount] = useState('0');
  const [formLocation, setFormLocation] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formMediaUrl, setFormMediaUrl] = useState('');
  const [formVideoUrl, setFormVideoUrl] = useState('');
  const [formDocUrl, setFormDocUrl] = useState('');
  const [formDocName, setFormDocName] = useState('');
  const [saveError, setSaveError] = useState('');

  // Delete Confirmation Modal
  const [confirmDeleteRec, setConfirmDeleteRec] = useState<MegaModuleRecordItem | null>(null);

  // Print / PDF Export Modal
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Integrated Module Calendar & Quick Calculator
  const [calDate, setCalDate] = useState(new Date().toISOString().slice(0, 10));
  const [calTitle, setCalTitle] = useState('');
  const [calcNumA, setCalcNumA] = useState(10);
  const [calcNumB, setCalcNumB] = useState(50000);
  const [calcNotice, setCalcNotice] = useState('');

  // Help / Support Ticket Form
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketNotice, setTicketNotice] = useState('');

  // Module Settings & 9-Role Permissions (Admin)
  const [editTagline, setEditTagline] = useState('');
  const [editPrimaryColor, setEditPrimaryColor] = useState('#1D4ED8');
  const [editAccentColor, setEditAccentColor] = useState('#059669');
  const [editAllowedRoles, setEditAllowedRoles] = useState<string[]>([]);
  const [settingsMsg, setSettingsMsg] = useState('');

  const loadModuleData = async () => {
    setLoading(true);
    try {
      const [boot, recRes, actRes] = await Promise.all([
        megaApiFetch<{
          modules: MegaModuleConfigItem[];
          aiConfigured: boolean;
        }>('/api/mega/bootstrap'),
        megaApiFetch<{ records: MegaModuleRecordItem[] }>(
          `/api/mega/records?moduleSlug=${encodeURIComponent(moduleSlug)}&q=${encodeURIComponent(searchQuery)}`
        ),
        megaApiFetch<{
          activityLogs: MegaActivityLogItem[];
          notifications: MegaNotificationItem[];
        }>(`/api/mega/module-activity?moduleSlug=${encodeURIComponent(moduleSlug)}`).catch(() => ({
          activityLogs: [],
          notifications: [],
        })),
      ]);
      const found = (boot.modules || []).find((m) => m.slug === moduleSlug) || null;
      setModuleConfig(found);
      if (found) {
        setEditTagline(found.tagline);
        setEditPrimaryColor(found.primaryColor);
        setEditAccentColor(found.accentColor);
        setEditAllowedRoles(
          Array.isArray(found.allowedRolesJson) && found.allowedRolesJson.length > 0
            ? found.allowedRolesJson
            : Object.keys(MEGA_ROLE_LABELS)
        );
      }
      setAiConfigured(Boolean(boot.aiConfigured));
      setRecords(recRes.records || []);
      setActivityLogs(actRes.activityLogs || []);
      setModuleNotifs(actRes.notifications || []);
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setActiveTab('workspace');
    setSelectedSubcat('Semua');
    setSearchQuery('');
    loadModuleData();
  }, [moduleSlug]);

  const openAddModal = (kind: typeof formKind = 'catalog') => {
    setEditingId(null);
    setFormKind(kind);
    setFormTitle('');
    setFormSubtitle('');
    setFormCategory(moduleConfig?.subcategoriesJson?.[0] || 'Umum');
    setFormAmount('0');
    setFormLocation('');
    setFormDesc('');
    setFormMediaUrl('');
    setFormVideoUrl('');
    setFormDocUrl('');
    setFormDocName('');
    setSaveError('');
    setShowModal(true);
  };

  const openEditModal = (rec: MegaModuleRecordItem) => {
    setEditingId(rec.id);
    setFormKind((rec.recordKind as typeof formKind) || 'catalog');
    setFormTitle(rec.title);
    setFormSubtitle(rec.subtitle);
    setFormCategory(rec.category);
    setFormAmount(String(rec.amountValue || 0));
    setFormLocation(rec.locationLabel);
    setFormDesc(rec.description);
    setFormMediaUrl(rec.mediaUrl);
    setFormVideoUrl(rec.videoUrl);
    setFormDocUrl(String(rec.metadataJson?.documentUrl || ''));
    setFormDocName(String(rec.metadataJson?.documentName || ''));
    setSaveError('');
    setShowModal(true);
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'photo' | 'video' | 'document'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setSaveError('Ukuran berkas unggahan maksimal 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      if (target === 'photo') setFormMediaUrl(result);
      else if (target === 'video') setFormVideoUrl(result);
      else {
        setFormDocUrl(result);
        setFormDocName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const submitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    if (!firebaseUser) {
      setSaveError('Masuk terlebih dahulu untuk menyimpan data.');
      return;
    }
    try {
      const payload = {
        moduleSlug,
        recordKind: formKind,
        category: formCategory,
        subcategory: formCategory,
        title: formTitle,
        subtitle: formSubtitle,
        description: formDesc,
        amountValue: Number(formAmount) || 0,
        locationLabel: formLocation,
        mediaUrl: formMediaUrl,
        videoUrl: formVideoUrl,
        metadataJson: formDocUrl
          ? { documentUrl: formDocUrl, documentName: formDocName || 'Dokumen-Modul' }
          : {},
      };
      if (editingId) {
        await megaApiFetch(`/api/mega/records/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await megaApiFetch('/api/mega/records', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setShowModal(false);
      loadModuleData();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan data.');
    }
  };

  const confirmDeleteRecord = async () => {
    if (!confirmDeleteRec) return;
    try {
      await megaApiFetch(`/api/mega/records/${confirmDeleteRec.id}`, { method: 'DELETE' });
      setConfirmDeleteRec(null);
      loadModuleData();
    } catch {
      setConfirmDeleteRec(null);
    }
  };

  const exportExcelCsv = () => {
    const headers = ['ID', 'Kategori', 'Jenis', 'Judul', 'Subjudul', 'Lokasi', 'Nilai (IDR)', 'Pemilik', 'Tanggal'];
    const escapeCsv = (val: unknown) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };
    const rows = filteredRecords.map((r) => [
      r.id,
      r.category,
      r.recordKind,
      r.title,
      r.subtitle,
      r.locationLabel,
      r.amountValue,
      r.ownerName,
      new Date(r.createdAt).toLocaleString('id-ID'),
    ]);
    const csvContent =
      '\uFEFF' +
      [headers.map(escapeCsv).join(','), ...rows.map((row) => row.map(escapeCsv).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PT-GENVAR-WORLD-${moduleSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveModuleSettings = async () => {
    if (!moduleConfig) return;
    try {
      await megaApiFetch(`/api/mega/modules/${moduleConfig.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          tagline: editTagline,
          primaryColor: editPrimaryColor,
          accentColor: editAccentColor,
          allowedRolesJson: editAllowedRoles,
        }),
      });
      setSettingsMsg('Pengaturan modul & izin 9 role berhasil disimpan ke database.');
      loadModuleData();
    } catch (err) {
      setSettingsMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan modul.');
    }
  };

  const toggleRolePermission = (roleKey: string) => {
    setEditAllowedRoles((prev) =>
      prev.includes(roleKey) ? prev.filter((r) => r !== roleKey) : [...prev, roleKey]
    );
  };

  const saveModuleCalendarEvent = async () => {
    if (!firebaseUser || !calTitle.trim()) return;
    try {
      await megaApiFetch('/api/mega/records', {
        method: 'POST',
        body: JSON.stringify({
          moduleSlug,
          recordKind: 'calendar_event',
          category: 'Kalender Modul',
          title: calTitle.trim(),
          subtitle: calDate,
          isPrivate: true,
        }),
      });
      setCalTitle('');
      setCalcNotice('Agenda kalender modul tersimpan.');
      loadModuleData();
    } catch (err) {
      setCalcNotice(err instanceof Error ? err.message : 'Gagal menyimpan agenda.');
    }
  };

  const saveQuickCalc = async () => {
    if (!firebaseUser) {
      setCalcNotice('Masuk terlebih dahulu untuk menyimpan hasil kalkulator.');
      return;
    }
    const total = Math.round(calcNumA * calcNumB);
    try {
      await megaApiFetch('/api/mega/records', {
        method: 'POST',
        body: JSON.stringify({
          moduleSlug,
          recordKind: 'calc_history',
          category: 'Kalkulator Modul',
          title: `Perhitungan ${moduleConfig?.name || moduleSlug}: ${calcNumA} × ${formatIdr(calcNumB)}`,
          amountValue: total,
          isPrivate: true,
        }),
      });
      setCalcNotice('Hasil kalkulator tersimpan ke database modul.');
      loadModuleData();
    } catch (err) {
      setCalcNotice(err instanceof Error ? err.message : 'Gagal menyimpan kalkulasi.');
    }
  };

  const submitSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !ticketSubject.trim() || !ticketMessage.trim()) return;
    try {
      await megaApiFetch('/api/mega/records', {
        method: 'POST',
        body: JSON.stringify({
          moduleSlug,
          recordKind: 'support_ticket',
          category: 'Tiket Dukungan',
          title: ticketSubject.trim(),
          subtitle: `Pelapor: ${dbUser?.displayName || firebaseUser.email}`,
          description: ticketMessage.trim(),
          isPrivate: true,
        }),
      });
      setTicketSubject('');
      setTicketMessage('');
      setTicketNotice('Tiket bantuan resmi berhasil dicatat untuk ditinjau admin modul.');
      loadModuleData();
    } catch (err) {
      setTicketNotice(err instanceof Error ? err.message : 'Gagal mengirim tiket dukungan.');
    }
  };

  const filteredRecords = records.filter((r) => {
    if (selectedSubcat !== 'Semua' && r.category !== selectedSubcat && r.subcategory !== selectedSubcat) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.title.toLowerCase().includes(q) ||
      r.subtitle.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q)
    );
  });

  const galleryRecords = filteredRecords.filter(
    (r) =>
      r.recordKind === 'gallery_photo' ||
      r.recordKind === 'gallery_video' ||
      r.recordKind === 'document' ||
      r.mediaUrl ||
      r.videoUrl ||
      Boolean(r.metadataJson?.documentUrl)
  );

  const calRecords = records.filter((r) => r.recordKind === 'calendar_event');
  const ticketRecords = records.filter((r) => r.recordKind === 'support_ticket');

  // Dynamic Chart Aggregation per Category in this module
  const categoryCountsMap = new Map<string, number>();
  records.forEach((r) => {
    const k = r.category || 'Umum';
    categoryCountsMap.set(k, (categoryCountsMap.get(k) || 0) + 1);
  });
  const moduleChartData: ChartDatum[] = Array.from(categoryCountsMap.entries()).map(([label, value]) => ({
    label,
    value,
  }));

  const canManageAll =
    isOwner ||
    isAdmin ||
    dbUser?.role === 'direktur' ||
    dbUser?.role === 'manager' ||
    dbUser?.role === 'admin_modul' ||
    dbUser?.role === 'editor' ||
    dbUser?.role === 'moderator';

  return (
    <div className="space-y-6">
      {/* Grand Hero Banner (Module Profile) */}
      <section
        className="relative rounded-2xl border border-slate-800 overflow-hidden shadow-2xl"
        style={{
          background: `linear-gradient(135deg, #071224 0%, ${moduleConfig?.primaryColor || '#1D4ED8'}55 60%, ${moduleConfig?.accentColor || '#059669'}33 100%)`,
        }}
      >
        {moduleConfig?.bannerUrl && (
          <img
            src={moduleConfig.bannerUrl}
            alt={moduleConfig.name}
            className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
          />
        )}
        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#071224]/80 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Beranda
              </button>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300">
                PT GENVAR WORLD · {moduleConfig?.categoryGroup || 'SUPER ECOSYSTEM'}
              </span>
            </div>

            <div className="flex items-center gap-3.5 pt-1">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg shrink-0"
                style={{ backgroundColor: moduleConfig?.primaryColor || '#1D4ED8' }}
              >
                <MegaModuleIcon
                  iconKey={moduleConfig?.iconKey || 'sparkles'}
                  customIconUrl={moduleConfig?.customIconUrl}
                  className="w-6 h-6"
                />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white tracking-tight">
                  {moduleConfig?.name || moduleSlug.replace(/_/g, ' ').toUpperCase()}
                </h1>
                <p className="text-xs sm:text-sm text-blue-200 font-medium">
                  {moduleConfig?.tagline}
                </p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {moduleConfig?.description}
            </p>
          </div>

          {/* Module Stats + Export Excel/PDF + Primary + Tambah Button */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl border border-slate-700/80 bg-[#071224]/85 px-3.5 py-2.5 text-center min-w-[88px]">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Data</p>
              <p className="text-lg font-extrabold font-mono-tabular text-white">{records.length}</p>
            </div>
            <div className="rounded-xl border border-slate-700/80 bg-[#071224]/85 px-3.5 py-2.5 text-center min-w-[88px]">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Kategori</p>
              <p className="text-lg font-extrabold font-mono-tabular text-emerald-400">
                {moduleConfig?.subcategoriesJson?.length || 1}
              </p>
            </div>
            <button
              onClick={exportExcelCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#071224]/90 hover:bg-slate-800 px-3 py-2.5 text-xs font-semibold text-emerald-300 cursor-pointer"
              title="Ekspor Excel (CSV)"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Excel
            </button>
            <button
              onClick={() => setShowPrintModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#071224]/90 hover:bg-slate-800 px-3 py-2.5 text-xs font-semibold text-blue-300 cursor-pointer"
              title="Pratinjau Cetak / PDF"
            >
              <Printer className="w-4 h-4" />
              PDF
            </button>
            <button
              onClick={() => openAddModal('catalog')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah
            </button>
          </div>
        </div>
      </section>

      {/* Navigation Tabs + Dedicated Search Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'workspace', label: 'Ruang Kerja & Fitur', icon: Layers },
            { id: 'catalog', label: `Katalog & Data (${filteredRecords.length})`, icon: Search },
            { id: 'gallery', label: `Galeri & Dokumen (${galleryRecords.length})`, icon: ImageIcon },
            { id: 'stats', label: 'Statistik 2D/3D', icon: BarChart3 },
            { id: 'calendar_calc', label: 'Kalender & Kalkulator', icon: Calculator },
            { id: 'history', label: 'Riwayat & Notifikasi', icon: Bell },
            { id: 'help', label: 'Bantuan & Dukungan', icon: HelpCircle },
            ...(moduleConfig?.extraPagesJson?.length ? [{ id: 'pages', label: 'Halaman Tambahan', icon: Layers }] : []),
            ...(canManageAll ? [{ id: 'settings', label: 'Pengaturan & 9 Role', icon: Settings }] : []),
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as ModuleTab)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 xl:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') loadModuleData();
              }}
              placeholder="Cari di modul ini..."
              className="w-full rounded-xl border border-slate-800 bg-[#0B1A33] pl-9 pr-3 py-2 text-xs text-white"
            />
          </div>
          <button
            onClick={loadModuleData}
            className="rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-xs font-semibold text-blue-300 hover:bg-slate-800 cursor-pointer"
          >
            Cari
          </button>
        </div>
      </div>

      {/* Subcategories Filter Bar */}
      {moduleConfig?.subcategoriesJson?.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {['Semua', ...moduleConfig.subcategoriesJson].map((sub) => (
            <button
              key={sub}
              onClick={() => setSelectedSubcat(sub)}
              className={`rounded-lg px-3 py-1 text-[11px] font-medium cursor-pointer ${
                selectedSubcat === sub
                  ? 'bg-emerald-600 text-white font-semibold'
                  : 'border border-slate-800 bg-[#071224] text-slate-300 hover:border-blue-500'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-8 text-center text-xs text-slate-400">
          Memuat modul dari database PT GENVAR WORLD...
        </div>
      ) : (
        <>
          {/* TAB 1: Interactive Domain Workspace + Active Records */}
          {activeTab === 'workspace' && (
            <div className="space-y-6">
              <MegaModuleDomainTools
                moduleSlug={moduleSlug}
                records={records}
                onRefresh={loadModuleData}
                onNavigateEcosystem={onNavigateEcosystem}
                aiConfigured={aiConfigured}
              />

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    Katalog & Layanan Aktif ({filteredRecords.length})
                  </h3>
                  <button
                    onClick={() => openAddModal('catalog')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Item Baru
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredRecords.map((rec) => {
                    const docUrl = String(rec.metadataJson?.documentUrl || '');
                    const docName = String(rec.metadataJson?.documentName || 'Unduh Dokumen');
                    return (
                      <div
                        key={rec.id}
                        className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden flex flex-col justify-between"
                      >
                        {rec.mediaUrl && (
                          <img
                            src={rec.mediaUrl}
                            alt={rec.title}
                            className="w-full h-36 object-cover"
                          />
                        )}
                        <div className="p-4 space-y-2 flex-1">
                          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-blue-300">
                            <span>{rec.category}</span>
                            {rec.isPrivate && (
                              <span className="inline-flex items-center gap-1 text-emerald-300">
                                <Lock className="w-3 h-3" /> Privat
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-white">{rec.title}</h4>
                          {rec.subtitle && (
                            <p className="text-[11px] text-slate-400">{rec.subtitle}</p>
                          )}
                          <p className="text-xs text-slate-300 line-clamp-3">{rec.description}</p>
                          {docUrl && (
                            <a
                              href={docUrl}
                              download={docName}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-400 hover:text-blue-300 pt-1"
                            >
                              <FileText className="w-3.5 h-3.5" /> {docName}
                            </a>
                          )}
                        </div>
                        <div className="px-4 py-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono-tabular font-bold text-emerald-400">
                            {rec.amountValue > 0 ? formatIdr(rec.amountValue) : rec.locationLabel || 'Aktif'}
                          </span>
                          {(canManageAll || (dbUser && rec.ownerUserId === dbUser.id)) && (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => openEditModal(rec)}
                                className="text-slate-300 hover:text-blue-400 cursor-pointer"
                                title="Edit"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setConfirmDeleteRec(rec)}
                                className="text-slate-300 hover:text-rose-400 cursor-pointer"
                                title="Hapus"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: Full Catalog Table / List */}
          {activeTab === 'catalog' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredRecords.map((rec) => (
                <div key={rec.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-300">{rec.category}</p>
                    <h4 className="text-sm font-bold text-white">{rec.title}</h4>
                    <p className="text-xs text-slate-300">{rec.description}</p>
                  </div>
                  <div className="pt-2 flex items-center justify-between text-xs border-t border-slate-800">
                    <span className="font-mono-tabular text-emerald-400">
                      {rec.amountValue > 0 ? formatIdr(rec.amountValue) : rec.status}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">{rec.ownerName}</span>
                      {(canManageAll || (dbUser && rec.ownerUserId === dbUser.id)) && (
                        <>
                          <button onClick={() => openEditModal(rec)} className="text-slate-300 hover:text-blue-400 cursor-pointer">
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => setConfirmDeleteRec(rec)} className="text-slate-300 hover:text-rose-400 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: Photo, Video & Document Gallery */}
          {activeTab === 'gallery' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">Galeri Foto, Video & Dokumen Modul</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => openAddModal('gallery_photo')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> Unggah Foto
                  </button>
                  <button
                    onClick={() => openAddModal('gallery_video')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" /> Tambah Video
                  </button>
                  <button
                    onClick={() => openAddModal('document')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B1A33] hover:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" /> Unggah Dokumen
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {galleryRecords.length === 0 ? (
                  <p className="text-xs text-slate-400 col-span-full">Belum ada foto, video, atau dokumen di galeri modul ini.</p>
                ) : (
                  galleryRecords.map((g) => {
                    const docUrl = String(g.metadataJson?.documentUrl || '');
                    const docName = String(g.metadataJson?.documentName || 'Dokumen.pdf');
                    return (
                      <div key={g.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden">
                        {g.videoUrl ? (
                          <video src={g.videoUrl} controls className="w-full h-44 bg-black" />
                        ) : g.mediaUrl ? (
                          <img src={g.mediaUrl} alt={g.title} className="w-full h-44 object-cover" />
                        ) : null}
                        <div className="p-3 space-y-1.5">
                          <p className="text-xs font-bold text-white">{g.title}</p>
                          <p className="text-[11px] text-slate-400">{g.subtitle || g.ownerName}</p>
                          {docUrl && (
                            <a
                              href={docUrl}
                              download={docName}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                            >
                              <Download className="w-3.5 h-3.5" /> Unduh {docName}
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 4: 2D & 3D Statistics */}
          {activeTab === 'stats' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Super3DBarChart
                items={moduleChartData}
                title={`Grafik 3D Distribusi Data — ${moduleConfig?.name || moduleSlug}`}
              />
              <Super2DChart
                items={moduleChartData}
                title="Statistik 2D per Kategori"
                unitLabel="entri"
              />
            </div>
          )}

          {/* TAB 5: Integrated Calendar & Quick Calculator */}
          {activeTab === 'calendar_calc' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  Kalender Terintegrasi Modul ({calRecords.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  <input type="date" value={calDate} onChange={(e) => setCalDate(e.target.value)} className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white" />
                  <input type="text" value={calTitle} onChange={(e) => setCalTitle(e.target.value)} placeholder="Agenda atau tenggat jadwal..." className="flex-1 rounded-xl border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white" />
                  <button onClick={saveModuleCalendarEvent} className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer">
                    Simpan
                  </button>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {calRecords.map((c) => (
                    <div key={c.id} className="rounded-lg bg-[#071224] border border-slate-800 px-3 py-2 text-xs flex justify-between">
                      <span className="font-semibold text-white">{c.title}</span>
                      <span className="font-mono-tabular text-blue-300">{c.subtitle}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-blue-400" />
                  Kalkulator Estimasi Modul & Simpan ke Database
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="text-slate-300 space-y-1">
                    <span>Jumlah / Volume</span>
                    <input type="number" value={calcNumA} onChange={(e) => setCalcNumA(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" />
                  </label>
                  <label className="text-slate-300 space-y-1">
                    <span>Nilai Satuan (IDR)</span>
                    <input type="number" value={calcNumB} onChange={(e) => setCalcNumB(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" />
                  </label>
                </div>
                <div className="rounded-xl bg-emerald-950/40 border border-emerald-700/60 p-3 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-emerald-300">Total Estimasi</p>
                    <p className="text-lg font-extrabold font-mono-tabular text-white">{formatIdr(calcNumA * calcNumB)}</p>
                  </div>
                  <button onClick={saveQuickCalc} className="rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer">
                    Simpan Hasil
                  </button>
                </div>
                {calcNotice && <p className="text-xs text-emerald-300">{calcNotice}</p>}
              </div>
            </div>
          )}

          {/* TAB 6: Activity History & Module Notifications */}
          {activeTab === 'history' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5">
                <h3 className="text-sm font-bold text-white">Riwayat Aktivitas & Entri Modul ({activityLogs.length + records.length})</h3>
                <div className="space-y-1.5 max-h-72 overflow-y-auto">
                  {activityLogs.map((l) => (
                    <div key={`log-${l.id}`} className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs flex justify-between gap-2">
                      <div>
                        <span className="font-bold text-blue-300">{l.action}</span>
                        <p className="text-slate-300 mt-0.5">{l.details}</p>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
                        {new Date(l.createdAt).toLocaleString('id-ID')}
                      </span>
                    </div>
                  ))}
                  {records.map((r) => (
                    <div key={`rec-${r.id}`} className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex flex-wrap justify-between gap-2 text-xs">
                      <div>
                        <span className="font-bold text-white">{r.title}</span>
                        <span className="text-slate-400 ml-2">[{r.recordKind} · {r.ownerName}]</span>
                      </div>
                      <span className="font-mono-tabular text-slate-400">
                        {new Date(r.createdAt).toLocaleString('id-ID')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Bell className="w-4 h-4 text-emerald-400" />
                  Notifikasi Terkait Modul ({moduleNotifs.length})
                </h3>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {moduleNotifs.length === 0 ? (
                    <p className="text-xs text-slate-400">Belum ada notifikasi khusus untuk modul ini.</p>
                  ) : (
                    moduleNotifs.map((n) => (
                      <div key={n.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs space-y-1">
                        <div className="flex justify-between">
                          <span className="font-bold text-emerald-300">{n.title}</span>
                          <span className="text-[10px] text-slate-400">{n.category}</span>
                        </div>
                        <p className="text-slate-300">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: Help Center & Support Ticket */}
          {activeTab === 'help' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <form onSubmit={submitSupportTicket} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-blue-400" />
                  Pusat Bantuan & Kirim Tiket Dukungan Modul
                </h3>
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="Subjek pertanyaan atau kendala..."
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <textarea
                  required
                  rows={3}
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="Jelaskan bantuan yang Anda butuhkan pada modul ini..."
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={!firebaseUser}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Kirim Tiket Dukungan
                </button>
                {ticketNotice && <p className="text-xs text-emerald-300">{ticketNotice}</p>}
              </form>

              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5">
                <h3 className="text-sm font-bold text-white">Panduan Penggunaan & Tiket Anda ({ticketRecords.length})</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Setiap modul di PT GENVAR WORLD dilengkapi fitur tambah/edit/hapus aman, galeri foto-video-dokumen, statistik 2D/3D, kalender, ekspor Excel & PDF, serta kontrol akses 9 role.
                </p>
                {ticketRecords.map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs">
                    <p className="font-bold text-white">{t.title}</p>
                    <p className="text-slate-400">{t.subtitle}</p>
                    <p className="text-slate-300 mt-1">{t.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 8: Extra Pages created via Module Manager */}
          {activeTab === 'pages' && moduleConfig?.extraPagesJson?.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {moduleConfig.extraPagesJson.map((p) => (
                <div key={p.slug} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Template: {p.template}
                  </span>
                  <h4 className="text-base font-bold text-white">{p.title}</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">{p.summary}</p>
                </div>
              ))}
            </div>
          ) : null}

          {/* TAB 9: Admin Module Settings & 9-Role Permissions */}
          {activeTab === 'settings' && canManageAll && moduleConfig && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-5">
              <h3 className="text-sm font-bold text-white">
                Pengaturan Tampilan & Hak Akses 9 Role ({moduleConfig.name})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="text-xs text-slate-300 space-y-1 sm:col-span-2">
                  <span>Tagline Modul</span>
                  <input
                    type="text"
                    value={editTagline}
                    onChange={(e) => setEditTagline(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                </label>
                <div className="flex gap-3">
                  <label className="text-xs text-slate-300 space-y-1">
                    <span>Warna Utama</span>
                    <input
                      type="color"
                      value={editPrimaryColor}
                      onChange={(e) => setEditPrimaryColor(e.target.value)}
                      className="block w-14 h-9 rounded border border-slate-700 bg-transparent"
                    />
                  </label>
                  <label className="text-xs text-slate-300 space-y-1">
                    <span>Warna Aksen</span>
                    <input
                      type="color"
                      value={editAccentColor}
                      onChange={(e) => setEditAccentColor(e.target.value)}
                      className="block w-14 h-9 rounded border border-slate-700 bg-transparent"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-blue-300 flex items-center gap-1.5">
                  <Shield className="w-4 h-4" />
                  Role yang Diizinkan Mengakses & Berinteraksi (9 Role Ekosistem)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {Object.entries(MEGA_ROLE_LABELS).map(([key, label]) => {
                    const checked = editAllowedRoles.includes(key);
                    return (
                      <button
                        type="button"
                        key={key}
                        onClick={() => toggleRolePermission(key)}
                        className={`rounded-xl border px-3 py-2 text-left text-[11px] font-medium cursor-pointer transition-colors ${
                          checked
                            ? 'border-emerald-500 bg-emerald-950/50 text-white'
                            : 'border-slate-800 bg-[#071224] text-slate-400'
                        }`}
                      >
                        {checked ? '✓ ' : ''}
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                onClick={saveModuleSettings}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Simpan Pengaturan & Hak Akses
              </button>
              {settingsMsg && <p className="text-xs text-emerald-300">{settingsMsg}</p>}
            </div>
          )}
        </>
      )}

      {/* + Add / Edit Modal (Image + Video + Document Upload) */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={submitModal}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {editingId ? 'Edit Data Modul' : `Tambah Data di ${moduleConfig?.name || moduleSlug}`}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            {saveError && <p className="text-xs text-rose-300">{saveError}</p>}
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Judul Item / Layanan / Foto / Dokumen"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={formSubtitle}
                onChange={(e) => setFormSubtitle(e.target.value)}
                placeholder="Subjudul"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                placeholder="Kategori"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                placeholder="Harga / Nilai (IDR)"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white font-mono-tabular"
              />
              <input
                type="text"
                value={formLocation}
                onChange={(e) => setFormLocation(e.target.value)}
                placeholder="Lokasi / Kota"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
            </div>
            <textarea
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              rows={3}
              placeholder="Deskripsi lengkap..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <div className="space-y-2 p-3 rounded-xl border border-slate-800 bg-[#071224]">
              <p className="text-[11px] font-semibold text-blue-300">
                Unggah Foto, Video, atau Dokumen (PDF/TXT/DOCX) dari Perangkat:
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Foto
                  <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'photo')} className="hidden" />
                </label>
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer">
                  <Video className="w-3.5 h-3.5" /> Video
                  <input type="file" accept="video/*" onChange={(e) => handleFileUpload(e, 'video')} className="hidden" />
                </label>
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-slate-700 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer">
                  <FileText className="w-3.5 h-3.5" /> Dokumen (PDF/TXT/DOCX)
                  <input
                    type="file"
                    accept=".pdf,.txt,.doc,.docx,application/pdf,text/plain"
                    onChange={(e) => handleFileUpload(e, 'document')}
                    className="hidden"
                  />
                </label>
              </div>
              {formDocName && (
                <p className="text-[11px] text-emerald-300">Dokumen terlampir: {formDocName}</p>
              )}
              <input
                type="text"
                value={formMediaUrl}
                onChange={(e) => setFormMediaUrl(e.target.value)}
                placeholder="URL Foto (https:// atau hasil unggah)"
                className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={formVideoUrl}
                onChange={(e) => setFormVideoUrl(e.target.value)}
                placeholder="URL Video (https:// atau hasil unggah)"
                className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300">
                Batal
              </button>
              <button type="submit" className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                Simpan ke Database
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteRec && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-700/70 bg-[#0B1A33] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Konfirmasi Penghapusan Data</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Apakah Anda yakin ingin menghapus data <strong>"{confirmDeleteRec.title}"</strong> secara permanen dari modul ini? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDeleteRec(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={confirmDeleteRecord}
                className="rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Ya, Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Print / Export PDF Modal (No window.open / window.alert) */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white text-slate-900 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-300 pb-3">
              <div>
                <h3 className="text-base font-extrabold">
                  LAPORAN MODUL — {moduleConfig?.name || moduleSlug.toUpperCase()}
                </h3>
                <p className="text-xs text-slate-600">
                  PT GENVAR WORLD Super Ecosystem · Dicetak pada {new Date().toLocaleString('id-ID')}
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Cetak / Simpan PDF
                </button>
                <button
                  onClick={() => setShowPrintModal(false)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-slate-700">
                  <th className="py-2 pr-2">Judul</th>
                  <th className="py-2 pr-2">Kategori</th>
                  <th className="py-2 pr-2">Nilai</th>
                  <th className="py-2">Pemilik</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((r) => (
                  <tr key={r.id} className="border-b border-slate-200">
                    <td className="py-2 pr-2 font-semibold">{r.title}</td>
                    <td className="py-2 pr-2">{r.category}</td>
                    <td className="py-2 pr-2 font-mono-tabular">
                      {r.amountValue > 0 ? formatIdr(r.amountValue) : r.locationLabel || '-'}
                    </td>
                    <td className="py-2">{r.ownerName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
