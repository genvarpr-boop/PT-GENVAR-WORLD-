import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  ListChecks,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Unlink,
  Video,
  Youtube,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  ContentScheduleItem,
  MediaGalleryItem,
  SocialOauthAccountItem,
} from '../types/ecosystem.ts';

const AI_TASKS: Array<{ id: string; label: string }> = [
  { id: 'content_ideas', label: '1. Ide Konten Harian & Viral' },
  { id: 'titles', label: '2. Judul Menarik (YouTube & TikTok)' },
  { id: 'captions', label: '3. Caption Media Sosial' },
  { id: 'video_script', label: '4. Script Video (Hook-Isi-CTA)' },
  { id: 'storytelling', label: '5. Alur Storytelling Dokumenter' },
  { id: 'youtube_description', label: '6. Deskripsi YouTube SEO' },
  { id: 'hashtags', label: '7. Hashtag Tertarget' },
  { id: 'thumbnail_ideas', label: '8. Konsep Thumbnail Kontras' },
  { id: 'promo_concept', label: '9. Konsep Promosi Bisnis' },
  { id: 'content_calendar', label: '10. Kalender Konten 7 Hari' },
  { id: 'voiceover_text', label: '11. Naskah Voice-Over Profesional' },
];

const SCHEDULE_PLATFORMS = [
  'YouTube',
  'YouTube Shorts',
  'TikTok',
  'Instagram',
  'Facebook',
  'WhatsApp',
  'WhatsApp Business',
  'Telegram',
];

interface OAuthPlatformReadiness {
  configured: boolean;
  callbackDev: string;
  callbackShared: string;
  requiredEnvVars: string[];
}

