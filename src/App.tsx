import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Award,
  Bell,
  Bot,
  Brush,
  Compass,
  Eraser,
  Eye,
  Film,
  FolderKanban,
  FolderOpen,
  Gamepad2,
  Globe,
  Heart,
  HeartPulse,
  Home,
  Landmark,
  Layout,
  LayoutDashboard,
  Lock,
  LogIn,
  Menu,
  MessageCircle,
  Moon,
  Music,
  Newspaper,
  Palette,
  Phone,
  Radio,
  Search,
  Settings,
  Share2,
  Shield,
  ShoppingBag,
  Sliders,
  Sparkles,
  Sprout,
  Tv,
  User,
  Video,
  Wifi,
  WifiOff,
  X,
  Youtube,
  Box,
  Briefcase,
  Building2,
  Car,
  Cloud,
  Cpu,
  GraduationCap,
  Layers,
  Orbit,
  PawPrint,
  Plane,
  ScrollText,
  ShieldCheck,
  Stethoscope,
  Store,
  Ticket,
  Trophy,
  Users,
  Utensils,
  BadgeCheck,
  ShieldAlert,
  TrendingUp,
  Crown,
  CloudSun,
  Zap,
  Lightbulb,
  HardHat,
  Factory,
  Truck,
  Wheat,
  UsersRound,
  Trees,
  HandHeart,
  Wallet,
  Gavel,
  Handshake,
  Calculator,
  BookOpen,
  BarChart3,
  MessageSquare,
  ArrowLeftRight,
  Atom,
  FileText,
  Languages,
  Rocket,
  Ship,
  Siren,
  Tractor,
  Wrench,
  AppWindow,
  Link2,
  Ghost,
  KeyRound,
  Download,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { SiteConfigProvider, useSiteConfig } from './context/SiteConfigContext.tsx';
import { AudioMotionEngine, playInteractiveSfx } from './components/AudioMotionEngine.tsx';
import { DivisionEmblem } from './components/BrandLogos.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { WelcomeMotion } from './components/WelcomeMotion.tsx';
import { DashboardHome } from './modules/DashboardHome.tsx';
import { TelevisionHub } from './modules/TelevisionHub.tsx';
import { NewsPortal } from './modules/NewsPortal.tsx';
import { MovieStudio } from './modules/MovieStudio.tsx';
import { AnimationStudio } from './modules/AnimationStudio.tsx';
import { OpeningTVStudio } from './modules/OpeningTVStudio.tsx';
import { Map3DStudio } from './modules/Map3DStudio.tsx';
import { DrawingStudio } from './modules/DrawingStudio.tsx';
import { PrivateMuseum } from './modules/PrivateMuseum.tsx';
import { CreatorHub } from './modules/CreatorHub.tsx';
import { BackgroundRemover } from './modules/BackgroundRemover.tsx';
import { DesignCenter } from './modules/DesignCenter.tsx';
import { WebsiteBuilder } from './modules/WebsiteBuilder.tsx';
import { SocialMediaCenter } from './modules/SocialMediaCenter.tsx';
import { ProductivityAndAdmin } from './modules/ProductivityAndAdmin.tsx';
import { AccountSettings } from './modules/AccountSettings.tsx';
import { PrivateBusiness } from './modules/PrivateBusiness.tsx';
import { GenvarConnect } from './modules/GenvarConnect.tsx';
import { GenvarRecovery } from './modules/GenvarRecovery.tsx';
import { GenvarAiGlobal } from './modules/GenvarAiGlobal.tsx';
import { GlobalWorldHub } from './modules/GlobalWorldHub.tsx';
import { CreativeStudioHub } from './modules/CreativeStudioHub.tsx';
import { CreatorPlatformHub } from './modules/CreatorPlatformHub.tsx';
import { WhatsAppAndCommerceCenter } from './modules/WhatsAppAndCommerceCenter.tsx';
import { AdminControlCenter } from './modules/AdminControlCenter.tsx';
import { GenvarGaming } from './modules/GenvarGaming.tsx';
import { VarAlamNusantara } from './modules/VarAlamNusantara.tsx';
import { GenvarMusicWorld } from './modules/GenvarMusicWorld.tsx';
import { GenvarMuslimCenter } from './modules/GenvarMuslimCenter.tsx';
import { GenvarBeautyStudio } from './modules/GenvarBeautyStudio.tsx';
import { GenvarWedding } from './modules/GenvarWedding.tsx';
import { GenvarFutureCenter } from './modules/GenvarFutureCenter.tsx';
import { GenvarMegaModulePage } from './modules/GenvarMegaModulePage.tsx';
import { MegaDashboard3D } from './modules/MegaDashboard3D.tsx';
import { MegaModuleManager } from './modules/MegaModuleManager.tsx';
import {
  MegaGlobalSettingsAndRbac,
  MegaNotificationsCenter,
} from './modules/MegaGlobalSettingsAndNotifications.tsx';
import { GenbumiModule } from './modules/GenbumiModule.tsx';
import { GenlokerModule } from './modules/GenlokerModule.tsx';
import { GenvarBuildingModule } from './modules/GenvarBuildingModule.tsx';
import {
  GenvarVerifiedModule,
  GenvarTrustCenterModule,
} from './modules/GenvarVerifiedAndTrust.tsx';
import {
  GenvarAccountHealthModule,
  GenvarAi3dModule,
} from './modules/GenvarAccountHealthAndAi3d.tsx';
import { GlobalControlCenterModule } from './modules/GlobalControlCenterModule.tsx';
import { GenvarMasterControlCenter } from './modules/GenvarMasterControlCenter.tsx';
import { GenvarDramaMovieCenter } from './modules/GenvarDramaMovieCenter.tsx';
import { GenvarConnectivity } from './modules/GenvarConnectivity.tsx';
import { GenvarGoogleWorldPage } from './modules/suite51/GenvarGoogleWorldPage.tsx';
import { GenvarPahlawanPage } from './modules/suite51/GenvarPahlawanPage.tsx';
import { GenvarWorldLanguagePage } from './modules/suite51/GenvarWorldLanguagePage.tsx';
import { GenvarEthicalHackerPage } from './modules/suite51/GenvarEthicalHackerPage.tsx';
import { GenvarBankSecurityPage } from './modules/suite51/GenvarBankSecurityPage.tsx';
import { GenvarFnbIndustryPage } from './modules/suite51/GenvarFnbIndustryPage.tsx';
import { GenvarDomain57To70Page } from './modules/suite51/GenvarDomain57To70Page.tsx';
import { MasterDesignStudio } from './modules/master-studio/MasterDesignStudio.tsx';
import { GenvarEngineeringWorldPage } from './modules/engineering/GenvarEngineeringWorldPage.tsx';
import { GenvarFutureTechCentersPage } from './modules/engineering/GenvarFutureTechCentersPage.tsx';
import { GenvarAppWorldPage } from './modules/app-world/GenvarAppWorldPage.tsx';
import { GenvarUrlWorldPage } from './modules/url-world/GenvarUrlWorldPage.tsx';
import { GenvarGameWorldPage } from './modules/game-world/GenvarGameWorldPage.tsx';
import { GjtvSportsNetworkPage } from './modules/sports-network/GjtvSportsNetworkPage.tsx';
import { GovaSuperAppPage } from './modules/gova/GovaSuperAppPage.tsx';
import { GenvarFinanceWorldPage } from './modules/finance-world/GenvarFinanceWorldPage.tsx';
import { StrategiStrukturPage } from './modules/strategi-struktur/StrategiStrukturPage.tsx';
import { GenvarHorrorPage } from './modules/special-worlds/GenvarHorrorPage.tsx';
import { GenvarLifePage } from './modules/special-worlds/GenvarLifePage.tsx';
import { GenvarMasjidPage } from './modules/special-worlds/GenvarMasjidPage.tsx';
import { GenvarWildlifeNaturePage } from './modules/wildlife-nature/GenvarWildlifeNaturePage.tsx';
import { GenmartPage } from './modules/genmart/GenmartPage.tsx';
import { GenvarHealthWorldPage } from './modules/health-world/GenvarHealthWorldPage.tsx';
import { PremiumLoginPage } from './modules/auth/PremiumLoginPage.tsx';
import { QrAuthorizePage } from './modules/auth/QrAuthorizePage.tsx';
import { AdminAuthControlPanel } from './modules/auth/AdminAuthControlPanel.tsx';
import { UserDashboardPage } from './modules/profile/UserDashboardPage.tsx';
import { GenvarProfileCenterPage } from './modules/profile/GenvarProfileCenterPage.tsx';
import { StandaloneProfileSection } from './modules/profile/StandaloneProfileSection.tsx';
import { CorporateGlobalPages, type CorporatePageId } from './modules/CorporateGlobalPages.tsx';
import { ApiCenterModule } from './modules/ApiCenterModule.tsx';
import { getModuleSlugPath, resolveModuleFromPathname } from './lib/ecosystem-routes.ts';
import { megaApiFetch } from './components/mega/mega-types.ts';
import type {
  Language,
  MegaGlobalAppearanceItem,
  MegaModuleConfigItem,
  ModuleId,
} from './types/ecosystem.ts';

