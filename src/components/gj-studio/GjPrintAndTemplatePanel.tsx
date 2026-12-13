import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Layers,
  Plus,
  Printer,
  Save,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  GjStudioProjectItem,
  GjStudioRenderJobItem,
  GjStudioTemplateItem,
} from '../../types/ecosystem.ts';

export type PrintTemplateMode = 'pdf_print' | 'templates' | 'projects' | 'export';

interface PrintPageDraft {
  id: string;
  title: string;
  subtitle: string;
  bgColor: string;
  accentColor: string;
  textColor: string;
  imageDataUrl?: string;
}

interface GjPrintAndTemplatePanelProps {
  activeMode: PrintTemplateMode;
  templates: GjStudioTemplateItem[];
  projects: GjStudioProjectItem[];
  renderJobs: GjStudioRenderJobItem[];
  activeCanvasTitle: string;
  activeCanvasSubtitle: string;
  activeCanvasSvgSnapshot: () => Promise<string | null>;
  activeDesignState: {
    studioMode: string;
    category: string;
    subFormat: string;
    widthPx: number;
    heightPx: number;
    designJson: Record<string, unknown>;
  };
  onUseTemplate: (tpl: GjStudioTemplateItem) => void;
  onLoadProject: (proj: GjStudioProjectItem) => void;
  onRefreshAll: () => void;
  onSaveProjectNow: (paperFormat?: string, colorSpace?: string, dpi?: number) => Promise<void>;
  onJumpToMode: (mode: 'video' | 'pdf_print') => void;
  onFeedback: (msg: string) => void;
  onExportActiveSvg: (format: 'svg' | 'png' | 'jpg' | 'webp', targetLongPx: number) => Promise<void>;
}

const TEMPLATE_CATEGORIES = [
  'Semua',
  'Corporate',
  'Business',
  'Technology',
  'Luxury',
  'Minimalist',
  'Modern',
  'Gaming',
  'Fashion',
  'Food',
  'Education',
  'Medical',
  'Automotive',
  'Social Media',
  'Advertising',
];

const PAPER_FORMATS = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'Letter', 'Legal', 'Custom'];

