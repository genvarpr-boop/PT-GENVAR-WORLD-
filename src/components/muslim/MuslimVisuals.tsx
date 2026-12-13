import React from 'react';
import {
  BookOpen,
  Calendar,
  Compass,
  Feather,
  Globe,
  Headphones,
  HeartHandshake,
  Home,
  Mic,
  Moon,
  Radio,
  ScrollText,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { MuslimIconKey } from '../../types/ecosystem.ts';

export const CITY_PRESETS = [
  { label: 'Jakarta, Indonesia', countryCode: 'ID', lat: -6.2088, lng: 106.8456, tz: 'Asia/Jakarta' },
  { label: 'Bandung, Indonesia', countryCode: 'ID', lat: -6.9175, lng: 107.6191, tz: 'Asia/Jakarta' },
  { label: 'Surabaya, Indonesia', countryCode: 'ID', lat: -7.2575, lng: 112.7521, tz: 'Asia/Jakarta' },
  { label: 'Yogyakarta, Indonesia', countryCode: 'ID', lat: -7.7956, lng: 110.3695, tz: 'Asia/Jakarta' },
  { label: 'Medan, Indonesia', countryCode: 'ID', lat: 3.5952, lng: 98.6722, tz: 'Asia/Jakarta' },
  { label: 'Banda Aceh, Indonesia', countryCode: 'ID', lat: 5.5483, lng: 95.3238, tz: 'Asia/Jakarta' },
  { label: 'Makassar, Indonesia', countryCode: 'ID', lat: -5.1477, lng: 119.4327, tz: 'Asia/Makassar' },
  { label: 'Balikpapan, Indonesia', countryCode: 'ID', lat: -1.2379, lng: 116.8529, tz: 'Asia/Makassar' },
  { label: 'Jayapura, Indonesia', countryCode: 'ID', lat: -2.5916, lng: 140.669, tz: 'Asia/Jayapura' },
  { label: 'Mekah Al-Mukarramah, SA', countryCode: 'SA', lat: 21.4225, lng: 39.8262, tz: 'Asia/Riyadh' },
  { label: 'Madinah Al-Munawwarah, SA', countryCode: 'SA', lat: 24.4672, lng: 39.6112, tz: 'Asia/Riyadh' },
  { label: 'Kuala Lumpur, Malaysia', countryCode: 'MY', lat: 3.139, lng: 101.6869, tz: 'Asia/Kuala_Lumpur' },
  { label: 'Singapura', countryCode: 'SG', lat: 1.3521, lng: 103.8198, tz: 'Asia/Singapore' },
  { label: 'Kairo, Mesir', countryCode: 'EG', lat: 30.0444, lng: 31.2357, tz: 'Africa/Cairo' },
  { label: 'Tokyo, Jepang', countryCode: 'JP', lat: 35.6762, lng: 139.6503, tz: 'Asia/Tokyo' },
  { label: 'London, Inggris', countryCode: 'GB', lat: 51.5072, lng: -0.1276, tz: 'Europe/London' },
];

export const CALCULATION_METHODS = [
  { id: 20, name: 'Kemenag RI (Indonesia)' },
  { id: 11, name: 'MUIS (Singapura)' },
  { id: 17, name: 'JAKIM (Malaysia)' },
  { id: 3, name: 'Muslim World League (MWL)' },
  { id: 4, name: 'Umm Al-Qura (Mekah)' },
  { id: 5, name: 'Egyptian General Authority' },
  { id: 2, name: 'ISNA (Amerika Utara)' },
];

export const ISLAMIC_HOLIDAYS = [
  { hijriDate: '1 Muharram', name: 'Tahun Baru Islam', description: 'Awal tahun Hijriah mengenang hijrah Rasulullah SAW dari Mekah ke Madinah.' },
  { hijriDate: '10 Muharram', name: 'Hari Asyura', description: 'Disunahkan berpuasa Asyura (disertai Tasu’a 9 Muharram) sesuai teladan Nabi SAW.' },
  { hijriDate: '12 Rabiulawal', name: 'Maulid Nabi Muhammad SAW', description: 'Momentum mengingat kelahiran, akhlak, serta memperbanyak shalawat kepada Nabi SAW.' },
  { hijriDate: '27 Rajab', name: 'Isra Mikraj Nabi SAW', description: 'Peristiwa agung perjalanan malam dan turunnya perintah salat lima waktu.' },
  { hijriDate: '15 Syakban', name: 'Nisfu Syakban', description: 'Pertengahan bulan Syakban menjelang datangnya bulan suci Ramadan.' },
  { hijriDate: '1 Ramadan', name: 'Awal Puasa Ramadan', description: 'Dimulainya ibadah puasa wajib Ramadan selama sebulan penuh.' },
  { hijriDate: '17 Ramadan', name: 'Nuzulul Qur’an', description: 'Peringatan turunnya wahyu pertama Al-Qur’an di Gua Hira (QS. Al-‘Alaq: 1–5).' },
  { hijriDate: '21–29 Ramadan (Ganjil)', name: 'Malam Lailatulqadar', description: 'Malam penuh kemuliaan yang lebih baik daripada seribu bulan pada sepuluh malam terakhir.' },
  { hijriDate: '1 Syawal', name: 'Hari Raya Idulfitri', description: 'Hari kemenangan setelah menunaikan puasa Ramadan dan menunaikan zakat fitrah.' },
  { hijriDate: '9 Dzulhijjah', name: 'Hari Arafah', description: 'Puncak ibadah haji di Padang Arafah dan puasa sunah Arafah bagi yang tidak berhaji.' },
  { hijriDate: '10 Dzulhijjah', name: 'Hari Raya Iduladha', description: 'Salat Id dan penyembelihan hewan kurban meneladani Nabi Ibrahim AS & Ismail AS.' },
  { hijriDate: '11–13 Dzulhijjah', name: 'Hari Tasyrik', description: 'Tiga hari mulia setelah Iduladha yang diharamkan berpuasa dan dianjurkan bertakbir.' },
];

export const MUSLIM_DAILY_QUOTES = [
  {
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    translation: 'Ingatlah, hanya dengan mengingat Allah hati menjadi tenteram.',
    source: 'QS. Ar-Ra’d: 28',
  },
  {
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    translation: 'Maka sesungguhnya bersama kesulitan ada kemudahan. Sesungguhnya bersama kesulitan itu ada kemudahan.',
    source: 'QS. Al-Insyirah: 5–6',
  },
  {
    arabic: 'خَيْرُ النَّاسِ أَنْفَعُهُمْ لِلنَّاسِ',
    translation: 'Sebaik-baik manusia adalah yang paling bermanfaat bagi manusia lainnya.',
    source: 'HR. Ahmad & Thabrani (Hasan)',
  },
];

export const HIJAIYAH_LETTERS = [
  { ar: 'ا', name: 'Alif', latin: 'A / —' },
  { ar: 'ب', name: 'Ba', latin: 'B' },
  { ar: 'ت', name: 'Ta', latin: 'T' },
  { ar: 'ث', name: 'Tsa', latin: 'Ts' },
  { ar: 'ج', name: 'Jim', latin: 'J' },
  { ar: 'ح', name: 'Ha', latin: 'H' },
  { ar: 'خ', name: 'Kha', latin: 'Kh' },
  { ar: 'د', name: 'Dal', latin: 'D' },
  { ar: 'ذ', name: 'Dzal', latin: 'Dz' },
  { ar: 'ر', name: 'Ra', latin: 'R' },
  { ar: 'ز', name: 'Zai', latin: 'Z' },
  { ar: 'س', name: 'Sin', latin: 'S' },
  { ar: 'ش', name: 'Syin', latin: 'Sy' },
  { ar: 'ص', name: 'Shad', latin: 'Sh' },
  { ar: 'ض', name: 'Dhad', latin: 'Dh' },
  { ar: 'ط', name: 'Tha', latin: 'Th' },
  { ar: 'ظ', name: 'Zha', latin: 'Zh' },
  { ar: 'ع', name: '‘Ain', latin: '‘A' },
  { ar: 'غ', name: 'Ghain', latin: 'Gh' },
  { ar: 'ف', name: 'Fa', latin: 'F' },
  { ar: 'ق', name: 'Qaf', latin: 'Q' },
  { ar: 'ك', name: 'Kaf', latin: 'K' },
  { ar: 'ل', name: 'Lam', latin: 'L' },
  { ar: 'م', name: 'Mim', latin: 'M' },
  { ar: 'ن', name: 'Nun', latin: 'N' },
  { ar: 'و', name: 'Waw', latin: 'W' },
  { ar: 'هـ', name: 'Ha’', latin: 'H' },
  { ar: 'ي', name: 'Ya', latin: 'Y' },
];

export const MuslimCrescentCrest: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-label="Logo GENVAR MUSLIM CENTER">
    <defs>
      <linearGradient id="gmcEmerald" x1="0" y1="0" x2="64" y2="64">
        <stop offset="0%" stopColor="#059669" />
        <stop offset="100%" stopColor="#064E3B" />
      </linearGradient>
      <linearGradient id="gmcGold" x1="16" y1="10" x2="52" y2="52">
        <stop offset="0%" stopColor="#FBBF24" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#gmcEmerald)" />
    <rect
      x="11"
      y="11"
      width="42"
      height="42"
      rx="10"
      transform="rotate(45 32 32)"
      stroke="url(#gmcGold)"
      strokeWidth="1.6"
      strokeOpacity="0.65"
    />
    <path
      d="M36 17.5C28.8 18.6 23.5 24.7 23.5 32C23.5 39.3 28.8 45.4 36 46.5C30.4 47.9 24.4 45.5 21 40.6C17.6 35.7 17.6 28.3 21 23.4C24.4 18.5 30.4 16.1 36 17.5Z"
      fill="url(#gmcGold)"
    />
    <circle cx="42" cy="24" r="2.8" fill="#FEF3C7" />
    <path d="M42 19V29M37 24H47" stroke="#FEF3C7" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const DEFAULT_ICON_MAP: Record<MuslimIconKey, React.ComponentType<{ className?: string }>> = {
  muslim_logo: Moon,
  muslim_home: Home,
  muslim_prayer: Compass,
  muslim_adzan: Volume2,
  muslim_quran: BookOpen,
  muslim_ngaji: Feather,
  muslim_tilawah: Headphones,
  muslim_ceramah: Mic,
  muslim_calendar: Calendar,
  muslim_doa: HeartHandshake,
  muslim_tasbih: Sparkles,
  muslim_history: ScrollText,
  muslim_hadith: Radio,
  muslim_qibla: Globe,
};

export const MuslimCustomIcon: React.FC<{
  iconKey: MuslimIconKey;
  customIcons?: Record<string, string>;
  className?: string;
}> = ({ iconKey, customIcons, className = 'w-4 h-4' }) => {
  const customUrl = customIcons?.[iconKey];
  if (customUrl) {
    return (
      <img
        src={customUrl}
        alt={iconKey}
        className={`${className} rounded object-cover shrink-0`}
      />
    );
  }
  const IconComp = DEFAULT_ICON_MAP[iconKey] || Moon;
  return <IconComp className={`${className} shrink-0`} />;
};

export function speakArabicOrId(text: string, lang: 'ar-SA' | 'id-ID' = 'ar-SA') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = lang === 'ar-SA' ? 0.85 : 0.95;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export async function playAdzanSignal(volumePercent = 80, customAudioUrl?: string): Promise<{ ok: boolean; reason?: string }> {
  const safeVol = Math.max(0.05, Math.min(1, volumePercent / 100));
  if (customAudioUrl) {
    try {
      const audio = new Audio(customAudioUrl);
      audio.volume = safeVol;
      await audio.play();
      return { ok: true };
    } catch {
      return {
        ok: false,
        reason: 'Browser memblokir pemutaran otomatis audio eksternal sebelum ada klik izin suara.',
      };
    }
  }
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      return { ok: false, reason: 'Web Audio API tidak didukung di browser ini.' };
    }
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    const notes = [392.0, 440.0, 493.88, 587.33, 523.25, 440.0];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.35);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.18 * safeVol, ctx.currentTime + i * 0.35 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.35 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.35);
      osc.stop(ctx.currentTime + i * 0.35 + 0.34);
    });
    speakArabicOrId('Allahu Akbar Allahu Akbar', 'ar-SA');
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: 'Browser membatasi suara otomatis sebelum pengguna menekan tombol Aktifkan Suara.',
    };
  }
}