function parseWeddingRouteFromUrl(): { slug?: string; guest?: string; token?: string; futureDocToken?: string } {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const querySlug = params.get('wedding')?.trim() || '';
  const pathMatch = window.location.pathname.match(/^\/wedding\/([^/?#]+)/i);
  const pathSlug = pathMatch ? decodeURIComponent(pathMatch[1]).trim() : '';
  const slug = querySlug || pathSlug || undefined;
  return {
    slug,
    guest: params.get('guest')?.trim() || '',
    token: params.get('token')?.trim() || '',
    futureDocToken: params.get('future_doc')?.trim() || '',
  };
}

function parseGameSlugFromUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const params = new URLSearchParams(window.location.search);
  const queryGame = params.get('game')?.trim() || '';
  const pathMatch = window.location.pathname.match(/^\/games\/([^/?#]+)/i);
  const pathSlug = pathMatch ? decodeURIComponent(pathMatch[1]).trim() : '';
  return queryGame || pathSlug || undefined;
}

interface NavItem {
  id: ModuleId;
  labelId: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'core' | 'studio' | 'ecosystem';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', labelId: 'Dashboard Utama', labelEn: 'Dashboard Home', icon: Home, group: 'core' },
  { id: 'user_dashboard', labelId: 'User Dashboard 3D', labelEn: '3D User Dashboard', icon: LayoutDashboard, group: 'core' },
  { id: 'profile_center', labelId: 'GENVAR Profile Center', labelEn: 'Profile Center', icon: User, group: 'core' },
  { id: 'membership_center', labelId: 'GENVAR Membership', labelEn: 'Premium Membership', icon: Crown, group: 'core' },
  { id: 'security_center', labelId: 'Keamanan Akun & 2FA', labelEn: 'Account Security', icon: Lock, group: 'core' },
  { id: 'notification_center', labelId: 'GENVAR Notifikasi (8)', labelEn: 'Notification Center', icon: Bell, group: 'core' },
  { id: 'genvar_connectivity', labelId: 'GENVAR INTERNET, WIFI & LISTRIK', labelEn: 'INTERNET, WIFI & PLN', icon: Wifi, group: 'core' },
  { id: 'genvar_connect', labelId: 'GENVAR CONNECT', labelEn: 'GENVAR CONNECT', icon: Phone, group: 'core' },
  { id: 'genvar_recovery', labelId: 'GENVAR RECOVERY', labelEn: 'GENVAR RECOVERY', icon: Shield, group: 'core' },
  { id: 'genvar_ai', labelId: 'GLOBAL AI ASSISTANT', labelEn: 'GLOBAL AI ASSISTANT', icon: Bot, group: 'core' },
  { id: 'global_world', labelId: 'GLOBAL WORLD', labelEn: 'GLOBAL WORLD', icon: Globe, group: 'core' },
  { id: 'genvar_gaming', labelId: '72. GENVAR GAME WORLD', labelEn: '72. GENVAR GAME WORLD', icon: Gamepad2, group: 'core' },
  { id: 'var_alam_nusantara', labelId: 'VAR ALAM NUSANTARA', labelEn: 'VAR ALAM NUSANTARA', icon: Sprout, group: 'core' },
  { id: 'genvar_music', labelId: 'GENVAR MUSIC WORLD', labelEn: 'GENVAR MUSIC WORLD', icon: Music, group: 'core' },
  { id: 'genvar_drama_movie', labelId: 'GENVAR DRAMA & MOVIE CENTER', labelEn: 'DRAMA & MOVIE CENTER', icon: Film, group: 'core' },
  { id: 'genvar_muslim', labelId: 'GENVAR MUSLIM CENTER', labelEn: 'GENVAR MUSLIM CENTER', icon: Moon, group: 'core' },
  { id: 'genvar_beauty', labelId: 'GENVAR BEAUTY STUDIO', labelEn: 'GENVAR BEAUTY STUDIO', icon: Sparkles, group: 'core' },
  { id: 'genvar_wedding', labelId: 'GENVAR WEDDING', labelEn: 'GENVAR WEDDING', icon: Heart, group: 'core' },
  { id: 'genvar_future', labelId: 'GENVAR FUTURE & SUCCESS', labelEn: 'GENVAR FUTURE & SUCCESS', icon: Compass, group: 'core' },
  { id: 'mega_dashboard_3d', labelId: 'MEGA DASHBOARD 3D', labelEn: 'MEGA 3D DASHBOARD', icon: Box, group: 'core' },
  { id: 'genvar_education', labelId: 'GENVAR EDUCATION', labelEn: 'GENVAR EDUCATION', icon: GraduationCap, group: 'ecosystem' },
  { id: 'genvar_hospital', labelId: 'GENVAR HOSPITAL', labelEn: 'GENVAR HOSPITAL', icon: Stethoscope, group: 'ecosystem' },
  { id: 'genvar_travel', labelId: 'GENVAR TRAVEL', labelEn: 'GENVAR TRAVEL', icon: Plane, group: 'ecosystem' },
  { id: 'genvar_food', labelId: 'GENVAR FOOD', labelEn: 'GENVAR FOOD', icon: Utensils, group: 'ecosystem' },
  { id: 'genvar_marketplace', labelId: 'GENVAR MARKETPLACE', labelEn: 'GENVAR MARKETPLACE', icon: Store, group: 'ecosystem' },
  { id: 'genvar_jobs', labelId: 'GENVAR JOB CENTER', labelEn: 'GENVAR JOB CENTER', icon: Briefcase, group: 'ecosystem' },
  { id: 'genvar_banking', labelId: 'GENVAR BANKING', labelEn: 'GENVAR BANKING', icon: Landmark, group: 'ecosystem' },
  { id: 'genvar_property', labelId: 'GENVAR PROPERTY', labelEn: 'GENVAR PROPERTY', icon: Building2, group: 'ecosystem' },
  { id: 'genvar_automotive', labelId: 'GENVAR AUTOMOTIVE', labelEn: 'GENVAR AUTOMOTIVE', icon: Car, group: 'ecosystem' },
  { id: 'genvar_animals', labelId: 'GENVAR ANIMAL WORLD', labelEn: 'GENVAR ANIMAL WORLD', icon: PawPrint, group: 'ecosystem' },
  { id: 'genvar_agriculture', labelId: 'GENVAR AGRICULTURE', labelEn: 'GENVAR AGRICULTURE', icon: Sprout, group: 'ecosystem' },
  { id: 'genvar_tech', labelId: 'GENVAR TECHNOLOGY', labelEn: 'GENVAR TECHNOLOGY', icon: Cpu, group: 'ecosystem' },
  { id: 'genvar_sports', labelId: 'GENVAR SPORTS', labelEn: 'GENVAR SPORTS', icon: Trophy, group: 'ecosystem' },
  { id: 'genvar_live_event', labelId: 'GENVAR LIVE EVENT', labelEn: 'GENVAR LIVE EVENT', icon: Ticket, group: 'ecosystem' },
  { id: 'genvar_social', labelId: 'GENVAR SOCIAL', labelEn: 'GENVAR SOCIAL', icon: Users, group: 'ecosystem' },
  { id: 'genvar_cloud', labelId: 'GENVAR CLOUD', labelEn: 'GENVAR CLOUD', icon: Cloud, group: 'ecosystem' },
  { id: 'genvar_ai_center', labelId: 'GENVAR AI ASSISTANT', labelEn: 'GENVAR AI ASSISTANT', icon: Bot, group: 'ecosystem' },
  { id: 'genvar_security', labelId: 'GENVAR SECURITY', labelEn: 'GENVAR SECURITY', icon: ShieldCheck, group: 'ecosystem' },
  { id: 'genvar_gov_info', labelId: 'GENVAR GOVERNMENT INFO', labelEn: 'GENVAR GOV INFO', icon: ScrollText, group: 'ecosystem' },
  { id: 'genvar_space', labelId: 'GENVAR SPACE 3D', labelEn: 'GENVAR SPACE 3D', icon: Orbit, group: 'studio' },
  { id: 'module_manager', labelId: 'GENVAR MODULE MANAGER', labelEn: 'MODULE MANAGER', icon: Layers, group: 'core' },
  { id: 'mega_notifications', labelId: 'Pusat Notifikasi (8)', labelEn: 'Notification Center', icon: Bell, group: 'core' },
  { id: 'mega_global_settings', labelId: 'Tampilan & RBAC 8 Role', labelEn: 'Global Appearance & RBAC', icon: Sliders, group: 'core' },
  { id: 'global_control_center', labelId: 'GLOBAL CONTROL CENTER', labelEn: 'GLOBAL CONTROL CENTER', icon: Cpu, group: 'core' },
  { id: 'genbumi', labelId: 'GENBUMI (Bumi 3D & BMKG)', labelEn: 'GENBUMI (3D Earth)', icon: Globe, group: 'core' },
  { id: 'genloker', labelId: 'GENLOKER (Kerja Global)', labelEn: 'GENLOKER (Global Jobs)', icon: Briefcase, group: 'core' },
  { id: 'genvar_building', labelId: 'GENVAR BUILDING 3D', labelEn: 'GENVAR BUILDING 3D', icon: Building2, group: 'core' },
  { id: 'genvar_verified', labelId: 'GENVAR VERIFIED (Blue Check)', labelEn: 'GENVAR VERIFIED', icon: BadgeCheck, group: 'core' },
  { id: 'genvar_trust_center', labelId: 'GENVAR TRUST CENTER', labelEn: 'GENVAR TRUST CENTER', icon: ShieldAlert, group: 'core' },
  { id: 'genvar_account_health', labelId: 'ACCOUNT HEALTH & SUCCESS', labelEn: 'ACCOUNT HEALTH', icon: TrendingUp, group: 'core' },
  { id: 'genvar_ai_3d', labelId: 'GENVAR AI ASSISTANT 3D', labelEn: 'AI ASSISTANT 3D', icon: Bot, group: 'studio' },
  { id: 'genvar_master_control', labelId: 'MASTER CONTROL CENTER', labelEn: 'MASTER CONTROL CENTER', icon: Crown, group: 'core' },
  { id: 'genvar_universal_tools', labelId: 'Kalender & 7 Kalkulator', labelEn: 'Calendar & 7 Calculators', icon: Calculator, group: 'core' },
  { id: 'genvar_weather', labelId: 'Cuaca Dunia Live', labelEn: 'Live Weather Center', icon: CloudSun, group: 'ecosystem' },
  { id: 'genvar_energy', labelId: 'Energi & PLTS', labelEn: 'Clean Energy', icon: Zap, group: 'ecosystem' },
  { id: 'genvar_robotics', labelId: 'Robotika 3D', labelEn: '3D Robotics Lab', icon: Bot, group: 'studio' },
  { id: 'genvar_invention', labelId: 'Inovasi & Riset', labelEn: 'Invention Lab', icon: Lightbulb, group: 'ecosystem' },
  { id: 'genvar_ai_world', labelId: 'AI World (8 Mode)', labelEn: 'AI World (8 Modes)', icon: Bot, group: 'studio' },
  { id: 'genvar_digital_twin', labelId: 'Digital Twin 3D', labelEn: '3D Digital Twin', icon: Layers, group: 'studio' },
  { id: 'genvar_smart_city', labelId: 'Smart City', labelEn: 'Smart City', icon: Building2, group: 'ecosystem' },
  { id: 'genvar_inventor', labelId: 'Komunitas Inventor', labelEn: 'Inventor Hub', icon: Lightbulb, group: 'ecosystem' },
  { id: 'genvar_future_world', labelId: 'Future World', labelEn: 'Future World', icon: Compass, group: 'ecosystem' },
  { id: 'genvar_construction', labelId: 'Konstruksi & RAB', labelEn: 'Construction & RAB', icon: HardHat, group: 'ecosystem' },
  { id: 'genvar_factory', labelId: 'Pabrik & Industri', labelEn: 'Factory & QC', icon: Factory, group: 'ecosystem' },
  { id: 'genvar_logistics', labelId: 'Logistik & Resi', labelEn: 'Logistics & Delivery', icon: Truck, group: 'ecosystem' },
  { id: 'genvar_agribusiness', labelId: 'Agribisnis', labelEn: 'Agribusiness', icon: Wheat, group: 'ecosystem' },
  { id: 'genvar_family', labelId: 'Keluarga (Privat)', labelEn: 'Private Family Space', icon: UsersRound, group: 'ecosystem' },
  { id: 'genvar_environment', labelId: 'Lingkungan Hijau', labelEn: 'Environment', icon: Trees, group: 'ecosystem' },
  { id: 'genvar_volunteer', labelId: 'Relawan & Sosial', labelEn: 'Volunteer & Social', icon: HandHeart, group: 'ecosystem' },
  { id: 'genvar_finance', labelId: 'Keuangan & Kas (Rp 0)', labelEn: 'Finance Ledger', icon: Wallet, group: 'ecosystem' },
  { id: 'genvar_invest', labelId: 'Edukasi Investasi', labelEn: 'Invest Simulator', icon: TrendingUp, group: 'ecosystem' },
  { id: 'genvar_auction', labelId: 'Lelang Digital', labelEn: 'Digital Auction', icon: Gavel, group: 'ecosystem' },
  { id: 'genvar_franchise', labelId: 'Franchise & Cabang', labelEn: 'Franchise Center', icon: Handshake, group: 'ecosystem' },
  { id: 'genvar_export_import', labelId: 'Ekspor & Impor', labelEn: 'Export & Import', icon: Globe, group: 'ecosystem' },
  { id: 'genvar_governance', labelId: 'Tata Kelola & Divisi', labelEn: 'Governance & Corps', icon: Landmark, group: 'core' },
  { id: 'genvar_communication', labelId: 'Komunikasi Internal', labelEn: 'Internal Comms', icon: MessageSquare, group: 'core' },
  { id: 'genvar_analytics', labelId: 'Analitik & Grafik 3D', labelEn: '3D Analytics', icon: BarChart3, group: 'core' },
  { id: 'genvar_partner_center', labelId: 'Partner & B2B', labelEn: 'Partner Center', icon: Handshake, group: 'ecosystem' },
  { id: 'genvar_knowledge_center', labelId: 'Pusat Pengetahuan', labelEn: 'Knowledge & SOP', icon: BookOpen, group: 'ecosystem' },
  { id: 'creative_studio', labelId: 'GENVAR Creative Studio', labelEn: 'Creative Studio', icon: Video, group: 'studio' },
  { id: 'creator_platforms', labelId: 'YouTube, TikTok & AI', labelEn: 'YouTube, TikTok & AI', icon: Youtube, group: 'ecosystem' },
  { id: 'media_gallery', labelId: 'GENVAR Media Gallery', labelEn: 'Media Gallery', icon: FolderOpen, group: 'studio' },
  { id: 'whatsapp_center', labelId: 'WhatsApp & WA Business', labelEn: 'WhatsApp Center', icon: MessageCircle, group: 'ecosystem' },
  { id: 'ecommerce', labelId: 'GENVAR E-Commerce', labelEn: 'E-Commerce Store', icon: ShoppingBag, group: 'ecosystem' },
  { id: 'television', labelId: 'GJTV Television', labelEn: 'GJTV Television', icon: Tv, group: 'core' },
  { id: 'news', labelId: 'GJTV News', labelEn: 'GJTV News', icon: Newspaper, group: 'core' },
  { id: 'movie', labelId: 'Movie & Film Studio', labelEn: 'Movie & Film', icon: Film, group: 'studio' },
  { id: 'animation', labelId: 'Animation Studio', labelEn: 'Animation Studio', icon: Sparkles, group: 'studio' },
  { id: 'opening_tv', labelId: 'Opening TV Studio', labelEn: 'Opening TV', icon: Radio, group: 'studio' },
  { id: 'map_3d', labelId: 'GJTV 3D Map', labelEn: 'GJTV 3D Map', icon: Globe, group: 'studio' },
  { id: 'drawing', labelId: 'Drawing Studio', labelEn: 'Drawing Studio', icon: Brush, group: 'studio' },
  { id: 'bg_remover', labelId: 'Background Remover', labelEn: 'BG Remover', icon: Eraser, group: 'studio' },
  { id: 'design_center', labelId: 'GJ STUDIO — CREATIVE & PRINT PRO', labelEn: 'GJ STUDIO — PRINT PRO', icon: Palette, group: 'studio' },
  { id: 'website_builder', labelId: 'Website & App Builder', labelEn: 'Web & App Builder', icon: Layout, group: 'studio' },
  { id: 'museum', labelId: 'GJTV Museum (Privat)', labelEn: 'GJTV Museum', icon: Landmark, group: 'ecosystem' },
  { id: 'creator', labelId: 'Creator & Monetisasi', labelEn: 'Creator Hub', icon: Award, group: 'ecosystem' },
  { id: 'social_media', labelId: 'Social Media Center', labelEn: 'Social Media', icon: Share2, group: 'ecosystem' },
  { id: 'productivity', labelId: 'Workspace & File Hub', labelEn: 'Workspace Hub', icon: FolderKanban, group: 'ecosystem' },
  { id: 'settings', labelId: 'Akun & Pengaturan', labelEn: 'Account & Settings', icon: Settings, group: 'ecosystem' },
  { id: 'genvar_google_world', labelId: '51. GENVAR GOOGLE WORLD', labelEn: '51. GOOGLE WORLD', icon: Search, group: 'ecosystem' },
  { id: 'genvar_pahlawan', labelId: '52. PAHLAWAN INDONESIA', labelEn: '52. HEROES MUSEUM', icon: Landmark, group: 'ecosystem' },
  { id: 'genvar_world_language', labelId: '53. WORLD LANGUAGE', labelEn: '53. WORLD LANGUAGE', icon: Languages, group: 'ecosystem' },
  { id: 'genvar_ethical_hacker', labelId: '54. ETHICAL HACKER', labelEn: '54. ETHICAL HACKER', icon: ShieldAlert, group: 'ecosystem' },
  { id: 'genvar_bank_security', labelId: '55. BANK & SECURITY', labelEn: '55. BANK SECURITY', icon: Landmark, group: 'ecosystem' },
  { id: 'genvar_fnb_industry', labelId: '56. FOOD & BEVERAGE IND.', labelEn: '56. F&B INDUSTRY', icon: Utensils, group: 'ecosystem' },
  { id: 'genvar_government', labelId: '57. GENVAR GOVERNMENT', labelEn: '57. GOVERNMENT', icon: Building2, group: 'ecosystem' },
  { id: 'genvar_world_map', labelId: '58. GENVAR WORLD MAP', labelEn: '58. WORLD MAP', icon: Globe, group: 'ecosystem' },
  { id: 'genvar_knowledge', labelId: '59. GENVAR KNOWLEDGE', labelEn: '59. KNOWLEDGE', icon: BookOpen, group: 'ecosystem' },
  { id: 'genvar_science', labelId: '60. GENVAR SCIENCE', labelEn: '60. SCIENCE', icon: Atom, group: 'ecosystem' },
  { id: 'genvar_medical_science', labelId: '61. MEDICAL SCIENCE', labelEn: '61. MEDICAL SCIENCE', icon: Stethoscope, group: 'ecosystem' },
  { id: 'genvar_industry', labelId: '62. GENVAR INDUSTRY', labelEn: '62. INDUSTRY', icon: Factory, group: 'ecosystem' },
  { id: 'genvar_trade', labelId: '63. GENVAR TRADE', labelEn: '63. TRADE', icon: ArrowLeftRight, group: 'ecosystem' },
  { id: 'genvar_shipping', labelId: '64. GENVAR SHIPPING', labelEn: '64. SHIPPING', icon: Ship, group: 'ecosystem' },
  { id: 'genvar_environment_global', labelId: '65. GENVAR ENVIRONMENT', labelEn: '65. ENVIRONMENT', icon: Trees, group: 'ecosystem' },
  { id: 'genvar_public_service', labelId: '66. PUBLIC SERVICE', labelEn: '66. PUBLIC SERVICE', icon: UsersRound, group: 'ecosystem' },
  { id: 'genvar_document_center', labelId: '67. DOCUMENT CENTER', labelEn: '67. DOCUMENT CENTER', icon: FileText, group: 'ecosystem' },
  { id: 'genvar_world_data', labelId: '68. WORLD DATA', labelEn: '68. WORLD DATA', icon: BarChart3, group: 'ecosystem' },
  { id: 'genvar_emergency', labelId: '69. GENVAR EMERGENCY', labelEn: '69. EMERGENCY', icon: Siren, group: 'ecosystem' },
  { id: 'genvar_verification', labelId: '70. VERIFICATION', labelEn: '70. VERIFICATION', icon: BadgeCheck, group: 'ecosystem' },
  { id: 'genvar_master_design_studio', labelId: '🎨 EDIT WEBSITE + MASTER STUDIO', labelEn: '🎨 MASTER DESIGN STUDIO', icon: Palette, group: 'core' },
  { id: 'genvar_engineering_world', labelId: 'GENVAR ENGINEERING WORLD', labelEn: 'ENGINEERING WORLD', icon: Wrench, group: 'core' },
  { id: 'genvar_future_tech_hub', labelId: 'FUTURE TECH CONTROL CENTER', labelEn: 'FUTURE TECH HUB', icon: Cpu, group: 'core' },
  { id: 'genvar_spacecraft', labelId: 'GENVAR SPACECRAFT', labelEn: 'GENVAR SPACECRAFT', icon: Rocket, group: 'ecosystem' },
  { id: 'genvar_energy_lab', labelId: 'GENVAR ENERGY LAB', labelEn: 'GENVAR ENERGY LAB', icon: Zap, group: 'ecosystem' },
  { id: 'genvar_medical_tech', labelId: 'GENVAR MEDICAL TECH', labelEn: 'GENVAR MEDICAL TECH', icon: Stethoscope, group: 'ecosystem' },
  { id: 'genvar_agri_machinery', labelId: 'GENVAR AGRI MACHINERY', labelEn: 'GENVAR AGRI MACHINERY', icon: Tractor, group: 'ecosystem' },
  { id: 'genvar_app_world', labelId: 'GENVAR APP WORLD', labelEn: 'GENVAR APP WORLD', icon: AppWindow, group: 'core' },
  { id: 'genvar_url_world', labelId: 'GENVAR URL WORLD', labelEn: 'GENVAR URL WORLD', icon: Link2, group: 'core' },
  { id: 'gjtv_sports', labelId: 'GJTV SPORTS NETWORK', labelEn: 'GJTV SPORTS NETWORK', icon: Trophy, group: 'core' },
  { id: 'gova', labelId: 'GOVA SUPERAPP (MOBILITAS)', labelEn: 'GOVA SUPERAPP', icon: Car, group: 'core' },
  { id: 'genvar_finance_world', labelId: 'GENVAR FINANCE WORLD (GFW)', labelEn: 'GENVAR FINANCE WORLD', icon: Landmark, group: 'core' },
  { id: 'genvar_strategi_struktur', labelId: 'STRATEGI STRUKTUR PT GENVAR WORLD', labelEn: 'CORPORATE COMMAND CENTER', icon: Crown, group: 'core' },
  { id: 'genvar_horror', labelId: 'GENVAR HORROR (MYSTERY)', labelEn: 'GENVAR HORROR', icon: Ghost, group: 'ecosystem' },
  { id: 'genvar_life', labelId: 'GENVAR LIFE (BAYI–TUA)', labelEn: 'GENVAR LIFE', icon: Heart, group: 'ecosystem' },
  { id: 'genvar_masjid', labelId: "GENVAR MASJID & KA'BAH", labelEn: "GENVAR MASJID & KA'BAH", icon: Landmark, group: 'ecosystem' },
  { id: 'genvar_wildlife_nature', labelId: 'GENVAR WILDLIFE & NATURE (GWN)', labelEn: 'GENVAR WILDLIFE & NATURE', icon: Trees, group: 'core' },
  { id: 'genmart', labelId: 'M83. GENMART MARKETPLACE', labelEn: 'M83. GENMART MARKETPLACE', icon: ShoppingBag, group: 'core' },
  { id: 'genvar_health_world', labelId: 'GENVAR HEALTH WORLD', labelEn: 'GENVAR HEALTH WORLD', icon: HeartPulse, group: 'core' },
];

const EcosystemShell: React.FC = () => {
  const { firebaseUser, dbUser, isOwner, isAdmin, isAuthenticated } = useAuth();
  const {
    activeConfig,
    authPortalLogoUrl,
    isPreviewMode,
    setPreviewDraft,
    activeMasterStudio,
    isMasterPreviewMode,
    setPreviewMasterDraft,
  } = useSiteConfig();

  const [weddingRoute] = useState(() => parseWeddingRouteFromUrl());
  const [gameSlugRoute] = useState(() => parseGameSlugFromUrl());
  const [initialPathModule] = useState<ModuleId | null>(() =>
    typeof window !== 'undefined' ? resolveModuleFromPathname(window.location.pathname) : null
  );
  const [activeModule, setActiveModule] = useState<ModuleId>(
    gameSlugRoute
      ? 'genvar_gaming'
      : weddingRoute.slug
      ? 'genvar_wedding'
      : weddingRoute.futureDocToken
      ? 'genvar_future'
      : initialPathModule || 'home'
  );
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('ptgw_favorite_modules');
      return raw ? JSON.parse(raw) : ['genvar_strategi_struktur', 'genvar_finance_world', 'gova'];
    } catch {
      return ['genvar_strategi_struktur', 'genvar_finance_world', 'gova'];
    }
  });
  const [recentlyOpened, setRecentlyOpened] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('ptgw_recent_modules');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [aiInitialLang, setAiInitialLang] = useState<string>('auto');
  const [language, setLanguage] = useState<Language>('id');
  const [showWelcome, setShowWelcome] = useState(
    !weddingRoute.slug && !weddingRoute.futureDocToken && !gameSlugRoute && !initialPathModule
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileStudioSheet, setMobileStudioSheet] = useState(false);
  const [mobileWorldSheet, setMobileWorldSheet] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [globalSearchBusy, setGlobalSearchBusy] = useState(false);
  const [globalSearchResults, setGlobalSearchResults] = useState<{
    modules: MegaModuleConfigItem[];
    records: Array<{ id: number; moduleSlug: string; title: string; category: string }>;
  }>({ modules: [], records: [] });
  const [showNotifPopover, setShowNotifPopover] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [megaCustomModules, setMegaCustomModules] = useState<MegaModuleConfigItem[]>([]);
  const [megaAppearance, setMegaAppearance] = useState<MegaGlobalAppearanceItem | null>(null);
  const [megaAppearancePreview, setMegaAppearancePreview] = useState<MegaGlobalAppearanceItem | null>(null);
  const [megaUnreadCount, setMegaUnreadCount] = useState(0);

  const runGlobalSearch = async (q: string) => {
    setGlobalSearchQuery(q);
    if (!q.trim()) {
      setGlobalSearchResults({ modules: [], records: [] });
      return;
    }
    setGlobalSearchBusy(true);
    try {
      const res = await megaApiFetch<{
        modules: MegaModuleConfigItem[];
        records: Array<{ id: number; moduleSlug: string; title: string; category: string }>;
      }>(`/api/mega/search?q=${encodeURIComponent(q.trim())}`);
      setGlobalSearchResults({ modules: res.modules || [], records: res.records || [] });
    } catch {
      // Handled smoothly
    } finally {
      setGlobalSearchBusy(false);
    }
  };

  const refreshMegaShellState = async () => {
    try {
      const data = await megaApiFetch<{
        modules: MegaModuleConfigItem[];
        appearance: MegaGlobalAppearanceItem | null;
        stats?: { unreadNotifications?: number };
      }>('/api/mega/bootstrap');
      setMegaCustomModules((data.modules || []).filter((m) => !m.isCorePermanent));
      if (data.appearance) setMegaAppearance(data.appearance);
      setMegaUnreadCount(data.stats?.unreadNotifications || 0);
    } catch {
      // Optional load
    }
  };

  useEffect(() => {
    refreshMegaShellState();
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onQuota = () => setQuotaExceeded(true);
    const onPopState = () => {
      const resolved = resolveModuleFromPathname(window.location.pathname);
      setActiveModule(resolved || 'home');
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('gmp-quota-exceeded', onQuota);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const toggleFavoriteModule = (mod: ModuleId) => {
    setFavorites((prev) => {
      const next = prev.includes(mod) ? prev.filter((x) => x !== mod) : [...prev, mod];
      try {
        localStorage.setItem('ptgw_favorite_modules', JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const navigateTo = (mod: ModuleId) => {
    playInteractiveSfx(activeConfig.uiSfxEnabled);
    setActiveModule(mod);
    setMobileMenuOpen(false);
    setMobileStudioSheet(false);
    setMobileWorldSheet(false);
    setShowGlobalSearch(false);
    if (mod !== 'home') {
      setRecentlyOpened((prev) => {
        const next = [mod, ...prev.filter((x) => x !== mod)].slice(0, 12);
        try {
          localStorage.setItem('ptgw_recent_modules', JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });
    }
    if (typeof window !== 'undefined') {
      const targetPath = getModuleSlugPath(mod);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ module: mod }, '', targetPath);
      }
    }
    window.scrollTo({
      top: 0,
      behavior: activeConfig.smoothScroll ? 'smooth' : 'auto',
    });
  };

  const activeCustomMod = megaCustomModules.find((m) => m.slug === activeModule);
  const effectiveMegaAppearance = megaAppearancePreview || megaAppearance;

  const activeNavLabel =
    activeModule === 'private_business'
      ? 'GENVAR BUSINESS — PRIVATE'
      : activeModule === 'admin'
      ? 'ADMIN & RBAC CONSOLE'
      : activeModule === 'admin_auth'
      ? 'ADMIN SISTEM LOGIN 3D & KEAMANAN'
      : activeModule === 'qr_authorize'
      ? 'OTORISASI QR LOGIN'
      : activeModule === 'auth_portal'
      ? 'PORTAL LOGIN FUTURISTIK 3D'
      : activeModule === 'user_dashboard'
      ? 'USER DASHBOARD 3D — PT GENVAR WORLD'
      : activeModule === 'profile_center'
      ? 'GENVAR PROFILE CENTER'
      : activeModule === 'membership_center'
      ? 'GENVAR PREMIUM MEMBERSHIP'
      : activeModule === 'security_center'
      ? 'ACCOUNT SECURITY CENTER'
      : activeModule === 'notification_center'
      ? 'GENVAR NOTIFICATION CENTER'
      : activeModule === 'admin_control'
      ? 'ADMIN CONTROL CENTER (HOMEPAGE & LOGO EDITOR)'
      : activeModule === 'corp_about'
      ? 'ABOUT PT GENVAR WORLD'
      : activeModule === 'corp_company_profile'
      ? 'COMPANY PROFILE — PT GENVAR WORLD'
      : activeModule === 'corp_ecosystem'
      ? 'OUR ECOSYSTEM — PT GENVAR WORLD'
      : activeModule === 'corp_contact'
      ? 'CONTACT CENTER — PT GENVAR WORLD'
      : activeModule === 'corp_help'
      ? 'HELP CENTER — PT GENVAR WORLD'
      : activeModule === 'corp_privacy'
      ? 'PRIVACY POLICY — PT GENVAR WORLD'
      : activeModule === 'corp_terms'
      ? 'TERMS & CONDITIONS — PT GENVAR WORLD'
      : activeModule === 'corp_announcements'
      ? 'OFFICIAL ANNOUNCEMENTS — PT GENVAR WORLD'
      : activeModule === 'corp_download'
      ? 'DOWNLOAD & INSTALL APP (PWA) — PT GENVAR WORLD'
      : activeModule === 'asset_preservation'
      ? 'IMAGE ASSET PRESERVATION & READINESS'
      : activeModule === 'genvar_api_center'
      ? 'GENVAR API CENTER — SERVER SECRETS & STATUS'
      : activeCustomMod
      ? activeCustomMod.name
      : NAV_ITEMS.find((i) => i.id === activeModule)?.[
          language === 'id' ? 'labelId' : 'labelEn'
        ] || 'GJTV TELEVISIÓN HD';

  const renderModule = () => {
    switch (activeModule) {
      case 'home':
        return (
          <DashboardHome
            onNavigate={navigateTo}
            onReplayIntro={() => setShowWelcome(true)}
            isOwner={isOwner || isAdmin}
            favorites={favorites}
            recentlyOpened={recentlyOpened}
            onToggleFavorite={toggleFavoriteModule}
          />
        );
      case 'creative_studio':
        return <CreativeStudioHub initialTab="studio" />;
      case 'media_gallery':
        return <CreativeStudioHub initialTab="gallery" />;
      case 'creator_platforms':
        return <CreatorPlatformHub />;
      case 'whatsapp_center':
        return <WhatsAppAndCommerceCenter initialTab="whatsapp" />;
      case 'ecommerce':
        return <WhatsAppAndCommerceCenter initialTab="ecommerce" />;
      case 'admin_control':
        return <AdminControlCenter onNavigate={navigateTo} />;
      case 'television':
        return <TelevisionHub />;
      case 'news':
        return <NewsPortal />;
      case 'movie':
        return <MovieStudio />;
      case 'animation':
        return <AnimationStudio />;
      case 'opening_tv':
        return <OpeningTVStudio />;
      case 'map_3d':
        return <Map3DStudio />;
      case 'drawing':
        return <DrawingStudio />;
      case 'museum':
        return <PrivateMuseum />;
      case 'creator':
        return <CreatorHub />;
      case 'bg_remover':
        return <BackgroundRemover />;
      case 'design_center':
        return <DesignCenter />;
      case 'website_builder':
        return <WebsiteBuilder />;
      case 'social_media':
        return <SocialMediaCenter />;
      case 'productivity':
        return <ProductivityAndAdmin initialView="productivity" />;
      case 'admin':
        return <ProductivityAndAdmin initialView="admin" />;
      case 'settings':
        return (
          <AccountSettings
            language={language}
            onLanguageChange={setLanguage}
            onNavigate={navigateTo}
          />
        );
      case 'private_business':
        return <PrivateBusiness />;
      case 'genvar_connect':
        return (
          <GenvarConnect
            language={language}
            onBackHome={() => navigateTo('home')}
          />
        );
      case 'genvar_recovery':
        return <GenvarRecovery onBackHome={() => navigateTo('home')} />;
      case 'genvar_ai':
        return (
          <GenvarAiGlobal
            initialLanguage={aiInitialLang}
            onBackHome={() => navigateTo('home')}
          />
        );
      case 'global_world':
        return (
          <GlobalWorldHub
            onNavigate={navigateTo}
            onLaunchAiWithLanguage={(langCode) => {
              setAiInitialLang(langCode);
              navigateTo('genvar_ai');
            }}
          />
        );
      case 'genvar_gaming':
        return (
          <GenvarGameWorldPage
            initialGameSlug={gameSlugRoute}
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_playstation':
        return <GenvarGaming onBackHome={() => navigateTo('home')} />;
      case 'var_alam_nusantara':
        return <VarAlamNusantara onBackHome={() => navigateTo('home')} />;
      case 'genvar_music':
        return <GenvarMusicWorld onBackHome={() => navigateTo('home')} />;
      case 'genvar_drama_movie':
        return (
          <GenvarDramaMovieCenter
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_muslim':
        return <GenvarMuslimCenter onBackHome={() => navigateTo('home')} />;
      case 'genvar_beauty':
        return <GenvarBeautyStudio onBackHome={() => navigateTo('home')} />;
      case 'genvar_wedding':
        return (
          <GenvarWedding
            initialSlug={weddingRoute.slug}
            initialGuest={weddingRoute.guest}
            initialToken={weddingRoute.token}
            onBackHome={() => navigateTo('home')}
          />
        );
      case 'genvar_future':
        return (
          <GenvarFutureCenter
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
            initialSharedDocToken={weddingRoute.futureDocToken}
          />
        );
      case 'mega_dashboard_3d':
        return <MegaDashboard3D onNavigate={navigateTo} />;
      case 'module_manager':
        return (
          <MegaModuleManager
            onModulesChanged={refreshMegaShellState}
            onOpenModule={navigateTo}
          />
        );
      case 'mega_notifications':
        return <MegaNotificationsCenter />;
      case 'mega_global_settings':
        return (
          <MegaGlobalSettingsAndRbac
            onAppearanceSaved={(next) => setMegaAppearance(next)}
            onPreviewAppearance={(draft) => setMegaAppearancePreview(draft)}
          />
        );
      case 'genbumi':
        return <GenbumiModule onBackHome={() => navigateTo('home')} />;
      case 'genloker':
        return <GenlokerModule onBackHome={() => navigateTo('home')} />;
      case 'genvar_building':
        return <GenvarBuildingModule onBackHome={() => navigateTo('home')} />;
      case 'genvar_verified':
        return <GenvarVerifiedModule onBackHome={() => navigateTo('home')} />;
      case 'genvar_trust_center':
        return <GenvarTrustCenterModule onBackHome={() => navigateTo('home')} />;
      case 'genvar_account_health':
        return <GenvarAccountHealthModule onBackHome={() => navigateTo('home')} />;
      case 'genvar_ai_3d':
        return <GenvarAi3dModule onBackHome={() => navigateTo('home')} />;
      case 'global_control_center':
        return (
          <GlobalControlCenterModule
            onBackHome={() => navigateTo('home')}
            onNavigate={navigateTo}
          />
        );
      case 'genvar_master_control':
        return (
          <GenvarMasterControlCenter
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
            onModulesChanged={refreshMegaShellState}
          />
        );
      case 'genvar_connectivity':
        return <GenvarConnectivity />;
      case 'genvar_education':
      case 'genvar_hospital':
      case 'genvar_travel':
      case 'genvar_food':
      case 'genvar_marketplace':
      case 'genvar_jobs':
      case 'genvar_banking':
      case 'genvar_property':
      case 'genvar_automotive':
      case 'genvar_animals':
      case 'genvar_agriculture':
      case 'genvar_tech':
      case 'genvar_sports':
      case 'genvar_live_event':
      case 'genvar_social':
      case 'genvar_cloud':
      case 'genvar_ai_center':
      case 'genvar_security':
      case 'genvar_gov_info':
      case 'genvar_space':
      case 'genvar_weather':
      case 'genvar_energy':
      case 'genvar_robotics':
      case 'genvar_invention':
      case 'genvar_ai_world':
      case 'genvar_digital_twin':
      case 'genvar_smart_city':
      case 'genvar_inventor':
      case 'genvar_future_world':
      case 'genvar_construction':
      case 'genvar_factory':
      case 'genvar_logistics':
      case 'genvar_agribusiness':
      case 'genvar_family':
      case 'genvar_environment':
      case 'genvar_volunteer':
      case 'genvar_finance':
      case 'genvar_invest':
      case 'genvar_auction':
      case 'genvar_franchise':
      case 'genvar_export_import':
      case 'genvar_governance':
      case 'genvar_communication':
      case 'genvar_analytics':
      case 'genvar_partner_center':
      case 'genvar_knowledge_center':
      case 'genvar_universal_tools':
        return (
          <GenvarMegaModulePage
            moduleSlug={activeModule}
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_google_world':
        return (
          <GenvarGoogleWorldPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_pahlawan':
        return (
          <GenvarPahlawanPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_world_language':
        return (
          <GenvarWorldLanguagePage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_ethical_hacker':
        return (
          <GenvarEthicalHackerPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_bank_security':
        return (
          <GenvarBankSecurityPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_fnb_industry':
        return (
          <GenvarFnbIndustryPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_government':
      case 'genvar_world_map':
      case 'genvar_knowledge':
      case 'genvar_science':
      case 'genvar_medical_science':
      case 'genvar_industry':
      case 'genvar_trade':
      case 'genvar_shipping':
      case 'genvar_environment_global':
      case 'genvar_public_service':
      case 'genvar_document_center':
      case 'genvar_world_data':
      case 'genvar_emergency':
      case 'genvar_verification':
        return (
          <GenvarDomain57To70Page
            moduleSlug={activeModule}
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_master_design_studio':
        return (
          <MasterDesignStudio
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_engineering_world':
        return (
          <GenvarEngineeringWorldPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_future_tech_hub':
        return (
          <GenvarFutureTechCentersPage
            initialCenter="hub"
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_spacecraft':
        return (
          <GenvarFutureTechCentersPage
            initialCenter="spacecraft"
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_energy_lab':
        return (
          <GenvarFutureTechCentersPage
            initialCenter="energy_lab"
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_medical_tech':
        return (
          <GenvarFutureTechCentersPage
            initialCenter="medical_tech"
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_agri_machinery':
        return (
          <GenvarFutureTechCentersPage
            initialCenter="agri_machinery"
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_app_world':
        return (
          <GenvarAppWorldPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_url_world':
        return (
          <GenvarUrlWorldPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'gjtv_sports':
        return (
          <GjtvSportsNetworkPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'gova':
        return <GovaSuperAppPage onBackHome={() => navigateTo('home')} />;
      case 'genvar_finance_world':
        return (
          <GenvarFinanceWorldPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_strategi_struktur':
        return (
          <StrategiStrukturPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_horror':
        return <GenvarHorrorPage onBackHome={() => navigateTo('home')} />;
      case 'genvar_life':
        return <GenvarLifePage onBackHome={() => navigateTo('home')} />;
      case 'genvar_masjid':
        return (
          <GenvarMasjidPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_wildlife_nature':
        return (
          <GenvarWildlifeNaturePage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genmart':
        return (
          <GenmartPage
            onBackHome={() => navigateTo('home')}
            onNavigateEcosystem={navigateTo}
          />
        );
      case 'genvar_health_world':
        return <GenvarHealthWorldPage onBackHome={() => navigateTo('home')} />;
      case 'qr_authorize':
        return <QrAuthorizePage onBackHome={() => navigateTo('home')} />;
      case 'user_dashboard':
        return <UserDashboardPage onNavigateModule={navigateTo} />;
      case 'profile_center':
        return (
          <GenvarProfileCenterPage
            onNavigateModule={navigateTo}
            onBackDashboard={() => navigateTo('user_dashboard')}
          />
        );
      case 'membership_center':
        return <StandaloneProfileSection section="membership" onNavigateModule={navigateTo} />;
      case 'security_center':
        return <StandaloneProfileSection section="security" onNavigateModule={navigateTo} />;
      case 'notification_center':
        return <StandaloneProfileSection section="notifications" onNavigateModule={navigateTo} />;
      case 'admin_auth':
        return (
          <AdminAuthControlPanel
            onBackHome={() => navigateTo('home')}
            onOpenLoginPortal={() => navigateTo('auth_portal')}
          />
        );
      case 'genvar_api_center':
        return (
          <ApiCenterModule
            onBackHome={() => navigateTo('home')}
            onNavigate={navigateTo}
          />
        );
      case 'corp_about':
      case 'corp_company_profile':
      case 'corp_ecosystem':
      case 'corp_contact':
      case 'corp_help':
      case 'corp_privacy':
      case 'corp_terms':
      case 'corp_announcements':
      case 'corp_download':
      case 'asset_preservation':
        return (
          <CorporateGlobalPages
            activePage={activeModule as CorporatePageId}
            onNavigate={navigateTo}
            onReplayIntro={() => setShowWelcome(true)}
          />
        );
      default:
        if (activeCustomMod) {
          return (
            <GenvarMegaModulePage
              moduleSlug={activeCustomMod.slug}
              onBackHome={() => navigateTo('home')}
              onNavigateEcosystem={navigateTo}
            />
          );
        }
        return (
          <DashboardHome
            onNavigate={navigateTo}
            onReplayIntro={() => setShowWelcome(true)}
            isOwner={isOwner || isAdmin}
            favorites={favorites}
            recentlyOpened={recentlyOpened}
            onToggleFavorite={toggleFavoriteModule}
          />
        );
    }
  };

  const masterBg = activeMasterStudio.backgroundConfigJson;
  const masterTheme = activeMasterStudio.colorThemeJson;
  const masterTypo = activeMasterStudio.typographyJson;
  const masterLogo = activeMasterStudio.logoConfigJson;
  const resolvedBgImage =
    masterBg.mode === 'photo' && masterBg.globalImageUrl
      ? `linear-gradient(rgba(7,18,36,${Math.max(0.25, 1 - (masterBg.opacity ?? 0.85))}), rgba(7,18,36,0.92)), url(${masterBg.globalImageUrl})`
      : masterBg.mode === 'gradient' && masterBg.gradientCss
      ? masterBg.gradientCss
      : effectiveMegaAppearance?.backgroundUrl
      ? `linear-gradient(rgba(7,18,36,0.9), rgba(7,18,36,0.94)), url(${effectiveMegaAppearance.backgroundUrl})`
      : undefined;

  if (activeModule === 'auth_portal') {
    return (
      <PremiumLoginPage
        onBackHome={() => navigateTo('home')}
        onNavigateModule={navigateTo}
      />
    );
  }

  return (
    <div
      className="min-h-screen text-slate-100 flex flex-col relative"
      style={{
        backgroundColor:
          masterTheme.backgroundColor ||
          (effectiveMegaAppearance?.themeMode === 'midnight_royal' ? '#040B1A' : '#071224'),
        color: masterTypo.textColor || masterTheme.textColor || undefined,
        fontFamily: masterTypo.fontFamily || effectiveMegaAppearance?.fontFamily || undefined,
        fontSize: masterTypo.baseSizePx ? `${masterTypo.baseSizePx}px` : undefined,
        letterSpacing: masterTypo.letterSpacingEm ? `${masterTypo.letterSpacingEm}em` : undefined,
        lineHeight: masterTypo.lineHeight || undefined,
        backgroundImage: resolvedBgImage,
        backgroundSize: masterBg.imageSize || 'cover',
        backgroundPosition: masterBg.imagePosition || 'center',
        backgroundAttachment: masterBg.parallaxEnabled ? 'fixed' : 'scroll',
      }}
    >
      {masterBg.mode === 'video' && masterBg.globalVideoUrl && (
        <video
          src={masterBg.globalVideoUrl}
          autoPlay
          muted
          loop={masterBg.videoLoop}
          playsInline
          className="fixed inset-0 w-full h-full object-cover pointer-events-none z-0"
          style={{
            opacity: masterBg.opacity ?? 0.35,
            filter: `brightness(${masterBg.brightness ?? 100}%) contrast(${masterBg.contrast ?? 100}%) blur(${masterBg.blurPx ?? 0}px)`,
          }}
        />
      )}

      {showWelcome && <WelcomeMotion onComplete={() => setShowWelcome(false)} />}

      {/* Admin Live Preview Mode Banner */}
      {isPreviewMode && (
        <div className="sticky top-0 z-50 bg-cyan-950 border-b border-cyan-600 px-4 py-2 text-xs text-cyan-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>
              <strong>MODE PRATINJAU ADMIN AKTIF:</strong> Perubahan tampilan & logo belum diterbitkan ke publik.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                navigateTo(isMasterPreviewMode ? 'genvar_master_design_studio' : 'admin_control')
              }
              className="rounded-lg bg-cyan-500 px-3 py-1 text-[11px] font-bold text-[#071224] cursor-pointer"
            >
              Kembali ke Editor & Terbitkan
            </button>
            <button
              onClick={() => {
                setPreviewDraft(null);
                setPreviewMasterDraft(null);
              }}
              className="rounded-lg border border-cyan-700 px-3 py-1 text-[11px] text-cyan-200 cursor-pointer"
            >
              Batalkan Pratinjau
            </button>
          </div>
        </div>
      )}

      {/* Google Maps Platform Quota Exceeded Banner */}
      {quotaExceeded && (
        <div className="sticky top-0 z-50 bg-amber-950 border-b border-amber-700 px-4 py-2 text-xs text-amber-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Google Maps Platform quota or authorization notice detected.{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-white"
              >
                View quota & billing guide
              </a>
            </span>
          </div>
          <button
            onClick={() => setQuotaExceeded(false)}
            className="text-amber-300 hover:text-white p-1"
            aria-label="Dismiss banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Offline Banner */}
      {isOffline && (
        <div className="bg-slate-900 border-b border-slate-700 px-4 py-1.5 text-xs text-amber-300 flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5" />
          Mode Offline aktif — fitur studio lokal (Drawing, Logo Maker, BG Remover) tetap berfungsi.
        </div>
      )}

      {/* Top Header */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-800 bg-[#071224]/95 backdrop-blur-md px-4 flex items-center justify-between gap-3">
        <div
          className={`flex items-center gap-3 min-w-0 ${
            activeConfig.logoPosition === 'center' ? 'flex-1 justify-between' : ''
          }`}
        >
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
            style={{ opacity: masterLogo.opacity ?? 1 }}
          >
            <DivisionEmblem
              divisionId="gjtv_hd"
              size={Math.min(52, Math.max(24, masterLogo.sizePx || activeConfig.logoSizePx || 32))}
              customUrl={
                authPortalLogoUrl ||
                masterLogo.mainLogoUrl ||
                effectiveMegaAppearance?.logoUrl ||
                activeConfig.customSiteLogoUrl
              }
              className="shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold font-display tracking-wide text-white truncate">
                {effectiveMegaAppearance?.brandName || 'PT GENVAR WORLD'}
              </p>
              <p className="text-[10px] text-emerald-400 font-semibold truncate">
                GJTV TELEVISIÓN HD
              </p>
            </div>
          </button>

          <span className="hidden md:inline-block text-slate-700">/</span>
          <span className="hidden md:inline-block text-xs font-medium text-slate-300 truncate">
            {activeNavLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <AudioMotionEngine />

          <button
            onClick={() => setShowGlobalSearch(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B1A33] px-2.5 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
            title="Search Center — Cari di seluruh modul & data PT GENVAR WORLD"
          >
            <Search className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden md:inline">Search Center</span>
          </button>

          <div className="relative">
            <button
              onClick={() => setShowNotifPopover((v) => !v)}
              className="relative p-2 rounded-lg border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white cursor-pointer"
              aria-label="Notifikasi"
            >
              <Bell className="w-4 h-4" />
              {megaUnreadCount > 0 && (
                <span className="absolute -top-1 -right-1 rounded-full bg-emerald-500 px-1 text-[9px] font-bold text-slate-950 font-mono-tabular">
                  {megaUnreadCount}
                </span>
              )}
            </button>
            {showNotifPopover && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-700 bg-[#0B1A33] p-4 shadow-2xl z-40 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-white">Notifikasi Ekosistem</p>
                  <button
                    onClick={() => setShowNotifPopover(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  PT GENVAR WORLD Mega Digital Ecosystem aktif (63+ Modul, GENBUMI 3D, GENVAR SPACE 3D, Global Control Center).
                </p>
                <div className="space-y-1.5">
                  <button
                    onClick={() => {
                      setShowNotifPopover(false);
                      navigateTo('notification_center');
                    }}
                    className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-emerald-500 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    GENVAR Notification Center (8 Kategori)
                  </button>
                  <button
                    onClick={() => {
                      setShowNotifPopover(false);
                      navigateTo('mega_notifications');
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#071224] hover:bg-slate-800 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
                  >
                    Buka Pusat Notifikasi Ekosistem ({megaUnreadCount} baru)
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => setLanguage((l) => (l === 'id' ? 'en' : 'id'))}
            className="rounded-lg border border-slate-800 bg-[#0B1A33] px-2.5 py-1.5 text-[11px] font-mono-tabular font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            title="Switch Language ID / EN"
          >
            {language.toUpperCase()}
          </button>

          <div className="hidden sm:block">
            <PWAInstallButton />
          </div>

          {isAuthenticated ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => navigateTo('user_dashboard')}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-[#0B1A33] px-2.5 py-1.5 text-xs font-semibold text-white hover:border-emerald-400 cursor-pointer"
                title="Buka User Dashboard 3D"
              >
                {dbUser?.photoUrl ? (
                  <img
                    src={dbUser.photoUrl}
                    alt={dbUser.displayName}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4 text-emerald-400" />
                )}
                <span className="hidden md:inline max-w-[110px] truncate">
                  {dbUser?.displayName || dbUser?.email || firebaseUser?.email || 'Akun Genvar'}
                </span>
              </button>
              <button
                onClick={() => navigateTo('profile_center')}
                className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-950/50 px-2.5 py-1.5 text-[11px] font-bold text-blue-200 hover:bg-blue-900/50 cursor-pointer"
                title="Buka Profile Center"
              >
                <span>Profil</span>
              </button>
            </div>
          ) : (
            <button
              onClick={() => navigateTo('auth_portal')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:from-blue-500 hover:to-cyan-500 cursor-pointer shadow-sm"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Masuk</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Body */}
      <div className="flex-1 flex">
        <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-slate-800 bg-[#071224] p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-3.5rem)] sticky top-14">
          <div className="px-2.5 py-2 mb-1">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Navigasi Ekosistem ({NAV_ITEMS.length} Modul)
            </p>
          </div>

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'text-slate-300 hover:bg-[#0B1A33] hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-white' : 'text-blue-400'
                  }`}
                />
                <span className="truncate">
                  {language === 'id' ? item.labelId : item.labelEn}
                </span>
              </button>
            );
          })}

          {megaCustomModules.map((cm) => {
            const active = activeModule === cm.slug;
            return (
              <button
                key={cm.slug}
                onClick={() => navigateTo(cm.slug as ModuleId)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'text-emerald-200 hover:bg-[#0B1A33] hover:text-white'
                }`}
              >
                <Sparkles className="w-4 h-4 shrink-0 text-emerald-400" />
                <span className="truncate">{cm.name}</span>
              </button>
            );
          })}

          {(isOwner || isAdmin) && (
            <div className="pt-3 mt-3 border-t border-slate-800 space-y-1">
              <button
                onClick={() => navigateTo('genvar_master_design_studio')}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                  activeModule === 'genvar_master_design_studio'
                    ? 'bg-gradient-to-r from-blue-600 to-emerald-600 text-white'
                    : 'bg-blue-950/60 border border-blue-500/40 text-blue-200 hover:bg-blue-900/60'
                }`}
              >
                <Palette className="w-4 h-4 shrink-0" />
                <span className="truncate">🎨 EDIT WEBSITE + MASTER STUDIO</span>
              </button>
              <button
                onClick={() => navigateTo('admin_control')}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium cursor-pointer ${
                  activeModule === 'admin_control'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'text-cyan-300 hover:bg-[#0B1A33]'
                }`}
              >
                <Sliders className="w-4 h-4 shrink-0" />
                <span>Homepage & Logo Editor</span>
              </button>
              <button
                onClick={() => navigateTo('admin')}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium cursor-pointer ${
                  activeModule === 'admin'
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'text-emerald-300 hover:bg-[#0B1A33]'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>Admin & RBAC Console</span>
              </button>
              <button
                onClick={() => navigateTo('genvar_api_center')}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium cursor-pointer ${
                  activeModule === 'genvar_api_center'
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'text-emerald-300 hover:bg-[#0B1A33]'
                }`}
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>GENVAR API CENTER</span>
              </button>
              <button
                onClick={() => navigateTo('admin_auth')}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium cursor-pointer ${
                  activeModule === 'admin_auth'
                    ? 'bg-cyan-600 text-white font-semibold'
                    : 'text-cyan-300 hover:bg-[#0B1A33]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Admin Login & Keamanan 3D</span>
              </button>
            </div>
          )}
        </aside>

        {/* Mobile Slide-Over Menu */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/70"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-50 w-72 max-w-[82vw] bg-[#0B1A33] border-r border-slate-800 p-4 overflow-y-auto space-y-1">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-800">
                <span className="text-sm font-bold font-display text-white">
                  GJTV ECOSYSTEM MENU
                </span>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium ${
                      activeModule === item.id
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-blue-400" />
                    <span>{language === 'id' ? item.labelId : item.labelEn}</span>
                  </button>
                );
              })}
              {(isOwner || isAdmin) && (
                <>
                  <button
                    onClick={() => navigateTo('genvar_master_design_studio')}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-emerald-300 bg-blue-950/60 border border-blue-500/40"
                  >
                    <Palette className="w-4 h-4 shrink-0" />
                    <span>🎨 EDIT WEBSITE + MASTER STUDIO</span>
                  </button>
                  <button
                    onClick={() => navigateTo('admin_control')}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-cyan-300 hover:bg-slate-800"
                  >
                    <Sliders className="w-4 h-4 shrink-0" />
                    <span>Homepage & Logo Editor</span>
                  </button>
                  <button
                    onClick={() => navigateTo('genvar_api_center')}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-emerald-300 hover:bg-slate-800"
                  >
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>GENVAR API CENTER</span>
                  </button>
                  <button
                    onClick={() => navigateTo('admin_auth')}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-cyan-300 hover:bg-slate-800"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Admin Login & Keamanan 3D</span>
                  </button>
                </>
              )}
              <div className="pt-3 border-t border-slate-800">
                <PWAInstallButton />
              </div>
            </div>
          </div>
        )}

        {/* Active Module Workspace with Smooth Transition */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 pb-20 lg:pb-8 max-w-7xl mx-auto w-full">
          <motion.div
            key={activeModule}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration:
                activeConfig.motionPreset === 'minimal'
                  ? 0.1
                  : activeConfig.motionPreset === 'energetic'
                  ? 0.25
                  : 0.35,
            }}
          >
            {renderModule()}
          </motion.div>

          {/* Footer */}
          <footer className="mt-12 pt-6 border-t border-slate-800/80 space-y-4 text-xs text-slate-400">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-2">
              {[
                { id: 'corp_about' as ModuleId, label: 'About PT GENVAR WORLD' },
                { id: 'corp_company_profile' as ModuleId, label: 'Company Profile' },
                { id: 'corp_ecosystem' as ModuleId, label: 'Our Ecosystem' },
                { id: 'corp_contact' as ModuleId, label: 'Contact Center' },
                { id: 'corp_help' as ModuleId, label: 'Help Center' },
                { id: 'corp_privacy' as ModuleId, label: 'Privacy Policy' },
                { id: 'corp_terms' as ModuleId, label: 'Terms & Conditions' },
                { id: 'corp_announcements' as ModuleId, label: 'Official Announcements' },
                { id: 'corp_download' as ModuleId, label: 'App & Download (PWA)' },
                { id: 'asset_preservation' as ModuleId, label: 'Asset Preservation' },
              ].map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => navigateTo(link.id)}
                  className={`transition-colors cursor-pointer ${
                    activeModule === link.id
                      ? 'text-emerald-400 font-semibold'
                      : 'text-slate-300 hover:text-blue-400'
                  }`}
                >
                  {link.label}
                </button>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <span className="font-semibold text-slate-200">
                  PT GENVAR WORLD International
                </span>{' '}
                · GJTV TELEVISIÓN HD · GJ STUDIO · VAR ALAM NUSANTARA
              </div>
              <div className="flex items-center gap-4">
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-blue-400"
                >
                  Sitemap XML
                </a>
                <a
                  href="/news-sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-blue-400"
                >
                  News Sitemap
                </a>
              </div>
            </div>
          </footer>
        </main>
      </div>

      {/* Mobile Studio Hub Quick Drawer */}
      {mobileStudioSheet && (
        <div className="fixed inset-0 z-40 lg:hidden flex items-end">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileStudioSheet(false)}
          />
          <div className="relative z-50 w-full rounded-t-2xl border-t border-slate-700 bg-[#0B1A33] p-5 pb-20 max-h-[75vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold font-display text-white">
                GJ STUDIO & MEDIA SUITE
              </h3>
              <button
                onClick={() => setMobileStudioSheet(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.filter(
                (i) =>
                  i.id !== 'home' &&
                  i.id !== 'television' &&
                  i.id !== 'creator' &&
                  i.id !== 'settings'
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigateTo(item.id)}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-[#071224] p-3 text-left text-xs font-medium text-slate-200 hover:border-blue-500"
                  >
                    <Icon className="w-4 h-4 text-blue-400 shrink-0" />
                    <span className="truncate">
                      {language === 'id' ? item.labelId : item.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Global Search Center Modal */}
      {showGlobalSearch && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-start justify-center pt-16 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-4 shadow-2xl max-h-[82vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Search className="w-4 h-4 text-blue-400" />
                GENVAR SEARCH CENTER (Cari Modul & Data Ekosistem)
              </h3>
              <button
                onClick={() => setShowGlobalSearch(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={globalSearchQuery}
              onChange={(e) => runGlobalSearch(e.target.value)}
              placeholder="Ketik nama modul, layanan, atau catatan (mis. weather, energy, auction, gjtv)..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-4 py-2.5 text-xs text-white"
            />
            {globalSearchBusy ? (
              <p className="text-xs text-slate-400">Mencari di seluruh ekosistem PT GENVAR WORLD...</p>
            ) : (
              <div className="space-y-4">
                {globalSearchResults.modules.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      Modul Ditemukan ({globalSearchResults.modules.length})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {globalSearchResults.modules.map((m) => (
                        <button
                          key={m.slug}
                          onClick={() => navigateTo(m.slug as ModuleId)}
                          className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-left hover:border-blue-500 cursor-pointer"
                        >
                          <p className="text-xs font-bold text-white">{m.name}</p>
                          <p className="text-[11px] text-slate-400 truncate">{m.tagline}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {globalSearchResults.records.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                      Data & Katalog Ditemukan ({globalSearchResults.records.length})
                    </p>
                    <div className="space-y-1.5">
                      {globalSearchResults.records.map((r) => (
                        <button
                          key={r.id}
                          onClick={() => navigateTo(r.moduleSlug as ModuleId)}
                          className="w-full rounded-xl border border-slate-800 bg-[#071224] p-2.5 text-left hover:border-emerald-500 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="text-xs font-semibold text-white truncate">{r.title}</span>
                          <span className="text-[10px] text-emerald-400 shrink-0">{r.moduleSlug}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!globalSearchQuery.trim() && (
                  <div className="flex flex-wrap gap-1.5">
                    {NAV_ITEMS.slice(0, 12).map((item) => (
                      <button
                        key={item.id}
                        onClick={() => navigateTo(item.id)}
                        className="rounded-lg border border-slate-800 bg-[#071224] px-3 py-1.5 text-[11px] text-slate-300 hover:border-blue-500 cursor-pointer"
                      >
                        {item.labelId}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile World Quick Drawer */}
      {mobileWorldSheet && (
        <div className="fixed inset-0 z-40 lg:hidden flex items-end">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileWorldSheet(false)}
          />
          <div className="relative z-50 w-full rounded-t-2xl border-t border-slate-700 bg-[#0B1A33] p-5 pb-20 max-h-[75vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold font-display text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-400" />
                PT GENVAR WORLD — SUPER ECOSYSTEM
              </h3>
              <button
                onClick={() => setMobileWorldSheet(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.filter((i) => i.group === 'ecosystem' || i.id === 'global_world' || i.id === 'genvar_master_control').map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigateTo(item.id)}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-[#071224] p-3 text-left text-xs font-medium text-slate-200 hover:border-emerald-500"
                  >
                    <Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate">
                      {language === 'id' ? item.labelId : item.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile 5-Tab Bottom Navigation: HOME | STUDIO | WORLD | NOTIFICATION | PROFILE */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 inset-x-0 z-40 lg:hidden h-14 pb-safe border-t border-slate-800 bg-[#071224]/95 backdrop-blur-md grid grid-cols-5"
      >
        {[
          { id: 'home', label: 'HOME', icon: Home, action: () => navigateTo('home') },
          {
            id: 'studio',
            label: 'STUDIO',
            icon: Sparkles,
            action: () => {
              setMobileWorldSheet(false);
              setMobileStudioSheet((v) => !v);
            },
          },
          {
            id: 'world',
            label: 'WORLD',
            icon: Globe,
            action: () => {
              setMobileStudioSheet(false);
              setMobileWorldSheet((v) => !v);
            },
          },
          {
            id: 'notification_center',
            label: 'NOTIFICATION',
            icon: Bell,
            action: () => navigateTo(isAuthenticated ? 'notification_center' : 'mega_notifications'),
          },
          {
            id: 'profile_center',
            label: 'PROFILE',
            icon: User,
            action: () => navigateTo(isAuthenticated ? 'profile_center' : 'auth_portal'),
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const isCurrent =
            (tab.id === 'studio' && mobileStudioSheet) ||
            (tab.id === 'world' && mobileWorldSheet) ||
            activeModule === tab.id;
          return (
            <button
              key={tab.id}
              onClick={tab.action}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-tight ${
                isCurrent ? 'text-blue-400' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <SiteConfigProvider>
        <EcosystemShell />
      </SiteConfigProvider>
    </AuthProvider>
  );
}
