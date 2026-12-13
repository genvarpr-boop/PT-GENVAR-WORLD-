import { GoogleGenAI, Type } from '@google/genai';
import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { Pool } from 'pg';
import sharp from 'sharp';
import { promisify } from 'util';
import { count, eq } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import { gjStudioTemplates, megaModuleConfigs } from '../db/schema.ts';
import { GJ_STUDIO_SEED_TEMPLATES } from './gj-studio-seed-data.ts';

const execFileAsync = promisify(execFile);
let gjBootstrapPromise: Promise<void> | null = null;

export const PAPER_SIZE_MM: Record<string, { w: number; h: number }> = {
  A0: { w: 841, h: 1189 },
  A1: { w: 594, h: 841 },
  A2: { w: 420, h: 594 },
  A3: { w: 297, h: 420 },
  A4: { w: 210, h: 297 },
  A5: { w: 148, h: 210 },
  A6: { w: 105, h: 148 },
  Letter: { w: 215.9, h: 279.4 },
  Legal: { w: 215.9, h: 355.6 },
};

export const RESOLUTION_PRESETS: Record<
  string,
  { label: string; maxEdgePx: number; supported: boolean; note: string }
> = {
  hd: { label: 'HD (1280px)', maxEdgePx: 1280, supported: true, note: 'Cepat & ringan untuk web' },
  fhd: { label: 'Full HD 1080p (1920px)', maxEdgePx: 1920, supported: true, note: 'Standar layar HD' },
  '2k': { label: '2K QHD (2560px)', maxEdgePx: 2560, supported: true, note: 'Tajam untuk presentasi' },
  '4k': { label: '4K Ultra HD (3840px)', maxEdgePx: 3840, supported: true, note: 'Kualitas cetak & display 4K' },
  '6k': { label: '6K Studio (6144px)', maxEdgePx: 6144, supported: true, note: 'Format besar / banner' },
  '8k': {
    label: '8K Ultra HD (7680px)',
    maxEdgePx: 7680,
    supported: true,
    note: 'Maksimum 7680px sisi terpanjang (dibatasi aman agar memori server stabil)',
  },
};

export function getGjStudioCapabilities() {
  const hasGeminiAi = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
  const hasFfmpeg = fs.existsSync('/usr/bin/ffmpeg');
  return {
    aiConnected: hasGeminiAi,
    aiStatusLabel: hasGeminiAi ? 'TERHUBUNG (Gemini AI)' : 'BELUM TERHUBUNG',
    ffmpegAvailable: hasFfmpeg,
    sharpAvailable: true,
    pdfEngine: 'PDFKit Print Engine + jsPDF',
    maxImageUploadMb: 25,
    maxVideoUploadMb: 60,
    maxUpscaleEdgePx: 7680,
    transparentLimitsNote:
      'Pemrosesan gambar mendukung hingga 8K (maks 7680px sisi terpanjang, maks upload 25 MB). Pemrosesan video FFmpeg mendukung upload hingga 60 MB agar render tetap stabil tanpa biaya tersembunyi.',
  };
}

