import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type {
  MasterStudioConfigItem,
  MasterStudioSlideshowRecord,
  SiteConfigItem,
} from '../types/ecosystem.ts';

export const DEFAULT_SITE_CONFIG: SiteConfigItem = {
  versionNumber: 1,
  isActive: true,
  heroTagline:
    'PT GENVAR WORLD · GJTV TELEVISIÓN HD · GJ STUDIO · VAR ALAM NUSANTARA',
  heroTitle: 'One World. One Vision. Unlimited Creativity.',
  heroSubtitle:
    'Ekosistem media penyiaran, studio produksi film, animasi 2D/3D orisinal, portal jurnalisme terverifikasi, nomor virtual internasional GENVAR CONNECT, pemetaan geospasial 3D, serta pusat kreator YouTube & TikTok PT GENVAR WORLD.',
  heroSlogan: '“YOUR WORLD, YOUR STORY, YOUR TELEVISION.”',
  heroPrimaryBtnText: 'Buka GJTV Broadcast',
  heroSecondaryBtnText: 'GENVAR Creative Studio',
  heroImageUrl: '/src/assets/images/gjtv_studio_hero_1794926039434.jpg',
  heroProfilePhotoUrl: '',
  heroVideoBgUrl: '',
  heroImagePosition: 'right',
  heroImageSize: 'md',
  primaryColor: '#2563EB',
  accentColor: '#10B981',
  motionPreset: 'cinematic',
  smoothScroll: true,
  ambientMusicEnabled: false,
  uiSfxEnabled: true,
  customSiteLogoUrl: '',
  customFaviconUrl: '',
  logoSizePx: 36,
  logoPosition: 'left',
  divisionLogosJson: {},
  moduleVisibilityJson: {},
};

export const DEFAULT_MASTER_STUDIO_CLIENT: MasterStudioConfigItem = {
  id: 1,
  versionNumber: 1,
  isDraft: false,
  isPublished: true,
  studioName: 'GENVAR WORLD MASTER DESIGN STUDIO',
  logoConfigJson: {
    mainLogoUrl: '',
    dashboardLogoUrl: '',
    loginLogoUrl: '',
    loadingLogoUrl: '',
    faviconUrl: '',
    sizePx: 36,
    position: 'left',
    opacity: 1,
    animation: 'pulse_glow',
    glow3dEnabled: true,
    glowColor: '#3B82F6',
    shadowEnabled: true,
    backdropColor: '#0B1A33',
    previousLogos: [],
  },
  backgroundConfigJson: {
    mode: '3d_futuristic',
    globalImageUrl: '',
    globalVideoUrl: '',
    gradientCss:
      'radial-gradient(circle at 20% 20%, rgba(37,99,235,0.22), transparent 50%), radial-gradient(circle at 80% 80%, rgba(16,185,129,0.16), transparent 50%)',
    animationSpeed: 1,
    opacity: 0.92,
    brightness: 100,
    contrast: 100,
    blurPx: 0,
    imagePosition: 'center',
    imageSize: 'cover',
    parallaxEnabled: true,
    videoLoop: true,
    pageOverrides: {},
  },
  colorThemeJson: {
    preset: 'futuristic_3d',
    primaryColor: '#2563EB',
    secondaryColor: '#10B981',
    buttonColor: '#2563EB',
    textColor: '#F1F5F9',
    menuColor: '#0B1A33',
    navColor: '#071224',
    sidebarColor: '#071224',
    footerColor: '#071224',
    backgroundColor: '#071224',
    iconColor: '#60A5FA',
    borderColor: '#1E293B',
    glowColor: '#38BDF8',
    animationColor: '#10B981',
  },
  welcomeConfigJson: {
    enabled: true,
    logoUrl: '',
    bgMode: 'dark_navy',
    bgPhotoUrl: '',
    bgVideoUrl: '',
    heading: 'WELCOME TO PT GENVAR WORLD',
    subtitle: 'THE FUTURE OF DIGITAL INNOVATION',
    tagline: 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
    buttonText: 'Masuk ke Ekosistem GJTV',
    openingAnimation: 'cinematic',
    soundEnabled: true,
    durationSec: 4,
    allowSkip: true,
  },
  pageSectionsJson: {},
  typographyJson: {
    fontFamily: 'Inter, system-ui, sans-serif',
    baseSizePx: 14,
    headingWeight: '800',
    textColor: '#F1F5F9',
    letterSpacingEm: 0,
    lineHeight: 1.5,
    textAlign: 'left',
    textShadowEnabled: false,
    neonTextEnabled: false,
    gradientTextEnabled: false,
    textAnimation: 'none',
  },
  buttonIconJson: {
    iconStyle: 'lucide',
    buttonShape: 'rounded',
    borderRadiusPx: 12,
    buttonSize: 'md',
    buttonColor: '#2563EB',
    hoverEffect: 'lift',
    clickEffect: 'press',
    clickSoundEnabled: true,
  },
  effects3dJson: {
    effects3dEnabled: true,
    particlesEnabled: true,
    lightingGlowEnabled: true,
    neonAccentEnabled: true,
    hologramGridEnabled: false,
    glassmorphismEnabled: true,
    glassBlurPx: 12,
    rotate3dCards: true,
    floatingMotionEnabled: true,
    cinematicTransitions: true,
    loading3dEnabled: true,
    scrollRevealEnabled: true,
    intensityPct: 80,
  },
  videoEditorJson: {},
  studioSettingsJson: {
    manualEditMode: true,
    autoSyncNewModules: true,
    requirePublishConfirm: true,
    maxUploadMb: 10,
  },
  notes: '',
  authorEmail: '',
  updatedAt: new Date().toISOString(),
};

