import React from 'react';
import type { VanIconKey, VanLanguage } from '../../types/ecosystem.ts';

export const VAN_ICON_LABELS: Array<{ key: VanIconKey; label: string }> = [
  { key: 'var_alam_nusantara', label: 'Logo Utama VAR ALAM NUSANTARA' },
  { key: 'pertanian', label: 'Ikon Pertanian' },
  { key: 'perkebunan', label: 'Ikon Perkebunan' },
  { key: 'buah', label: 'Ikon Buah-buahan' },
  { key: 'sayuran', label: 'Ikon Sayuran' },
  { key: 'kalkulator', label: 'Ikon Kalkulator Pertanian' },
  { key: 'cctv', label: 'Ikon CCTV Lahan' },
  { key: 'mesin_otomatis', label: 'Ikon Mesin Otomatis & IoT' },
  { key: 'var_video', label: 'Ikon VAR VIDEO' },
  { key: 'upload', label: 'Ikon Upload Media' },
  { key: 'galeri', label: 'Ikon Galeri Foto' },
  { key: 'profil', label: 'Ikon Profil & Akun' },
];

export const VAN_COUNTRIES = [
  { code: 'ID', name: 'Indonesia', currency: 'IDR', unit: 'Ha' },
  { code: 'MY', name: 'Malaysia', currency: 'MYR', unit: 'Ha' },
  { code: 'BR', name: 'Brazil', currency: 'BRL', unit: 'Ha' },
  { code: 'US', name: 'United States', currency: 'USD', unit: 'Acre / Ha' },
  { code: 'IN', name: 'India', currency: 'INR', unit: 'Ha' },
  { code: 'NL', name: 'Netherlands', currency: 'EUR', unit: 'Ha' },
  { code: 'JP', name: 'Japan', currency: 'JPY', unit: 'Ha' },
  { code: 'TH', name: 'Thailand', currency: 'THB', unit: 'Ha' },
  { code: 'VN', name: 'Vietnam', currency: 'VND', unit: 'Ha' },
  { code: 'KE', name: 'Kenya', currency: 'KES', unit: 'Ha' },
  { code: 'AU', name: 'Australia', currency: 'AUD', unit: 'Ha' },
];

export const VAN_LANGUAGES: Array<{ code: VanLanguage; label: string }> = [
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'en', label: 'English (International)' },
  { code: 'ar', label: 'العربية (Arabic)' },
  { code: 'zh', label: '中文 (Mandarin)' },
  { code: 'es', label: 'Español (Spanish)' },
  { code: 'ja', label: '日本語 (Japanese)' },
  { code: 'fr', label: 'Français (French)' },
];

export const VAN_I18N: Record<
  VanLanguage,
  {
    heroSubtitle: string;
    tabOverview: string;
    tabCrops: string;
    tabCalculators: string;
    tabEducation: string;
    tabSmartFarm: string;
    tabMarketplace: string;
    tabAi: string;
    tabVideo: string;
    tabShorts: string;
    tabPhotos: string;
    tabStudio: string;
    tabMonetization: string;
    tabAccount: string;
    searchPlaceholder: string;
  }
