import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { SuiteModuleShell } from '../../components/suite51/SuiteModuleShell.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import type { ModuleId } from '../../types/ecosystem.ts';

interface HeaderCheckResult {
  targetUrl: string;
  hostname: string;
  statusCode: number;
  fetchError: string;
  score: number;
  passedCount: number;
  totalChecks: number;
  checks: Array<{
    name: string;
    present: boolean;
    value: string;
    recommendation: string;
  }>;
  checkedAt: string;
  disclaimer: string;
}

export const GenvarEthicalHackerPage: React.FC<{
  onBackHome: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
}> = ({ onBackHome, onNavigateEcosystem }) => {
  const { firebaseUser } = useAuth();
  const [targetUrl, setTargetUrl] = useState('');
  const [authorizedConfirmed, setAuthorizedConfirmed] = useState(false);
  const [checkingSite, setCheckingSite] = useState(false);
  const [siteError, setSiteError] = useState('');
  const [siteResult, setSiteResult] = useState<HeaderCheckResult | null>(null);

  // Local-only Password Strength Lab (never transmitted or stored)
  const [samplePass, setSamplePass] = useState('');

  // Defensive AI Mentor
  const [secQuestion, setSecQuestion] = useState('');
  const [secAnswer, setSecAnswer] = useState('');
  const [secProvider, setSecProvider] = useState('');
  const [askingSec, setAskingSec] = useState(false);

  const passwordMetrics = useMemo(() => {
    const p = samplePass;
    let pool = 0;
    if (/[a-z]/.test(p)) pool += 26;
    if (/[A-Z]/.test(p)) pool += 26;
    if (/[0-9]/.test(p)) pool += 10;
    if (/[^A-Za-z0-9]/.test(p)) pool += 32;
    const entropyBits = p.length && pool ? Math.round(p.length * Math.log2(pool)) : 0;
    const checks = [
      { label: 'Minimal 12 karakter', ok: p.length >= 12 },
      { label: 'Huruf besar & kecil', ok: /[A-Z]/.test(p) && /[a-z]/.test(p) },
      { label: 'Mengandung angka', ok: /[0-9]/.test(p) },
      { label: 'Mengandung simbol unik', ok: /[^A-Za-z0-9]/.test(p) },
    ];
    let rating = 'Belum diisi';
    if (p.length > 0) {
      if (entropyBits < 40) rating = 'Lemah (Mudah ditebak)';
      else if (entropyBits < 65) rating = 'Sedang (Perlu diperpanjang)';
      else if (entropyBits < 85) rating = 'Kuat';
      else rating = 'Sangat Kuat';
    }
    return { entropyBits, checks, rating };
  }, [samplePass]);

  const handleRunSecurityCheck = async (e: React.FormEvent, reload: () => Promise<void>) => {
    e.preventDefault();
    if (!firebaseUser) {
      setSiteError('Silakan login dengan Google terlebih dahulu untuk menjalankan pemeriksaan berizin.');
      return;
    }
    setCheckingSite(true);
    setSiteError('');
    setSiteResult(null);
    try {
      const res = await megaApiFetch<HeaderCheckResult>('/api/suite51/security-check', {
        method: 'POST',
        body: JSON.stringify({ url: targetUrl, authorizedConfirmed }),
      });
      setSiteResult(res);
      await reload();
    } catch (err) {
      setSiteError(err instanceof Error ? err.message : 'Pemeriksaan gagal dijalankan.');
    } finally {
      setCheckingSite(false);
    }
  };

  const handleAskSecurityMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      setSiteError('Login terlebih dahulu untuk konsultasi keamanan defensif.');
      return;
    }
    if (!secQuestion.trim()) return;
    setAskingSec(true);
    setSiteError('');
    try {
      const res = await megaApiFetch<{ text: string; providerLabel: string }>(
        '/api/suite51/ai-assist',
        {
          method: 'POST',
          body: JSON.stringify({
            prompt: `Jelaskan secara defensif dan edukatif (hanya untuk pengamanan sistem legal): ${secQuestion}`,
            mode: 'security_mentor',
            moduleSlug: 'genvar_ethical_hacker',
          }),
        }
      );
      setSecAnswer(res.text);
      setSecProvider(res.providerLabel);
    } catch (err) {
      setSiteError(err instanceof Error ? err.message : 'Mentor AI tidak merespons.');
    } finally {
      setAskingSec(false);
    }
  };

  return (
    <SuiteModuleShell
      moduleSlug="genvar_ethical_hacker"
      onBackHome={onBackHome}
      onNavigateEcosystem={onNavigateEcosystem}
      extraTabs={[{ id: 'lab_tools', label: 'Lab Header & Edukasi Sandi' }]}
      renderWorkspace={({ data, reload, activeExtraTab, openDetail }) => {
        if (activeExtraTab === 'lab_tools') {
          return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Authorized Website Security Header Checker */}
              <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-400" />
                    Website Security Header Checker (Legal & Pasif)
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Hanya memeriksa header HTTP keamanan (HTTPS, HSTS, CSP, X-Frame-Options, nosniff, Referrer-Policy) pada domain milik Anda atau yang memiliki izin tertulis. IP lokal/privat otomatis diblokir.
                  </p>
                </div>

                <form onSubmit={(e) => handleRunSecurityCheck(e, reload)} className="space-y-3">
                  <input
                    type="text"
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="https://domain-anda.com"
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-4 py-2.5 text-sm text-white"
                  />
                  <label className="flex items-start gap-2 text-xs text-amber-200 bg-amber-950/30 border border-amber-700/40 rounded-xl p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={authorizedConfirmed}
                      onChange={(e) => setAuthorizedConfirmed(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      Saya menyatakan domain di atas adalah milik saya sendiri atau saya telah memperoleh izin tertulis resmi dari pemilik sistem untuk melakukan pemeriksaan header pasif.
                    </span>
                  </label>
                  <button
                    type="submit"
                    disabled={checkingSite}
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                  >
                    {checkingSite ? 'Memeriksa Header...' : 'Periksa Header Keamanan'}
                  </button>
                </form>

                {siteError && (
                  <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800 rounded-lg px-3 py-2">
                    {siteError}
                  </p>
                )}

                {siteResult && (
                  <div className="rounded-xl border border-slate-700 bg-[#071224] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-cyan-400 font-semibold">{siteResult.hostname}</p>
                        <p className="text-sm font-bold text-white font-mono-tabular">
                          Skor Header Keamanan: {siteResult.score}% ({siteResult.passedCount}/{siteResult.totalChecks})
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        HTTP Status: {siteResult.statusCode || 'N/A'}
                      </span>
                    </div>
                    {siteResult.fetchError && (
                      <p className="text-xs text-amber-300">Catatan koneksi: {siteResult.fetchError}</p>
                    )}
                    <div className="space-y-2">
                      {siteResult.checks.map((c) => (
                        <div
                          key={c.name}
                          className="rounded-lg border border-slate-800 bg-[#0B1A33] p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span className="text-white">{c.name}</span>
                            <span className={c.present ? 'text-emerald-400' : 'text-amber-400'}>
                              {c.present ? 'TERPASANG' : 'BELUM ADA'}
                            </span>
                          </div>
                          <p className="text-slate-400 truncate mt-0.5">{c.value}</p>
                          {!c.present && (
                            <p className="text-cyan-300 mt-1">Rekomendasi: {c.recommendation}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Client-Side Only Password Entropy Lab */}
              <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <KeyRound className="w-5 h-5 text-cyan-400" />
                    Edukasi Kekuatan Kata Sandi (100% Lokal di Browser)
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Uji pola kata sandi dummy secara lokal. Jangan gunakan kata sandi bank atau akun asli Anda. Input ini tidak pernah dikirim atau disimpan ke server.
                  </p>
                </div>

                <input
                  type="text"
                  value={samplePass}
                  onChange={(e) => setSamplePass(e.target.value)}
                  placeholder="Ketik contoh kata sandi uji coba (mis: P@sswordLatihan2026!)"
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-4 py-2.5 text-sm text-white"
                />

                <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Estimasi Entropi:</span>
                    <strong className="text-cyan-300 font-mono-tabular">{passwordMetrics.entropyBits} bit</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Penilaian:</span>
                    <strong className="text-emerald-300">{passwordMetrics.rating}</strong>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
                    {passwordMetrics.checks.map((ck) => (
                      <div key={ck.label} className="flex items-center gap-1.5">
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${ck.ok ? 'text-emerald-400' : 'text-slate-600'}`}
                        />
                        <span className={ck.ok ? 'text-white' : 'text-slate-500'}>{ck.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2.5">
                  <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Bot className="w-4 h-4 text-cyan-400" />
                    Mentor Keamanan Siber Defensif AI
                  </h3>
                  <form onSubmit={handleAskSecurityMentor} className="flex gap-2">
                    <input
                      type="text"
                      value={secQuestion}
                      onChange={(e) => setSecQuestion(e.target.value)}
                      placeholder="Contoh: Bagaimana cara mencegah SQL Injection & XSS di aplikasi web?"
                      className="flex-1 rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={askingSec}
                      className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                    >
                      {askingSec ? 'Memuat...' : 'Tanya'}
                    </button>
                  </form>
                  {secAnswer && (
                    <div className="rounded-lg border border-slate-700 bg-[#0B1A33] p-3 text-xs text-slate-200 whitespace-pre-line">
                      <p className="text-[10px] text-cyan-400 font-semibold mb-1">{secProvider}</p>
                      {secAnswer}
                    </div>
                  )}
                </div>
              </section>
            </div>
          );
        }

        // Default Workspace: Cybersecurity Academy + Checklist + Quick Lab Access
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-emerald-700/50 bg-[#0B1A33] p-4 space-y-1">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <p className="text-sm font-bold text-white">Prinsip Etika & Legalitas</p>
                <p className="text-xs text-slate-300">
                  Hanya untuk pertahanan siber, pencegahan phishing, dan audit situs milik sendiri atau berizin tertulis.
                </p>
              </div>
              <div className="rounded-2xl border border-cyan-700/50 bg-[#0B1A33] p-4 space-y-1">
                <Lock className="w-5 h-5 text-cyan-400" />
                <p className="text-sm font-bold text-white">Pemeriksaan Header Aman</p>
                <p className="text-xs text-slate-300">
                  Cek TLS/HSTS/CSP pada tab Lab Header & Edukasi Sandi tanpa tindakan intrusif.
                </p>
              </div>
              <div className="rounded-2xl border border-amber-700/50 bg-[#0B1A33] p-4 space-y-1">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                <p className="text-sm font-bold text-white">Kepatuhan UU ITE & BSSN</p>
                <p className="text-xs text-slate-300">
                  Larangan keras terhadap malware, pencurian kredensial, DDoS, atau peretasan tanpa izin.
                </p>
              </div>
            </div>

            <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                Kurikulum Akademi Keamanan Siber & Daftar Cek Pentest Legal
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-800 bg-[#071224] p-4 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <span className="text-[11px] font-semibold text-emerald-400">{item.category}</span>
                      <h3 className="text-sm font-bold text-white mt-0.5">{item.title}</h3>
                      <p className="text-xs text-slate-300 mt-1 line-clamp-2">{item.summary}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-[11px] text-slate-400">{item.sourceName}</span>
                      <button
                        onClick={() => openDetail(item)}
                        className="text-xs font-bold text-cyan-400 hover:underline cursor-pointer"
                      >
                        Pelajari Materi →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <div className="rounded-xl border border-rose-800/50 bg-rose-950/20 p-4 flex items-start gap-2.5 text-xs text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>
                Peringatan Kepatuhan: Modul ini tidak menyediakan alat eksploitasi ilegal, brute-force, atau malware. Gunakan hanya untuk mengamankan infrastruktur Anda secara sah.
              </span>
            </div>
          </div>
        );
      }}
    />
  );
};