interface SiteConfigContextValue {
  liveConfig: SiteConfigItem;
  previewDraft: SiteConfigItem | null;
  activeConfig: SiteConfigItem;
  isPreviewMode: boolean;
  setPreviewDraft: (draft: SiteConfigItem | null) => void;
  refreshSiteConfig: () => Promise<void>;
  loadingConfig: boolean;
  liveMasterStudio: MasterStudioConfigItem;
  previewMasterDraft: MasterStudioConfigItem | null;
  activeMasterStudio: MasterStudioConfigItem;
  isMasterPreviewMode: boolean;
  setPreviewMasterDraft: (draft: MasterStudioConfigItem | null) => void;
  masterSlideshows: MasterStudioSlideshowRecord[];
  refreshMasterStudio: () => Promise<void>;
  authPortalLogoUrl: string;
  setAuthPortalLogoUrl: (url: string) => void;
  refreshAuthPortalLogo: () => Promise<void>;
}

const SiteConfigContext = createContext<SiteConfigContextValue | null>(null);

export const SiteConfigProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [liveConfig, setLiveConfig] = useState<SiteConfigItem>(DEFAULT_SITE_CONFIG);
  const [previewDraft, setPreviewDraft] = useState<SiteConfigItem | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);

  const [liveMasterStudio, setLiveMasterStudio] = useState<MasterStudioConfigItem>(
    DEFAULT_MASTER_STUDIO_CLIENT
  );
  const [previewMasterDraft, setPreviewMasterDraft] =
    useState<MasterStudioConfigItem | null>(null);
  const [masterSlideshows, setMasterSlideshows] = useState<MasterStudioSlideshowRecord[]>([]);
  const [authPortalLogoUrl, setAuthPortalLogoUrl] = useState<string>('');

  const refreshSiteConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/upgrade/site-config');
      if (res.ok) {
        const data = await res.json();
        if (data?.config) {
          setLiveConfig(data.config);
        }
      }
    } catch (err) {
      console.error('Failed to load site config:', err);
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  const refreshMasterStudio = useCallback(async () => {
    try {
      const res = await fetch('/api/master-studio/public');
      if (res.ok) {
        const data = await res.json();
        if (data?.config) {
          setLiveMasterStudio({
            ...DEFAULT_MASTER_STUDIO_CLIENT,
            ...data.config,
            logoConfigJson: {
              ...DEFAULT_MASTER_STUDIO_CLIENT.logoConfigJson,
              ...(data.config.logoConfigJson || {}),
            },
            backgroundConfigJson: {
              ...DEFAULT_MASTER_STUDIO_CLIENT.backgroundConfigJson,
              ...(data.config.backgroundConfigJson || {}),
            },
            colorThemeJson: {
              ...DEFAULT_MASTER_STUDIO_CLIENT.colorThemeJson,
              ...(data.config.colorThemeJson || {}),
            },
            welcomeConfigJson: {
              ...DEFAULT_MASTER_STUDIO_CLIENT.welcomeConfigJson,
              ...(data.config.welcomeConfigJson || {}),
            },
            typographyJson: {
              ...DEFAULT_MASTER_STUDIO_CLIENT.typographyJson,
              ...(data.config.typographyJson || {}),
            },
            buttonIconJson: {
              ...DEFAULT_MASTER_STUDIO_CLIENT.buttonIconJson,
              ...(data.config.buttonIconJson || {}),
            },
            effects3dJson: {
              ...DEFAULT_MASTER_STUDIO_CLIENT.effects3dJson,
              ...(data.config.effects3dJson || {}),
            },
          });
        }
        if (Array.isArray(data?.slideshows)) {
          setMasterSlideshows(data.slideshows);
        }
      }
    } catch (err) {
      console.error('Failed to load master studio public config:', err);
    }
  }, []);

  const refreshAuthPortalLogo = useCallback(async () => {
    try {
      const res = await fetch('/api/auth-portal/bootstrap');
      if (res.ok) {
        const data = await res.json();
        if (typeof data?.settings?.customLogoUrl === 'string') {
          setAuthPortalLogoUrl(data.settings.customLogoUrl);
        }
      }
    } catch {
      // ignore non-critical branding fetch error
    }
  }, []);

  useEffect(() => {
    refreshSiteConfig();
    refreshMasterStudio();
    refreshAuthPortalLogo();
  }, [refreshSiteConfig, refreshMasterStudio, refreshAuthPortalLogo]);

  const activeConfig = previewDraft || liveConfig;
  const activeMasterStudio = previewMasterDraft || liveMasterStudio;

  // Sync smooth scroll preference, custom favicon, and Master Studio CSS tokens globally
  useEffect(() => {
    const root = document.documentElement;
    root.style.scrollBehavior = activeConfig.smoothScroll ? 'smooth' : 'auto';

    const theme = activeMasterStudio.colorThemeJson;
    const typo = activeMasterStudio.typographyJson;
    const btn = activeMasterStudio.buttonIconJson;

    root.style.setProperty('--gw-primary', theme.primaryColor || '#2563EB');
    root.style.setProperty('--gw-secondary', theme.secondaryColor || '#10B981');
    root.style.setProperty('--gw-btn', theme.buttonColor || btn.buttonColor || '#2563EB');
    root.style.setProperty('--gw-text', typo.textColor || theme.textColor || '#F1F5F9');
    root.style.setProperty('--gw-bg', theme.backgroundColor || '#071224');
    root.style.setProperty('--gw-nav', theme.navColor || '#071224');
    root.style.setProperty('--gw-sidebar', theme.sidebarColor || '#071224');
    root.style.setProperty('--gw-footer', theme.footerColor || '#071224');
    root.style.setProperty('--gw-border', theme.borderColor || '#1E293B');
    root.style.setProperty('--gw-glow', theme.glowColor || '#38BDF8');
    root.style.setProperty('--gw-radius', `${btn.borderRadiusPx ?? 12}px`);

    const chosenFavicon =
      activeMasterStudio.logoConfigJson.faviconUrl || activeConfig.customFaviconUrl;
    if (chosenFavicon) {
      let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = chosenFavicon;
    }
  }, [activeConfig.smoothScroll, activeConfig.customFaviconUrl, activeMasterStudio]);

  return (
    <SiteConfigContext.Provider
      value={{
        liveConfig,
        previewDraft,
        activeConfig,
        isPreviewMode: Boolean(previewDraft) || Boolean(previewMasterDraft),
        setPreviewDraft,
        refreshSiteConfig,
        loadingConfig,
        liveMasterStudio,
        previewMasterDraft,
        activeMasterStudio,
        isMasterPreviewMode: Boolean(previewMasterDraft),
        setPreviewMasterDraft,
        masterSlideshows,
        refreshMasterStudio,
        authPortalLogoUrl,
        setAuthPortalLogoUrl,
        refreshAuthPortalLogo,
      }}
    >
      {children}
    </SiteConfigContext.Provider>
  );
};

export function useSiteConfig() {
  const ctx = useContext(SiteConfigContext);
  if (!ctx) {
    throw new Error('useSiteConfig must be used inside SiteConfigProvider');
  }
  return ctx;
}