> = {
  id: {
    heroSubtitle: 'Pusat Pertanian Dunia, Perkebunan Cerdas, Katalog Tanaman, Agribisnis & Media Kreator',
    tabOverview: 'Beranda Utama',
    tabCrops: 'Katalog Tanaman',
    tabCalculators: '12 Kalkulator Tani',
    tabEducation: 'Pusat Edukasi',
    tabSmartFarm: 'CCTV & Smart Farm',
    tabMarketplace: 'Marketplace',
    tabAi: 'VAR AI Pertanian',
    tabVideo: 'VAR VIDEO',
    tabShorts: 'VAR SHORT',
    tabPhotos: 'VAR PHOTO',
    tabStudio: 'VAR STUDIO',
    tabMonetization: 'Monetisasi',
    tabAccount: 'Akun & Admin',
    searchPlaceholder: 'Cari tanaman, video, atau produk pertanian...',
  },
  en: {
    heroSubtitle: 'Global Agriculture, Smart Plantation, World Crops Catalog, Agribusiness & Creator Media Hub',
    tabOverview: 'Overview',
    tabCrops: 'World Crops',
    tabCalculators: '12 Calculators',
    tabEducation: 'Education Hub',
    tabSmartFarm: 'CCTV & IoT Farm',
    tabMarketplace: 'Marketplace',
    tabAi: 'VAR AI Agronomist',
    tabVideo: 'VAR VIDEO',
    tabShorts: 'VAR SHORTS',
    tabPhotos: 'VAR PHOTO',
    tabStudio: 'VAR STUDIO',
    tabMonetization: 'Monetization',
    tabAccount: 'Account & Admin',
    searchPlaceholder: 'Search crops, tutorials, or farm equipment...',
  },
  ar: {
    heroSubtitle: 'المركز الدولي للزراعة والمزارع الذكية ووسائط المبدعين',
    tabOverview: 'الرئيسية',
    tabCrops: 'كتالوج المحاصيل',
    tabCalculators: '12 حاسبة زراعية',
    tabEducation: 'التعليم الزراعي',
    tabSmartFarm: 'المراقبة والري الذكي',
    tabMarketplace: 'السوق الزراعي',
    tabAi: 'الذكاء الزراعي',
    tabVideo: 'فيديو VAR',
    tabShorts: 'مقاطع قصيرة',
    tabPhotos: 'معرض الصور',
    tabStudio: 'استوديو VAR',
    tabMonetization: 'الأرباح',
    tabAccount: 'الحساب والإدارة',
    searchPlaceholder: 'ابحث عن المحاصيل أو الفيديوهات أو المنتجات...',
  },
  zh: {
    heroSubtitle: '国际智慧农业、种植园管理、农业电商与创作者媒体中心',
    tabOverview: '首页概览',
    tabCrops: '世界作物目录',
    tabCalculators: '12项农业计算器',
    tabEducation: '农业教育中心',
    tabSmartFarm: '监控与智慧农场',
    tabMarketplace: '农业市场',
    tabAi: 'AI 农艺顾问',
    tabVideo: 'VAR 视频',
    tabShorts: '短视频',
    tabPhotos: '摄影相册',
    tabStudio: 'VAR 工作室',
    tabMonetization: '创作者变现',
    tabAccount: '账户与管理',
    searchPlaceholder: '搜索作物、视频教程或农资产品...',
  },
  es: {
    heroSubtitle: 'Centro Internacional de Agricultura Inteligente, Plantaciones, Mercado y Creadores',
    tabOverview: 'Inicio',
    tabCrops: 'Catálogo Mundial',
    tabCalculators: '12 Calculadoras',
    tabEducation: 'Educación Agrícola',
    tabSmartFarm: 'CCTV y Riego IoT',
    tabMarketplace: 'Mercado Agro',
    tabAi: 'VAR IA Agrónoma',
    tabVideo: 'VAR VIDEO',
    tabShorts: 'VAR SHORTS',
    tabPhotos: 'VAR FOTOS',
    tabStudio: 'VAR STUDIO',
    tabMonetization: 'Monetización',
    tabAccount: 'Cuenta y Admin',
    searchPlaceholder: 'Buscar cultivos, tutoriales o productos...',
  },
  ja: {
    heroSubtitle: '国際スマート農業・プランテーション・アグリビジネス・クリエイターメディア拠点',
    tabOverview: 'ホーム',
    tabCrops: '世界の作物図鑑',
    tabCalculators: '12種の農業計算機',
    tabEducation: '農業教育ハブ',
    tabSmartFarm: 'CCTV・スマート農業',
    tabMarketplace: '農業マーケット',
    tabAi: 'VAR AI 農業相談',
    tabVideo: 'VAR VIDEO',
    tabShorts: 'ショート動画',
    tabPhotos: '写真アルバム',
    tabStudio: 'VAR STUDIO',
    tabMonetization: '収益化',
    tabAccount: 'アカウント・管理',
    searchPlaceholder: '作物、動画、農業資材を検索...',
  },
  fr: {
    heroSubtitle: 'Plateforme Internationale d’Agriculture Intelligente, Plantations & Média Créateur',
    tabOverview: 'Accueil',
    tabCrops: 'Cultures Mondiales',
    tabCalculators: '12 Calculateurs',
    tabEducation: 'Éducation Agricole',
    tabSmartFarm: 'CCTV & Ferme IoT',
    tabMarketplace: 'Marché Agro',
    tabAi: 'VAR IA Agronome',
    tabVideo: 'VAR VIDÉO',
    tabShorts: 'VAR COURTS',
    tabPhotos: 'VAR PHOTOS',
    tabStudio: 'VAR STUDIO',
    tabMonetization: 'Monétisation',
    tabAccount: 'Compte & Admin',
    searchPlaceholder: 'Rechercher cultures, vidéos ou produits...',
  },
};

