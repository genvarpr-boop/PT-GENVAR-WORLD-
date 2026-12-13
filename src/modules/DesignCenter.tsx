import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Box,
  Copy,
  CreditCard,
  Download,
  Eraser,
  FileText,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Layout,
  Palette,
  Plus,
  Printer,
  Save,
  Smartphone,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import { GjMediaToolsPanel } from '../components/gj-studio/GjMediaToolsPanel.tsx';
import { GjPrintAndTemplatePanel } from '../components/gj-studio/GjPrintAndTemplatePanel.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  GjStudioMode,
  GjStudioProjectItem,
  GjStudioRenderJobItem,
  GjStudioTemplateItem,
} from '../types/ecosystem.ts';

type ExtendedWorkspaceTab = GjStudioMode | 'app_designer' | 'branding_classic';

const LOGO_21_CATEGORIES = [
  'Logo Perusahaan',
  'Logo PT',
  'Logo CV',
  'Logo Bisnis',
  'Logo Toko',
  'Logo Brand',
  'Logo Komunitas',
  'Logo Gaming',
  'Logo Esport',
  'Logo Fashion',
  'Logo Makanan',
  'Logo Kecantikan',
  'Logo Teknologi',
  'Logo Otomotif',
  'Logo Pendidikan',
  'Logo Kesehatan',
  'Logo Monogram',
  'Logo Minimalis',
  'Logo 3D',
  'Logo Premium',
  'Logo Modern',
];

const BANNER_14_CATEGORIES = [
  'Banner Perusahaan',
  'Banner Promosi',
  'Banner Toko',
  'Banner Produk',
  'Banner Makanan',
  'Banner Event',
  'Banner Ulang Tahun',
  'Banner Digital',
  'Banner Website',
  'Banner Media Sosial',
  'Banner Iklan',
  'Banner Gaming',
  'Banner Pendidikan',
  'Banner Kesehatan',
];

const POSTER_13_CATEGORIES = [
  'Poster Promosi',
  'Poster Perusahaan',
  'Poster Film',
  'Poster Musik',
  'Poster Event',
  'Poster Pendidikan',
  'Poster Kesehatan',
  'Poster Produk',
  'Poster Makanan',
  'Poster Gaming',
  'Poster Seminar',
  'Poster Digital',
  'Poster Profesional',
];

const GRAPHIC_22_FORMATS: Array<{ name: string; w: number; h: number; paper: string }> = [
  { name: 'Kartu Nama', w: 1063, h: 650, paper: 'A6' },
  { name: 'Kop Surat', w: 1240, h: 1754, paper: 'A4' },
  { name: 'Brosur', w: 1754, h: 1240, paper: 'A4' },
  { name: 'Pamflet', w: 1240, h: 1754, paper: 'A5' },
  { name: 'Flyer', w: 1240, h: 1754, paper: 'A5' },
  { name: 'Undangan', w: 1240, h: 1754, paper: 'A5' },
  { name: 'Sertifikat', w: 1754, h: 1240, paper: 'A4' },
  { name: 'ID Card', w: 638, h: 1012, paper: 'Custom' },
  { name: 'Stiker', w: 1000, h: 1000, paper: 'Custom' },
  { name: 'Label Produk', w: 1200, h: 600, paper: 'Custom' },
  { name: 'Kemasan Produk', w: 1600, h: 1200, paper: 'A3' },
  { name: 'Menu Restoran', w: 1240, h: 1754, paper: 'A4' },
  { name: 'Katalog Produk', w: 1240, h: 1754, paper: 'A4' },
  { name: 'Cover Buku', w: 1410, h: 2048, paper: 'A4' },
  { name: 'Cover Majalah', w: 1410, h: 1920, paper: 'A4' },
  { name: 'Thumbnail YouTube', w: 1280, h: 720, paper: 'Custom' },
  { name: 'Konten Instagram', w: 1080, h: 1080, paper: 'Custom' },
  { name: 'Konten Facebook', w: 1200, h: 630, paper: 'Custom' },
  { name: 'Konten TikTok', w: 1080, h: 1920, paper: 'Custom' },
  { name: 'Wallpaper', w: 1920, h: 1080, paper: 'Custom' },
  { name: 'Desain Kaos', w: 1400, h: 1600, paper: 'A3' },
  { name: 'Desain Merchandise', w: 1400, h: 1400, paper: 'A3' },
];

const BRANDING_CLASSIC_TEMPLATES = [
  'Business Card',
  'Banner',
  'Poster',
  'Brochure',
  'Social Media Design',
  'Certificate',
  'Invitation',
  'Presentation',
  'Advertisement',
];

const FONT_OPTIONS = [
  'Plus Jakarta Sans',
  'Outfit',
  'Playfair Display',
  'Barlow Condensed',
  'DM Sans',
];

interface AiConceptSuggestion {
  conceptName: string;
  brandTitle: string;
  brandSubtitle: string;
  shapeType: string;
  iconSymbol: string;
  bgColor1: string;
  bgColor2: string;
  accentColor: string;
  textColor: string;
  fontFamily: string;
  rationale: string;
  enable3D?: boolean;
}