export const GjPrintAndTemplatePanel: React.FC<GjPrintAndTemplatePanelProps> = ({
  activeMode,
  templates,
  projects,
  renderJobs,
  activeCanvasTitle,
  activeCanvasSubtitle,
  activeCanvasSvgSnapshot,
  activeDesignState,
  onUseTemplate,
  onLoadProject,
  onRefreshAll,
  onSaveProjectNow,
  onJumpToMode,
  onFeedback,
  onExportActiveSvg,
}) => {
  const { firebaseUser, authFetch } = useAuth();

  // PDF Print State
  const [paperFormat, setPaperFormat] = useState('A4');
  const [customWidthMm, setCustomWidthMm] = useState(210);
  const [customHeightMm, setCustomHeightMm] = useState(297);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [colorSpace, setColorSpace] = useState<'CMYK' | 'RGB'>('CMYK');
  const [dpi, setDpi] = useState(300);
  const [bleedMm, setBleedMm] = useState(3);
  const [marginMm, setMarginMm] = useState(12);
  const [showCropMarks, setShowCropMarks] = useState(true);
  const [showSafeArea, setShowSafeArea] = useState(true);
  const [includeBackground, setIncludeBackground] = useState(true);
  const [attachActiveCanvas, setAttachActiveCanvas] = useState(true);
  const [pdfPages, setPdfPages] = useState<PrintPageDraft[]>([
    {
      id: 'pg-1',
      title: activeCanvasTitle || 'PT GENVAR WORLD — PRINT PRO',
      subtitle: activeCanvasSubtitle || 'Dokumen Siap Cetak 300 DPI',
      bgColor: '#070A12',
      accentColor: '#F59E0B',
      textColor: '#FFFFFF',
    },
  ]);
  const [renderingPdf, setRenderingPdf] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string>('');
  const [pdfBytes, setPdfBytes] = useState<number>(0);

  // Template Center State
  const [tplCategoryFilter, setTplCategoryFilter] = useState('Semua');
  const [showCreateTplForm, setShowCreateTplForm] = useState(false);
  const [newTplTitle, setNewTplTitle] = useState('');
  const [newTplCategory, setNewTplCategory] = useState('Corporate');
  const [newTplPublic, setNewTplPublic] = useState(true);

  // Projects / History Sub-tabs
  const [projectFolder, setProjectFolder] = useState<
    'all' | 'designs' | 'logos' | 'templates' | 'downloads' | 'history' | 'drafts'
  >('all');

  // Export Center state
  const [expFormat, setExpFormat] = useState<'PNG' | 'JPG' | 'WEBP' | 'SVG' | 'PDF' | 'MP4'>('PNG');
  const [expQualityTier, setExpQualityTier] = useState<'standard' | 'hq' | 'uhd' | '4k' | '8k'>('4k');
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportBusy, setExportBusy] = useState(false);

  const filteredTemplates = useMemo(() => {
    if (tplCategoryFilter === 'Semua') return templates;
    return templates.filter((t) => t.category.toLowerCase() === tplCategoryFilter.toLowerCase());
  }, [templates, tplCategoryFilter]);

  const myCustomTemplates = useMemo(
    () => templates.filter((t) => !t.isSystemFree),
    [templates]
  );

  const runRenderPdf = async (triggerDownload: boolean) => {
    if (!firebaseUser) {
      onFeedback('Silakan masuk dengan Google Sign-In untuk merender PDF siap cetak.');
      return;
    }
    setRenderingPdf(true);
    try {
      let canvasImg: string | null = null;
      if (attachActiveCanvas) {
        canvasImg = await activeCanvasSvgSnapshot();
      }
      const preparedPages = pdfPages.map((pg, idx) => ({
        title: pg.title,
        subtitle: pg.subtitle,
        bgColor: pg.bgColor,
        accentColor: pg.accentColor,
        textColor: pg.textColor,
        imageDataUrl: pg.imageDataUrl || (idx === 0 && canvasImg ? canvasImg : undefined),
      }));

      const res = await authFetch('/api/gj-studio/render-pdf', {
        method: 'POST',
        body: JSON.stringify({
          paperFormat,
          customWidthMm,
          customHeightMm,
          orientation,
          colorSpace,
          dpi,
          bleedMm,
          marginMm,
          showCropMarks,
          showSafeArea,
          includeBackground,
          pages: preparedPages,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Gagal merender PDF.' }));
        onFeedback(err.error || 'Gagal merender PDF.');
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setPdfBlobUrl(url);
      setPdfBytes(blob.size);
      onRefreshAll();
      onFeedback(
        `PDF Siap Cetak berhasil dirender (${paperFormat} · ${colorSpace} · ${dpi} DPI · ${(
          blob.size / 1024
        ).toFixed(1)} KB).`
      );
      if (triggerDownload) {
        const a = document.createElement('a');
        a.href = url;
        a.download = `gj-studio-${paperFormat.toLowerCase()}-${colorSpace.toLowerCase()}-${dpi}dpi.pdf`;
        a.click();
      }
    } catch {
      onFeedback('Terjadi kesalahan jaringan saat merender PDF.');
    } finally {
      setRenderingPdf(false);
    }
  };

  const handleUploadPageArtwork = (idx: number, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setPdfPages((prev) =>
        prev.map((p, i) => (i === idx ? { ...p, imageDataUrl: dataUrl } : p))
      );
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCustomTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onFeedback('Silakan masuk dengan Google Sign-In untuk menyimpan atau membagikan template.');
      return;
    }
    if (!newTplTitle.trim()) {
      onFeedback('Masukkan nama template terlebih dahulu.');
      return;
    }
    const res = await authFetch('/api/gj-studio/templates', {
      method: 'POST',
      body: JSON.stringify({
        title: newTplTitle.trim(),
        category: newTplCategory,
        studioMode: activeDesignState.studioMode,
        subFormat: activeDesignState.subFormat,
        widthPx: activeDesignState.widthPx,
        heightPx: activeDesignState.heightPx,
        paperFormat,
        designJson: activeDesignState.designJson,
        isPublic: newTplPublic,
      }),
    });
    if (res.ok) {
      setNewTplTitle('');
      setShowCreateTplForm(false);
      onFeedback(
        newTplPublic
          ? 'Template berhasil disimpan & dibagikan ke Template Center.'
          : 'Template berhasil disimpan ke koleksi pribadi.'
      );
      onRefreshAll();
    } else {
      const err = await res.json().catch(() => ({ error: 'Gagal menyimpan template.' }));
      onFeedback(err.error || 'Gagal menyimpan template.');
    }
  };

  const handleUploadTemplateJson = async (file: File | undefined) => {
    if (!file) return;
    if (!firebaseUser) {
      onFeedback('Masuk dengan Google Sign-In untuk mengunggah file template JSON.');
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const res = await authFetch('/api/gj-studio/templates', {
        method: 'POST',
        body: JSON.stringify({
          title: String(parsed.title || file.name.replace(/\.json$/i, '')),
          category: String(parsed.category || 'Modern'),
          studioMode: String(parsed.studioMode || 'logo'),
          subFormat: String(parsed.subFormat || 'Uploaded Template'),
          widthPx: Number(parsed.widthPx || 1200),
          heightPx: Number(parsed.heightPx || 800),
          designJson: (parsed.designJson as Record<string, unknown>) || parsed,
          isPublic: false,
        }),
      });
      if (res.ok) {
        onFeedback('File template JSON berhasil diunggah dan tersimpan di Template Center.');
        onRefreshAll();
      } else {
        onFeedback('Format JSON template ditolak server.');
      }
    } catch {
      onFeedback('File yang dipilih bukan JSON template GJ STUDIO yang valid.');
    }
  };

  const duplicateProject = async (id: number) => {
    const res = await authFetch(`/api/gj-studio/projects/${id}/duplicate`, { method: 'POST' });
    if (res.ok) {
      onFeedback('Proyek berhasil diduplikasi.');
      onRefreshAll();
    }
  };

  const deleteProject = async (id: number) => {
    const res = await authFetch(`/api/gj-studio/projects/${id}`, { method: 'DELETE' });
    if (res.ok) {
      onFeedback('Proyek dihapus.');
      onRefreshAll();
    }
  };

  const runProfessionalExport = async () => {
    if (expFormat === 'PDF') {
      await runRenderPdf(true);
      return;
    }
    if (expFormat === 'MP4') {
      onJumpToMode('video');
      return;
    }
    const targetLongPx =
      expQualityTier === '8k'
        ? 7680
        : expQualityTier === '4k'
        ? 3840
        : expQualityTier === 'uhd'
        ? 2560
        : expQualityTier === 'hq'
        ? 1920
        : 960;

    setExportBusy(true);
    setExportProgress(35);
    try {
      await onExportActiveSvg(
        expFormat.toLowerCase() as 'svg' | 'png' | 'jpg' | 'webp',
        targetLongPx
      );
      setExportProgress(100);
    } finally {
      setExportBusy(false);
    }
  };

  if (activeMode === 'pdf_print') {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Print Spec Configuration */}
        <div className="xl:col-span-5 rounded-2xl border border-amber-500/25 bg-[#0B1020] p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Printer className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-semibold text-amber-100">
                PDF Professional Render — Siap Cetak
              </h3>
            </div>
            <span className="font-mono tabular-nums text-[11px] text-amber-300">
              {dpi} DPI · {colorSpace}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">Ukuran Kertas</label>
              <select
                value={paperFormat}
                onChange={(e) => setPaperFormat(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
              >
                {PAPER_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Orientasi</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['portrait', 'landscape'] as const).map((ori) => (
                  <button
                    key={ori}
                    type="button"
                    onClick={() => setOrientation(ori)}
                    className={`py-2 rounded-lg capitalize cursor-pointer ${
                      orientation === ori
                        ? 'bg-amber-500 text-black font-semibold'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {ori}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {paperFormat === 'Custom' && (
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#070A12] p-3">
              <label className="text-slate-400 font-mono tabular-nums">
                Lebar (mm)
                <input
                  type="number"
                  min={40}
                  max={1500}
                  value={customWidthMm}
                  onChange={(e) => setCustomWidthMm(Number(e.target.value))}
                  className="mt-1 w-full rounded bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-white"
                />
              </label>
              <label className="text-slate-400 font-mono tabular-nums">
                Tinggi (mm)
                <input
                  type="number"
                  min={40}
                  max={1500}
                  value={customHeightMm}
                  onChange={(e) => setCustomHeightMm(Number(e.target.value))}
                  className="mt-1 w-full rounded bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-white"
                />
              </label>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">Profil Warna Cetak</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['CMYK', 'RGB'] as const).map((cs) => (
                  <button
                    key={cs}
                    type="button"
                    onClick={() => setColorSpace(cs)}
                    className={`py-2 rounded-lg font-mono cursor-pointer ${
                      colorSpace === cs
                        ? 'bg-amber-500 text-black font-semibold'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {cs}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Resolusi Cetak</label>
              <select
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white font-mono"
              >
                <option value={150}>150 DPI (Draft Cetak)</option>
                <option value={300}>300 DPI (Standar Percetakan)</option>
                <option value={600}>600 DPI (Ultra Tajam)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
            <label className="text-slate-300">
              Bleed ({bleedMm} mm)
              <input
                type="range"
                min={0}
                max={10}
                value={bleedMm}
                onChange={(e) => setBleedMm(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>
            <label className="text-slate-300">
              Margin ({marginMm} mm)
              <input
                type="range"
                min={0}
                max={30}
                value={marginMm}
                onChange={(e) => setMarginMm(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 text-slate-200">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showCropMarks}
                onChange={(e) => setShowCropMarks(e.target.checked)}
                className="accent-amber-500"
              />
              Crop Marks (Tanda Potong)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showSafeArea}
                onChange={(e) => setShowSafeArea(e.target.checked)}
                className="accent-amber-500"
              />
              Garis Safe Area
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeBackground}
                onChange={(e) => setIncludeBackground(e.target.checked)}
                className="accent-amber-500"
              />
              Dengan Background
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={attachActiveCanvas}
                onChange={(e) => setAttachActiveCanvas(e.target.checked)}
                className="accent-amber-500"
              />
              Sertakan Kanvas Aktif
            </label>
          </div>

          {/* Multi-Page Editor */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">
                Halaman Dokumen ({pdfPages.length} Halaman)
              </span>
              <button
                type="button"
                onClick={() =>
                  setPdfPages((prev) => [
                    ...prev,
                    {
                      id: `pg-${prev.length + 1}`,
                      title: `Halaman ${prev.length + 1} — PT GENVAR WORLD`,
                      subtitle: 'Lampiran Desain Siap Cetak',
                      bgColor: '#070A12',
                      accentColor: '#F59E0B',
                      textColor: '#FFFFFF',
                    },
                  ])
                }
                className="text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
              >
                + Tambah Halaman
              </button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {pdfPages.map((pg, idx) => (
                <div key={pg.id} className="rounded-lg border border-slate-800 bg-[#070A12] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-amber-300">Halaman {idx + 1}</span>
                    {pdfPages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPdfPages((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-rose-400 hover:text-rose-300 text-[11px] cursor-pointer"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                  <input
                    value={pg.title}
                    onChange={(e) =>
                      setPdfPages((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                      )
                    }
                    placeholder="Judul halaman..."
                    className="w-full rounded bg-slate-900 border border-slate-800 px-2.5 py-1 text-white"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      value={pg.subtitle}
                      onChange={(e) =>
                        setPdfPages((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, subtitle: e.target.value } : item))
                        )
                      }
                      placeholder="Subjudul cetak..."
                      className="flex-1 rounded bg-slate-900 border border-slate-800 px-2.5 py-1 text-white"
                    />
                    <label className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 cursor-pointer whitespace-nowrap">
                      Sisip Foto
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => handleUploadPageArtwork(idx, e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Required Print Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              disabled={renderingPdf}
              onClick={() => runRenderPdf(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 py-2.5 px-3 font-semibold text-black whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {renderingPdf ? 'MERENDER...' : 'RENDER PDF'}
            </button>
            <button
              type="button"
              disabled={renderingPdf}
              onClick={() => runRenderPdf(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/50 hover:bg-cyan-500/25 py-2.5 px-3 font-semibold text-cyan-200 whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              PREVIEW CETAK
            </button>
            <button
              type="button"
              disabled={renderingPdf}
              onClick={() => {
                if (pdfBlobUrl) {
                  const a = document.createElement('a');
                  a.href = pdfBlobUrl;
                  a.download = `gj-studio-${paperFormat.toLowerCase()}-${colorSpace.toLowerCase()}.pdf`;
                  a.click();
                } else {
                  void runRenderPdf(true);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 px-3 font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              DOWNLOAD PDF
            </button>
            <button
              type="button"
              onClick={() => void onSaveProjectNow(paperFormat, colorSpace, dpi)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:border-amber-500/60 py-2.5 px-3 font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" />
              SIMPAN PROYEK
            </button>
          </div>
        </div>

        {/* Live PDF Preview Pane */}
        <div className="xl:col-span-7 rounded-2xl border border-slate-800 bg-[#070A12] p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-white">Pratinjau Dokumen PDF Cetak</h4>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                Format: {paperFormat} · {orientation} · {colorSpace} · {dpi} DPI · Bleed {bleedMm}mm ·
                Margin {marginMm}mm
              </p>
            </div>
            {pdfBytes > 0 && (
              <span className="text-xs font-mono tabular-nums text-emerald-300">
                Ukuran PDF: {(pdfBytes / 1024).toFixed(1)} KB
              </span>
            )}
          </div>

          {pdfBlobUrl ? (
            <iframe
              title="Pratinjau PDF Siap Cetak GJ STUDIO"
              src={pdfBlobUrl}
              className="w-full h-[540px] rounded-xl border border-amber-500/30 bg-white"
            />
          ) : (
            <div className="h-[540px] rounded-xl border border-dashed border-slate-800 bg-[#05070E] flex flex-col items-center justify-center gap-3 p-6 text-center">
              <FileText className="w-10 h-10 text-amber-400/70" />
              <p className="text-sm font-medium text-slate-200">
                Siap Merender PDF Standar Percetakan (300 DPI + Bleed + Crop Marks)
              </p>
              <p className="text-xs text-slate-400 max-w-md">
                Tekan tombol RENDER PDF atau PREVIEW CETAK di samping untuk menghasilkan berkas biner PDF
                asli dari server PDFKit dan menampilkannya langsung di sini.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeMode === 'templates') {
    return (
      <div className="space-y-5">
        {/* Action Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/20 bg-[#0B1020] p-4">
          <div>
            <h3 className="text-base font-semibold text-amber-100">
              Template Center — 14 Kategori Profesional Gratis
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Klik template untuk langsung memuatnya ke editor kanvas GJ STUDIO, atau kelola template Anda sendiri.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setShowCreateTplForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-2 font-semibold text-black whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Template
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-amber-500/50 px-3 py-2 font-medium text-slate-200 whitespace-nowrap cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-cyan-400" /> Upload Template
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => void handleUploadTemplateJson(e.target.files?.[0])}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setNewTplTitle(`${activeCanvasTitle} Template`);
                setNewTplPublic(false);
                setShowCreateTplForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-amber-500/50 px-3 py-2 font-medium text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" /> Buat Template Sendiri
            </button>
            <button
              type="button"
              onClick={() => {
                setNewTplTitle(activeCanvasTitle || 'Desain Kanvas Saat Ini');
                setNewTplPublic(false);
                setShowCreateTplForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-emerald-500/50 px-3 py-2 font-medium text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-emerald-400" /> Simpan Template
            </button>
            <button
              type="button"
              onClick={() => {
                setNewTplTitle(`${activeCanvasTitle || 'Karya'} (Publik)`);
                setNewTplPublic(true);
                setShowCreateTplForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-500/50 px-3 py-2 font-medium text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-cyan-400" /> Bagikan Template
            </button>
          </div>
        </div>

        {showCreateTplForm && (
          <form
            onSubmit={handleSaveCustomTemplate}
            className="rounded-2xl border border-amber-500/35 bg-[#070A12] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs"
          >
            <div className="md:col-span-5">
              <label className="text-slate-400 block mb-1">Nama Template Baru</label>
              <input
                value={newTplTitle}
                onChange={(e) => setNewTplTitle(e.target.value)}
                placeholder="Mis. Template Banner Promo Emas"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
            <div className="md:col-span-3">
              <label className="text-slate-400 block mb-1">Kategori</label>
              <select
                value={newTplCategory}
                onChange={(e) => setNewTplCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              >
                {TEMPLATE_CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer py-2">
                <input
                  type="checkbox"
                  checked={newTplPublic}
                  onChange={(e) => setNewTplPublic(e.target.checked)}
                  className="accent-amber-500"
                />
                Bagikan Publik
              </label>
            </div>
            <div className="md:col-span-2 flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-amber-500 hover:bg-amber-400 py-2 px-3 font-semibold text-black cursor-pointer"
              >
                Simpan
              </button>
              <button
                type="button"
                onClick={() => setShowCreateTplForm(false)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-slate-300 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {/* 14-Category Filter Strip */}
        <div className="flex flex-wrap gap-1.5">
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setTplCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                tplCategoryFilter === cat
                  ? 'bg-amber-500 text-black font-semibold'
                  : 'bg-[#0B1020] text-slate-300 border border-slate-800 hover:border-amber-500/40'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Template Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTemplates.map((tpl) => {
            const d = (tpl.designJson || {}) as Record<string, unknown>;
            const bg1 = String(d.bgColor1 || '#070A12');
            const bg2 = String(d.bgColor2 || '#1E293B');
            const accent = String(d.accentColor || '#F59E0B');
            const txt = String(d.textColor || '#FFFFFF');
            return (
              <div
                key={tpl.id}
                className="rounded-2xl border border-slate-800 bg-[#0B1020] overflow-hidden flex flex-col justify-between"
              >
                <div
                  className="h-36 p-4 flex flex-col justify-between border-b border-slate-800/80"
                  style={{ background: `linear-gradient(135deg, ${bg1}, ${bg2})` }}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums" style={{ color: accent }}>
                    <span>{tpl.category} · {tpl.subFormat}</span>
                    <span>{tpl.widthPx}×{tpl.heightPx}</span>
                  </div>
                  <div>
                    <h4 className="text-base font-bold truncate" style={{ color: txt }}>
                      {String(d.brandTitle || d.headline || tpl.title)}
                    </h4>
                    <p className="text-[11px] opacity-80 truncate" style={{ color: txt }}>
                      {String(d.brandSubtitle || d.subheadline || 'GJ STUDIO PRO')}
                    </p>
                  </div>
                </div>
                <div className="p-4 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{tpl.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {tpl.isSystemFree ? 'Gratis Bawaan' : tpl.isPublic ? 'Dibagikan' : 'Pribadi'} · {tpl.paperFormat}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUseTemplate(tpl)}
                    className="rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1.5 font-semibold text-black whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Pakai Template
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeMode === 'projects') {
    const filteredProjects = projects.filter((p) => {
      if (projectFolder === 'logos') return p.studioMode === 'logo';
      if (projectFolder === 'designs') return ['banner', 'poster', 'graphic'].includes(p.studioMode);
      if (projectFolder === 'drafts') return p.isDraft;
      return true;
    });

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0B1020] p-4">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `My Projects (${projects.length})` },
              { id: 'designs', label: 'My Designs' },
              { id: 'logos', label: 'My Logos' },
              { id: 'templates', label: `My Templates (${myCustomTemplates.length})` },
              { id: 'downloads', label: `My Downloads (${renderJobs.length})` },
              { id: 'history', label: 'Render History' },
              { id: 'drafts', label: 'Draft Designs' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setProjectFolder(tab.id as typeof projectFolder)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  projectFolder === tab.id
                    ? 'bg-amber-500 text-black font-semibold'
                    : 'bg-slate-900 text-slate-300 border border-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void onSaveProjectNow()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3.5 py-2 text-xs font-semibold text-black whitespace-nowrap cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Simpan Kanvas Saat Ini
          </button>
        </div>

        {!firebaseUser ? (
          <div className="rounded-2xl border border-slate-800 bg-[#070A12] p-8 text-center text-xs text-slate-400">
            Masuk dengan Google Sign-In PT GENVAR WORLD untuk mengakses My Projects, Autosave, Template Pribadi,
            dan Riwayat Render.
          </div>
        ) : projectFolder === 'templates' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {myCustomTemplates.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-slate-800 bg-[#070A12] p-8 text-center text-xs text-slate-400">
                Belum ada template buatan sendiri. Simpan atau unggah template melalui menu Template Center.
              </div>
            ) : (
              myCustomTemplates.map((t) => (
                <div key={t.id} className="rounded-xl border border-slate-800 bg-[#0B1020] p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{t.title}</span>
                    <span className="font-mono text-amber-300">{t.category}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onUseTemplate(t)}
                      className="flex-1 rounded-lg bg-amber-500 py-1.5 font-semibold text-black cursor-pointer"
                    >
                      Buka
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await authFetch(`/api/gj-studio/templates/${t.id}`, { method: 'DELETE' });
                        if (r.ok) onRefreshAll();
                      }}
                      className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : projectFolder === 'downloads' || projectFolder === 'history' ? (
          <div className="rounded-2xl border border-slate-800 bg-[#070A12] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-3 px-4">Kode Job</th>
                  <th className="py-3 px-4">Jenis Proses</th>
                  <th className="py-3 px-4">Spesifikasi</th>
                  <th className="py-3 px-4">Format</th>
                  <th className="py-3 px-4 text-right">Dimensi / Ukuran</th>
                  <th className="py-3 px-4">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {renderJobs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Belum ada riwayat render atau unduhan di akun Anda.
                    </td>
                  </tr>
                ) : (
                  renderJobs.map((j) => (
                    <tr key={j.id} className="hover:bg-slate-900/40">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-amber-300">{j.jobCode}</td>
                      <td className="py-2.5 px-4 text-slate-200">{j.jobType}</td>
                      <td className="py-2.5 px-4 text-slate-300">{j.inputSpec}</td>
                      <td className="py-2.5 px-4 font-mono text-cyan-300">{j.outputFormat}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">
                        {j.outputWidth > 0 ? `${j.outputWidth}×${j.outputHeight} · ` : ''}
                        {j.fileSizeBytes > 0 ? `${(j.fileSizeBytes / 1024).toFixed(1)} KB` : '-'}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-400">
                        {new Date(j.createdAt).toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProjects.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-slate-800 bg-[#070A12] p-8 text-center text-xs text-slate-400">
                Belum ada proyek tersimpan di folder ini. Buat desain lalu klik Simpan Proyek atau tunggu Autosave.
              </div>
            ) : (
              filteredProjects.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-800 bg-[#0B1020] p-4 space-y-3 text-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-amber-300">
                      <span>{p.projectCode} · v{p.versionNumber}</span>
                      <span>{p.studioMode.toUpperCase()} · {p.colorSpace}</span>
                    </div>
                    <h4 className="text-sm font-semibold text-white mt-1 truncate">{p.title}</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {p.category} {p.subFormat ? `· ${p.subFormat}` : ''} · {p.widthPx}×{p.heightPx}px
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                      Autosave: {new Date(p.autosavedAt).toLocaleString('id-ID')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => onLoadProject(p)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500 hover:bg-amber-400 py-1.5 font-semibold text-black cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" /> Edit Langsung
                    </button>
                    <button
                      type="button"
                      onClick={() => void duplicateProject(p.id)}
                      title="Duplikat Proyek"
                      className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-cyan-400 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteProject(p.id)}
                      title="Hapus Proyek"
                      className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-rose-400 hover:border-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  // Export Center
  const estDim =
    expQualityTier === '8k'
      ? '7680px'
      : expQualityTier === '4k'
      ? '3840px'
      : expQualityTier === 'uhd'
      ? '2560px'
      : expQualityTier === 'hq'
      ? '1920px'
      : '960px';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 rounded-2xl border border-amber-500/25 bg-[#0B1020] p-5 space-y-4 text-xs">
        <div>
          <h3 className="text-base font-semibold text-amber-100">
            Professional Export Center — Multi-Format & Resolusi 8K
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Ekspor desain kanvas aktif ke PNG transparan, JPG, WEBP, SVG vektor, PDF cetak 300 DPI, atau buka
            render video MP4 FFmpeg.
          </p>
        </div>

        <div>
          <label className="text-slate-300 font-medium block mb-1.5">Format Output</label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {(['PNG', 'JPG', 'WEBP', 'SVG', 'PDF', 'MP4'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setExpFormat(fmt)}
                className={`py-2.5 rounded-xl font-mono font-semibold cursor-pointer border ${
                  expFormat === fmt
                    ? 'bg-amber-500 text-black border-amber-400'
                    : 'bg-slate-900 text-slate-300 border-slate-800'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>

        {['PNG', 'JPG', 'WEBP'].includes(expFormat) && (
          <div>
            <label className="text-slate-300 font-medium block mb-1.5">Tingkat Kualitas & Dimensi</label>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {[
                { id: 'standard', label: 'Standard (960px)' },
                { id: 'hq', label: 'High Quality (1920px)' },
                { id: 'uhd', label: 'Ultra HD (2560px)' },
                { id: '4k', label: '4K (3840px)' },
                { id: '8k', label: '8K (7680px)' },
              ].map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setExpQualityTier(q.id as typeof expQualityTier)}
                  className={`p-2 rounded-lg font-mono text-[11px] tabular-nums cursor-pointer border ${
                    expQualityTier === q.id
                      ? 'bg-cyan-500 text-black border-cyan-400 font-semibold'
                      : 'bg-slate-900 text-slate-300 border-slate-800'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {exportBusy && (
          <div className="space-y-1">
            <div className="flex justify-between text-amber-200 font-mono tabular-nums">
              <span>Menyiapkan file ekspor...</span>
              <span>{exportProgress}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-amber-500 transition-all" style={{ width: `${exportProgress}%` }} />
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-800 bg-[#070A12] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 font-mono tabular-nums">
            <p className="text-slate-200">Proyek: {activeCanvasTitle}</p>
            <p className="text-[11px] text-slate-400">
              Format: {expFormat} · Target Sisi Panjang: {expFormat === 'SVG' ? 'Vektor Tak Terbatas' : estDim}
            </p>
          </div>
          <button
            type="button"
            disabled={exportBusy}
            onClick={() => void runProfessionalExport()}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 px-5 py-2.5 font-semibold text-black cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {expFormat === 'MP4' ? 'Buka Renderer Video MP4' : `Ekspor & Download ${expFormat}`}
          </button>
        </div>
      </div>

      <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1020] p-5 space-y-3 text-xs">
        <h4 className="font-semibold text-white">Panduan Paket & Batas Sistem Gratis</h4>
        <div className="space-y-2 text-slate-300 leading-relaxed">
          <p>
            1. Seluruh alat editor kanvas (Logo 3D, Banner, Poster, 22 Format Desain Grafis), PDF Siap Cetak
            300 DPI CMYK/RGB, dan Template Starter Gratis dapat digunakan tanpa biaya.
          </p>
          <p>
            2. Peningkatan resolusi gambar mendukung hingga 8K (maksimum sisi terpanjang 7680 px) dengan batas
            unggah gambar 25 MB.
          </p>
          <p>
            3. Pemrosesan Video FFmpeg mendukung berkas MP4/WEBM/MOV hingga 60 MB agar render tetap stabil dan
            cepat di server.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onJumpToMode('pdf_print')}
          className="w-full rounded-xl border border-amber-500/40 bg-amber-500/10 py-2.5 font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
        >
          Buka Pengaturan Cetak PDF 300 DPI & Bleed
        </button>
      </div>
    </div>
  );
};