export const VanIcon: React.FC<{
  iconKey: VanIconKey;
  customUrl?: string;
  size?: number;
  primaryGreen?: string;
  accentGold?: string;
  techBlue?: string;
  className?: string;
}> = ({
  iconKey,
  customUrl,
  size = 24,
  primaryGreen = '#059669',
  accentGold = '#D97706',
  techBlue = '#0284C7',
  className = '',
}) => {
  if (customUrl) {
    return (
      <img
        src={customUrl}
        alt={iconKey}
        style={{ width: size, height: size }}
        className={`rounded-lg object-cover shrink-0 ${className}`}
      />
    );
  }

  switch (iconKey) {
    case 'var_alam_nusantara':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className}>
          <rect width="40" height="40" rx="10" fill="#FFFFFF" stroke={primaryGreen} strokeWidth="2" />
          <circle cx="20" cy="20" r="13" stroke={accentGold} strokeWidth="1.8" />
          <path d="M20 9C15 15 15 24 20 30C25 24 25 15 20 9Z" fill={primaryGreen} />
          <path d="M20 12V30" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="29" cy="11" r="3" fill={techBlue} />
        </svg>
      );
    case 'pertanian':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
          <path d="M16 27V12" stroke={primaryGreen} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M16 14C16 9 11 6 7 7C7 12 11 16 16 14Z" fill={primaryGreen} />
          <path d="M16 17C16 12 21 9 25 10C25 15 21 19 16 17Z" fill={accentGold} />
          <path d="M6 27H26" stroke={primaryGreen} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'perkebunan':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
          <path d="M16 27V11" stroke={accentGold} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M16 11C11 6 6 9 5 13C9 12 13 12 16 11Z" fill={primaryGreen} />
          <path d="M16 11C21 6 26 9 27 13C23 12 19 12 16 11Z" fill={primaryGreen} />
          <path d="M16 10C14 5 18 4 20 8" stroke={primaryGreen} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M5 27C10 24 22 24 27 27" stroke={primaryGreen} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'buah':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
          <circle cx="16" cy="18" r="8" fill={accentGold} />
          <path d="M16 10V6M16 8C19 6 22 7 22 9C19 10 17 10 16 8Z" stroke={primaryGreen} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'sayuran':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
          <circle cx="16" cy="18" r="7.5" fill={primaryGreen} />
          <path d="M12 14C14 18 18 18 20 14" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M16 10C13 6 19 6 16 10Z" fill={accentGold} />
        </svg>
      );
    case 'kalkulator':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
          <rect x="6" y="4" width="20" height="24" rx="4" stroke={techBlue} strokeWidth="2.2" />
          <rect x="9.5" y="7.5" width="13" height="5" rx="1.5" fill={primaryGreen} />
          <circle cx="11" cy="17" r="1.5" fill={techBlue} />
          <circle cx="16" cy="17" r="1.5" fill={techBlue} />
          <circle cx="21" cy="17" r="1.5" fill={accentGold} />
          <circle cx="11" cy="22" r="1.5" fill={techBlue} />
          <circle cx="16" cy="22" r="1.5" fill={techBlue} />
          <circle cx="21" cy="22" r="1.5" fill={accentGold} />
        </svg>
      );
    case 'cctv':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
          <path d="M5 13L21 8L25 17L9 22L5 13Z" stroke={techBlue} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="24" cy="17" r="2.2" fill={accentGold} />
          <path d="M9 21V27H5" stroke={primaryGreen} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'mesin_otomatis':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
          <circle cx="16" cy="16" r="5" stroke={techBlue} strokeWidth="2.2" />
          <path d="M16 5V8M16 24V27M5 16H8M24 16H27M8.2 8.2L10.3 10.3M21.7 21.7L23.8 23.8M23.8 8.2L21.7 10.3M10.3 21.7L8.2 23.8" stroke={primaryGreen} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'var_video':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
          <rect x="4" y="7" width="24" height="18" rx="4" stroke={techBlue} strokeWidth="2.2" />
          <polygon points="13,12 22,16 13,20" fill={primaryGreen} />
        </svg>
      );
    case 'upload':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
          <path d="M16 21V7M16 7L11 12M16 7L21 12" stroke={primaryGreen} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6 21V24C6 25.1 6.9 26 8 26H24C25.1 26 26 25.1 26 24V21" stroke={techBlue} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'galeri':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
          <rect x="5" y="6" width="22" height="20" rx="3.5" stroke={primaryGreen} strokeWidth="2.2" />
          <circle cx="11.5" cy="12" r="2.2" fill={accentGold} />
          <path d="M6 23L13 16L18 20L22 15L26 23" stroke={techBlue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'profil':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
          <circle cx="16" cy="11.5" r="4.5" stroke={primaryGreen} strokeWidth="2.2" />
          <path d="M7 26C8.5 21 11.8 19 16 19C20.2 19 23.5 21 25 26" stroke={techBlue} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
};
