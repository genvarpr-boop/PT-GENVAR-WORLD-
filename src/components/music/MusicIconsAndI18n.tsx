import React from 'react';
import type { MusicIconKey, MusicLanguage } from '../../types/ecosystem.ts';

export const MUSIC_LANGUAGE_OPTIONS: Array<{ code: MusicLanguage; label: string; native: string }> = [
  { code: 'id', label: 'Indonesia', native: 'Bahasa Indonesia' },
  { code: 'su', label: 'Sunda', native: 'Basa Sunda' },
  { code: 'jv', label: 'Jawa', native: 'Basa Jawa' },
  { code: 'en', label: 'English', native: 'English' },
  { code: 'ar', label: 'العربية', native: 'العربية' },
  { code: 'ja', label: '日本語', native: '日本語' },
  { code: 'es', label: 'Español', native: 'Español' },
];

export const MUSIC_I18N: Record<
  MusicLanguage,
  {
    slogan: string;
    tabs: {
      home: string;
      genres: string;
      gallery: string;
      karaoke: string;
      dj: string;
      instruments: string;
      disco: string;
      recorder: string;
      world: string;
      community: string;
      offline: string;
      settings: string;
      admin: string;
    };
    featuredToday: string;
    newest: string;
    popular: string;
    searchPlaceholder: string;
    playNow: string;
    offlineReady: string;
  }
> = {
  id: {
    slogan: 'Satu Dunia, Sejuta Musik, Satu Panggung Hiburan.',
    tabs: {
      home: 'Beranda Musik',
      genres: 'Jenis Musik',
      gallery: 'Galeri Musik',
      karaoke: 'Karaoke',
      dj: 'DJ Studio',
      instruments: 'Alat Musik',
      disco: 'Disco Light',
      recorder: 'Rekam Musik',
      world: 'Musik Dunia',
      community: 'Komunitas',
      offline: 'Unduhan Offline',
      settings: 'Pengaturan',
      admin: 'Admin Musik',
    },
    featuredToday: 'Pilihan Hari Ini',
    newest: 'Musik Terbaru',
    popular: 'Musik Terpopuler',
    searchPlaceholder: 'Cari judul lagu, artis, genre, atau negara...',
    playNow: 'Putar Sekarang',
    offlineReady: 'Simpan Offline',
  },
  su: {
    slogan: 'Hiji Dunya, Sayuta Musik, Hiji Panggung Hiburan.',
    tabs: {
      home: 'Tepas Musik',
      genres: 'Rupa Musik',
      gallery: 'Galeri Lagu',
      karaoke: 'Karaokean',
      dj: 'DJ Studio',
      instruments: 'Pakakas Musik',
      disco: 'Lampu Disko',
      recorder: 'Rekam Sora',
      world: 'Musik Dunya',
      community: 'Komunitas',
      offline: 'Simpenan Offline',
      settings: 'Setelan',
      admin: 'Admin',
    },
    featuredToday: 'Pilihan Dinten Ieu',
    newest: 'Lagu Anyar',
    popular: 'Lagu Panglobana Diputer',
    searchPlaceholder: 'Pilari judul lagu, juru kawih, atanapi nagara...',
    playNow: 'Puter Ayeuna',
    offlineReady: 'Simpen Offline',
  },
  jv: {
    slogan: 'Siji Donya, Sayuta Musik, Siji Panggung Panglipur.',
    tabs: {
      home: 'Ngarep Musik',
      genres: 'Jinis Musik',
      gallery: 'Galeri Lagu',
      karaoke: 'Karaoke',
      dj: 'DJ Studio',
      instruments: 'Piranti Musik',
      disco: 'Lampu Disko',
      recorder: 'Rekam Swara',
      world: 'Musik Donya',
      community: 'Komunitas',
      offline: 'Simpenan Offline',
      settings: 'Setelan',
      admin: 'Admin',
    },
    featuredToday: 'Pilihan Dina Iki',
    newest: 'Lagu Anyar',
    popular: 'Lagu Terpopuler',
    searchPlaceholder: 'Goleki judhul lagu, penyanyi, genre, utawa negara...',
    playNow: 'Setel Saiki',
    offlineReady: 'Simpen Offline',
  },
  en: {
    slogan: 'One World, A Million Melodies, One Entertainment Stage.',
    tabs: {
      home: 'Music Home',
      genres: 'Music Genres',
      gallery: 'Music Gallery',
      karaoke: 'Karaoke',
      dj: 'DJ Studio',
      instruments: 'Instruments',
      disco: 'Disco Light',
      recorder: 'Recorder',
      world: 'World Music',
      community: 'Community',
      offline: 'Offline Downloads',
      settings: 'Settings',
      admin: 'Music Admin',
    },
    featuredToday: "Today's Picks",
    newest: 'New Releases',
    popular: 'Most Popular',
    searchPlaceholder: 'Search song title, artist, genre, or country...',
    playNow: 'Play Now',
    offlineReady: 'Save Offline',
  },
  ar: {
    slogan: 'عالم واحد، مليون لحن، مسرح ترفيهي واحد.',
    tabs: {
      home: 'الرئيسية',
      genres: 'الأنواع',
      gallery: 'المعرض',
      karaoke: 'كاريوكي',
      dj: 'ستوديو DJ',
      instruments: 'الآلات',
      disco: 'إضاءة ديسكو',
      recorder: 'التسجيل',
      world: 'موسيقى العالم',
      community: 'المجتمع',
      offline: 'بدون إنترنت',
      settings: 'الإعدادات',
      admin: 'الإدارة',
    },
    featuredToday: 'مختارات اليوم',
    newest: 'أحدث الأغاني',
    popular: 'الأكثر استماعاً',
    searchPlaceholder: 'ابحث عن أغنية أو فنان أو بلد...',
    playNow: 'تشغيل الآن',
    offlineReady: 'حفظ أوفلاين',
  },
  ja: {
    slogan: 'ひとつの世界、数百万の音楽、ひとつのエンターテインメントステージ。',
    tabs: {
      home: 'ミュージックホーム',
      genres: 'ジャンル',
      gallery: 'ギャラリー',
      karaoke: 'カラオケ',
      dj: 'DJスタジオ',
      instruments: '楽器演奏',
      disco: 'ディスコライト',
      recorder: '録音',
      world: '世界の音楽',
      community: 'コミュニティ',
      offline: 'オフライン保存',
      settings: '設定',
      admin: '管理',
    },
    featuredToday: '今日のピックアップ',
    newest: '新着楽曲',
    popular: '人気ランキング',
    searchPlaceholder: '曲名、アーティスト、ジャンル、国名で検索...',
    playNow: '今すぐ再生',
    offlineReady: 'オフライン保存',
  },
  es: {
    slogan: 'Un Mundo, Un Millón de Melodías, Un Escenario de Entretenimiento.',
    tabs: {
      home: 'Inicio',
      genres: 'Géneros',
      gallery: 'Galería',
      karaoke: 'Karaoke',
      dj: 'Estudio DJ',
      instruments: 'Instrumentos',
      disco: 'Luces Disco',
      recorder: 'Grabadora',
      world: 'Mundo',
      community: 'Comunidad',
      offline: 'Sin Conexión',
      settings: 'Ajustes',
      admin: 'Admin',
    },
    featuredToday: 'Selección de Hoy',
    newest: 'Estrenos',
    popular: 'Más Populares',
    searchPlaceholder: 'Buscar canción, artista, género o país...',
    playNow: 'Reproducir',
    offlineReady: 'Guardar Offline',
  },
};