export async function ensureGjStudioBootstrap(): Promise<void> {
  if (gjBootstrapPromise) return gjBootstrapPromise;
  gjBootstrapPromise = (async () => {
    try {
      const regRes = await pool.query<{ tbl: string | null }>(
        `SELECT to_regclass('public.gj_studio_templates')::text AS tbl`
      );
      if (!regRes.rows[0]?.tbl) {
        const sqlPath = path.resolve(
          process.cwd(),
          'supabase/migrations/20261125_015_gj_studio_pro.sql'
        );
        if (fs.existsSync(sqlPath)) {
          const ddl = fs.readFileSync(sqlPath, 'utf8');
          const adminUser = process.env.SQL_ADMIN_USER;
          const adminPassword = process.env.SQL_ADMIN_PASSWORD;
          const sqlHost = process.env.SQL_HOST;
          const sqlDbName = process.env.SQL_DB_NAME;
          if (adminUser && adminPassword && sqlHost && sqlDbName) {
            const isUnixSocket = sqlHost.trim().startsWith('/');
            const sslEnabled =
              !isUnixSocket &&
              (/supabase\.(co|com)/i.test(sqlHost) || process.env.SQL_SSL === 'true');
            const adminPool = new Pool({
              host: sqlHost,
              port: Number(process.env.SQL_PORT) || 5432,
              user: adminUser,
              password: adminPassword,
              database: sqlDbName,
              ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
              max: 2,
              connectionTimeoutMillis: 15000,
            });
            try {
              await adminPool.query(ddl);
            } finally {
              await adminPool.end().catch(() => {});
            }
          } else {
            await pool.query(ddl);
          }
        }
      }

      // Update existing GJ Studio Design entry metadata cleanly
      await db
        .update(megaModuleConfigs)
        .set({
          name: 'GJ STUDIO — ULTIMATE CREATIVE & PRINT PRO',
          tagline: 'CREATE • DESIGN • ENHANCE • RENDER • PRINT — Powered by PT GENVAR WORLD',
          description:
            'Peningkatan besar GJ STUDIO: AI Smart Design Generator, Logo Maker 3D, Banner & Poster, 22 Format Desain Grafis, Photo Editor, AI Watermark Cleaner, Ultra HD Enhancer 4K–8K, Video Enhancer FFmpeg, dan PDF Print Render 300 DPI.',
        })
        .where(eq(megaModuleConfigs.slug, 'design_center'));

      const [tplCount] = await db.select({ value: count() }).from(gjStudioTemplates);
      if ((tplCount?.value ?? 0) === 0) {
        for (const t of GJ_STUDIO_SEED_TEMPLATES) {
          await db
            .insert(gjStudioTemplates)
            .values({
              ...t,
              isSystemFree: true,
              isPublic: true,
            })
            .onConflictDoNothing();
        }
      }
    } catch (err) {
      gjBootstrapPromise = null;
      throw err;
    }
  })();
  return gjBootstrapPromise;
}

