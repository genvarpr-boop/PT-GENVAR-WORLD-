import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Calendar,
  ExternalLink,
  Languages,
  Lock,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  TrustAndAiMascot3D,
  type MascotAnimationMode,
  type MascotStyle,
} from '../components/expansion/TrustAndAiMascot3D.tsx';
import { formatIdr, megaApiFetch } from '../components/mega/mega-types.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { ExpansionAccountHealthLogItem } from '../types/ecosystem.ts';

const RECOVERY_PORTALS = [
  { name: 'Google / YouTube Recovery', url: 'https://accounts.google.com/signin/recovery' },
  { name: 'Instagram / Meta Hacked Support', url: 'https://www.instagram.com/hacked/' },
  { name: 'Facebook Account Recovery', url: 'https://www.facebook.com/hacked' },
  { name: 'TikTok Account Safety & Recovery', url: 'https://support.tiktok.com/en/log-in-trouble' },
  { name: 'WhatsApp Stolen Account Guide', url: 'https://faq.whatsapp.com/1131652977717250' },
];

export const GenvarAccountHealthModule: React.FC<{ onBackHome: () => void }> = ({ onBackHome }) => {
  const { firebaseUser } = useAuth();
  const [logs, setLogs] = useState<ExpansionAccountHealthLogItem[]>([]);
  const [notice, setNotice] = useState('');

  // Form
  const [logKind, setLogKind] = useState<'security_check' | 'posting_plan' | 'metrics_growth' | 'revenue_entry'>('metrics_growth');
  const [platform, setPlatform] = useState('YouTube');
  const [title, setTitle] = useState('');
  const [followersCount, setFollowersCount] = useState('0');
  const [engagementRatePct, setEngagementRatePct] = useState('0');
  const [revenueAmountIdr, setRevenueAmountIdr] = useState('0');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  // 2FA Privacy Checklist (local + saveable)
  const [checks, setChecks] = useState<Record<string, boolean>>({
    twoFaApp: true,
    recoveryEmail: false,
    passkeyEnabled: false,
    deviceAudit: false,
    suspiciousAppsRemoved: false,
  });

  // AI Coach
  const [aiGoal, setAiGoal] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const loadLogs = async () => {
    if (!firebaseUser) return;
    try {
      const res = await megaApiFetch<{ logs: ExpansionAccountHealthLogItem[] }>('/api/expansion/account-health/logs');
      setLogs(res.logs || []);
    } catch {
      // handled
    }
  };

  useEffect(() => {
    loadLogs();
  }, [firebaseUser]);

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    if (/(password|kata\s*sandi|kode\s*otp|pin\s*atm|recovery\s*code|seed\s*phrase)/i.test(`${title} ${notes}`)) {
      setNotice('DILARANG keras menuliskan kata sandi, PIN, atau kode OTP di catatan ini.');
      return;
    }
    try {
      const res = await megaApiFetch<{ log: ExpansionAccountHealthLogItem }>('/api/expansion/account-health/logs', {
        method: 'POST',
        body: JSON.stringify({
          logKind,
          platform,
          title,
          followersCount: Number(followersCount) || 0,
          engagementRatePct: Number(engagementRatePct) || 0,
          revenueAmountIdr: Number(revenueAmountIdr) || 0,
          scheduledDate,
          notes,
          checklistJson: checks,
        }),
      });
      setLogs((prev) => [res.log, ...prev]);
      setTitle('');
      setNotes('');
      setNotice('Catatan kesehatan & pertumbuhan akun berhasil disimpan.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan catatan.');
    }
  };

  const handleAiCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiBusy(true);
    setAiReply('');
    try {
      const res = await megaApiFetch<{ text: string }>('/api/expansion/account-health/ai-coach', {
        method: 'POST',
        body: JSON.stringify({ platform, goal: aiGoal }),
      });
      setAiReply(res.text || '');
    } catch (err) {
      setAiReply(err instanceof Error ? err.message : 'Gagal menjalankan AI Growth Coach.');
    } finally {
      setAiBusy(false);
    }
  };

  const totalRevenueIdr = useMemo(
    () => logs.reduce((acc, item) => acc + (Number(item.revenueAmountIdr) || 0), 0),
    [logs]
  );
  const latestFollowers = useMemo(() => {
    const metricRow = logs.find((l) => l.followersCount > 0);
    return metricRow ? metricRow.followersCount : 0;
  }, [logs]);

  const completedChecklist = Object.values(checks).filter(Boolean).length;
  const securityScore = Math.round((completedChecklist / 5) * 100);

  const chartPoints = useMemo(() => {
    const revRows = logs
      .filter((l) => l.revenueAmountIdr > 0 || l.followersCount > 0)
      .slice(0, 8)
      .reverse();
    return revRows;
  }, [logs]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Ekosistem PT GENVAR WORLD
        </button>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-600 flex items-center justify-center text-white">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white">
              GENVAR ACCOUNT HEALTH & SUCCESS
            </h1>
            <p className="text-xs text-slate-300">
              Audit Privasi & 2FA · Kalender Posting · Grafik Penghasilan Kreator Real-Data · AI Growth Coach
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-amber-700/60 bg-amber-950/40 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            <strong>Jaminan Privasi Mutlak:</strong> Modul ini <strong>TIDAK PERNAH meminta kata sandi, PIN, kode OTP, atau kunci pemulihan</strong>. Seluruh metrik pertumbuhan & pendapatan berasal murni dari catatan Anda sendiri (mulai dari Rp 0).
          </span>
        </div>
      </div>

      {/* Real-Data Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
          <p className="text-slate-400">Skor Kesiapan Privasi & 2FA</p>
          <p className="text-2xl font-extrabold font-mono-tabular text-emerald-400 mt-1">{securityScore}%</p>
          <p className="text-[11px] text-slate-400 mt-0.5">{completedChecklist} dari 5 langkah keamanan aktif</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
          <p className="text-slate-400">Pengikut Tercatat Terbaru</p>
          <p className="text-2xl font-extrabold font-mono-tabular text-white mt-1">
            {latestFollowers.toLocaleString('id-ID')}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Berdasarkan log akun pribadi Anda</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
          <p className="text-slate-400">Total Penghasilan Tercatat (YT / TikTok / Bisnis)</p>
          <p className="text-2xl font-extrabold font-mono-tabular text-blue-300 mt-1">
            {formatIdr(totalRevenueIdr)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Dimulai dari Rp 0 tanpa angka fiktif</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Security Checklist & Official Recovery */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Daftar Periksa Keamanan & 2FA
            </h2>
            {[
              { key: 'twoFaApp', label: 'Aktifkan 2FA berbasis Aplikasi Autentikator (bukan SMS saja)' },
              { key: 'recoveryEmail', label: 'Email & nomor pemulihan aktif dan terpisah dari publik' },
              { key: 'passkeyEnabled', label: 'Gunakan Passkey / Kunci Keamanan pada akun Google/Meta' },
              { key: 'deviceAudit', label: 'Periksa daftar perangkat login aktif secara berkala' },
              { key: 'suspiciousAppsRemoved', label: 'Cabut akses aplikasi pihak ketiga yang tidak dikenal' },
            ].map((item) => (
              <label key={item.key} className="flex items-start gap-2.5 cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(checks[item.key])}
                  onChange={(e) => setChecks((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                  className="mt-0.5 accent-emerald-500"
                />
                <span>{item.label}</span>
              </label>
            ))}

            <div className="pt-3 border-t border-slate-800 space-y-1.5">
              <p className="font-bold text-white">Panduan Pemulihan Resmi Platform</p>
              {RECOVERY_PORTALS.map((p) => (
                <a
                  key={p.name}
                  href={p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-lg bg-[#071224] px-3 py-1.5 text-blue-300 hover:text-white"
                >
                  <span>{p.name}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ))}
            </div>
          </div>

          <form onSubmit={handleAiCoach} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-blue-400" /> AI Growth & Content Coach
            </h2>
            <input
              type="text"
              value={aiGoal}
              onChange={(e) => setAiGoal(e.target.value)}
              placeholder="Target konten / monetisasi Anda (mis. naikkan views YouTube Shorts)"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <button
              type="submit"
              disabled={aiBusy || !firebaseUser}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-2 font-bold text-white cursor-pointer"
            >
              {aiBusy ? 'Menyusun Strategi...' : firebaseUser ? 'Buat Strategi Konten & Keamanan AI' : 'Masuk untuk Gunakan AI Coach'}
            </button>
            {aiReply && (
              <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 text-slate-200 whitespace-pre-wrap max-h-60 overflow-y-auto leading-relaxed">
                {aiReply}
              </div>
            )}
          </form>
        </div>

        {/* Log Metrics, Posting Calendar & Honest SVG Revenue Chart */}
        <div className="lg:col-span-7 space-y-4">
          <form onSubmit={handleSaveLog} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-400" /> Catat Metrik Akun, Jadwal Konten & Penghasilan Nyata
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={logKind}
                onChange={(e) => setLogKind(e.target.value as typeof logKind)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              >
                <option value="metrics_growth">Pertumbuhan Akun</option>
                <option value="revenue_entry">Penghasilan Nyata</option>
                <option value="posting_plan">Kalender Konten</option>
                <option value="security_check">Audit Privasi</option>
              </select>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              >
                <option>YouTube</option>
                <option>TikTok</option>
                <option>Instagram</option>
                <option>Facebook</option>
                <option>Affiliate & Produk Digital</option>
                <option>Bisnis / Toko</option>
              </select>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
              />
            </div>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Judul catatan / topik postingan / laporan bulan..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-slate-400">Pengikut</span>
                <input
                  type="number"
                  min={0}
                  value={followersCount}
                  onChange={(e) => setFollowersCount(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white font-mono-tabular outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Engagement (%)</span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={engagementRatePct}
                  onChange={(e) => setEngagementRatePct(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white font-mono-tabular outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Penghasilan (IDR)</span>
                <input
                  type="number"
                  min={0}
                  value={revenueAmountIdr}
                  onChange={(e) => setRevenueAmountIdr(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white font-mono-tabular outline-none"
                />
              </label>
            </div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan strategi (jangan isi password/OTP)"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <button
              type="submit"
              disabled={!firebaseUser}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 font-bold text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" /> {firebaseUser ? 'Simpan ke Buku Akun Saya' : 'Masuk dengan Google untuk Mencatat'}
            </button>
            {notice && <p className="text-emerald-300">{notice}</p>}
          </form>

          {/* Real-data SVG Chart */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h3 className="font-bold text-white">Grafik Pertumbuhan & Penghasilan Nyata</h3>
            {chartPoints.length === 0 ? (
              <p className="text-slate-400">
                Belum ada data metrik atau penghasilan yang dicatat (Rp 0). Tambahkan catatan di atas untuk melihat grafik nyata Anda.
              </p>
            ) : (
              <div className="space-y-2">
                {chartPoints.map((pt) => {
                  const maxRev = Math.max(1, ...chartPoints.map((c) => c.revenueAmountIdr || 0));
                  const pct = Math.min(100, Math.round(((pt.revenueAmountIdr || 0) / maxRev) * 100));
                  return (
                    <div key={pt.id} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-white font-semibold">{pt.platform}: {pt.title}</span>
                        <span className="font-mono-tabular text-emerald-400">
                          {formatIdr(pt.revenueAmountIdr)} · {pt.followersCount.toLocaleString('id-ID')} followers
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#071224] overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-blue-500 to-emerald-400" style={{ width: `${Math.max(4, pct)}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {logs.length > 0 && (
              <div className="pt-3 border-t border-slate-800 space-y-2 max-h-52 overflow-y-auto">
                {logs.map((l) => (
                  <div key={l.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-white">{l.platform} · {l.title}</p>
                      <p className="text-[11px] text-slate-400">{l.scheduledDate} · {l.notes}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await megaApiFetch(`/api/expansion/account-health/logs/${l.id}`, { method: 'DELETE' });
                        setLogs((prev) => prev.filter((x) => x.id !== l.id));
                      }}
                      className="text-slate-400 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const GenvarAi3dModule: React.FC<{ onBackHome: () => void }> = ({ onBackHome }) => {
  const [styleType, setStyleType] = useState<MascotStyle>('guardian');
  const [animationMode, setAnimationMode] = useState<MascotAnimationMode>('wave');
  const [accentHex, setAccentHex] = useState('#2563EB');
  const [language, setLanguage] = useState('Indonesia');
  const [fireworkTrigger, setFireworkTrigger] = useState(1);

  const [inputMsg, setInputMsg] = useState('');
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: 'Halo! Saya Asisten AI 3D resmi PT GENVAR WORLD. Pilih karakter, warna, dan bahasa yang Anda suka, lalu tanyakan apa pun tentang GENBUMI, GENLOKER, GENVAR BUILDING, GENVAR VERIFIED, TRUST CENTER, atau seluruh modul ekosistem.',
    },
  ]);
  const [busy, setBusy] = useState(false);

  const mascotNames: Record<MascotStyle, string> = {
    guardian: 'GENVA Guardian Bot',
    owl: 'NARA Cyber Owl',
    lumina: 'LUMINA Quantum Core',
    archon: 'ARCHON Sentinel',
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInputMsg('');
    setAnimationMode('think');
    setBusy(true);
    try {
      const res = await megaApiFetch<{ reply: string }>('/api/expansion/ai-3d/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          mascotName: mascotNames[styleType],
          language,
        }),
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }]);
      setAnimationMode('celebrate');
      setFireworkTrigger((n) => n + 1);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Gagal menghubungi AI 3D.',
        },
      ]);
      setAnimationMode('wave');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-2">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Ekosistem PT GENVAR WORLD
        </button>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center text-white">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white">
              GENVAR AI ASSISTANT 3D — Maskot Interaktif Multibahasa
            </h1>
            <p className="text-xs text-slate-300">
              Pilih Karakter 3D · Animasi Interaktif · Panduan Seluruh Ekosistem · Dukungan Bahasa Dunia
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-4">
          <TrustAndAiMascot3D
            styleType={styleType}
            animationMode={animationMode}
            accentHex={accentHex}
            fireworkTrigger={fireworkTrigger}
            heightClass="h-[340px]"
          />

          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3 text-xs">
            <p className="font-bold text-white">Pilih Karakter 3D & Warna Armor</p>
            <div className="grid grid-cols-2 gap-2">
              {(['guardian', 'owl', 'lumina', 'archon'] as MascotStyle[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStyleType(st)}
                  className={`rounded-xl py-2 px-3 font-bold cursor-pointer ${
                    styleType === st ? 'bg-blue-600 text-white' : 'bg-[#071224] text-slate-300 border border-slate-700'
                  }`}
                >
                  {mascotNames[st]}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex gap-1.5">
                {['#2563EB', '#059669', '#D97706', '#7C3AED', '#0284C7'].map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setAccentHex(col)}
                    style={{ backgroundColor: col }}
                    className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                      accentHex === col ? 'border-white scale-110' : 'border-transparent'
                    }`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['wave', 'dance', 'think', 'celebrate'] as MascotAnimationMode[]).map((an) => (
                  <button
                    key={an}
                    type="button"
                    onClick={() => {
                      setAnimationMode(an);
                      if (an === 'celebrate') setFireworkTrigger((n) => n + 1);
                    }}
                    className={`rounded-lg px-2.5 py-1 capitalize font-semibold cursor-pointer ${
                      animationMode === an ? 'bg-emerald-600 text-white' : 'bg-[#071224] text-slate-300 border border-slate-700'
                    }`}
                  >
                    {an}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800 text-xs">
            <span className="font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-400" /> Percakapan Langsung dengan {mascotNames[styleType]}
            </span>
            <label className="inline-flex items-center gap-1.5 text-slate-300">
              <Languages className="w-4 h-4 text-blue-400" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1 text-white outline-none"
              >
                <option>Indonesia</option>
                <option>English</option>
                <option>Jawa</option>
                <option>Sunda</option>
                <option>Arabic</option>
                <option>Japanese</option>
                <option>Spanish</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {[
              'Jelaskan cara kerja GENBUMI 3D & BMKG',
              'Cara buat CV & latihan wawancara di GENLOKER',
              'Cara hitung RAB bangunan di GENVAR BUILDING',
              'Cara cek tautan penipuan di TRUST CENTER',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="rounded-lg border border-slate-700 bg-[#071224] hover:border-blue-500 px-2.5 py-1 text-slate-300 hover:text-white cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-[260px] max-h-[360px] overflow-y-auto space-y-3 pr-1">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-xl p-3.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-blue-600/30 border border-blue-500/40 text-white ml-8'
                    : 'bg-[#071224] border border-slate-800 text-slate-200 mr-8'
                }`}
              >
                <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                  {m.role === 'user' ? 'Anda' : mascotNames[styleType]}
                </p>
                {m.text}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(inputMsg);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={inputMsg}
              onChange={(e) => setInputMsg(e.target.value)}
              placeholder={`Tanya ${mascotNames[styleType]} dalam bahasa ${language}...`}
              className="flex-1 rounded-xl border border-slate-700 bg-[#071224] px-3.5 py-2.5 text-xs text-white outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              <Send className="w-4 h-4" /> {busy ? '...' : 'Kirim'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