export const CreatorPlatformHub: React.FC = () => {
  const { authFetch, firebaseUser, signInWithGoogle } = useAuth();
  const [subTab, setSubTab] = useState<'ai' | 'platforms' | 'scheduler'>('platforms');

  // AI State
  const [aiTask, setAiTask] = useState('content_ideas');
  const [aiTopic, setAiTopic] = useState('');
  const [aiTargetPlatform, setAiTargetPlatform] = useState('YouTube & TikTok');
  const [aiLang, setAiLang] = useState<'id' | 'en'>('id');
  const [aiOutput, setAiOutput] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // OAuth & Accounts State
  const [oauthAccounts, setOauthAccounts] = useState<SocialOauthAccountItem[]>([]);
  const [oauthReadiness, setOauthReadiness] = useState<{
    youtube?: OAuthPlatformReadiness;
    tiktok?: OAuthPlatformReadiness;
  }>({});
  const [oauthFeedback, setOauthFeedback] = useState('');

  // Scheduler & Creator Draft Form
  const [scheduleItems, setScheduleItems] = useState<ContentScheduleItem[]>([]);
  const [galleryAssets, setGalleryAssets] = useState<MediaGalleryItem[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

  const [draftPlatform, setDraftPlatform] = useState('YouTube');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCaption, setDraftCaption] = useState('');
  const [draftHashtags, setDraftHashtags] = useState('#PTGENVARWORLD #GJTVHD');
  const [draftRatio, setDraftRatio] = useState<'16:9' | '9:16' | '1:1' | '4:5'>('16:9');
  const [draftMediaUrl, setDraftMediaUrl] = useState('');
  const [draftScheduledAt, setDraftScheduledAt] = useState(() => {
    const dt = new Date(Date.now() + 3600_000);
    return new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [draftTimezone, setDraftTimezone] = useState('Asia/Jakarta');
  const [draftStatus, setDraftStatus] = useState<'scheduled' | 'draft'>('scheduled');
  const [schedFeedback, setSchedFeedback] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const mediaRes = await authFetch('/api/upgrade/media');
      if (mediaRes.ok) {
        const md = await mediaRes.json();
        setGalleryAssets(md.items || []);
      }

      if (!firebaseUser) return;

      const [accRes, schRes] = await Promise.all([
        authFetch('/api/upgrade/social/accounts'),
        authFetch('/api/upgrade/schedule'),
      ]);
      if (accRes.ok) {
        const ad = await accRes.json();
        setOauthAccounts(ad.accounts || []);
        setOauthReadiness(ad.oauthReadiness || {});
      }
      if (schRes.ok) {
        const sd = await schRes.json();
        setScheduleItems(sd.items || []);
      }
    } catch (err) {
      console.error('Load creator platform hub error:', err);
    }
  }, [authFetch, firebaseUser]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Listen for OAuth popup postMessage completion
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: string; platform?: string; error?: string }
        | undefined;
      if (!data) return;
      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        setOauthFeedback(
          `Akun ${String(data.platform || '').toUpperCase()} berhasil terhubung via OAuth resmi!`
        );
        loadAll();
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        setOauthFeedback(
          `Koneksi OAuth ${String(data.platform || '').toUpperCase()} gagal: ${
            data.error || 'Dibatalkan'
          }`
        );
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [loadAll]);

  const handleRunAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    setAiError('');
    setAiOutput('');
    setAiLoading(true);
    try {
      const res = await authFetch('/api/upgrade/ai/studio-assist', {
        method: 'POST',
        body: JSON.stringify({
          taskType: aiTask,
          topic: aiTopic,
          platform: aiTargetPlatform,
          language: aiLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'Gagal menjalankan AI Content Assistant.');
      } else {
        setAiOutput(data.text || '');
      }
    } catch {
      setAiError('Koneksi ke server AI gagal.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleConnectOAuth = async (platform: 'youtube' | 'tiktok') => {
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    setOauthFeedback('');
    const res = await authFetch(`/api/upgrade/social/oauth/${platform}/url`);
    const data = await res.json();
    if (!data.configured) {
      setOauthFeedback(data.message || 'OAuth server belum dikonfigurasi.');
      return;
    }
    if (data.url) {
      const w = 600;
      const h = 700;
      const left = window.screenX + (window.outerWidth - w) / 2;
      const top = window.screenY + (window.outerHeight - h) / 2;
      window.open(
        data.url,
        `oauth_${platform}`,
        `width=${w},height=${h},left=${left},top=${top},noopener=no`
      );
    }
  };

  const handleDisconnectOAuth = async (id: number) => {
    const res = await authFetch(`/api/upgrade/social/accounts/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setOauthFeedback('Koneksi OAuth diputuskan & token dihapus.');
      loadAll();
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    setSchedFeedback('');
    const res = await authFetch('/api/upgrade/schedule', {
      method: 'POST',
      body: JSON.stringify({
        platform: draftPlatform,
        title: draftTitle,
        caption: draftCaption,
        hashtags: draftHashtags,
        aspectRatio: draftRatio,
        mediaUrl: draftMediaUrl,
        scheduledAt: new Date(draftScheduledAt).toISOString(),
        timezone: draftTimezone,
        status: draftStatus,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setSchedFeedback(
        draftStatus === 'scheduled'
          ? 'Konten dijadwalkan ke antrean backend scheduler!'
          : 'Konsep konten disimpan sebagai Draft.'
      );
      setDraftTitle('');
      setDraftCaption('');
      loadAll();
    } else {
      setSchedFeedback(data.error || 'Gagal menyimpan jadwal.');
    }
  };

  const handleDeleteSchedule = async (id: number) => {
    const res = await authFetch(`/api/upgrade/schedule/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) loadAll();
  };

  const handleToggleDraftStatus = async (item: ContentScheduleItem) => {
    const nextStatus = item.status === 'draft' ? 'scheduled' : 'draft';
    const res = await authFetch(`/api/upgrade/schedule/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) loadAll();
  };

  const ytAccount = oauthAccounts.find((a) => a.platform === 'youtube');
  const ttAccount = oauthAccounts.find((a) => a.platform === 'tiktok');

  const groupedByDate = useMemo(() => {
    const map = new Map<string, ContentScheduleItem[]>();
    for (const item of scheduleItems) {
      const dayKey = new Date(item.scheduledAt).toLocaleDateString('id-ID', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      if (!map.has(dayKey)) map.set(dayKey, []);
      map.get(dayKey)!.push(item);
    }
    return Array.from(map.entries());
  }, [scheduleItems]);

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
            PT GENVAR WORLD · CREATOR & SOCIAL AUTOMATION
          </p>
          <h1 className="text-2xl font-extrabold font-display text-white mt-0.5">
            GENVAR Creator Platform, AI Assistant & Scheduler
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Kelola kanal YouTube & TikTok dengan OAuth resmi, buat naskah AI (11 tugas), dan jadwalkan publikasi lintas platform.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSubTab('platforms')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'platforms'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Youtube className="w-4 h-4" />
            YouTube, TikTok & OAuth
          </button>
          <button
            onClick={() => setSubTab('ai')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'ai'
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            AI Content Assistant (11 Tugas)
          </button>
          <button
            onClick={() => setSubTab('scheduler')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'scheduler'
                ? 'bg-cyan-500 text-[#071224]'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Content Scheduler ({scheduleItems.length})
          </button>
        </div>
      </div>

      {!firebaseUser && (
        <div className="rounded-2xl border border-blue-700/50 bg-blue-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-blue-100">
            Masuk dengan akun Google Anda untuk menyimpan draf YouTube/TikTok, menghubungkan OAuth resmi, menjalankan AI Assistant, dan menyimpan jadwal publikasi.
          </p>
          <button
            onClick={signInWithGoogle}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 shrink-0 cursor-pointer"
          >
            Masuk dengan Google
          </button>
        </div>
      )}

      {/* TAB 1: YOUTUBE & TIKTOK OAUTH + WORKSPACE */}
      {subTab === 'platforms' && (
        <div className="space-y-6">
          {oauthFeedback && (
            <div className="rounded-xl border border-cyan-700/60 bg-cyan-950/40 px-4 py-3 text-xs text-cyan-100 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>{oauthFeedback}</span>
            </div>
          )}

          {/* Official OAuth Connections Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* YouTube Card */}
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-rose-600/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
                    <Youtube className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">
                      GENVAR YouTube Creator (16:9 & Shorts)
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      OAuth 2.0 Resmi Google / YouTube Data API v3
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase ${
                    ytAccount?.oauthStatus === 'connected'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {ytAccount?.oauthStatus === 'connected'
                    ? 'TERHUBUNG'
                    : 'BELUM TERHUBUNG'}
                </span>
              </div>

              {ytAccount?.oauthStatus === 'connected' ? (
                <div className="rounded-xl border border-emerald-700/50 bg-[#071224] p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-white">{ytAccount.channelName}</p>
                    <p className="text-xs text-emerald-400">{ytAccount.accountHandle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDisconnectOAuth(ytAccount.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-700/50 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    Putuskan
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 space-y-2 text-xs text-slate-300">
                  <p>
                    Status server OAuth:{' '}
                    <strong className="text-white">
                      {oauthReadiness.youtube?.configured
                        ? 'Kredensial YOUTUBE_CLIENT_ID aktif'
                        : 'Memerlukan YOUTUBE_CLIENT_ID & YOUTUBE_CLIENT_SECRET di Secrets'}
                    </strong>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Kami tidak pernah meminta password Google Anda. Koneksi menggunakan popup OAuth 2.0 resmi.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleConnectOAuth('youtube')}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Hubungkan YouTube (OAuth)
                </button>
                <a
                  href="https://studio.youtube.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-slate-200 hover:text-white"
                >
                  Buka YouTube Studio
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* TikTok Card */}
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-300">
                    <Video className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">
                      GENVAR TikTok Creator (9:16 Vertikal)
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      TikTok Content Posting API v2 & Fallback Ekspor Video
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase ${
                    ttAccount?.oauthStatus === 'connected'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {ttAccount?.oauthStatus === 'connected'
                    ? 'TERHUBUNG'
                    : 'BELUM TERHUBUNG'}
                </span>
              </div>

              {ttAccount?.oauthStatus === 'connected' ? (
                <div className="rounded-xl border border-emerald-700/50 bg-[#071224] p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-white">{ttAccount.channelName}</p>
                    <p className="text-xs text-cyan-300">{ttAccount.externalAccountId}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDisconnectOAuth(ttAccount.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-700/50 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    Putuskan
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 space-y-2 text-xs text-slate-300">
                  <p>
                    Status server OAuth:{' '}
                    <strong className="text-white">
                      {oauthReadiness.tiktok?.configured
                        ? 'Kredensial TIKTOK_CLIENT_KEY aktif'
                        : 'Memerlukan TIKTOK_CLIENT_KEY & TIKTOK_CLIENT_SECRET di Secrets'}
                    </strong>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Jika TikTok Content Posting API belum disetujui, Anda dapat merender video 9:16 di Creative Studio lalu menggunakan pengingat jadwal untuk upload resmi.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleConnectOAuth('tiktok')}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-[#071224] hover:bg-cyan-400 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Hubungkan TikTok (OAuth)
                </button>
                <a
                  href="https://www.tiktok.com/creator-center/upload"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-slate-200 hover:text-white"
                >
                  Buka TikTok Upload
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Quick Draft & Schedule Builder */}
          <form
            onSubmit={handleSaveSchedule}
            className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-400" />
                Buat Konsep, Draf, atau Jadwal Publikasi Konten
              </h3>
              <span className="text-[11px] text-slate-400">
                Terhubung langsung ke Content Scheduler & Media Gallery
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Platform Tujuan</label>
                <select
                  value={draftPlatform}
                  onChange={(e) => {
                    const p = e.target.value;
                    setDraftPlatform(p);
                    if (p === 'TikTok' || p === 'YouTube Shorts') setDraftRatio('9:16');
                    else if (p === 'YouTube') setDraftRatio('16:9');
                  }}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  {SCHEDULE_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Rasio Konten</label>
                <select
                  value={draftRatio}
                  onChange={(e) =>
                    setDraftRatio(e.target.value as '16:9' | '9:16' | '1:1' | '4:5')
                  }
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="16:9">16:9 (YouTube Landscape)</option>
                  <option value="9:16">9:16 (TikTok / Shorts / Reels)</option>
                  <option value="1:1">1:1 (Square Feed)</option>
                  <option value="4:5">4:5 (Poster / Instagram)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Pilih Aset Thumbnail / Video dari Galeri
                </label>
                <select
                  value={draftMediaUrl}
                  onChange={(e) => setDraftMediaUrl(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="">-- Tanpa Lampiran / Tambah Nanti --</option>
                  {galleryAssets.map((g) => (
                    <option key={g.id} value={g.dataOrUrl}>
                      [{g.category}] {g.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Judul Video / Konten (contoh: Peluncuran GJTV HD 2026)"
                required
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <input
                value={draftHashtags}
                onChange={(e) => setDraftHashtags(e.target.value)}
                placeholder="#PTGENVARWORLD #GJTVHD #Creator"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
            </div>

            <textarea
              value={draftCaption}
              onChange={(e) => setDraftCaption(e.target.value)}
              rows={3}
              placeholder="Deskripsi YouTube / Caption TikTok / Storytelling..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-white"
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Tanggal & Jam Jadwal
                </label>
                <input
                  type="datetime-local"
                  value={draftScheduledAt}
                  onChange={(e) => setDraftScheduledAt(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Zona Waktu</label>
                <select
                  value={draftTimezone}
                  onChange={(e) => setDraftTimezone(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                  <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                  <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
                  <option value="UTC">UTC Global</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  onClick={() => setDraftStatus('scheduled')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Jadwalkan
                </button>
                <button
                  type="submit"
                  onClick={() => setDraftStatus('draft')}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  Simpan Draf
                </button>
              </div>
            </div>

            {schedFeedback && (
              <p className="text-xs text-emerald-300 font-medium">{schedFeedback}</p>
            )}
          </form>
        </div>
      )}

      {/* TAB 2: AI CONTENT ASSISTANT (11 TUGAS) */}
      {subTab === 'ai' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleRunAi}
            className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              GENVAR AI Content Assistant
            </h2>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                Pilih Tugas Kreatif (11 Alat)
              </label>
              <select
                value={aiTask}
                onChange={(e) => setAiTask(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                {AI_TASKS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                Topik / Produk / Ide Konten Anda
              </label>
              <textarea
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                rows={4}
                required
                placeholder="Contoh: Review layanan nomor virtual internasional GENVAR CONNECT untuk pebisnis WhatsApp Business..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select
                value={aiTargetPlatform}
                onChange={(e) => setAiTargetPlatform(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                <option value="YouTube & TikTok">YouTube & TikTok</option>
                <option value="YouTube">YouTube</option>
                <option value="TikTok">TikTok</option>
                <option value="Instagram & Facebook">Instagram & Facebook</option>
                <option value="WhatsApp Business">WhatsApp Business</option>
              </select>
              <select
                value={aiLang}
                onChange={(e) => setAiLang(e.target.value as 'id' | 'en')}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                <option value="id">Bahasa Indonesia</option>
                <option value="en">English (International)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={aiLoading}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
            >
              {aiLoading ? 'Menghasilkan Materi Kreatif...' : 'Generate dengan Gemini AI'}
            </button>

            {aiError && (
              <div className="rounded-xl border border-amber-700/60 bg-amber-950/40 p-3 text-xs text-amber-200">
                {aiError}
              </div>
            )}
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Hasil AI Content Assistant</h3>
              {aiOutput && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(aiOutput)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:text-white cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Salin
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftCaption(aiOutput);
                      setSubTab('platforms');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
                  >
                    Kirim ke Form Jadwal
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 min-h-[300px] whitespace-pre-wrap text-xs text-slate-200 leading-relaxed overflow-y-auto max-h-[520px]">
              {aiOutput ||
                'Pilih salah satu dari 11 tugas di sebelah kiri lalu masukkan topik Anda. Hasil siap pakai dapat langsung disalin atau dikirim ke form Penjadwalan Konten.'}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CONTENT SCHEDULER (CALENDAR + LIST) */}
      {subTab === 'scheduler' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-800 bg-[#0B1A33] text-slate-300'
                }`}
              >
                <ListChecks className="w-4 h-4" />
                Tampilan Daftar
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
                  viewMode === 'calendar'
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-800 bg-[#0B1A33] text-slate-300'
                }`}
              >
                <Calendar className="w-4 h-4" />
                Tampilan Kalender
              </button>
            </div>

            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0B1A33] px-3 py-2 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Segarkan Status Antrean
            </button>
          </div>

          {scheduleItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B1A33]/60 p-10 text-center text-xs text-slate-400">
              Belum ada konten terjadwal. Buat jadwal baru melalui tab "YouTube, TikTok & OAuth".
            </div>
          ) : viewMode === 'list' ? (
            <div className="space-y-3">
              {scheduleItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-blue-600/25 border border-blue-500/40 px-2 py-0.5 text-[10px] font-bold text-blue-300">
                        {item.platform} · {item.aspectRatio}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          item.status === 'published'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : item.status === 'scheduled'
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : item.status === 'requires_user_action'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {item.status}
                      </span>
                      <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(item.scheduledAt).toLocaleString('id-ID')} ({item.timezone})
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-white truncate">{item.title}</h4>
                    {item.caption && (
                      <p className="text-xs text-slate-300 line-clamp-2">{item.caption}</p>
                    )}
                    {item.errorMessage && (
                      <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-700/40 rounded-lg px-2.5 py-1.5 mt-1">
                        {item.errorMessage}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleDraftStatus(item)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:text-white cursor-pointer"
                    >
                      {item.status === 'draft' ? 'Aktifkan Jadwal' : 'Ubah ke Draft'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSchedule(item.id)}
                      className="p-2 rounded-lg border border-rose-800/60 text-rose-400 hover:bg-rose-950/40 cursor-pointer"
                      aria-label="Hapus jadwal"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groupedByDate.map(([dateStr, items]) => (
                <div
                  key={dateStr}
                  className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs font-bold text-cyan-300">{dateStr}</span>
                    <span className="text-[11px] text-slate-400">{items.length} konten</span>
                  </div>
                  <div className="space-y-2">
                    {items.map((it) => (
                      <div
                        key={it.id}
                        className="rounded-xl border border-slate-800 bg-[#071224] p-2.5 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-blue-300">{it.platform}</span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(it.scheduledAt).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="font-semibold text-white truncate">{it.title}</p>
                        <p className="text-[10px] text-emerald-400 uppercase">{it.status}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
