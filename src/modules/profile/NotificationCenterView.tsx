import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Bell,
  Bot,
  Check,
  CheckCheck,
  MessageCircle,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Tv,
  UserPlus,
  Volume2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  NotificationCategoryKey,
  ProfileCenterMePayload,
  UserNotificationSettingsItem,
} from '../../types/ecosystem.ts';

interface NotificationCenterViewProps {
  payload: ProfileCenterMePayload | null;
  onRefresh: () => Promise<void>;
  onBackDashboard?: () => void;
  embedded?: boolean;
}

const NOTIFICATION_CATEGORIES: Array<{
  id: 'all' | NotificationCategoryKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: 'Semua (8 Kategori)', icon: Bell },
  { id: 'account', label: 'Account', icon: UserPlus },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'followers', label: 'New Followers', icon: UserPlus },
  { id: 'verification', label: 'Profile Verification', icon: BadgeCheck },
  { id: 'system', label: 'System Updates', icon: Sparkles },
  { id: 'genvar_ai', label: 'GENVAR AI', icon: Bot },
  { id: 'gjtv', label: 'GJTV', icon: Tv },
  { id: 'genvar_chat', label: 'GENVAR CHAT', icon: MessageCircle },
];

export const NotificationCenterView: React.FC<NotificationCenterViewProps> = ({
  payload,
  onRefresh,
  onBackDashboard,
  embedded = false,
}) => {
  const { authFetch } = useAuth();
  const [filterCat, setFilterCat] = useState<'all' | NotificationCategoryKey>('all');
  const [showSettings, setShowSettings] = useState(false);
  const [busyId, setBusyId] = useState<number | 'all' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const notifications = payload?.notifications || [];
  const settings = payload?.notificationSettings;

  const filtered = useMemo(() => {
    if (filterCat === 'all') return notifications;
    return notifications.filter((n) => n.category === filterCat);
  }, [notifications, filterCat]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const handleMarkRead = async (id: number) => {
    setBusyId(id);
    try {
      await authFetch(`/api/profile-center/notifications/${id}/read`, { method: 'PATCH' });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setBusyId('all');
    try {
      await authFetch('/api/profile-center/notifications/mark-all-read', { method: 'POST' });
      setNotice('Semua notifikasi ditandai sudah dibaca.');
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOne = async (id: number) => {
    setBusyId(id);
    try {
      await authFetch(`/api/profile-center/notifications/${id}`, { method: 'DELETE' });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAll = async () => {
    setBusyId('all');
    try {
      await authFetch('/api/profile-center/notifications', { method: 'DELETE' });
      setNotice('Semua kotak masuk notifikasi berhasil dibersihkan.');
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleSetting = async (field: keyof UserNotificationSettingsItem, val: boolean) => {
    await authFetch('/api/profile-center/notifications/settings', {
      method: 'PUT',
      body: JSON.stringify({ [field]: val }),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      {!embedded && (
        <div className="rounded-2xl border border-blue-500/35 bg-[#060C1D] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {onBackDashboard && (
              <button
                type="button"
                onClick={onBackDashboard}
                className="p-2.5 rounded-xl border border-slate-700 bg-[#040712] text-slate-300 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                PT GENVAR WORLD · GENVAR NOTIFICATION CENTER
              </p>
              <h1 className="text-xl font-extrabold text-white">
                Pusat Notifikasi Real-Time ({unreadCount} Belum Dibaca)
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2 min-h-[42px] text-xs font-bold text-slate-200 hover:border-emerald-400 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-emerald-400" />
              <span>Notification Settings</span>
            </button>
            <button
              type="button"
              disabled={busyId === 'all' || notifications.length === 0}
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-3.5 py-2 min-h-[42px] text-xs font-bold text-white cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read</span>
            </button>
            <button
              type="button"
              disabled={busyId === 'all' || notifications.length === 0}
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-700/60 bg-rose-950/40 hover:bg-rose-900/50 disabled:opacity-50 px-3.5 py-2 min-h-[42px] text-xs font-bold text-rose-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </button>
          </div>
        </div>
      )}

      {embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-200">
            Total {notifications.length} Notifikasi ({unreadCount} belum dibaca)
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className="rounded-lg border border-slate-700 bg-[#040712] px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              Notification Settings
            </button>
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              Mark All Read
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="rounded-lg border border-rose-700/60 bg-rose-950/40 px-3 py-1.5 text-xs font-bold text-rose-200 cursor-pointer"
            >
              Clear All
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* 8-Category Filter Ribbon */}
      <div className="flex flex-wrap gap-2">
        {NOTIFICATION_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const active = filterCat === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCat(cat.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 min-h-[40px] text-xs font-bold cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-gradient-to-r from-blue-600 to-emerald-500 text-white'
                  : 'border border-slate-800 bg-[#060C1D] text-slate-300 hover:border-blue-500/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Notification Settings Drawer */}
      {showSettings && settings && (
        <div className="rounded-2xl border border-emerald-500/40 bg-[#060C1D] p-5 space-y-4">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            Pengaturan Saluran Notifikasi (8 Kategori + Audio)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                { key: 'accountEnabled', label: 'Account Notifications' },
                { key: 'securityEnabled', label: 'Security Notifications' },
                { key: 'followersEnabled', label: 'New Followers' },
                { key: 'verificationEnabled', label: 'Profile Verification' },
                { key: 'systemEnabled', label: 'System Updates' },
                { key: 'genvarAiEnabled', label: 'GENVAR AI Notifications' },
                { key: 'gjtvEnabled', label: 'GJTV Notifications' },
                { key: 'genvarChatEnabled', label: 'GENVAR CHAT Notifications' },
              ] as const
            ).map((opt) => (
              <label
                key={opt.key}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#040712] px-3.5 py-2.5 text-xs cursor-pointer"
              >
                <span className="font-semibold text-slate-200">{opt.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings[opt.key])}
                  onChange={(e) => handleToggleSetting(opt.key, e.target.checked)}
                  className="w-4 h-4 accent-emerald-400 cursor-pointer"
                />
              </label>
            ))}
            <label className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-[#040712] px-3.5 py-2.5 text-xs cursor-pointer">
              <span className="font-semibold text-emerald-300 inline-flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" /> Sound Notifikasi
              </span>
              <input
                type="checkbox"
                checked={Boolean(settings.soundEnabled)}
                onChange={(e) => handleToggleSetting('soundEnabled', e.target.checked)}
                className="w-4 h-4 accent-emerald-400 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* Notifications List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-10 text-center space-y-2">
            <Bell className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="text-sm font-bold text-slate-300">Belum ada notifikasi di kategori ini</p>
            <p className="text-xs text-slate-400">
              Pembaruan keamanan, verifikasi profil, dan siaran ekosistem akan tampil secara real-time di sini.
            </p>
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              className={`rounded-xl border p-4 flex flex-wrap items-start justify-between gap-3 transition-colors ${
                n.isRead
                  ? 'border-slate-800 bg-[#060C1D]/70'
                  : 'border-emerald-500/50 bg-[#071327]'
              }`}
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                  <span className="text-emerald-400">{n.category.replace('_', ' ')}</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-400 font-mono-tabular">
                    {new Date(n.createdAt).toLocaleString('id-ID')}
                  </span>
                  {!n.isRead && (
                    <span className="text-blue-400">· BARU</span>
                  )}
                </div>
                <h4 className="text-sm font-bold text-white">{n.title}</h4>
                <p className="text-xs text-slate-300 leading-relaxed">{n.message}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <button
                    type="button"
                    disabled={busyId === n.id}
                    onClick={() => handleMarkRead(n.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-600/50 bg-emerald-950/50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-900/50 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Mark as Read</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === n.id}
                  onClick={() => handleDeleteOne(n.id)}
                  title="Hapus Notifikasi"
                  className="p-2 rounded-lg border border-slate-700 bg-[#040712] text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
