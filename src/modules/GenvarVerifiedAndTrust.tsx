import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Bot,
  CheckCircle2,
  ExternalLink,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { TrustAndAiMascot3D, type MascotMood } from '../components/expansion/TrustAndAiMascot3D.tsx';
import { megaApiFetch } from '../components/mega/mega-types.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  ExpansionTrustScanItem,
  ExpansionVerifiedCheckItem,
  VerifiedStatusKind,
} from '../types/ecosystem.ts';

interface PlatformMeta {
  slug: string;
  name: string;
  category: string;
  officialUrl: string;
  feeInfo: string;
  eligibility: string;
  businessInfo: string;
  protectionTips: string;
}

export const GenvarVerifiedModule: React.FC<{ onBackHome: () => void }> = ({ onBackHome }) => {
  const { firebaseUser } = useAuth();
  const [platforms, setPlatforms] = useState<PlatformMeta[]>([]);
  const [checks, setChecks] = useState<ExpansionVerifiedCheckItem[]>([]);
  const [policyNote, setPolicyNote] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [notice, setNotice] = useState('');

  // Account check tracker form
  const [platformSlug, setPlatformSlug] = useState('instagram');
  const [accountHandle, setAccountHandle] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [accountType, setAccountType] = useState<'personal' | 'creator' | 'business'>('creator');
  const [verificationStatus, setVerificationStatus] = useState<VerifiedStatusKind>('Menunggu pemeriksaan');
  const [evidenceNote, setEvidenceNote] = useState('');

  const loadDirectory = async () => {
    try {
      const res = await megaApiFetch<{
        platforms: PlatformMeta[];
        checks: ExpansionVerifiedCheckItem[];
        officialPolicyNote: string;
      }>('/api/expansion/verified/directory');
      setPlatforms(res.platforms || []);
      setChecks(res.checks || []);
      setPolicyNote(res.officialPolicyNote || '');
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    loadDirectory();
  }, [firebaseUser]);

  const filteredPlatforms = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return platforms;
    return platforms.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.eligibility.toLowerCase().includes(q)
    );
  }, [platforms, searchQ]);

  const handleSaveCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    try {
      const res = await megaApiFetch<{ check: ExpansionVerifiedCheckItem }>('/api/expansion/verified/checks', {
        method: 'POST',
        body: JSON.stringify({
          platformSlug,
          accountHandle,
          profileUrl,
          accountType,
          verificationStatus,
          evidenceNote,
        }),
      });
      setChecks((prev) => [res.check, ...prev]);
      setAccountHandle('');
      setProfileUrl('');
      setEvidenceNote('');
      setNotice('Catatan pemeriksaan status verifikasi resmi berhasil disimpan.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Masuk dengan Google untuk mencatat pemeriksaan.');
    }
  };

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
          <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center text-white">
            <BadgeCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white">
              GENVAR VERIFIED — Global Blue Check Directory
            </h1>
            <p className="text-xs text-slate-300">
              Panduan Syarat, Biaya Resmi & Tautan Pendaftaran Verifikasi Akun Asli di 16+ Platform Dunia
            </p>
          </div>
        </div>
        {policyNote && (
          <div className="rounded-xl border border-blue-700/50 bg-[#071224] px-4 py-2.5 text-xs text-blue-200">
            <strong>Transparansi Resmi:</strong> {policyNote}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Cari platform (Instagram, TikTok, YouTube, WhatsApp, X, Telegram, GitHub...)"
              className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] pl-10 pr-4 py-2.5 text-xs text-white outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPlatforms.map((plat) => (
              <div key={plat.slug} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col justify-between gap-3 text-xs">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-400">{plat.category}</span>
                    <span className="text-[11px] text-slate-400">Portal Resmi</span>
                  </div>
                  <h2 className="text-base font-bold text-white">{plat.name}</h2>
                  <p className="text-slate-300"><strong>Syarat:</strong> {plat.eligibility}</p>
                  <p className="text-emerald-300"><strong>Biaya:</strong> {plat.feeInfo}</p>
                  <p className="text-slate-400"><strong>Bisnis:</strong> {plat.businessInfo}</p>
                  <p className="text-amber-300"><strong>Perlindungan:</strong> {plat.protectionTips}</p>
                </div>
                <a
                  href={plat.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 py-2 font-bold text-white"
                >
                  Buka Panduan Resmi {plat.name} <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ))}
          </div>
        </div>

        {/* Status Check Tracker (No fake checkmarks) */}
        <div className="lg:col-span-4 space-y-4">
          <form onSubmit={handleSaveCheck} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Catat Pemeriksaan Status Akun</h2>
            <p className="text-[11px] text-slate-400">
              Status hanya mencerminkan pemeriksaan atau pengajuan akun Anda — sistem tidak pernah membuat centang biru palsu.
            </p>
            <select
              value={platformSlug}
              onChange={(e) => setPlatformSlug(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            >
              {platforms.map((p) => (
                <option key={p.slug} value={p.slug}>{p.name}</option>
              ))}
            </select>
            <input
              type="text"
              required
              value={accountHandle}
              onChange={(e) => setAccountHandle(e.target.value)}
              placeholder="Username / Nama Channel (mis. @genvarworld)"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <input
              type="url"
              value={profileUrl}
              onChange={(e) => setProfileUrl(e.target.value)}
              placeholder="URL Profil Resmi (https://...)"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as typeof accountType)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              >
                <option value="personal">Personal</option>
                <option value="creator">Kreator</option>
                <option value="business">Bisnis</option>
              </select>
              <select
                value={verificationStatus}
                onChange={(e) => setVerificationStatus(e.target.value as VerifiedStatusKind)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              >
                <option value="Menunggu pemeriksaan">Menunggu pemeriksaan</option>
                <option value="Belum terverifikasi">Belum terverifikasi</option>
                <option value="Tidak dapat dipastikan">Tidak dapat dipastikan</option>
              </select>
            </div>
            <input
              type="text"
              value={evidenceNote}
              onChange={(e) => setEvidenceNote(e.target.value)}
              placeholder="Catatan dokumen / tanggal pengajuan"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <button
              type="submit"
              disabled={!firebaseUser}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2.5 font-bold text-white cursor-pointer"
            >
              {firebaseUser ? 'Simpan Catatan Pemeriksaan' : 'Masuk untuk Simpan Catatan'}
            </button>
            {notice && <p className="text-emerald-300">{notice}</p>}
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h3 className="font-bold text-white">Riwayat Pemeriksaan Akun ({checks.length})</h3>
            {checks.length === 0 ? (
              <p className="text-slate-400">Belum ada catatan pemeriksaan akun.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {checks.map((c) => (
                  <div key={c.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{c.platformName} · {c.accountHandle}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await megaApiFetch(`/api/expansion/verified/checks/${c.id}`, { method: 'DELETE' });
                          setChecks((prev) => prev.filter((x) => x.id !== c.id));
                        }}
                        className="text-slate-400 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] font-semibold text-blue-300">Status: {c.verificationStatus}</p>
                    <p className="text-[11px] text-slate-400">{c.evidenceNote}</p>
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

export const GenvarTrustCenterModule: React.FC<{ onBackHome: () => void }> = ({ onBackHome }) => {
  const { firebaseUser } = useAuth();
  const [targetName, setTargetName] = useState('');
  const [username, setUsername] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [messageText, setMessageText] = useState('');

  const [latestScan, setLatestScan] = useState<ExpansionTrustScanItem | null>(null);
  const [history, setHistory] = useState<ExpansionTrustScanItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fireworkTrigger, setFireworkTrigger] = useState(1);

  const [aiExplain, setAiExplain] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const loadHistory = async () => {
    try {
      const res = await megaApiFetch<{ scans: ExpansionTrustScanItem[] }>('/api/expansion/trust/scans');
      setHistory(res.scans || []);
    } catch {
      // Optional
    }
  };

  useEffect(() => {
    loadHistory();
  }, [firebaseUser]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setAiExplain('');
    try {
      const res = await megaApiFetch<{ scan: ExpansionTrustScanItem }>('/api/expansion/trust/scans', {
        method: 'POST',
        body: JSON.stringify({
          targetName,
          username,
          profileUrl,
          websiteUrl,
          phoneInput,
          messageText,
        }),
      });
      setLatestScan(res.scan);
      setHistory((prev) => [res.scan, ...prev]);
      if (res.scan.riskScore < 20) {
        setFireworkTrigger((n) => n + 1);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menjalankan pemeriksaan keamanan.');
    } finally {
      setBusy(false);
    }
  };

  const handleAiExplain = async () => {
    if (!latestScan) return;
    setAiBusy(true);
    try {
      const res = await megaApiFetch<{ text: string }>('/api/expansion/trust/ai-explain', {
        method: 'POST',
        body: JSON.stringify({
          riskLevel: latestScan.riskLevel,
          indicators: latestScan.indicatorsJson,
        }),
      });
      setAiExplain(res.text || '');
    } catch (err) {
      setAiExplain(err instanceof Error ? err.message : 'Gagal memuat penjelasan AI.');
    } finally {
      setAiBusy(false);
    }
  };

  const mascotMood: MascotMood = !latestScan
    ? 'royal'
    : latestScan.riskScore >= 70
    ? 'danger'
    : latestScan.riskScore >= 15
    ? 'caution'
    : 'safe';

  const mascotAnim = !latestScan
    ? 'wave'
    : latestScan.riskScore < 15
    ? 'celebrate'
    : 'think';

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
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-600 flex items-center justify-center text-white">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white">
              GENVAR TRUST CENTER — Anti-Penipuan & Keamanan Digital
            </h1>
            <p className="text-xs text-slate-300">
              Maskot Penjaga AI 3D Interaktif · Analisis Tautan Phishing, Domain Homoglyph, Impersonasi & Pola Penipuan
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: 3D Guardian Mascot + Form */}
        <div className="lg:col-span-5 space-y-4">
          <div className="space-y-2">
            <TrustAndAiMascot3D
              styleType="guardian"
              animationMode={mascotAnim}
              mood={mascotMood}
              fireworkTrigger={fireworkTrigger}
              heightClass="h-[270px]"
            />
            <div className="rounded-xl border border-blue-700/40 bg-[#0B1A33] p-3 text-xs text-slate-200 flex items-center justify-between gap-2">
              <span>
                <strong>Guardian-3D:</strong>{' '}
                {latestScan
                  ? `Pemeriksaan selesai: "${latestScan.riskLevel}" (Skor Indikator ${latestScan.riskScore}/100).`
                  : 'Selamat datang! Kirimkan tautan atau pesan mencurigakan untuk saya periksa indikator risikonya.'}
              </span>
              <button
                type="button"
                onClick={() => setFireworkTrigger((n) => n + 1)}
                className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-slate-800 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 inline mr-1" /> Sapa
              </button>
            </div>
          </div>

          <form onSubmit={handleAnalyze} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Formulir Pemeriksaan Akun / Tautan / Pesan</h2>
            <p className="text-[11px] text-amber-300">
              Jangan pernah memasukkan kata sandi, PIN, atau kode OTP pribadi Anda sendiri di formulir mana pun.
            </p>
            <input
              type="text"
              value={targetName}
              onChange={(e) => setTargetName(e.target.value)}
              placeholder="Nama akun / merek yang mengontak"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username (mis. @cs_resmi)"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              />
              <input
                type="text"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Nomor pengirim (opsional)"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              />
            </div>
            <input
              type="text"
              value={profileUrl}
              onChange={(e) => setProfileUrl(e.target.value)}
              placeholder="URL Profil Media Sosial"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <input
              type="text"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="URL Situs / Tautan yang diterima (mis. https://bit.ly/...)"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <textarea
              rows={3}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Salin isi pesan mencurigakan yang Anda terima (mis. ajakan instal file .apk atau minta OTP)..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            {error && <p className="text-red-300">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-2.5 font-bold text-white cursor-pointer"
            >
              {busy ? 'Menganalisis Indikator...' : 'Periksa Risiko Keamanan Sekarang'}
            </button>
          </form>
        </div>

        {/* Right: Detailed Risk Analysis Output & History */}
        <div className="lg:col-span-7 space-y-4">
          {latestScan ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {latestScan.riskScore >= 40 ? (
                    <ShieldAlert className="w-6 h-6 text-red-400" />
                  ) : latestScan.riskScore >= 15 ? (
                    <AlertTriangle className="w-6 h-6 text-amber-400" />
                  ) : (
                    <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  )}
                  <div>
                    <p className="text-[11px] text-slate-400">Status Tingkat Risiko</p>
                    <h2 className="text-lg font-extrabold text-white">{latestScan.riskLevel}</h2>
                  </div>
                </div>
                <span className="font-mono-tabular text-lg font-extrabold text-blue-300">
                  Skor Indikator: {latestScan.riskScore}/100
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 space-y-1.5">
                  <p className="font-bold text-white">Alasan Pemeriksaan</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-300">
                    {latestScan.reasonsJson.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 space-y-1.5">
                  <p className="font-bold text-white">Indikator Teknis Ditemukan</p>
                  <ul className="list-disc pl-4 space-y-1 text-amber-200">
                    {latestScan.indicatorsJson.map((ind, i) => (
                      <li key={i}>{ind}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-800/40 bg-[#071224] p-3.5 space-y-1.5">
                <p className="font-bold text-emerald-400">Langkah Perlindungan Diri</p>
                <ul className="list-disc pl-4 space-y-1 text-slate-300">
                  {latestScan.protectionStepsJson.map((st, i) => (
                    <li key={i}>{st}</li>
                  ))}
                </ul>
              </div>

              <div className="text-[11px] text-slate-400 space-y-1">
                <p><strong>Sumber Data:</strong> {latestScan.sourceLabel}</p>
                <p><strong>Waktu Pemeriksaan:</strong> {new Date(latestScan.scannedAt).toLocaleString('id-ID')}</p>
                <p className="text-slate-300"><strong>Batasan Pemeriksaan:</strong> {latestScan.limitationNote}</p>
              </div>

              {firebaseUser && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={handleAiExplain}
                    disabled={aiBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 font-bold text-white cursor-pointer"
                  >
                    <Bot className="w-4 h-4" /> {aiBusy ? 'Memuat Penjelasan AI...' : 'Minta Penjelasan Edukatif AI'}
                  </button>
                  {aiExplain && (
                    <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {aiExplain}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 text-xs text-slate-300 space-y-2">
              <p className="font-bold text-white text-sm">Siap Memeriksa Keamanan Tautan & Pesan</p>
              <p>
                Masukkan URL situs web, tautan profil media sosial, username, atau isi pesan yang mencurigakan di sebelah kiri. Sistem akan memeriksa domain punycode/homoglyph, pemendek tautan, penyamaran merek resmi, tautan HTTP tanpa enkripsi, permintaan OTP/PIN, serta berkas berbahaya seperti `.apk`.
              </p>
            </div>
          )}

          {history.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
              <h3 className="font-bold text-white">Riwayat Pemeriksaan Terakhir ({history.length})</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLatestScan(item)}
                    className="w-full text-left rounded-xl border border-slate-800 bg-[#071224] hover:border-blue-500/60 p-3 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        {item.targetName || item.websiteUrl || item.profileUrl || item.username || `Scan #${item.id}`}
                      </p>
                      <p className="text-[11px] text-slate-400">{item.riskLevel}</p>
                    </div>
                    <span className="font-mono-tabular font-bold text-blue-300 shrink-0">{item.riskScore}/100</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