export const MUSIC_ICON_KEYS: Array<{ key: MusicIconKey; label: string }> = [
  { key: 'music_logo', label: 'Logo Utama GENVAR MUSIC' },
  { key: 'music_home', label: 'Ikon Beranda Musik' },
  { key: 'music_genres', label: 'Ikon Jenis Musik' },
  { key: 'music_gallery', label: 'Ikon Galeri Musik' },
  { key: 'music_karaoke', label: 'Ikon Karaoke' },
  { key: 'music_dj', label: 'Ikon DJ Studio' },
  { key: 'music_instruments', label: 'Ikon Alat Musik' },
  { key: 'music_disco', label: 'Ikon Disco Light' },
  { key: 'music_recorder', label: 'Ikon Rekam Musik' },
  { key: 'music_world', label: 'Ikon Musik Dunia' },
  { key: 'music_community', label: 'Ikon Komunitas' },
  { key: 'music_admin', label: 'Ikon Admin Musik' },
];

export const MusicCustomIcon: React.FC<{
  iconKey: MusicIconKey;
  customUrl?: string;
  size?: number;
  className?: string;
}> = ({ iconKey, customUrl, size = 18, className = '' }) => {
  if (customUrl && customUrl.trim()) {
    return (
      <img
        src={customUrl}
        alt={iconKey}
        style={{ width: size, height: size }}
        className={`rounded object-cover shrink-0 ${className}`}
      />
    );
  }

  const paths: Record<MusicIconKey, React.ReactNode> = {
    music_logo: (
      <>
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" />
        <path d="M9 15V8l8-2v7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="7.5" cy="15.5" r="2" fill="currentColor" />
        <circle cx="15.5" cy="13.5" r="2" fill="currentColor" />
      </>
    ),
    music_home: <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
    music_genres: <path d="M4 6h16M4 12h10M4 18h7m10-7v6a2 2 0 1 1-2-2h2v-6l-4 1v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />,
    music_gallery: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="10" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
        <path d="M13 12V8l4-1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
    music_karaoke: (
      <>
        <rect x="9" y="3" width="6" height="10" rx="3" stroke="currentColor" strokeWidth="1.8" />
        <path d="M5 10a7 7 0 0 0 14 0M12 17v4m-4 0h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
    music_dj: (
      <>
        <rect x="2.5" y="5" width="19" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="8" cy="12" r="2.8" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="16" cy="12" r="2.8" stroke="currentColor" strokeWidth="1.8" />
      </>
    ),
    music_instruments: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 5v9M12 5v9M16 5v9" stroke="currentColor" strokeWidth="1.8" />
      </>
    ),
    music_disco: (
      <>
        <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
    music_recorder: (
      <>
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="3.5" fill="currentColor" />
      </>
    ),
    music_world: (
      <>
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" stroke="currentColor" strokeWidth="1.6" />
      </>
    ),
    music_community: (
      <>
        <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="16" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.8" />
        <path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 19a4.5 4.5 0 0 1 6 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
    music_admin: (
      <>
        <path d="M12 3l8 3.5V12c0 4.5-3.3 8.2-8 9.5-4.7-1.3-8-5-8-9.5V6.5L12 3z" stroke="currentColor" strokeWidth="1.8" />
        <path d="M9.5 12l2 2 3.5-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {paths[iconKey]}
    </svg>
  );
};