export async function generateAiDesignConcepts(prompt: string, targetMode: string) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'AI_UNCONNECTED: Layanan Gemini AI belum terhubung di environment server (GEMINI_API_KEY belum tersedia).'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Perintah desain pengguna (mode: ${targetMode}): "${prompt}". Buat 3 konsep desain visual profesional berbeda yang langsung bisa diedit di GJ STUDIO (PT GENVAR WORLD).`,
    config: {
      systemInstruction:
        'Anda adalah Direktur Kreatif senior GJ STUDIO (PT GENVAR WORLD). Hasilkan 3 konsep desain terstruktur (logo/banner/poster/graphic) dalam JSON valid dengan warna hex kontras tinggi, judul, subjudul, bentuk bingkai (hexagon|shield|circle|diamond), ikon (globe|crown|bolt|diamond|star|wave|play), fontFamily, dan konsep3D.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          concepts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                conceptName: { type: Type.STRING },
                brandTitle: { type: Type.STRING },
                brandSubtitle: { type: Type.STRING },
                shapeType: { type: Type.STRING },
                iconSymbol: { type: Type.STRING },
                bgColor1: { type: Type.STRING },
                bgColor2: { type: Type.STRING },
                accentColor: { type: Type.STRING },
                textColor: { type: Type.STRING },
                fontFamily: { type: Type.STRING },
                rationale: { type: Type.STRING },
                enable3D: { type: Type.BOOLEAN },
              },
            },
          },
        },
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}');
  return parsed;
}

export interface NormalizedRegionBox {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

// Multi-pass spatial boundary diffusion inpainting on raw RGBA image buffer
function inpaintRgbaRegions(
  data: Uint8Array,
  width: number,
  height: number,
  regions: NormalizedRegionBox[],
  strengthPct: number
) {
  const alphaMix = Math.min(1, Math.max(0.2, strengthPct / 100));
  const mask = new Uint8Array(width * height);

  for (const reg of regions) {
    const x0 = Math.max(0, Math.floor((reg.xPct / 100) * width));
    const y0 = Math.max(0, Math.floor((reg.yPct / 100) * height));
    const x1 = Math.min(width - 1, Math.ceil(((reg.xPct + reg.wPct) / 100) * width));
    const y1 = Math.min(height - 1, Math.ceil(((reg.yPct + reg.hPct) / 100) * height));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        mask[y * width + x] = 1;
      }
    }
  }

  // First pass: directional scanline boundary interpolation for each masked box
  const filled = new Uint8Array(data);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;

      let leftX = x - 1;
      while (leftX >= 0 && mask[y * width + leftX]) leftX--;
      let rightX = x + 1;
      while (rightX < width && mask[y * width + rightX]) rightX++;
      let topY = y - 1;
      while (topY >= 0 && mask[topY * width + x]) topY--;
      let botY = y + 1;
      while (botY < height && mask[botY * width + x]) botY++;

      const samples: Array<{ r: number; g: number; b: number; w: number }> = [];
      const addSample = (sx: number, sy: number, dist: number) => {
        if (sx < 0 || sy < 0 || sx >= width || sy >= height) return;
        if (mask[sy * width + sx]) return;
        const idx = (sy * width + sx) * 4;
        const w = 1 / Math.max(1, dist);
        samples.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2], w });
      };

      addSample(leftX, y, x - leftX);
      addSample(rightX, y, rightX - x);
      addSample(x, topY, y - topY);
      addSample(x, botY, botY - y);

      if (samples.length > 0) {
        let sumW = 0;
        let r = 0;
        let g = 0;
        let b = 0;
        for (const s of samples) {
          sumW += s.w;
          r += s.r * s.w;
          g += s.g * s.w;
          b += s.b * s.w;
        }
        const idx = (y * width + x) * 4;
        filled[idx] = Math.round(data[idx] * (1 - alphaMix) + (r / sumW) * alphaMix);
        filled[idx + 1] = Math.round(data[idx + 1] * (1 - alphaMix) + (g / sumW) * alphaMix);
        filled[idx + 2] = Math.round(data[idx + 2] * (1 - alphaMix) + (b / sumW) * alphaMix);
      }
    }
  }

  // 4 smoothing relaxation passes inside masked regions so transitions look natural
  const bufA = new Uint8Array(filled);
  const bufB = new Uint8Array(filled);
  for (let pass = 0; pass < 4; pass++) {
    const src = pass % 2 === 0 ? bufA : bufB;
    const dst = pass % 2 === 0 ? bufB : bufA;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (!mask[y * width + x]) continue;
        const idx = (y * width + x) * 4;
        const top = ((y - 1) * width + x) * 4;
        const bot = ((y + 1) * width + x) * 4;
        const lft = (y * width + (x - 1)) * 4;
        const rgt = (y * width + (x + 1)) * 4;
        dst[idx] = Math.round((src[top] + src[bot] + src[lft] + src[rgt]) / 4);
        dst[idx + 1] = Math.round((src[top + 1] + src[bot + 1] + src[lft + 1] + src[rgt + 1]) / 4);
        dst[idx + 2] = Math.round((src[top + 2] + src[bot + 2] + src[lft + 2] + src[rgt + 2]) / 4);
      }
    }
  }
  return bufA;
}

export interface ImageProcessOptions {
  mode: 'upscale' | 'watermark_clean' | 'photo_edit';
  outputFormat?: 'png' | 'jpg' | 'webp';
  resolutionKey?: string;
  sharpen?: number;
  denoise?: number;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  blur?: number;
  rotateDeg?: number;
  clarityRestore?: boolean;
  filterPreset?: 'none' | 'grayscale' | 'warm' | 'cool' | 'vivid';
  removeBackground?: boolean;
  bgTolerance?: number;
  bgReplaceHex?: string;
  regions?: NormalizedRegionBox[];
  cleanStrength?: number;
  cropBox?: { leftPct: number; topPct: number; widthPct: number; heightPct: number } | null;
}

export async function processGjImage(inputBuffer: Buffer, opts: ImageProcessOptions) {
  const baseSharp = sharp(inputBuffer, { failOn: 'error' });
  const meta = await baseSharp.metadata();
  const origWidth = meta.width || 800;
  const origHeight = meta.height || 600;

  let workBuffer = inputBuffer;

  // Watermark clean step (raw RGBA spatial inpainting)
  if (opts.mode === 'watermark_clean' && Array.isArray(opts.regions) && opts.regions.length > 0) {
    const rawRes = await sharp(workBuffer)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const cleaned = inpaintRgbaRegions(
      new Uint8Array(rawRes.data),
      rawRes.info.width,
      rawRes.info.height,
      opts.regions,
      opts.cleanStrength ?? 92
    );
    workBuffer = await sharp(cleaned, {
      raw: {
        width: rawRes.info.width,
        height: rawRes.info.height,
        channels: 4,
      },
    })
      .png()
      .toBuffer();
  }

  // Optional simple edge-color background removal / replacement in Photo Editor
  if (opts.mode === 'photo_edit' && opts.removeBackground) {
    const tol = Math.min(140, Math.max(10, Number(opts.bgTolerance ?? 42)));
    const rawRes = await sharp(workBuffer)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const d = new Uint8Array(rawRes.data);
    const w = rawRes.info.width;
    const h = rawRes.info.height;
    const corners = [0, (w - 1) * 4, (h - 1) * w * 4, (w * h - 1) * 4];
    let bgR = 0,
      bgG = 0,
      bgB = 0;
    for (const cIdx of corners) {
      bgR += d[cIdx];
      bgG += d[cIdx + 1];
      bgB += d[cIdx + 2];
    }
    bgR /= 4;
    bgG /= 4;
    bgB /= 4;
    for (let i = 0; i < d.length; i += 4) {
      const dist = Math.hypot(d[i] - bgR, d[i + 1] - bgG, d[i + 2] - bgB);
      if (dist < tol) d[i + 3] = 0;
      else if (dist < tol + 20) d[i + 3] = Math.round(((dist - tol) / 20) * 255);
    }
    let bgPipe = sharp(d, { raw: { width: w, height: h, channels: 4 } });
    if (opts.bgReplaceHex && opts.bgReplaceHex !== 'transparent') {
      bgPipe = bgPipe.flatten({ background: opts.bgReplaceHex });
    }
    workBuffer = await bgPipe.png().toBuffer();
  }

  let pipeline = sharp(workBuffer);

  // Rotate
  if (opts.rotateDeg && opts.rotateDeg % 360 !== 0) {
    pipeline = pipeline.rotate(opts.rotateDeg);
  }

  // Crop
  if (opts.cropBox && opts.cropBox.widthPct > 5 && opts.cropBox.heightPct > 5) {
    const curMeta = await pipeline.metadata();
    const cw = curMeta.width || origWidth;
    const ch = curMeta.height || origHeight;
    const left = Math.max(0, Math.min(cw - 10, Math.round((opts.cropBox.leftPct / 100) * cw)));
    const top = Math.max(0, Math.min(ch - 10, Math.round((opts.cropBox.topPct / 100) * ch)));
    const width = Math.max(10, Math.min(cw - left, Math.round((opts.cropBox.widthPct / 100) * cw)));
    const height = Math.max(10, Math.min(ch - top, Math.round((opts.cropBox.heightPct / 100) * ch)));
    pipeline = pipeline.extract({ left, top, width, height });
  }

  // Real Upscaling (HD -> 8K) using Lanczos3
  if (opts.mode === 'upscale' && opts.resolutionKey) {
    const preset = RESOLUTION_PRESETS[opts.resolutionKey] || RESOLUTION_PRESETS['4k'];
    const targetLong = Math.min(7680, preset.maxEdgePx);
    const curMeta = await pipeline.metadata();
    const cw = curMeta.width || origWidth;
    const ch = curMeta.height || origHeight;
    if (cw >= ch) {
      const targetH = Math.max(1, Math.round((targetLong / cw) * ch));
      pipeline = pipeline.resize(targetLong, targetH, {
        kernel: sharp.kernel.lanczos3,
        withoutEnlargement: false,
      });
    } else {
      const targetW = Math.max(1, Math.round((targetLong / ch) * cw));
      pipeline = pipeline.resize(targetW, targetLong, {
        kernel: sharp.kernel.lanczos3,
        withoutEnlargement: false,
      });
    }
  }

  // Noise reduction
  if (opts.denoise && opts.denoise > 0) {
    const size = opts.denoise >= 60 ? 5 : 3;
    pipeline = pipeline.median(size);
  }

  // Photo restoration / local contrast & lighting clarity
  if (opts.clarityRestore) {
    pipeline = pipeline.normalize().gamma(1.1);
  }

  // Color & lighting adjustments
  const brightFactor = (opts.brightness ?? 100) / 100;
  const satFactor =
    opts.filterPreset === 'vivid'
      ? ((opts.saturation ?? 100) / 100) * 1.28
      : (opts.saturation ?? 100) / 100;
  pipeline = pipeline.modulate({
    brightness: Math.min(2.2, Math.max(0.3, brightFactor)),
    saturation: Math.min(2.5, Math.max(0, satFactor)),
  });

  if (opts.contrast && opts.contrast !== 100) {
    const a = Math.min(2.2, Math.max(0.4, opts.contrast / 100));
    const b = 128 * (1 - a);
    pipeline = pipeline.linear(a, b);
  }

  if (opts.filterPreset === 'grayscale') {
    pipeline = pipeline.grayscale();
  } else if (opts.filterPreset === 'warm') {
    pipeline = pipeline.tint({ r: 255, g: 242, b: 220 });
  } else if (opts.filterPreset === 'cool') {
    pipeline = pipeline.tint({ r: 224, g: 240, b: 255 });
  }

  // Blur / Sharpen
  if (opts.blur && opts.blur > 0) {
    pipeline = pipeline.blur(Math.min(12, Math.max(0.5, opts.blur / 8)));
  }
  const sharpVal = opts.sharpen ?? (opts.mode === 'upscale' ? 45 : 0);
  if (sharpVal > 0) {
    pipeline = pipeline.sharpen({ sigma: 0.8 + (sharpVal / 100) * 1.8 });
  }

  const fmt = opts.outputFormat || 'png';
  let outBuffer: Buffer;
  let mimeType = 'image/png';
  if (fmt === 'jpg') {
    mimeType = 'image/jpeg';
    outBuffer = await pipeline.jpeg({ quality: 94, mozjpeg: true }).toBuffer();
  } else if (fmt === 'webp') {
    mimeType = 'image/webp';
    outBuffer = await pipeline.webp({ quality: 94 }).toBuffer();
  } else {
    mimeType = 'image/png';
    outBuffer = await pipeline.png({ compressionLevel: 6 }).toBuffer();
  }

  const outMeta = await sharp(outBuffer).metadata();
  return {
    buffer: outBuffer,
    mimeType,
    origWidth,
    origHeight,
    outputWidth: outMeta.width || origWidth,
    outputHeight: outMeta.height || origHeight,
    bytes: outBuffer.length,
  };
}

export interface PdfPrintPageInput {
  title?: string;
  subtitle?: string;
  footerText?: string;
  accentColor?: string;
  bgColor?: string;
  textColor?: string;
  imageDataUrl?: string;
}

export interface PdfPrintRenderOptions {
  paperFormat: string;
  customWidthMm?: number;
  customHeightMm?: number;
  orientation: 'portrait' | 'landscape';
  colorSpace: 'CMYK' | 'RGB';
  dpi: number;
  bleedMm: number;
  marginMm: number;
  showCropMarks: boolean;
  showSafeArea: boolean;
  includeBackground: boolean;
  pages: PdfPrintPageInput[];
}

export async function renderGjPrintPdf(opts: PdfPrintRenderOptions): Promise<Buffer> {
  const mmToPt = (mm: number) => (mm * 72) / 25.4;
  const spec =
    opts.paperFormat === 'Custom'
      ? {
          w: Math.max(40, Math.min(1500, opts.customWidthMm || 210)),
          h: Math.max(40, Math.min(1500, opts.customHeightMm || 297)),
        }
      : PAPER_SIZE_MM[opts.paperFormat] || PAPER_SIZE_MM.A4;

  const trimWmm = opts.orientation === 'landscape' ? Math.max(spec.w, spec.h) : Math.min(spec.w, spec.h);
  const trimHmm = opts.orientation === 'landscape' ? Math.min(spec.w, spec.h) : Math.max(spec.w, spec.h);
  const bleedMm = Math.max(0, Math.min(15, Number(opts.bleedMm) || 0));
  const marginMm = Math.max(0, Math.min(40, Number(opts.marginMm) || 10));

  const totalWpt = mmToPt(trimWmm + bleedMm * 2);
  const totalHpt = mmToPt(trimHmm + bleedMm * 2);
  const bleedPt = mmToPt(bleedMm);
  const marginPt = mmToPt(marginMm);

  const doc = new PDFDocument({
    autoFirstPage: false,
    info: {
      Title: opts.pages[0]?.title || 'GJ STUDIO Print-Ready Document',
      Author: 'PT GENVAR WORLD — GJ STUDIO PRO',
      Creator: `GJ STUDIO Print Engine (${opts.colorSpace} · ${opts.dpi} DPI)`,
    },
  });

  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));

  const pages = opts.pages.length > 0 ? opts.pages : [{ title: 'GJ STUDIO PRINT PRO' }];

  for (let i = 0; i < pages.length; i++) {
    const pg = pages[i];
    doc.addPage({ size: [totalWpt, totalHpt], margin: 0 });

    // Background fill across bleed
    if (opts.includeBackground) {
      doc.rect(0, 0, totalWpt, totalHpt).fill(pg.bgColor || '#070A12');
    } else {
      doc.rect(0, 0, totalWpt, totalHpt).fill('#FFFFFF');
    }

    // Accent bar & editorial print layout
    const trimX = bleedPt;
    const trimY = bleedPt;
    const trimWpt = mmToPt(trimWmm);
    const trimHpt = mmToPt(trimHmm);
    const safeX = trimX + marginPt;
    const safeY = trimY + marginPt;
    const safeW = Math.max(40, trimWpt - marginPt * 2);
    const safeH = Math.max(40, trimHpt - marginPt * 2);

    // Embedded high-DPI raster artwork if provided
    if (pg.imageDataUrl && pg.imageDataUrl.startsWith('data:image/')) {
      const b64 = pg.imageDataUrl.split(',')[1];
      if (b64) {
        const rawImg = Buffer.from(b64, 'base64');
        let preparedPipe = sharp(rawImg);
        if (opts.colorSpace === 'CMYK') {
          // Slightly richer press tone curve for CMYK proofing output
          preparedPipe = preparedPipe.modulate({ saturation: 0.94, brightness: 0.98 });
        }
        const pngBuf = await preparedPipe.png({ compressionLevel: 4 }).toBuffer();
        doc.image(pngBuf, safeX, safeY, {
          fit: [safeW, safeH * 0.72],
          align: 'center',
          valign: 'center',
        });
      }
    } else {
      // Crisp vector frame when no uploaded raster artwork
      doc
        .lineWidth(2)
        .strokeColor(pg.accentColor || '#F59E0B')
        .roundedRect(safeX, safeY, safeW, safeH, 8)
        .stroke();
    }

    // Embedded PDF Fonts Typography Block
    const textCol = opts.includeBackground ? pg.textColor || '#FFFFFF' : '#0F172A';
    const accentCol = pg.accentColor || '#D97706';

    doc
      .fillColor(accentCol)
      .font('Helvetica-Bold')
      .fontSize(Math.max(9, Math.min(14, safeW * 0.025)))
      .text(
        `PT GENVAR WORLD · GJ STUDIO PRINT PRO (${opts.colorSpace} · ${opts.dpi} DPI)`,
        safeX + 14,
        safeY + safeH - 86,
        { width: safeW - 28, align: 'center' }
      );

    doc
      .fillColor(textCol)
      .font('Helvetica-Bold')
      .fontSize(Math.max(14, Math.min(28, safeW * 0.048)))
      .text(pg.title || 'GJ STUDIO PRINT DESIGN', safeX + 14, safeY + safeH - 66, {
        width: safeW - 28,
        align: 'center',
      });

    if (pg.subtitle) {
      doc
        .fillColor(textCol)
        .font('Helvetica')
        .fontSize(Math.max(9, Math.min(13, safeW * 0.024)))
        .text(pg.subtitle, safeX + 14, safeY + safeH - 36, {
          width: safeW - 28,
          align: 'center',
        });
    }

    // Safe Area Dashed Guide
    if (opts.showSafeArea) {
      doc
        .save()
        .lineWidth(0.5)
        .dash(3, { space: 3 })
        .strokeColor('#38BDF8')
        .rect(safeX, safeY, safeW, safeH)
        .stroke()
        .restore();
    }

    // Crop Marks at all 4 trim corners
    if (opts.showCropMarks && bleedPt > 0) {
      const m = Math.max(6, bleedPt * 0.75);
      doc.save().lineWidth(0.5).strokeColor('#94A3B8');
      // Top-left
      doc.moveTo(0, trimY).lineTo(m, trimY).stroke();
      doc.moveTo(trimX, 0).lineTo(trimX, m).stroke();
      // Top-right
      doc.moveTo(totalWpt - m, trimY).lineTo(totalWpt, trimY).stroke();
      doc.moveTo(trimX + trimWpt, 0).lineTo(trimX + trimWpt, m).stroke();
      // Bottom-left
      doc.moveTo(0, trimY + trimHpt).lineTo(m, trimY + trimHpt).stroke();
      doc.moveTo(trimX, totalHpt - m).lineTo(trimX, totalHpt).stroke();
      // Bottom-right
      doc.moveTo(totalWpt - m, trimY + trimHpt).lineTo(totalWpt, trimY + trimHpt).stroke();
      doc.moveTo(trimX + trimWpt, totalHpt - m).lineTo(trimX + trimWpt, totalHpt).stroke();
      doc.restore();
    }

    // Page slug footer
    doc
      .fillColor('#64748B')
      .font('Courier')
      .fontSize(7)
      .text(
        `Page ${i + 1}/${pages.length} | Trim: ${trimWmm}x${trimHmm}mm | Bleed: ${bleedMm}mm | ${opts.colorSpace} @ ${opts.dpi}DPI`,
        trimX + 4,
        totalHpt - 10,
        { width: trimWpt - 8, align: 'right' }
      );
  }

  return await new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

export interface VideoProcessOptions {
  mode: 'enhance' | 'watermark_clean';
  targetHeight?: 720 | 1080 | 1440 | 2160;
  fps?: 24 | 30 | 60;
  denoise?: boolean;
  sharpen?: boolean;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  delogoBox?: { xPct: number; yPct: number; wPct: number; hPct: number } | null;
}

export async function processGjVideoWithFfmpeg(
  inputPath: string,
  opts: VideoProcessOptions
): Promise<{ outputPath: string; sizeBytes: number; width: number; height: number }> {
  if (!fs.existsSync('/usr/bin/ffmpeg')) {
    throw new Error('FFMPEG_UNAVAILABLE: Mesin video FFmpeg tidak tersedia di server.');
  }

  const outPath = path.join(
    '/tmp',
    `gj-studio-out-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.mp4`
  );

  // Probe dimensions first using ffprobe if available
  let srcW = 1280;
  let srcH = 720;
  try {
    const { stdout } = await execFileAsync(
      '/usr/bin/ffprobe',
      [
        '-v',
        'error',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=width,height',
        '-of',
        'csv=s=x:p=0',
        inputPath,
      ],
      { timeout: 15000 }
    );
    const parts = stdout.trim().split('x').map(Number);
    if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) {
      srcW = parts[0];
      srcH = parts[1];
    }
  } catch {
    // Fallback to default dims if ffprobe probe skipped
  }

  const filters: string[] = [];

  if (opts.mode === 'watermark_clean' && opts.delogoBox) {
    const x = Math.max(1, Math.min(srcW - 4, Math.round((opts.delogoBox.xPct / 100) * srcW)));
    const y = Math.max(1, Math.min(srcH - 4, Math.round((opts.delogoBox.yPct / 100) * srcH)));
    const w = Math.max(4, Math.min(srcW - x - 1, Math.round((opts.delogoBox.wPct / 100) * srcW)));
    const h = Math.max(4, Math.min(srcH - y - 1, Math.round((opts.delogoBox.hPct / 100) * srcH)));
    filters.push(`delogo=x=${x}:y=${y}:w=${w}:h=${h}`);
  }

  if (opts.denoise) {
    filters.push('hqdn3d=2.0:1.5:4.0:3.0');
  }
  if (opts.sharpen) {
    filters.push('unsharp=5:5:0.8:5:5:0.0');
  }

  const b = Math.min(0.4, Math.max(-0.4, ((opts.brightness ?? 100) - 100) / 250));
  const c = Math.min(2.0, Math.max(0.5, (opts.contrast ?? 100) / 100));
  const s = Math.min(2.0, Math.max(0.0, (opts.saturation ?? 100) / 100));
  if (b !== 0 || c !== 1 || s !== 1) {
    filters.push(`eq=brightness=${b.toFixed(2)}:contrast=${c.toFixed(2)}:saturation=${s.toFixed(2)}`);
  }

  const targetH = opts.targetHeight || 1080;
  // Ensure even dimensions required by H.264 yuv420p
  filters.push(`scale=-2:${targetH}:flags=lanczos`);

  const args = [
    '-y',
    '-i',
    inputPath,
    '-vf',
    filters.join(','),
    '-r',
    String(opts.fps || 30),
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '21',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    outPath,
  ];

  await execFileAsync('/usr/bin/ffmpeg', args, { timeout: 90_000, maxBuffer: 10 * 1024 * 1024 });
  const stat = await fs.promises.stat(outPath);
  const outW = Math.round((srcW / srcH) * targetH);
  return { outputPath: outPath, sizeBytes: stat.size, width: outW, height: targetH };
}
