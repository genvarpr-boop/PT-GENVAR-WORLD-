import React, { useState } from 'react';
import { Bot, Send, ShieldCheck } from 'lucide-react';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type { GenvarAppItem } from '../../types/ecosystem.ts';

interface AppWorldAiPanelProps {
  apps: GenvarAppItem[];
  isAuthenticated: boolean;
  defaultDeviceOs: string;
}

const AI_MODES = [
  { id: 'recommend', label: 'Rekomendasi Aplikasi' },
  { id: 'compare', label: 'Bandingkan 2 Aplikasi' },
  { id: 'alternatives', label: 'Alternatif Gratis' },
  { id: 'compatibility', label: 'Cek Kompatibilitas OS' },
  { id: 'safety_check', label: 'Deteksi Keamanan & Aplikasi Palsu' },
] as const;

export const AppWorldAiPanel: React.FC<AppWorldAiPanelProps> = ({
  apps,
  isAuthenticated,
  defaultDeviceOs,
}) => {
  const [mode, setMode] = useState<(typeof AI_MODES)[number]['id']>('recommend');
  const [query, setQuery] = useState('');
  const [deviceOs, setDeviceOs] = useState(defaultDeviceOs === 'all' ? 'Android & Windows' : defaultDeviceOs);
  const [compareA, setCompareA] = useState<number>(apps[0]?.id || 0);
  const [compareB, setCompareB] = useState<number>(apps[1]?.id || 0);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState('');
  const [modelUsed, setModelUsed] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setErrorMsg('Silakan masuk dengan akun PT GENVAR WORLD untuk menggunakan GENVAR AI APP ASSISTANT.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await megaApiFetch<{ answer: string; model: string }>(
        '/api/app-world/ai-assistant',
        {
          method: 'POST',
          body: JSON.stringify({
            mode,
            query,
            deviceOs,
            compareAppIds: mode === 'compare' ? [compareA, compareB].filter(Boolean) : [],
          }),
        }
      );
      setAnswer(res.answer);
      setModelUsed(res.model);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses permintaan AI.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">GENVAR AI APP ASSISTANT</h3>
            <p className="text-xs text-slate-400">
              Rekomendasi aplikasi, perbandingan fitur, alternatif gratis, cek kompatibilitas OS & keamanan tautan.
            </p>
          </div>
        </div>
        <span className="text-xs text-emerald-400 inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          Powered by GENVAR AI
        </span>
      </div>

      {/* Interactive Mode Selector */}
      <div className="flex flex-wrap gap-1.5">
        {AI_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              mode === m.id
                ? 'bg-blue-600 text-white'
                : 'border border-slate-700 bg-[#071224] text-slate-300 hover:text-white'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleAsk} className="space-y-3">
        {mode === 'compare' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={compareA}
              onChange={(e) => setCompareA(Number(e.target.value))}
              aria-label="Aplikasi Pertama"
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            >
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.developerName})
                </option>
              ))}
            </select>
            <select
              value={compareB}
              onChange={(e) => setCompareB(Number(e.target.value))}
              aria-label="Aplikasi Kedua"
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            >
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.developerName})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={deviceOs}
            onChange={(e) => setDeviceOs(e.target.value)}
            aria-label="Sistem Operasi Perangkat"
            className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2.5 text-xs text-white"
          >
            <option value="Android">Android</option>
            <option value="iPhone / iPad (iOS)">iPhone / iPad (iOS)</option>
            <option value="Windows 10/11">Windows PC</option>
            <option value="macOS Apple Silicon">macOS</option>
            <option value="Linux">Linux</option>
            <option value="Web Browser">Web Browser</option>
          </select>

          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              mode === 'safety_check'
                ? 'Contoh: Bagaimana membedakan aplikasi WhatsApp resmi vs modifikasi berbahaya?'
                : mode === 'alternatives'
                ? 'Contoh: Alternatif gratis pengganti Adobe Photoshop di Windows/Web'
                : 'Contoh: Rekomendasikan aplikasi edit video ringan tanpa watermark untuk Android'
            }
            className="sm:col-span-2 rounded-xl border border-slate-700 bg-[#071224] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500"
          />

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            {loading ? 'Menganalisis...' : 'Tanya GENVAR AI'}
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3.5 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {answer && (
        <div className="rounded-xl border border-blue-500/40 bg-[#071224] p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-bold text-emerald-400">Hasil Analisis GENVAR AI</span>
            <span>{modelUsed}</span>
          </div>
          <div className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
            {answer}
          </div>
        </div>
      )}
    </div>
  );
};
