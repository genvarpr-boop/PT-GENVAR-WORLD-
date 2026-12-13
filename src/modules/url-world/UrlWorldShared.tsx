import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Bot,
  Camera,
  Check,
  ClipboardPaste,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Globe,
  History,
  Languages,
  Link2,
  QrCode,
  Settings,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { megaApiFetch } from '../../components/mega/mega-types.ts';

export type UrlWorldTabId =
  | 'browser'
  | 'paste_url'
  | 'copy_link'
  | 'link_center'
  | 'smart_shopping'
  | 'image_search'
  | 'global_search'
  | 'global_language'
  | 'download_center'
  | 'ai_assistant'
  | 'bookmark'
  | 'history'
  | 'creator_link'
  | 'personal_center'
  | 'settings';

export const URL_WORLD_PRIMARY_BUTTONS: Array<{
  id: UrlWorldTabId;
  num: number;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'browser', num: 1, label: 'BROWSER', shortDesc: 'Multi-Tab & Safe Inspect', icon: Globe },
  { id: 'paste_url', num: 2, label: 'TEMPEL URL', shortDesc: 'Paste & Cek Tautan', icon: ClipboardPaste },
  { id: 'copy_link', num: 3, label: 'SALIN TAUTAN', shortDesc: 'Copy Aktif / Short Link', icon: Copy },
  { id: 'link_center', num: 4, label: 'LINK CENTER', shortDesc: '17 Kategori & QR Code', icon: Link2 },
  { id: 'smart_shopping', num: 5, label: 'SMART SHOPPING', shortDesc: 'Banding Harga Global', icon: ShoppingBag },
  { id: 'image_search', num: 6, label: 'CARI DARI SCREENSHOT', shortDesc: 'Kamera, Paste & Crop AI', icon: Camera },
  { id: 'global_search', num: 7, label: 'GLOBAL SEARCH', shortDesc: 'Discover & Portal Dunia', icon: Compass },
  { id: 'global_language', num: 8, label: 'GLOBAL LANGUAGE', shortDesc: 'Bahasa, Kurs & Zona Waktu', icon: Languages },
  { id: 'download_center', num: 9, label: 'DOWNLOAD CENTER', shortDesc: 'Unduhan Legal & Aman', icon: Download },
  { id: 'ai_assistant', num: 10, label: 'AI LINK ASSISTANT', shortDesc: 'GENVAR AI Helper', icon: Bot },
  { id: 'bookmark', num: 11, label: 'BOOKMARK', shortDesc: 'Favorit & Homepage', icon: Bookmark },
  { id: 'history', num: 12, label: 'RIWAYAT', shortDesc: 'History & Mode Privasi', icon: History },
  { id: 'creator_link', num: 13, label: 'CREATOR LINK', shortDesc: 'Link-in-Bio + QR', icon: Sparkles },
  { id: 'personal_center', num: 14, label: 'PERSONAL CENTER', shortDesc: 'Profil & Sinkronisasi', icon: User },
  { id: 'settings', num: 15, label: 'SETTINGS', shortDesc: 'Preferensi & Admin', icon: Settings },
];

export const URL_WORLD_CATEGORIES_17 = [
  'Website',
  'Media sosial',
  'Toko online',
  'Marketplace',
  'Video dan streaming',
  'Musik',
  'Berita',
  'Pendidikan',
  'Game',
  'Aplikasi',
  'Peta dan perjalanan',
  'Teknologi',
  'Pemerintahan',
  'Perbankan',
  'Bisnis',
  'Hiburan',
  'Layanan internasional',
] as const;

export function formatWorldCurrency(
  amountUsd: number,
  currencyCode: string,
  rates: Record<string, number>
): string {
  const code = (currencyCode || 'IDR').toUpperCase();
  const rate = rates[code] || (code === 'USD' ? 1 : 15850);
  const converted = (Number(amountUsd) || 0) * rate;
  try {
    return new Intl.NumberFormat(code === 'IDR' ? 'id-ID' : 'en-US', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: code === 'IDR' || code === 'JPY' || code === 'KRW' ? 0 : 2,
    }).format(converted);
  } catch {
    return `${code} ${converted.toFixed(2)}`;
  }
}

export function formatTimezoneClock(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: timezone || 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return new Date().toLocaleTimeString('id-ID');
  }
}

export const GenvarUrlWorldLogo: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'lg' }) => {
  const dim = size === 'lg' ? 'w-12 h-12' : 'w-8 h-8';
  return (
    <div
      className={`${dim} relative rounded-2xl bg-gradient-to-br from-blue-600 via-blue-700 to-emerald-500 p-0.5 shadow-lg shadow-blue-500/30 shrink-0`}
    >
      <div className="w-full h-full rounded-[14px] bg-slate-950/95 flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(59,130,246,0.45),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(16,185,129,0.4),transparent_55%)]" />
        <svg viewBox="0 0 40 40" className="w-7 h-7 relative z-10" aria-hidden="true">
          <circle cx="20" cy="20" r="14" fill="none" stroke="#38BDF8" strokeWidth="2.2" />
          <ellipse cx="20" cy="20" rx="7" ry="14" fill="none" stroke="#10B981" strokeWidth="1.8" />
          <path d="M6 20 H34" stroke="#E2E8F0" strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M15 24 L25 14 M20 14 H25 V19"
            fill="none"
            stroke="#34D399"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
};

interface QrModalProps {
  text: string;
  title?: string;
  onClose: () => void;
}

export const QrCodeModal: React.FC<QrModalProps> = ({ text, title, onClose }) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    megaApiFetch<{ dataUrl: string }>('/api/url-world/qr', {
      method: 'POST',
      body: JSON.stringify({ text }),
    })
      .then((res) => {
        if (!cancelled) setDataUrl(res.dataUrl);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Gagal membuat QR Code');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [text]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-blue-500/40 bg-[#0B1A33] text-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-gradient-to-r from-blue-900/50 to-emerald-900/40">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-sm">{title || 'QR Code Resmi GENVAR URL WORLD'}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 flex flex-col items-center gap-4">
          {loading ? (
            <div className="w-60 h-60 rounded-xl bg-slate-900 animate-pulse flex items-center justify-center text-xs text-slate-400">
              Menghasilkan QR Code...
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 text-center">
              {error}
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-white shadow-xl">
              <img src={dataUrl} alt="QR Code GENVAR URL WORLD" className="w-60 h-60 object-contain" />
            </div>
          )}
          <div className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs text-slate-300 break-all text-center">
            {text}
          </div>
          <div className="w-full flex flex-wrap gap-2 justify-center">
            {dataUrl && (
              <a
                href={dataUrl}
                download={`genvar-qr-${Date.now()}.png`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
              >
                <Download className="w-4 h-4" />
                Unduh PNG
              </a>
            )}
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Tersalin!' : 'Salin Tautan'}
            </button>
            <a
              href={text}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
            >
              <ExternalLink className="w-4 h-4" />
              Buka Tautan
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