export const DesignCenter: React.FC = () => {
  const { firebaseUser, authFetch } = useAuth();
  const [tab, setTab] = useState<ExtendedWorkspaceTab>('logo');
  const [showQuickNewMenu, setShowQuickNewMenu] = useState(false);

  // Bootstrap server state
  const [capabilities, setCapabilities] = useState({
    aiConnected: false,
    aiStatusLabel: 'BELUM TERHUBUNG',
    ffmpegAvailable: false,
    sharpAvailable: true,
    pdfEngine: 'PDFKit Print Engine + jsPDF',
    maxImageUploadMb: 25,
    maxVideoUploadMb: 60,
    maxUpscaleEdgePx: 7680,
    transparentLimitsNote:
      'Pemrosesan gambar mendukung hingga 8K (maks 7680px sisi terpanjang, maks upload 25 MB). Video FFmpeg mendukung hingga 60 MB.',
  });
  const [templates, setTemplates] = useState<GjStudioTemplateItem[]>([]);
  const [projects, setProjects] = useState<GjStudioProjectItem[]>([]);
  const [renderJobs, setRenderJobs] = useState<GjStudioRenderJobItem[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // AI Smart Design Generator Bar
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiConcepts, setAiConcepts] = useState<AiConceptSuggestion[]>([]);
  const [aiErrorNotice, setAiErrorNotice] = useState<string>('');

  // Logo Designer State (21 categories + 3D tilt + transparent + positioning)
  const [logoCat, setLogoCat] = useState(LOGO_21_CATEGORIES[0]);
  const [brandTitle, setBrandTitle] = useState('PT GENVAR WORLD');
  const [brandSubtitle, setBrandSubtitle] = useState('GJ STUDIO · CREATIVE & PRINT PRO');
  const [shapeType, setShapeType] = useState<'shield' | 'circle' | 'hexagon' | 'diamond'>('hexagon');
  const [iconSymbol, setIconSymbol] = useState<'star' | 'wave' | 'play' | 'globe' | 'crown' | 'bolt' | 'diamond'>('globe');
  const [bgColor1, setBgColor1] = useState('#05070E');
  const [bgColor2, setBgColor2] = useState('#141B2D');
  const [accentColor, setAccentColor] = useState('#F59E0B');
  const [textColor, setTextColor] = useState('#FDE68A');
  const [fontFamily, setFontFamily] = useState('Plus Jakarta Sans');
  const [titleSize, setTitleSize] = useState(28);
  const [letterSpacing, setLetterSpacing] = useState(2);
  const [iconOffsetY, setIconOffsetY] = useState(0);
  const [useShadow, setUseShadow] = useState(true);
  const [useOutline, setUseOutline] = useState(true);
  const [transparentBg, setTransparentBg] = useState(false);
  const [enable3D, setEnable3D] = useState(true);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  // Banner / Poster / 22 Graphic Studio State
  const [bannerCategory, setBannerCategory] = useState(BANNER_14_CATEGORIES[0]);
  const [posterCategory, setPosterCategory] = useState(POSTER_13_CATEGORIES[0]);
  const [graphicFormatName, setGraphicFormatName] = useState(GRAPHIC_22_FORMATS[0].name);
  const [canvasHeadline, setCanvasHeadline] = useState('PT GENVAR WORLD — SOLUSI KREATIF GLOBAL');
  const [canvasSubheadline, setCanvasSubheadline] = useState('Create · Design · Enhance · Render · Print 300 DPI');
  const [canvasBadge, setCanvasBadge] = useState('EDISI PRO 2026');
  const [canvasCta, setCanvasCta] = useState('MULAI SEKARANG');
  const [canvasFooter, setCanvasFooter] = useState('PT GENVAR WORLD · GJ STUDIO OFFICIAL');
  const [canvasUploadedPhoto, setCanvasUploadedPhoto] = useState<string>('');
  const [canvasTextAlign, setCanvasTextAlign] = useState<'left' | 'center'>('left');

  // Legacy App Designer & Digital Branding Preserved 100%
  const [deviceOs, setDeviceOs] = useState<'android' | 'ios'>('android');
  const [appScreen, setAppScreen] = useState<'dashboard' | 'login' | 'register' | 'profile'>('dashboard');
  const [appName, setAppName] = useState('GJTV Mobile App');
  const [appPrimary, setAppPrimary] = useState('#2563EB');
  const [brandingType, setBrandingType] = useState(BRANDING_CLASSIC_TEMPLATES[0]);
  const [brandingHeadline, setBrandingHeadline] = useState('PT GENVAR WORLD');
  const [brandingDetail, setBrandingDetail] = useState('Broadcast · Studio · Technology · Nusantara');

  const svgRef = useRef<SVGSVGElement | null>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await authFetch('/api/gj-studio/bootstrap');
      if (!res.ok) return;
      const data = await res.json();
      if (data.capabilities) setCapabilities(data.capabilities);
      if (Array.isArray(data.templates)) setTemplates(data.templates);
      if (Array.isArray(data.projects)) setProjects(data.projects);
      if (Array.isArray(data.renderJobs)) setRenderJobs(data.renderJobs);
    } catch {
      // Optional network refresh
    }
  }, [authFetch]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap, firebaseUser]);

  const activeGraphicSpec = useMemo(
    () => GRAPHIC_22_FORMATS.find((g) => g.name === graphicFormatName) || GRAPHIC_22_FORMATS[0],
    [graphicFormatName]
  );

  const activeSubFormat =
    tab === 'logo'
      ? logoCat
      : tab === 'banner'
      ? bannerCategory
      : tab === 'poster'
      ? posterCategory
      : tab === 'graphic'
      ? graphicFormatName
      : tab === 'app_designer'
      ? `${deviceOs.toUpperCase()} App`
      : brandingType;

  const activeCanvasTitle = tab === 'logo' ? brandTitle : tab === 'app_designer' ? appName : tab === 'branding_classic' ? brandingHeadline : canvasHeadline;
  const activeCanvasSubtitle = tab === 'logo' ? brandSubtitle : tab === 'branding_classic' ? brandingDetail : canvasSubheadline;

  const buildCurrentDesignPayload = useCallback(() => {
    const dims =
      tab === 'banner'
        ? { w: 1920, h: 680, paper: 'Custom' }
        : tab === 'poster'
        ? { w: 1240, h: 1754, paper: 'A4' }
        : tab === 'graphic'
        ? { w: activeGraphicSpec.w, h: activeGraphicSpec.h, paper: activeGraphicSpec.paper }
        : { w: 1200, h: 800, paper: 'A4' };

    return {
      title: activeCanvasTitle || 'GJ Studio Design',
      studioMode: tab,
      category: activeSubFormat,
      subFormat: activeSubFormat,
      widthPx: dims.w,
      heightPx: dims.h,
      paperFormat: dims.paper,
      designJson: {
        brandTitle,
        brandSubtitle,
        shapeType,
        iconSymbol,
        bgColor1,
        bgColor2,
        accentColor,
        textColor,
        fontFamily,
        titleSize,
        letterSpacing,
        iconOffsetY,
        useShadow,
        useOutline,
        transparentBg,
        enable3D,
        headline: canvasHeadline,
        subheadline: canvasSubheadline,
        badgeText: canvasBadge,
        ctaText: canvasCta,
        footerText: canvasFooter,
        textAlign: canvasTextAlign,
        deviceOs,
        appScreen,
        appName,
        appPrimary,
        brandingType,
        brandingHeadline,
        brandingDetail,
      },
    };
  }, [
    tab,
    activeGraphicSpec,
    activeCanvasTitle,
    activeSubFormat,
    brandTitle,
    brandSubtitle,
    shapeType,
    iconSymbol,
    bgColor1,
    bgColor2,
    accentColor,
    textColor,
    fontFamily,
    titleSize,
    letterSpacing,
    iconOffsetY,
    useShadow,
    useOutline,
    transparentBg,
    enable3D,
    canvasHeadline,
    canvasSubheadline,
    canvasBadge,
    canvasCta,
    canvasFooter,
    canvasTextAlign,
    deviceOs,
    appScreen,
    appName,
    appPrimary,
    brandingType,
    brandingHeadline,
    brandingDetail,
  ]);

  // Autosave active project every 4s after changes when user is signed in & has activeProjectId
  useEffect(() => {
    if (!firebaseUser || !activeProjectId) return;
    if (!['logo', 'banner', 'poster', 'graphic', 'app_designer', 'branding_classic'].includes(tab)) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(async () => {
      try {
        const payload = buildCurrentDesignPayload();
        const res = await authFetch(`/api/gj-studio/projects/${activeProjectId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          setAutosaveStatus(`Autosave ${new Date().toLocaleTimeString('id-ID')}`);
        }
      } catch {
        // Silent autosave retry next edit
      }
    }, 4000);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [firebaseUser, activeProjectId, tab, buildCurrentDesignPayload, authFetch]);

  const runSmartAiGenerator = async () => {
    if (!aiPrompt.trim()) {
      setFeedback('Masukkan deskripsi desain yang ingin dibuat terlebih dahulu.');
      return;
    }
    if (!firebaseUser) {
      setFeedback('Silakan masuk dengan Google Sign-In untuk menggunakan AI Smart Design Generator.');
      return;
    }
    setAiLoading(true);
    setAiErrorNotice('');
    try {
      const res = await authFetch('/api/gj-studio/ai-design', {
        method: 'POST',
        body: JSON.stringify({
          prompt: aiPrompt.trim(),
          targetMode: tab,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiErrorNotice(data.error || 'Layanan AI BELUM TERHUBUNG di environment server.');
        setAiConcepts([]);
        return;
      }
      const concepts = Array.isArray(data.result?.concepts) ? data.result.concepts : [];
      setAiConcepts(concepts);
      if (concepts.length === 0) {
        setAiErrorNotice('AI tidak mengembalikan konsep terstruktur. Coba jelaskan konsep lebih spesifik.');
      } else {
        setFeedback(`AI menghasilkan ${concepts.length} konsep siap edit.`);
      }
      void loadBootstrap();
    } catch {
      setAiErrorNotice('Gagal menghubungi layanan AI Design Generator.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyConceptToCanvas = (c: AiConceptSuggestion) => {
    setBrandTitle(c.brandTitle || brandTitle);
    setBrandSubtitle(c.brandSubtitle || brandSubtitle);
    setCanvasHeadline(c.brandTitle || canvasHeadline);
    setCanvasSubheadline(c.brandSubtitle || canvasSubheadline);
    if (['hexagon', 'shield', 'circle', 'diamond'].includes(c.shapeType)) {
      setShapeType(c.shapeType as typeof shapeType);
    }
    if (['star', 'wave', 'play', 'globe', 'crown', 'bolt', 'diamond'].includes(c.iconSymbol)) {
      setIconSymbol(c.iconSymbol as typeof iconSymbol);
    }
    if (/^#[0-9a-fA-F]{6}$/.test(c.bgColor1)) setBgColor1(c.bgColor1);
    if (/^#[0-9a-fA-F]{6}$/.test(c.bgColor2)) setBgColor2(c.bgColor2);
    if (/^#[0-9a-fA-F]{6}$/.test(c.accentColor)) setAccentColor(c.accentColor);
    if (/^#[0-9a-fA-F]{6}$/.test(c.textColor)) setTextColor(c.textColor);
    if (FONT_OPTIONS.includes(c.fontFamily)) setFontFamily(c.fontFamily);
    if (typeof c.enable3D === 'boolean') setEnable3D(c.enable3D);
    setFeedback(`Konsep "${c.conceptName}" diterapkan langsung ke editor.`);
  };

  const getActiveSvgDataUrlSnapshot = async (): Promise<string | null> => {
    if (!svgRef.current) return null;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const svgSrc = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(xml)));
    return await new Promise<string | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = Math.round((img.height / Math.max(1, img.width)) * 1200) || 800;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(null);
      img.src = svgSrc;
    });
  };

  const exportActiveCanvas = async (
    format: 'svg' | 'png' | 'jpg' | 'webp' | 'pdf',
    targetLongPx = 1920
  ) => {
    if (!svgRef.current) {
      setFeedback('Buka salah satu editor kanvas (Logo, Banner, Poster, atau Desain Grafis) untuk mengekspor.');
      return;
    }
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const baseName = (activeCanvasTitle || 'gj-studio').toLowerCase().replace(/[^a-z0-9]+/g, '-');

    if (format === 'svg') {
      const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${baseName}.svg`;
      a.click();
      if (firebaseUser) {
        void authFetch('/api/gj-studio/log-export', {
          method: 'POST',
          body: JSON.stringify({
            projectId: activeProjectId,
            outputFormat: 'SVG',
            inputSpec: `${tab} (${activeSubFormat})`,
            fileSizeBytes: blob.size,
          }),
        }).then(() => loadBootstrap());
      }
      setFeedback('Ekspor SVG Vektor selesai.');
      return;
    }

    const img = new Image();
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(xml)));
    await new Promise<void>((resolve) => {
      img.onload = () => {
        const vb = svgRef.current?.viewBox.baseVal;
        const aspect = vb && vb.width && vb.height ? vb.width / vb.height : 1.5;
        const w = aspect >= 1 ? targetLongPx : Math.round(targetLongPx * aspect);
        const h = aspect >= 1 ? Math.round(targetLongPx / aspect) : targetLongPx;

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        if (format === 'jpg') {
          ctx.fillStyle = bgColor1 || '#05070E';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);

        if (format === 'pdf') {
          const pdf = new jsPDF({
            orientation: w >= h ? 'landscape' : 'portrait',
            unit: 'px',
            format: [w, h],
          });
          pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, w, h);
          pdf.save(`${baseName}.pdf`);
          setFeedback(`Ekspor PDF Cepat (${w}×${h}px) selesai.`);
        } else {
          const mime =
            format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
          const dataUrl = canvas.toDataURL(mime, 0.95);
          const a = document.createElement('a');
          a.href = dataUrl;
          a.download = `${baseName}-${w}x${h}.${format}`;
          a.click();
          if (firebaseUser) {
            void authFetch('/api/gj-studio/log-export', {
              method: 'POST',
              body: JSON.stringify({
                projectId: activeProjectId,
                outputFormat: format.toUpperCase(),
                outputWidth: w,
                outputHeight: h,
                inputSpec: `${tab} (${activeSubFormat})`,
              }),
            }).then(() => loadBootstrap());
          }
          setFeedback(`Ekspor ${format.toUpperCase()} (${w}×${h}px) selesai.`);
        }
        resolve();
      };
      img.onerror = () => {
        setFeedback('Gagal merender kanvas SVG ke raster.');
        resolve();
      };
    });
  };

  const saveProjectToDatabases = async (paperFormat?: string, colorSpace?: string, dpi?: number) => {
    if (!firebaseUser) {
      setFeedback('Masuk dengan Google Sign-In untuk menyimpan proyek ke database PT GENVAR WORLD.');
      return;
    }
    const payload = buildCurrentDesignPayload();
    if (paperFormat) payload.paperFormat = paperFormat;

    // 1) Save to GJ STUDIO Pro table (create or update)
    const gjRes = activeProjectId
      ? await authFetch(`/api/gj-studio/projects/${activeProjectId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            ...payload,
            colorSpace: colorSpace || 'RGB',
            dpi: dpi || 300,
            isDraft: false,
          }),
        })
      : await authFetch('/api/gj-studio/projects', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            colorSpace: colorSpace || 'RGB',
            dpi: dpi || 300,
            isDraft: false,
          }),
        });

    // 2) Keep legacy /api/projects compatibility intact
    await authFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        module: 'design_center',
        title: payload.title,
        category: payload.category,
        summary: `GJ Studio Pro (${tab})`,
        dataJson: payload.designJson,
      }),
    });

    if (gjRes.ok) {
      const d = await gjRes.json();
      if (d.project?.id) setActiveProjectId(d.project.id);
      setAutosaveStatus(`Tersimpan ${new Date().toLocaleTimeString('id-ID')}`);
      setFeedback('Proyek GJ STUDIO PRO berhasil disimpan ke PostgreSQL.');
      void loadBootstrap();
    } else {
      setFeedback('Gagal menyimpan proyek ke database.');
    }
  };

  const applyTemplateToStudio = (tpl: GjStudioTemplateItem) => {
    const d = (tpl.designJson || {}) as Record<string, unknown>;
    if (['logo', 'banner', 'poster', 'graphic'].includes(tpl.studioMode)) {
      setTab(tpl.studioMode as ExtendedWorkspaceTab);
    } else {
      setTab('logo');
    }
    if (d.brandTitle) setBrandTitle(String(d.brandTitle));
    if (d.brandSubtitle) setBrandSubtitle(String(d.brandSubtitle));
    if (d.headline) setCanvasHeadline(String(d.headline));
    if (d.subheadline) setCanvasSubheadline(String(d.subheadline));
    if (d.ctaText) setCanvasCta(String(d.ctaText));
    if (d.badgeText) setCanvasBadge(String(d.badgeText));
    if (d.footerText) setCanvasFooter(String(d.footerText));
    if (d.bgColor1) setBgColor1(String(d.bgColor1));
    if (d.bgColor2) setBgColor2(String(d.bgColor2));
    if (d.accentColor) setAccentColor(String(d.accentColor));
    if (d.textColor) setTextColor(String(d.textColor));
    if (d.fontFamily && FONT_OPTIONS.includes(String(d.fontFamily))) {
      setFontFamily(String(d.fontFamily));
    }
    if (d.shapeType && ['shield', 'circle', 'hexagon', 'diamond'].includes(String(d.shapeType))) {
      setShapeType(String(d.shapeType) as typeof shapeType);
    }
    if (
      d.iconSymbol &&
      ['star', 'wave', 'play', 'globe', 'crown', 'bolt', 'diamond'].includes(String(d.iconSymbol))
    ) {
      setIconSymbol(String(d.iconSymbol) as typeof iconSymbol);
    }
    if (typeof d.enable3D === 'boolean') setEnable3D(d.enable3D);
    if (tpl.studioMode === 'graphic' && GRAPHIC_22_FORMATS.some((f) => f.name === tpl.subFormat)) {
      setGraphicFormatName(tpl.subFormat);
    }
    setActiveProjectId(null);
    setFeedback(`Template "${tpl.title}" dimuat dan siap diedit langsung.`);
  };

  const loadProjectToStudio = (proj: GjStudioProjectItem) => {
    const d = (proj.designJson || {}) as Record<string, unknown>;
    if (['logo', 'banner', 'poster', 'graphic', 'app_designer', 'branding_classic'].includes(proj.studioMode)) {
      setTab(proj.studioMode as ExtendedWorkspaceTab);
    }
    if (d.brandTitle) setBrandTitle(String(d.brandTitle));
    if (d.brandSubtitle) setBrandSubtitle(String(d.brandSubtitle));
    if (d.headline) setCanvasHeadline(String(d.headline));
    if (d.subheadline) setCanvasSubheadline(String(d.subheadline));
    if (d.bgColor1) setBgColor1(String(d.bgColor1));
    if (d.bgColor2) setBgColor2(String(d.bgColor2));
    if (d.accentColor) setAccentColor(String(d.accentColor));
    if (d.textColor) setTextColor(String(d.textColor));
    setActiveProjectId(proj.id);
    setFeedback(`Proyek "${proj.title}" (${proj.projectCode}) dibuka di editor.`);
  };

  const resetBlankWorkspace = (mode: ExtendedWorkspaceTab) => {
    setActiveProjectId(null);
    setTab(mode);
    setCanvasUploadedPhoto('');
    setShowQuickNewMenu(false);
    setFeedback(`Kanvas baru (${mode.toUpperCase()}) siap digunakan.`);
  };

  const DASHBOARD_12_CATEGORIES: Array<{
    id: ExtendedWorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'logo', label: 'Logo Maker (21)', icon: Palette },
    { id: 'banner', label: 'Banner (14)', icon: Layout },
    { id: 'poster', label: 'Poster (13)', icon: FileText },
    { id: 'graphic', label: 'Desain Grafis (22)', icon: Layers },
    { id: 'photo', label: 'Photo Editor', icon: ImageIcon },
    { id: 'watermark', label: 'Watermark Cleaner', icon: Eraser },
    { id: 'enhancer', label: 'Ultra HD 4K–8K', icon: Sparkles },
    { id: 'video', label: 'Video Enhancer', icon: Film },
    { id: 'pdf_print', label: 'PDF Siap Cetak', icon: Printer },
    { id: 'templates', label: 'Template (14)', icon: Box },
    { id: 'projects', label: 'Proyek & Riwayat', icon: FolderOpen },
    { id: 'export', label: 'Export Center', icon: Download },
  ];

  // SVG dimensions per visual editor mode
  const canvasViewBox =
    tab === 'banner'
      ? '0 0 960 340'
      : tab === 'poster'
      ? '0 0 480 680'
      : tab === 'graphic'
      ? activeGraphicSpec.w >= activeGraphicSpec.h
        ? '0 0 640 420'
        : '0 0 460 620'
      : '0 0 480 320';

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="GJ STUDIO – ULTIMATE CREATIVE & PRINT PRO"
        subtitle="CREATE • DESIGN • ENHANCE • RENDER • PRINT — POWERED BY PT GENVAR WORLD"
        stepsId={[
          'Buat Logo 3D (21 kategori), Banner (14 kategori), Poster (13 kategori), dan 22 format Desain Grafis secara gratis di kanvas interaktif.',
          'Gunakan AI Watermark Cleaner (foto & video dengan konfirmasi hak cipta), Ultra HD Enhancer 4K–8K, Photo Editor, dan FFmpeg Video Enhancer.',
          'Render dokumen PDF profesional siap cetak 300 DPI CMYK/RGB lengkap dengan ukuran A0–A6, Bleed, Crop Marks, Margin, dan Multi-Page.',
          'Kelola Template Center, Export Multi-Format, serta My Projects dengan penyimpanan otomatis (Autosave) ke akun PT GENVAR WORLD.',
        ]}
        stepsEn={[
          'Create 3D Logos, Banners, Posters, and 22 Graphic Design formats directly in the browser.',
          'Process media with Ultra HD 4K–8K upscaling, authorized Watermark Cleaning, Photo Editing, and FFmpeg Video Enhancement.',
          'Export print-ready PDF files (300 DPI, CMYK/RGB, A0–A6, Bleed, Crop Marks) and multi-format assets.',
          'Organize projects with automatic PostgreSQL saving and 14 starter template categories.',
        ]}
        onCreateClick={() => void saveProjectToDatabases()}
        createLabel="Simpan Proyek"
      />

      {/* Hero Bar: Black & Gold Header + + Quick Menu + ✨ GENERATE DESIGN WITH AI */}
      <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-[#05070E] via-[#0B1020] to-[#171208] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-mono tracking-wider text-amber-400">
              CREATE • DESIGN • ENHANCE • RENDER • PRINT — POWERED BY PT GENVAR WORLD
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
              GJ STUDIO — Creative &amp; Print Pro Workspace
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 relative">
            {autosaveStatus && (
              <span className="text-xs font-mono tabular-nums text-emerald-300 mr-2">
                {autosaveStatus}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowQuickNewMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-semibold text-black whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Buat Baru
            </button>

            {showQuickNewMenu && (
              <div className="absolute right-0 top-11 z-30 w-56 rounded-xl border border-amber-500/40 bg-[#0B1020] p-1.5 shadow-2xl text-xs">
                {[
                  { label: '+ Logo Baru (3D)', action: () => resetBlankWorkspace('logo') },
                  { label: '+ Banner Baru', action: () => resetBlankWorkspace('banner') },
                  { label: '+ Poster Baru', action: () => resetBlankWorkspace('poster') },
                  { label: '+ Desain Grafis (22)', action: () => resetBlankWorkspace('graphic') },
                  { label: '+ Dokumen Cetak PDF', action: () => resetBlankWorkspace('pdf_print') },
                  { label: '+ Buka Template Center', action: () => resetBlankWorkspace('templates') },
                ].map((m) => (
                  <button
                    key={m.label}
                    type="button"
                    onClick={m.action}
                    className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:bg-amber-500/15 hover:text-amber-200 cursor-pointer"
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* AI Smart Design Generator */}
        <div className="rounded-xl border border-slate-800 bg-[#05070E]/90 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-amber-200 inline-flex items-center gap-1.5">
              <Wand2 className="w-4 h-4 text-amber-400" />
              AI Smart Design Generator
            </span>
            <span
              className={`font-mono text-[11px] ${
                capabilities.aiConnected ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              Status Gemini AI: {capabilities.aiStatusLabel}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Contoh: Logo perusahaan teknologi PT GENVAR WORLD warna hitam emas bergaya futuristik 3D..."
              className="flex-1 rounded-xl border border-slate-700 bg-[#0B1020] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500"
            />
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void runSmartAiGenerator()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 disabled:opacity-50 px-4 py-2.5 text-xs font-bold text-black whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {aiLoading ? 'MENYUSUN KONSEP...' : 'GENERATE DESIGN WITH AI'}
            </button>
          </div>

          {aiErrorNotice && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-950/25 px-3 py-2 text-xs text-amber-200">
              {aiErrorNotice}
            </div>
          )}

          {aiConcepts.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              {aiConcepts.map((c, idx) => (
                <div
                  key={`${c.conceptName}-${idx}`}
                  className="rounded-xl border border-slate-800 bg-[#0B1020] p-3 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-300">{c.conceptName}</span>
                    <div className="flex gap-1">
                      <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ background: c.bgColor1 }} />
                      <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ background: c.accentColor }} />
                    </div>
                  </div>
                  <p className="font-bold text-white">{c.brandTitle}</p>
                  <p className="text-[11px] text-slate-400">{c.rationale}</p>
                  <button
                    type="button"
                    onClick={() => applyConceptToCanvas(c)}
                    className="w-full rounded-lg bg-amber-500 hover:bg-amber-400 py-1.5 font-semibold text-black cursor-pointer"
                  >
                    Terapkan ke Editor
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-600/50 bg-emerald-950/35 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {/* 12 Primary Studio Categories + Preserved Classic Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {DASHBOARD_12_CATEGORIES.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-amber-500 text-black font-semibold'
                  : 'bg-[#0B1020] text-slate-300 border border-slate-800 hover:border-amber-500/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setTab('app_designer')}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'app_designer'
              ? 'bg-cyan-500 text-black font-semibold'
              : 'bg-[#0B1020] text-slate-300 border border-slate-800 hover:border-cyan-500/40'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          App Designer (Android &amp; iOS)
        </button>
        <button
          type="button"
          onClick={() => setTab('branding_classic')}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'branding_classic'
              ? 'bg-cyan-500 text-black font-semibold'
              : 'bg-[#0B1020] text-slate-300 border border-slate-800 hover:border-cyan-500/40'
          }`}
        >
          <CreditCard className="w-3.5 h-3.5" />
          Digital Branding Klasik
        </button>
      </div>

      {/* 1–4. Interactive Vector / Layout Studio Canvas (Logo 21, Banner 14, Poster 13, Graphic 22) */}
      {(tab === 'logo' || tab === 'banner' || tab === 'poster' || tab === 'graphic') && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Interactive 3D / High-Res SVG Stage */}
          <div className="xl:col-span-7 rounded-2xl border border-amber-500/20 bg-[#070A12] p-6 flex flex-col items-center justify-center gap-4">
            <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Mode: <strong className="text-amber-300">{activeSubFormat}</strong>
              </span>
              <span className="font-mono tabular-nums">
                {tab === 'banner'
                  ? '1920×680 px'
                  : tab === 'poster'
                  ? '1240×1754 px (A4)'
                  : tab === 'graphic'
                  ? `${activeGraphicSpec.w}×${activeGraphicSpec.h} px (${activeGraphicSpec.paper})`
                  : '1200×800 px Vektor SVG'}
              </span>
            </div>

            <div
              onMouseMove={(e) => {
                if (!enable3D) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const nx = (e.clientX - rect.left) / rect.width - 0.5;
                const ny = (e.clientY - rect.top) / rect.height - 0.5;
                setTilt({ rx: Math.round(-ny * 14), ry: Math.round(nx * 16) });
              }}
              onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
              className="w-full flex items-center justify-center py-2"
              style={{ perspective: '950px' }}
            >
              <div
                className={`transition-transform duration-200 ${
                  tab === 'poster' ? 'w-full max-w-[360px]' : 'w-full max-w-[620px]'
                }`}
                style={{
                  transform: enable3D
                    ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
                    : undefined,
                }}
              >
                <svg
                  ref={svgRef}
                  viewBox={canvasViewBox}
                  className="w-full rounded-xl border border-amber-500/30 shadow-2xl"
                  style={
                    transparentBg
                      ? {
                          backgroundImage:
                            'repeating-conic-gradient(#1e293b 0% 25%, #0f172a 0% 50%)',
                          backgroundSize: '18px 18px',
                        }
                      : undefined
                  }
                >
                  <defs>
                    <linearGradient id="gjProBg" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor={bgColor1} />
                      <stop offset="100%" stopColor={bgColor2} />
                    </linearGradient>
                    {useShadow && (
                      <filter id="gjProShadow" x="-15%" y="-15%" width="130%" height="130%">
                        <feDropShadow dx="0" dy="8" stdDeviation="8" floodOpacity="0.55" />
                      </filter>
                    )}
                  </defs>

                  {!transparentBg && (
                    <rect width="100%" height="100%" fill="url(#gjProBg)" />
                  )}

                  {tab === 'logo' && (
                    <>
                      <g
                        transform={`translate(240, ${118 + iconOffsetY})`}
                        filter={useShadow ? 'url(#gjProShadow)' : undefined}
                      >
                        {shapeType === 'circle' && (
                          <circle
                            r="58"
                            fill="rgba(255,255,255,0.04)"
                            stroke={accentColor}
                            strokeWidth={useOutline ? '5' : '0'}
                          />
                        )}
                        {shapeType === 'hexagon' && (
                          <polygon
                            points="0,-62 54,-31 54,31 0,62 -54,31 -54,-31"
                            fill="rgba(255,255,255,0.06)"
                            stroke={accentColor}
                            strokeWidth={useOutline ? '4.5' : '0'}
                          />
                        )}
                        {shapeType === 'shield' && (
                          <path
                            d="M0,-60 L52,-38 V12 C52,44 0,66 0,66 C0,66 -52,44 -52,12 V-38 Z"
                            fill="rgba(255,255,255,0.06)"
                            stroke={accentColor}
                            strokeWidth={useOutline ? '4.5' : '0'}
                          />
                        )}
                        {shapeType === 'diamond' && (
                          <polygon
                            points="0,-62 62,0 0,62 -62,0"
                            fill="rgba(255,255,255,0.06)"
                            stroke={accentColor}
                            strokeWidth={useOutline ? '4.5' : '0'}
                          />
                        )}

                        {iconSymbol === 'globe' && (
                          <g stroke={textColor} strokeWidth="2.8" fill="none">
                            <circle r="24" />
                            <ellipse rx="11" ry="24" />
                            <line x1="-24" y1="0" x2="24" y2="0" stroke={accentColor} />
                          </g>
                        )}
                        {iconSymbol === 'play' && (
                          <polygon points="-14,-20 22,0 -14,20" fill={accentColor} />
                        )}
                        {iconSymbol === 'star' && (
                          <polygon
                            points="0,-24 7,-8 24,-8 10,3 15,20 0,10 -15,20 -10,3 -24,-8 -7,-8"
                            fill={accentColor}
                          />
                        )}
                        {iconSymbol === 'wave' && (
                          <path
                            d="M-28,6 Q-14,-18 0,0 T28,-6"
                            stroke={accentColor}
                            strokeWidth="5"
                            fill="none"
                            strokeLinecap="round"
                          />
                        )}
                        {iconSymbol === 'crown' && (
                          <path
                            d="M-24,14 L-26,-10 L-10,2 L0,-18 L10,2 L26,-10 L24,14 Z"
                            fill={accentColor}
                          />
                        )}
                        {iconSymbol === 'bolt' && (
                          <polygon
                            points="4,-26 -18,4 -2,4 -8,26 18,-4 2,-4"
                            fill={accentColor}
                          />
                        )}
                        {iconSymbol === 'diamond' && (
                          <polygon points="0,-24 22,0 0,24 -22,0" fill={accentColor} />
                        )}
                      </g>

                      <text
                        x="240"
                        y="224"
                        textAnchor="middle"
                        fill={textColor}
                        fontFamily={`${fontFamily}, sans-serif`}
                        fontWeight="800"
                        fontSize={titleSize}
                        letterSpacing={letterSpacing}
                      >
                        {brandTitle}
                      </text>
                      <text
                        x="240"
                        y="256"
                        textAnchor="middle"
                        fill={accentColor}
                        fontFamily="DM Sans, sans-serif"
                        fontWeight="600"
                        fontSize="11.5"
                        letterSpacing="3"
                      >
                        {brandSubtitle}
                      </text>
                    </>
                  )}

                  {tab === 'banner' && (
                    <>
                      <rect x="28" y="28" width="904" height="284" rx="16" fill="none" stroke={accentColor} strokeOpacity="0.45" strokeWidth="2" />
                      {canvasUploadedPhoto && (
                        <image href={canvasUploadedPhoto} x="640" y="46" width="260" height="248" preserveAspectRatio="xMidYMid slice" />
                      )}
                      <rect x="64" y="64" width="160" height="26" rx="6" fill={accentColor} />
                      <text x="144" y="81" textAnchor="middle" fill="#05070E" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="12">
                        {canvasBadge}
                      </text>
                      <text
                        x={canvasTextAlign === 'center' ? 480 : 64}
                        y="148"
                        textAnchor={canvasTextAlign === 'center' ? 'middle' : 'start'}
                        fill={textColor}
                        fontFamily={`${fontFamily}, sans-serif`}
                        fontWeight="800"
                        fontSize="36"
                      >
                        {canvasHeadline.slice(0, 34)}
                      </text>
                      <text
                        x={canvasTextAlign === 'center' ? 480 : 64}
                        y="190"
                        textAnchor={canvasTextAlign === 'center' ? 'middle' : 'start'}
                        fill={textColor}
                        fillOpacity="0.82"
                        fontFamily="DM Sans, sans-serif"
                        fontSize="16"
                      >
                        {canvasSubheadline.slice(0, 62)}
                      </text>
                      <rect
                        x={canvasTextAlign === 'center' ? 380 : 64}
                        y="224"
                        width="200"
                        height="44"
                        rx="10"
                        fill={accentColor}
                      />
                      <text
                        x={canvasTextAlign === 'center' ? 480 : 164}
                        y="251"
                        textAnchor="middle"
                        fill="#05070E"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        fontWeight="800"
                        fontSize="14"
                      >
                        {canvasCta}
                      </text>
                    </>
                  )}

                  {tab === 'poster' && (
                    <>
                      <rect x="24" y="24" width="432" height="632" rx="14" fill="none" stroke={accentColor} strokeWidth="2.5" strokeOpacity="0.65" />
                      <text x="240" y="70" textAnchor="middle" fill={accentColor} fontFamily="DM Sans, sans-serif" fontWeight="700" fontSize="13" letterSpacing="3">
                        {posterCategory.toUpperCase()}
                      </text>
                      {canvasUploadedPhoto ? (
                        <image href={canvasUploadedPhoto} x="54" y="96" width="372" height="290" preserveAspectRatio="xMidYMid slice" />
                      ) : (
                        <g transform="translate(240, 240)">
                          <polygon points="0,-82 72,-41 72,41 0,82 -72,41 -72,-41" fill="rgba(245,158,11,0.12)" stroke={accentColor} strokeWidth="3" />
                          <circle r="32" fill="none" stroke={textColor} strokeWidth="2.5" />
                        </g>
                      )}
                      <text x="240" y="458" textAnchor="middle" fill={textColor} fontFamily={`${fontFamily}, sans-serif`} fontWeight="800" fontSize="28">
                        {canvasHeadline.slice(0, 24)}
                      </text>
                      <text x="240" y="496" textAnchor="middle" fill={textColor} fillOpacity="0.85" fontFamily="DM Sans, sans-serif" fontSize="14">
                        {canvasSubheadline.slice(0, 46)}
                      </text>
                      <rect x="130" y="534" width="220" height="44" rx="10" fill={accentColor} />
                      <text x="240" y="561" textAnchor="middle" fill="#05070E" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="14">
                        {canvasCta}
                      </text>
                      <text x="240" y="624" textAnchor="middle" fill={accentColor} fontFamily="DM Sans, sans-serif" fontSize="11" letterSpacing="2">
                        {canvasFooter}
                      </text>
                    </>
                  )}

                  {tab === 'graphic' && (
                    <>
                      <rect
                        x="20"
                        y="20"
                        width={activeGraphicSpec.w >= activeGraphicSpec.h ? 600 : 420}
                        height={activeGraphicSpec.w >= activeGraphicSpec.h ? 380 : 580}
                        rx="12"
                        fill="none"
                        stroke={accentColor}
                        strokeWidth="2"
                      />
                      <text
                        x="42"
                        y="56"
                        fill={accentColor}
                        fontFamily="DM Sans, sans-serif"
                        fontWeight="700"
                        fontSize="12"
                        letterSpacing="2"
                      >
                        {graphicFormatName.toUpperCase()} · {activeGraphicSpec.w}×{activeGraphicSpec.h}
                      </text>
                      {canvasUploadedPhoto && (
                        <image
                          href={canvasUploadedPhoto}
                          x="42"
                          y="78"
                          width={activeGraphicSpec.w >= activeGraphicSpec.h ? 210 : 376}
                          height={activeGraphicSpec.w >= activeGraphicSpec.h ? 210 : 220}
                          preserveAspectRatio="xMidYMid slice"
                        />
                      )}
                      <text
                        x={activeGraphicSpec.w >= activeGraphicSpec.h && canvasUploadedPhoto ? 276 : 42}
                        y={activeGraphicSpec.w >= activeGraphicSpec.h ? 156 : 360}
                        fill={textColor}
                        fontFamily={`${fontFamily}, sans-serif`}
                        fontWeight="800"
                        fontSize="26"
                      >
                        {canvasHeadline.slice(0, 26)}
                      </text>
                      <text
                        x={activeGraphicSpec.w >= activeGraphicSpec.h && canvasUploadedPhoto ? 276 : 42}
                        y={activeGraphicSpec.w >= activeGraphicSpec.h ? 194 : 400}
                        fill={textColor}
                        fillOpacity="0.84"
                        fontFamily="DM Sans, sans-serif"
                        fontSize="14"
                      >
                        {canvasSubheadline.slice(0, 44)}
                      </text>
                      <text
                        x="42"
                        y={activeGraphicSpec.w >= activeGraphicSpec.h ? 366 : 566}
                        fill={accentColor}
                        fontFamily="DM Sans, sans-serif"
                        fontSize="11"
                      >
                        {canvasFooter}
                      </text>
                    </>
                  )}
                </svg>
              </div>
            </div>

            {/* Export Actions Bar */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => void exportActiveCanvas('svg')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" /> SVG Vektor
              </button>
              <button
                type="button"
                onClick={() => void exportActiveCanvas('png', 1920)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-2 text-xs font-semibold text-black cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> PNG {transparentBg ? 'Transparan' : 'HD'}
              </button>
              <button
                type="button"
                onClick={() => void exportActiveCanvas('jpg', 1920)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-400 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" /> JPG
              </button>
              <button
                type="button"
                onClick={() => void exportActiveCanvas('pdf', 1920)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> PDF Cepat
              </button>
              <button
                type="button"
                onClick={() => setTab('pdf_print')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 cursor-pointer"
              >
                PDF Print 300 DPI &amp; Bleed
              </button>
            </div>
          </div>

          {/* Right Studio Properties Panel */}
          <div className="xl:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1020] p-5 space-y-3 text-xs">
            {tab === 'logo' && (
              <>
                <div>
                  <label className="text-slate-400 block mb-1">Kategori Logo (21 Pilihan)</label>
                  <select
                    value={logoCat}
                    onChange={(e) => setLogoCat(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                  >
                    {LOGO_21_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-400 block mb-1">Nama Merek / Logo</label>
                    <input
                      value={brandTitle}
                      onChange={(e) => setBrandTitle(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Subjudul / Tagline</label>
                    <input
                      value={brandSubtitle}
                      onChange={(e) => setBrandSubtitle(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Bentuk Bingkai</label>
                    <select
                      value={shapeType}
                      onChange={(e) => setShapeType(e.target.value as typeof shapeType)}
                      className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-2.5 py-2 text-white"
                    >
                      <option value="hexagon">Hexagon</option>
                      <option value="shield">Perisai</option>
                      <option value="circle">Lingkaran</option>
                      <option value="diamond">Berlian</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Ikon Vektor</label>
                    <select
                      value={iconSymbol}
                      onChange={(e) => setIconSymbol(e.target.value as typeof iconSymbol)}
                      className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-2.5 py-2 text-white"
                    >
                      <option value="globe">Globe Dunia</option>
                      <option value="crown">Mahkota Emas</option>
                      <option value="bolt">Petir Energi</option>
                      <option value="diamond">Berlian Pro</option>
                      <option value="star">Bintang Utama</option>
                      <option value="wave">Gelombang Sinyal</option>
                      <option value="play">Broadcast Play</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                  <label className="text-slate-400">
                    Ukuran ({titleSize}px)
                    <input
                      type="range"
                      min={18}
                      max={38}
                      value={titleSize}
                      onChange={(e) => setTitleSize(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </label>
                  <label className="text-slate-400">
                    Spasi Huruf ({letterSpacing})
                    <input
                      type="range"
                      min={0}
                      max={8}
                      value={letterSpacing}
                      onChange={(e) => setLetterSpacing(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </label>
                  <label className="text-slate-400">
                    Posisi Y ({iconOffsetY})
                    <input
                      type="range"
                      min={-16}
                      max={16}
                      value={iconOffsetY}
                      onChange={(e) => setIconOffsetY(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </label>
                </div>
              </>
            )}

            {tab !== 'logo' && (
              <>
                <div>
                  <label className="text-slate-400 block mb-1">
                    {tab === 'banner'
                      ? 'Kategori Banner (14 Pilihan)'
                      : tab === 'poster'
                      ? 'Kategori Poster (13 Pilihan)'
                      : 'Pilih Format Desain Grafis (22 Pilihan)'}
                  </label>
                  {tab === 'banner' && (
                    <select
                      value={bannerCategory}
                      onChange={(e) => setBannerCategory(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                    >
                      {BANNER_14_CATEGORIES.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  )}
                  {tab === 'poster' && (
                    <select
                      value={posterCategory}
                      onChange={(e) => setPosterCategory(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                    >
                      {POSTER_13_CATEGORIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  )}
                  {tab === 'graphic' && (
                    <select
                      value={graphicFormatName}
                      onChange={(e) => setGraphicFormatName(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                    >
                      {GRAPHIC_22_FORMATS.map((g) => (
                        <option key={g.name} value={g.name}>
                          {g.name} ({g.w}×{g.h})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Judul Utama / Headline</label>
                  <input
                    value={canvasHeadline}
                    onChange={(e) => setCanvasHeadline(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Subjudul / Deskripsi</label>
                  <input
                    value={canvasSubheadline}
                    onChange={(e) => setCanvasSubheadline(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-400 block mb-1">Teks Tombol / Badge</label>
                    <input
                      value={canvasCta}
                      onChange={(e) => setCanvasCta(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Footer / Kontak</label>
                    <input
                      value={canvasFooter}
                      onChange={(e) => setCanvasFooter(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-200 cursor-pointer hover:border-amber-400">
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    Sisipkan Foto / Logo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => setCanvasUploadedPhoto(String(r.result || ''));
                        r.readAsDataURL(f);
                      }}
                    />
                  </label>
                  {canvasUploadedPhoto && (
                    <button
                      type="button"
                      onClick={() => setCanvasUploadedPhoto('')}
                      className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Hapus Foto
                    </button>
                  )}
                  {tab === 'banner' && (
                    <button
                      type="button"
                      onClick={() => setCanvasTextAlign((a) => (a === 'left' ? 'center' : 'left'))}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-300 cursor-pointer"
                    >
                      Posisi: {canvasTextAlign === 'left' ? 'Kiri' : 'Tengah'}
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Shared Palette, Typography & 3D Controls */}
            <div className="pt-2 border-t border-slate-800 space-y-3">
              <div>
                <label className="text-slate-400 block mb-1">Tipografi Utama</label>
                <select
                  value={fontFamily}
                  onChange={(e) => setFontFamily(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="text-[11px] text-slate-400">Bg 1</label>
                  <input
                    type="color"
                    value={bgColor1}
                    onChange={(e) => setBgColor1(e.target.value)}
                    className="w-full h-8 rounded bg-slate-900"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">Bg 2</label>
                  <input
                    type="color"
                    value={bgColor2}
                    onChange={(e) => setBgColor2(e.target.value)}
                    className="w-full h-8 rounded bg-slate-900"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">Aksen Emas</label>
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-full h-8 rounded bg-slate-900"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">Teks</label>
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="w-full h-8 rounded bg-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-slate-200">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enable3D}
                    onChange={(e) => setEnable3D(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Preview 3D Interaktif
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={transparentBg}
                    onChange={(e) => setTransparentBg(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Latar Transparan
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useShadow}
                    onChange={(e) => setUseShadow(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Bayangan Vektor
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useOutline}
                    onChange={(e) => setUseOutline(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Garis Outline
                </label>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void saveProjectToDatabases()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 font-semibold text-black cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {activeProjectId ? 'Simpan Perubahan' : 'Simpan Proyek'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveProjectId(null);
                    void saveProjectToDatabases();
                  }}
                  title="Simpan sebagai Salinan Baru"
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-slate-200 hover:border-cyan-400 cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5–8. AI Watermark Cleaner, Ultra HD 4K–8K Enhancer, Photo Editor, Video Enhancer */}
      {(tab === 'watermark' || tab === 'enhancer' || tab === 'photo' || tab === 'video') && (
        <GjMediaToolsPanel
          activeTool={tab}
          capabilities={capabilities}
          onJobCompleted={() => void loadBootstrap()}
          onFeedback={(msg) => setFeedback(msg)}
        />
      )}

      {/* 9–12. PDF Print Render, Template Center, Projects & History, Export Center */}
      {(tab === 'pdf_print' || tab === 'templates' || tab === 'projects' || tab === 'export') && (
        <GjPrintAndTemplatePanel
          activeMode={tab}
          templates={templates}
          projects={projects}
          renderJobs={renderJobs}
          activeCanvasTitle={activeCanvasTitle}
          activeCanvasSubtitle={activeCanvasSubtitle}
          activeCanvasSvgSnapshot={getActiveSvgDataUrlSnapshot}
          activeDesignState={buildCurrentDesignPayload()}
          onUseTemplate={applyTemplateToStudio}
          onLoadProject={loadProjectToStudio}
          onRefreshAll={() => void loadBootstrap()}
          onSaveProjectNow={saveProjectToDatabases}
          onJumpToMode={(m) => setTab(m)}
          onFeedback={(msg) => setFeedback(msg)}
          onExportActiveSvg={(fmt, longPx) => exportActiveCanvas(fmt, longPx)}
        />
      )}

      {/* Preserved Legacy Feature C: Application Designer (Android & iOS) */}
      {tab === 'app_designer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1020] p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-white">Konfigurasi Prototipe Aplikasi Mobile</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeviceOs('android')}
                className={`py-2 rounded-lg font-semibold cursor-pointer ${
                  deviceOs === 'android' ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-300'
                }`}
              >
                Android App Layout
              </button>
              <button
                type="button"
                onClick={() => setDeviceOs('ios')}
                className={`py-2 rounded-lg font-semibold cursor-pointer ${
                  deviceOs === 'ios' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300'
                }`}
              >
                iOS App Layout
              </button>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Nama Aplikasi</label>
              <input
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Layar Aktif</label>
              <div className="grid grid-cols-2 gap-2">
                {(['dashboard', 'login', 'register', 'profile'] as const).map((scr) => (
                  <button
                    key={scr}
                    type="button"
                    onClick={() => setAppScreen(scr)}
                    className={`py-2 rounded-lg capitalize cursor-pointer ${
                      appScreen === scr ? 'bg-amber-500 text-black font-semibold' : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    {scr} Screen
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Warna Utama UI</label>
              <input
                type="color"
                value={appPrimary}
                onChange={(e) => setAppPrimary(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-700 bg-slate-900"
              />
            </div>
            <button
              type="button"
              onClick={() => void saveProjectToDatabases()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 py-2.5 font-semibold text-black cursor-pointer"
            >
              <Save className="w-4 h-4" /> Simpan Desain Aplikasi
            </button>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#070A12] p-8 flex items-center justify-center">
            <div
              className={`w-[300px] h-[540px] border-4 border-slate-700 bg-[#0B1020] shadow-2xl overflow-hidden flex flex-col justify-between ${
                deviceOs === 'ios' ? 'rounded-[40px]' : 'rounded-[24px]'
              }`}
            >
              <div className="p-4 text-white" style={{ backgroundColor: appPrimary }}>
                <p className="text-[10px] opacity-80 uppercase">{deviceOs} prototype</p>
                <h4 className="text-sm font-bold">{appName}</h4>
              </div>
              <div className="p-4 flex-1 space-y-3 text-xs text-slate-200">
                {appScreen === 'dashboard' && (
                  <>
                    <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
                      <p className="font-semibold">GJTV Live &amp; Berita</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Akses siaran langsung dan portal berita PT GENVAR WORLD.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-slate-900 p-3 text-center">GJ Studio</div>
                      <div className="rounded-xl bg-slate-900 p-3 text-center">Print Pro</div>
                    </div>
                  </>
                )}
                {appScreen === 'login' && (
                  <div className="space-y-3 pt-6">
                    <p className="font-bold text-sm text-center">Masuk ke {appName}</p>
                    <div className="rounded-lg bg-slate-900 border border-slate-800 p-2.5 text-slate-400">
                      Email atau ID Akun
                    </div>
                    <div className="rounded-lg bg-slate-900 border border-slate-800 p-2.5 text-slate-400">
                      Kata Sandi
                    </div>
                    <div
                      className="rounded-lg py-2.5 text-center font-semibold text-white"
                      style={{ backgroundColor: appPrimary }}
                    >
                      Sign In
                    </div>
                  </div>
                )}
                {appScreen === 'register' && (
                  <div className="space-y-2.5 pt-4">
                    <p className="font-bold text-sm text-center">Daftar Akun Baru</p>
                    <div className="rounded-lg bg-slate-900 p-2.5 text-slate-400">Nama Lengkap</div>
                    <div className="rounded-lg bg-slate-900 p-2.5 text-slate-400">Email Resmi</div>
                    <div className="rounded-lg bg-slate-900 p-2.5 text-slate-400">Program Kreator</div>
                    <div
                      className="rounded-lg py-2.5 text-center font-semibold text-white"
                      style={{ backgroundColor: appPrimary }}
                    >
                      Daftar Sekarang
                    </div>
                  </div>
                )}
                {appScreen === 'profile' && (
                  <div className="text-center space-y-3 pt-6">
                    <div className="w-16 h-16 rounded-full bg-amber-500 text-black mx-auto flex items-center justify-center font-bold text-lg">
                      GJ
                    </div>
                    <p className="font-bold">Official GJTV Member</p>
                    <p className="text-slate-400">PT GENVAR WORLD Ecosystem</p>
                  </div>
                )}
              </div>
              <div className="p-3 border-t border-slate-800 grid grid-cols-4 text-[10px] text-center text-slate-400">
                <button type="button" onClick={() => setAppScreen('dashboard')} className="cursor-pointer">
                  Home
                </button>
                <button type="button" onClick={() => setAppScreen('login')} className="cursor-pointer">
                  Login
                </button>
                <button type="button" onClick={() => setAppScreen('register')} className="cursor-pointer">
                  Daftar
                </button>
                <button type="button" onClick={() => setAppScreen('profile')} className="cursor-pointer">
                  Profil
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Preserved Legacy Feature D: Digital Branding Klasik */}
      {tab === 'branding_classic' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1020] p-5 space-y-3 text-xs">
            <label className="text-slate-400 block">Template Digital Branding</label>
            <select
              value={brandingType}
              onChange={(e) => setBrandingType(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
            >
              {BRANDING_CLASSIC_TEMPLATES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <label className="text-slate-400 block">Judul Utama</label>
            <input
              value={brandingHeadline}
              onChange={(e) => setBrandingHeadline(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
            />
            <label className="text-slate-400 block">Detail Informasi</label>
            <input
              value={brandingDetail}
              onChange={(e) => setBrandingDetail(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
            />
            <button
              type="button"
              onClick={() => void saveProjectToDatabases()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 py-2.5 font-semibold text-black cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Simpan Template Branding
            </button>
          </div>
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#070A12] p-8 flex items-center justify-center">
            <div className="w-full max-w-lg aspect-[16/10] rounded-2xl border border-amber-500/40 bg-gradient-to-br from-[#05070E] via-[#141B2D] to-[#271B07] p-8 flex flex-col justify-between shadow-2xl">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-amber-400 uppercase">{brandingType}</span>
                <span className="text-slate-300">PT GENVAR WORLD</span>
              </div>
              <div>
                <h4 className="text-2xl font-extrabold text-white">{brandingHeadline}</h4>
                <p className="text-xs text-slate-300 mt-1">{brandingDetail}</p>
              </div>
              <div className="text-[11px] text-amber-300/90">
                GJTV TELEVISIÓN HD · GJ STUDIO PRO · VAR ALAM NUSANTARA
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
