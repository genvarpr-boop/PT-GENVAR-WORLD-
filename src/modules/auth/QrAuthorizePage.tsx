import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogIn, QrCode, ShieldCheck, Smartphone, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { DivisionEmblem } from '../../components/BrandLogos.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { playPortalSfx } from './AuthAudioEngine.ts';

interface QrAuthorizePageProps {
  initialCode?: string;
  onBackHome: () => void;
}

export const QrAuthorizePage: React.FC<QrAuthorizePageProps> = ({
  initialCode,
  onBackHome,
}) => {
  const { isAuthenticated, dbUser, signInWithGoogle, authFetch, authError } = useAuth();
  const { authPortalLogoUrl, activeConfig } = useSiteConfig();

  const [qrToken, setQrToken] = useState(() => {
    if (initialCode) return initialCode;
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      return p.get('code')?.trim() || '';
    }
    return '';
  });
  const [scanStatus, setScanStatus] = useState<'idle' | 'scanned' | 'verified' | 'error'>('idle');
  const [message, setMessage] = useState<string>('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!qrToken) return;
    fetch('/api/auth-portal/qr/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qrToken }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (r.ok) {
          setScanStatus(d.status === 'verified' ? 'verified' : 'scanned');
          setMessage('Kode QR terdeteksi. Konfirmasikan persetujuan perangkat di bawah ini.');
        } else {
          setScanStatus('error');
          setMessage(d?.error || 'Kode QR tidak valid atau kedaluwarsa.');
        }
      })
      .catch(() => {
        setScanStatus('error');
        setMessage('Gagal menghubungi server QR Authorization.');
      });
  }, [qrToken]);

  const handleApproveQr = async () => {
    if (!qrToken) return;
    setBusy(true);
    setMessage('');
    try {
      const res = await authFetch('/api/auth-portal/qr/authorize', {
        method: 'POST',
        body: JSON.stringify({ qrToken }),
      });
      const d = await res.json();
      if (!res.ok) {
        setScanStatus('error');
        setMessage(d?.error || 'Otorisasi QR ditolak.');
        return;
      }
      setScanStatus('verified');
      playPortalSfx('verify_success', true);
      setMessage('Otorisasi berhasil! Perangkat tujuan akan otomatis masuk ke PT GENVAR WORLD.');
    } catch {
      setScanStatus('error');
      setMessage('Terjadi gangguan koneksi saat mengotorisasi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-cyan-500/35 bg-[#070E20] p-6 shadow-2xl space-y-5">
        <div className="flex flex-col items-center text-center gap-3">
          <DivisionEmblem
            divisionId="pt_genvar_world"
            size={56}
            customUrl={authPortalLogoUrl || activeConfig.customSiteLogoUrl || undefined}
          />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              PT GENVAR WORLD · CROSS-DEVICE QR AUTH
            </p>
            <h2 className="text-lg font-extrabold text-white mt-0.5">
              Otorisasi Login Kode QR
            </h2>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#040712] p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-cyan-400" />
              Token Sesi QR
            </span>
            <span className="font-mono text-cyan-300 truncate max-w-[180px]">
              {qrToken || 'Tidak ada kode'}
            </span>
          </div>
          {!qrToken && (
            <input
              type="text"
              value={qrToken}
              onChange={(e) => setQrToken(e.target.value.trim())}
              placeholder="Tempel token QR (pgwqr_...)"
              className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-2 text-xs text-white"
            />
          )}
        </div>

        {message && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
              scanStatus === 'error'
                ? 'border-rose-700 bg-rose-950/60 text-rose-200'
                : scanStatus === 'verified'
                ? 'border-emerald-700 bg-emerald-950/60 text-emerald-200'
                : 'border-blue-600/50 bg-blue-950/40 text-blue-100'
            }`}
          >
            {scanStatus === 'error' ? (
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{message}</span>
          </div>
        )}

        {authError && (
          <div className="rounded-xl border border-rose-700 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
            {authError}
          </div>
        )}

        {!isAuthenticated ? (
          <div className="rounded-xl border border-blue-500/40 bg-[#040712] p-4 space-y-3 text-center">
            <p className="text-xs text-slate-300 leading-relaxed">
              Masuk di perangkat ini dengan akun Google resmi Anda untuk menyetujui permintaan QR Login di layar lain.
            </p>
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Masuk dengan Google di Perangkat Ini</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-800 bg-[#040712] p-3.5 flex items-center gap-3">
              <Smartphone className="w-5 h-5 text-emerald-400 shrink-0" />
              <div className="min-w-0 text-xs">
                <p className="font-bold text-white truncate">
                  {dbUser?.displayName || 'Akun Terverifikasi'}
                </p>
                <p className="text-slate-400 truncate">{dbUser?.email}</p>
              </div>
            </div>

            {scanStatus !== 'verified' && (
              <button
                type="button"
                disabled={busy || !qrToken || scanStatus === 'error'}
                onClick={handleApproveQr}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-600 hover:opacity-95 disabled:opacity-50 px-4 py-3 text-xs font-extrabold text-white cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{busy ? 'Mengotorisasi...' : 'Izinkan Login Perangkat Tujuan'}</span>
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onBackHome}
          className="w-full rounded-xl border border-slate-800 bg-slate-900/70 hover:bg-slate-800 py-2.5 text-xs font-semibold text-slate-300 cursor-pointer"
        >
          Kembali ke PT GENVAR WORLD
        </button>
      </div>
    </div>
  );
};
