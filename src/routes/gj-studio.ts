import { Router, type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { and, desc, eq, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  gjStudioProjects,
  gjStudioRenderJobs,
  gjStudioTemplates,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
} from '../middleware/auth.ts';
import {
  ensureGjStudioBootstrap,
  generateAiDesignConcepts,
  getGjStudioCapabilities,
  type ImageProcessOptions,
  PAPER_SIZE_MM,
  type PdfPrintRenderOptions,
  processGjImage,
  processGjVideoWithFfmpeg,
  renderGjPrintPdf,
  type VideoProcessOptions,
} from '../lib/gj-studio-engine.ts';

export const gjStudioRouter = Router();

// Simple per-user sliding window rate limiter for heavy media/AI endpoints
const heavyRateBucket = new Map<number, number[]>();
function checkHeavyRateLimit(userId: number, maxPerMinute = 20): boolean {
  const now = Date.now();
  const prev = (heavyRateBucket.get(userId) || []).filter((ts) => now - ts < 60_000);
  if (prev.length >= maxPerMinute) {
    heavyRateBucket.set(userId, prev);
    return false;
  }
  prev.push(now);
  heavyRateBucket.set(userId, prev);
  return true;
}

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (allowed.includes(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Format gambar harus PNG, JPG/JPEG, atau WEBP.'));
    }
  },
});

const videoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, '/tmp'),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ['.mp4', '.webm', '.mov'].includes(ext) ? ext : '.mp4';
      cb(null, `gj-studio-in-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${safeExt}`);
    },
  }),
  limits: { fileSize: 60 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedMime = ['video/mp4', 'video/webm', 'video/quicktime'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (allowedMime.includes(file.mimetype.toLowerCase()) || ['.mp4', '.webm', '.mov'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Format video harus MP4, WEBM, atau MOV (maks 60 MB).'));
    }
  },
});

function withMulterHandler(
  middleware: (req: Request, res: Response, cb: (err?: unknown) => void) => void
) {
  return (req: Request, res: Response, next: NextFunction) => {
    middleware(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({
            error: 'Ukuran file melebihi batas server (maks 25 MB untuk gambar / 60 MB untuk video).',
          });
        }
        const msg = err instanceof Error ? err.message : 'Gagal memproses unggahan berkas.';
        return res.status(400).json({ error: msg });
      }
      next();
    });
  };
}

function makeCode(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;
}

function makeSlug(text: string): string {
  const base = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 44);
  return `${base || 'gj-tpl'}-${Date.now().toString(36)}`;
}

// 1. Capabilities check
gjStudioRouter.get('/capabilities', async (_req, res) => {
  try {
    await ensureGjStudioBootstrap();
    res.json({ capabilities: getGjStudioCapabilities() });
  } catch (err) {
    console.error('[GJ_STUDIO] capabilities error:', err);
    res.status(500).json({ error: 'Gagal memeriksa kapabilitas GJ Studio.' });
  }
});

// 2. Bootstrap (public templates + authenticated user projects/history)
gjStudioRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureGjStudioBootstrap();
    const userId = req.dbUser?.id || null;

    const templates = userId
      ? await db
          .select()
          .from(gjStudioTemplates)
          .where(or(eq(gjStudioTemplates.isPublic, true), eq(gjStudioTemplates.ownerUserId, userId)))
          .orderBy(desc(gjStudioTemplates.isSystemFree), desc(gjStudioTemplates.createdAt))
      : await db
          .select()
          .from(gjStudioTemplates)
          .where(eq(gjStudioTemplates.isPublic, true))
          .orderBy(desc(gjStudioTemplates.isSystemFree), desc(gjStudioTemplates.createdAt));

    let projects: Array<typeof gjStudioProjects.$inferSelect> = [];
    let renderJobs: Array<typeof gjStudioRenderJobs.$inferSelect> = [];

    if (userId) {
      [projects, renderJobs] = await Promise.all([
        db
          .select()
          .from(gjStudioProjects)
          .where(eq(gjStudioProjects.userId, userId))
          .orderBy(desc(gjStudioProjects.updatedAt))
          .limit(60),
        db
          .select()
          .from(gjStudioRenderJobs)
          .where(eq(gjStudioRenderJobs.userId, userId))
          .orderBy(desc(gjStudioRenderJobs.createdAt))
          .limit(60),
      ]);
    }

    res.json({
      capabilities: getGjStudioCapabilities(),
      templates,
      projects,
      renderJobs,
    });
  } catch (err) {
    console.error('[GJ_STUDIO] bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat data GJ STUDIO Pro.' });
  }
});

// 3. AI Smart Design Generator (Requires GEMINI_API_KEY, honest BELUM TERHUBUNG if absent)
gjStudioRouter.post('/ai-design', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    if (!checkHeavyRateLimit(req.dbUser.id, 15)) {
      return res.status(429).json({ error: 'Terlalu banyak permintaan AI dalam 1 menit. Tunggu sebentar.' });
    }
    const caps = getGjStudioCapabilities();
    if (!caps.aiConnected) {
      return res.status(503).json({
        aiConnected: false,
        status: 'BELUM TERHUBUNG',
        error:
          'Layanan AI Design Generator BELUM TERHUBUNG karena GEMINI_API_KEY belum tersedia di environment server. Anda tetap dapat membuat desain secara penuh menggunakan editor manual & template gratis.',
      });
    }

    const prompt = String(req.body?.prompt || '').trim();
    const targetMode = String(req.body?.targetMode || 'logo').trim();
    if (prompt.length < 3 || prompt.length > 600) {
      return res.status(400).json({ error: 'Masukkan deskripsi desain antara 3 hingga 600 karakter.' });
    }

    const generated = await generateAiDesignConcepts(prompt, targetMode);
    const [job] = await db
      .insert(gjStudioRenderJobs)
      .values({
        userId: req.dbUser.id,
        jobCode: makeCode('GJ-AI'),
        jobType: 'ai_concept',
        inputSpec: `${targetMode}: ${prompt.slice(0, 80)}`,
        outputFormat: 'JSON',
        status: 'completed',
        notes: 'Generated 3 AI design concepts via Gemini AI',
      })
      .returning();

    res.json({ aiConnected: true, status: 'TERHUBUNG', result: generated, job });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal menghasilkan konsep desain AI.';
    if (msg.startsWith('AI_UNCONNECTED:')) {
      return res.status(503).json({
        aiConnected: false,
        status: 'BELUM TERHUBUNG',
        error: msg.replace('AI_UNCONNECTED:', '').trim(),
      });
    }
    console.error('[GJ_STUDIO] ai-design error:', err);
    res.status(500).json({ error: msg });
  }
});

// 4. Image Processing: Ultra HD Upscaler 4K–8K, AI Watermark Cleaner, AI Photo Editor
gjStudioRouter.post(
  '/process-image',
  requireAuth,
  withMulterHandler(imageUpload.single('image')),
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
      if (!checkHeavyRateLimit(req.dbUser.id, 24)) {
        return res.status(429).json({ error: 'Batas antrean pemrosesan gambar tercapai. Coba lagi sebentar.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'File gambar wajib diunggah (PNG, JPG, WEBP maks 25 MB).' });
      }

      let rawOpts: Record<string, unknown> = {};
      if (typeof req.body?.optionsJson === 'string') {
        try {
          rawOpts = JSON.parse(req.body.optionsJson) as Record<string, unknown>;
        } catch {
          return res.status(400).json({ error: 'Parameter opsi pemrosesan gambar tidak valid.' });
        }
      } else if (req.body && typeof req.body === 'object') {
        rawOpts = req.body as Record<string, unknown>;
      }

      const mode = String(rawOpts.mode || 'upscale') as ImageProcessOptions['mode'];
      if (!['upscale', 'watermark_clean', 'photo_edit'].includes(mode)) {
        return res.status(400).json({ error: 'Mode pemrosesan gambar tidak dikenali.' });
      }

      if (mode === 'watermark_clean') {
        const attested =
          rawOpts.rightsAttested === true ||
          rawOpts.rightsAttested === 'true' ||
          req.body?.rightsAttested === 'true';
        if (!attested) {
          return res.status(400).json({
            error:
              'Konfirmasi kepemilikan hak cipta / izin pengeditan wajib dicentang sebelum membersihkan watermark.',
          });
        }
        const regions = Array.isArray(rawOpts.regions) ? rawOpts.regions : [];
        if (regions.length === 0) {
          return res.status(400).json({
            error: 'Pilih minimal satu area watermark pada pratinjau sebelum menjalankan pembersihan.',
          });
        }
      }

      const outFmt = String(rawOpts.outputFormat || 'png').toLowerCase();
      const opts: ImageProcessOptions = {
        mode,
        outputFormat: outFmt === 'jpg' || outFmt === 'webp' ? outFmt : 'png',
        resolutionKey: rawOpts.resolutionKey ? String(rawOpts.resolutionKey) : '4k',
        sharpen: Number(rawOpts.sharpen ?? (mode === 'upscale' ? 45 : 0)),
        denoise: Number(rawOpts.denoise ?? 0),
        brightness: Number(rawOpts.brightness ?? 100),
        contrast: Number(rawOpts.contrast ?? 100),
        saturation: Number(rawOpts.saturation ?? 100),
        blur: Number(rawOpts.blur ?? 0),
        rotateDeg: Number(rawOpts.rotateDeg ?? 0),
        clarityRestore: Boolean(rawOpts.clarityRestore),
        filterPreset: (['none', 'grayscale', 'warm', 'cool', 'vivid'].includes(String(rawOpts.filterPreset))
          ? String(rawOpts.filterPreset)
          : 'none') as ImageProcessOptions['filterPreset'],
        removeBackground: Boolean(rawOpts.removeBackground),
        bgTolerance: Number(rawOpts.bgTolerance ?? 42),
        bgReplaceHex: rawOpts.bgReplaceHex ? String(rawOpts.bgReplaceHex) : 'transparent',
        regions: Array.isArray(rawOpts.regions)
          ? rawOpts.regions.slice(0, 8).map((r: Record<string, unknown>) => ({
              xPct: Math.max(0, Math.min(98, Number(r.xPct) || 0)),
              yPct: Math.max(0, Math.min(98, Number(r.yPct) || 0)),
              wPct: Math.max(2, Math.min(100, Number(r.wPct) || 15)),
              hPct: Math.max(2, Math.min(100, Number(r.hPct) || 10)),
            }))
          : undefined,
        cleanStrength: Number(rawOpts.cleanStrength ?? 92),
        cropBox:
          rawOpts.cropBox && typeof rawOpts.cropBox === 'object'
            ? {
                leftPct: Math.max(0, Math.min(90, Number((rawOpts.cropBox as Record<string, unknown>).leftPct) || 0)),
                topPct: Math.max(0, Math.min(90, Number((rawOpts.cropBox as Record<string, unknown>).topPct) || 0)),
                widthPct: Math.max(10, Math.min(100, Number((rawOpts.cropBox as Record<string, unknown>).widthPct) || 100)),
                heightPct: Math.max(10, Math.min(100, Number((rawOpts.cropBox as Record<string, unknown>).heightPct) || 100)),
              }
            : null,
      };

      const result = await processGjImage(req.file.buffer, opts);
      const b64 = result.buffer.toString('base64');
      const dataUrl = `data:${result.mimeType};base64,${b64}`;

      const [job] = await db
        .insert(gjStudioRenderJobs)
        .values({
          userId: req.dbUser.id,
          jobCode: makeCode('GJ-IMG'),
          jobType: mode,
          inputSpec: `${req.file.originalname.slice(0, 48)} (${result.origWidth}x${result.origHeight})`,
          outputFormat: (opts.outputFormat || 'png').toUpperCase(),
          outputWidth: result.outputWidth,
          outputHeight: result.outputHeight,
          fileSizeBytes: result.bytes,
          status: 'completed',
          notes:
            mode === 'upscale'
              ? `Lanczos3 Upscale preset ${opts.resolutionKey}`
              : mode === 'watermark_clean'
              ? `Authorized clean (${opts.regions?.length || 1} region)`
              : `Photo editor export`,
        })
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        `GJ_STUDIO_${mode.toUpperCase()}`,
        'GJ STUDIO PRO',
        `${result.origWidth}x${result.origHeight} -> ${result.outputWidth}x${result.outputHeight}`
      );

      res.json({
        ok: true,
        mimeType: result.mimeType,
        origWidth: result.origWidth,
        origHeight: result.origHeight,
        outputWidth: result.outputWidth,
        outputHeight: result.outputHeight,
        bytes: result.bytes,
        dataUrl,
        job,
      });
    } catch (err) {
      console.error('[GJ_STUDIO] process-image error:', err);
      const msg = err instanceof Error ? err.message : 'Gagal memproses gambar.';
      res.status(500).json({ error: msg });
    }
  }
);

// 5. Video Processing via real FFmpeg (AI Video Enhancer & Video Watermark Cleaner)
gjStudioRouter.post(
  '/process-video',
  requireAuth,
  withMulterHandler(videoUpload.single('video')),
  async (req: AuthRequest, res) => {
    const inputPath = req.file?.path ? path.resolve(req.file.path) : '';
    let outputPath = '';

    const cleanupFiles = async () => {
      for (const p of [inputPath, outputPath]) {
        if (p && p.startsWith('/tmp' + path.sep) && fs.existsSync(p)) {
          await fs.promises.unlink(p).catch(() => {});
        }
      }
    };

    try {
      if (!req.dbUser) {
        await cleanupFiles();
        return res.status(401).json({ error: 'Unauthorized' });
      }
      if (!checkHeavyRateLimit(req.dbUser.id, 6)) {
        await cleanupFiles();
        return res.status(429).json({ error: 'Antrean render video penuh. Tunggu beberapa saat sebelum render ulang.' });
      }
      if (!req.file || !inputPath || !inputPath.startsWith('/tmp' + path.sep)) {
        await cleanupFiles();
        return res.status(400).json({ error: 'File video wajib diunggah (MP4, WEBM, MOV maks 60 MB).' });
      }

      let rawOpts: Record<string, unknown> = {};
      if (typeof req.body?.optionsJson === 'string') {
        try {
          rawOpts = JSON.parse(req.body.optionsJson) as Record<string, unknown>;
        } catch {
          await cleanupFiles();
          return res.status(400).json({ error: 'Parameter opsi pemrosesan video tidak valid.' });
        }
      }

      const mode = rawOpts.mode === 'watermark_clean' ? 'watermark_clean' : 'enhance';
      if (mode === 'watermark_clean') {
        const attested = rawOpts.rightsAttested === true || rawOpts.rightsAttested === 'true';
        if (!attested) {
          await cleanupFiles();
          return res.status(400).json({
            error:
              'Konfirmasi kepemilikan hak cipta / izin pengeditan wajib dicentang sebelum membersihkan watermark video.',
          });
        }
      }

      const allowedHeights = [720, 1080, 1440, 2160] as const;
      const reqH = Number(rawOpts.targetHeight || 1080);
      const targetHeight = (allowedHeights.includes(reqH as 720 | 1080 | 1440 | 2160)
        ? reqH
        : 1080) as 720 | 1080 | 1440 | 2160;

      const allowedFps = [24, 30, 60] as const;
      const reqFps = Number(rawOpts.fps || 30);
      const fps = (allowedFps.includes(reqFps as 24 | 30 | 60) ? reqFps : 30) as 24 | 30 | 60;

      const opts: VideoProcessOptions = {
        mode,
        targetHeight,
        fps,
        denoise: rawOpts.denoise !== false,
        sharpen: rawOpts.sharpen !== false,
        brightness: Number(rawOpts.brightness ?? 100),
        contrast: Number(rawOpts.contrast ?? 104),
        saturation: Number(rawOpts.saturation ?? 106),
        delogoBox:
          mode === 'watermark_clean' && rawOpts.delogoBox && typeof rawOpts.delogoBox === 'object'
            ? {
                xPct: Math.max(0, Math.min(95, Number((rawOpts.delogoBox as Record<string, unknown>).xPct) || 5)),
                yPct: Math.max(0, Math.min(95, Number((rawOpts.delogoBox as Record<string, unknown>).yPct) || 5)),
                wPct: Math.max(3, Math.min(90, Number((rawOpts.delogoBox as Record<string, unknown>).wPct) || 20)),
                hPct: Math.max(3, Math.min(90, Number((rawOpts.delogoBox as Record<string, unknown>).hPct) || 12)),
              }
            : null,
      };

      const out = await processGjVideoWithFfmpeg(inputPath, opts);
      outputPath = out.outputPath;

      await db.insert(gjStudioRenderJobs).values({
        userId: req.dbUser.id,
        jobCode: makeCode('GJ-VID'),
        jobType: mode === 'watermark_clean' ? 'video_watermark_clean' : 'video_enhance',
        inputSpec: `${req.file.originalname.slice(0, 48)} -> ${targetHeight}p ${fps}fps`,
        outputFormat: 'MP4',
        outputWidth: out.width,
        outputHeight: out.height,
        fileSizeBytes: out.sizeBytes,
        status: 'completed',
        notes: `FFmpeg H.264 (${opts.denoise ? 'hqdn3d ' : ''}${opts.sharpen ? 'unsharp' : ''})`,
      });

      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Disposition', `attachment; filename="gj-studio-${mode}-${targetHeight}p.mp4"`);
      res.setHeader('X-Output-Width', String(out.width));
      res.setHeader('X-Output-Height', String(out.height));
      res.setHeader('X-Output-Bytes', String(out.sizeBytes));

      const stream = fs.createReadStream(outputPath);
      stream.on('close', () => {
        void cleanupFiles();
      });
      stream.on('error', () => {
        void cleanupFiles();
      });
      stream.pipe(res);
    } catch (err) {
      await cleanupFiles();
      console.error('[GJ_STUDIO] process-video error:', err);
      const msg = err instanceof Error ? err.message : 'Gagal memproses video di server.';
      res.status(500).json({ error: msg });
    }
  }
);

// 6. PDF Professional Print Render (300 DPI, CMYK/RGB, A0-A6/Letter/Legal/Custom, Bleed, Crop Marks, Multi-Page)
gjStudioRouter.post('/render-pdf', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    if (!checkHeavyRateLimit(req.dbUser.id, 30)) {
      return res.status(429).json({ error: 'Terlalu banyak permintaan render PDF dalam 1 menit.' });
    }

    const body = req.body || {};
    const paperFormat = String(body.paperFormat || 'A4');
    if (paperFormat !== 'Custom' && !PAPER_SIZE_MM[paperFormat]) {
      return res.status(400).json({ error: 'Format kertas tidak didukung.' });
    }

    const pagesInput = Array.isArray(body.pages) ? body.pages.slice(0, 20) : [];
    const opts: PdfPrintRenderOptions = {
      paperFormat,
      customWidthMm: Number(body.customWidthMm || 210),
      customHeightMm: Number(body.customHeightMm || 297),
      orientation: body.orientation === 'landscape' ? 'landscape' : 'portrait',
      colorSpace: body.colorSpace === 'CMYK' ? 'CMYK' : 'RGB',
      dpi: Math.min(600, Math.max(72, Number(body.dpi) || 300)),
      bleedMm: Math.min(15, Math.max(0, Number(body.bleedMm ?? 3))),
      marginMm: Math.min(40, Math.max(0, Number(body.marginMm ?? 10))),
      showCropMarks: body.showCropMarks !== false,
      showSafeArea: Boolean(body.showSafeArea),
      includeBackground: body.includeBackground !== false,
      pages: pagesInput.map((p: Record<string, unknown>) => ({
        title: String(p.title || 'GJ STUDIO PRINT PRO').slice(0, 140),
        subtitle: p.subtitle ? String(p.subtitle).slice(0, 220) : '',
        footerText: p.footerText ? String(p.footerText).slice(0, 140) : '',
        accentColor: /^#[0-9a-fA-F]{6}$/.test(String(p.accentColor || '')) ? String(p.accentColor) : '#F59E0B',
        bgColor: /^#[0-9a-fA-F]{6}$/.test(String(p.bgColor || '')) ? String(p.bgColor) : '#070A12',
        textColor: /^#[0-9a-fA-F]{6}$/.test(String(p.textColor || '')) ? String(p.textColor) : '#FFFFFF',
        imageDataUrl:
          typeof p.imageDataUrl === 'string' &&
          p.imageDataUrl.startsWith('data:image/') &&
          p.imageDataUrl.length <= 6_000_000
            ? p.imageDataUrl
            : undefined,
      })),
    };

    const pdfBuffer = await renderGjPrintPdf(opts);
    const projectId = Number(body.projectId) || null;

    await db.insert(gjStudioRenderJobs).values({
      userId: req.dbUser.id,
      projectId,
      jobCode: makeCode('GJ-PDF'),
      jobType: 'pdf_render',
      inputSpec: `${opts.paperFormat} ${opts.orientation} · ${opts.colorSpace} · ${opts.dpi} DPI (${opts.pages.length || 1} hal)`,
      outputFormat: 'PDF',
      fileSizeBytes: pdfBuffer.length,
      status: 'completed',
      notes: `Bleed ${opts.bleedMm}mm, Margin ${opts.marginMm}mm, CropMarks=${opts.showCropMarks}`,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="gj-studio-print-${opts.paperFormat.toLowerCase()}-${opts.colorSpace.toLowerCase()}.pdf"`
    );
    res.setHeader('X-Color-Space', opts.colorSpace);
    res.setHeader('X-Dpi', String(opts.dpi));
    res.send(pdfBuffer);
  } catch (err) {
    console.error('[GJ_STUDIO] render-pdf error:', err);
    res.status(500).json({ error: 'Gagal merender dokumen PDF siap cetak.' });
  }
});

// 7. Projects CRUD + Autosave + Duplicate
gjStudioRouter.post('/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const title = String(body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Judul proyek wajib diisi.' });

    const [project] = await db
      .insert(gjStudioProjects)
      .values({
        userId: req.dbUser.id,
        projectCode: makeCode('GJP'),
        title: title.slice(0, 120),
        studioMode: String(body.studioMode || 'logo'),
        category: String(body.category || 'Logo Perusahaan'),
        subFormat: String(body.subFormat || ''),
        widthPx: Math.max(64, Math.min(7680, Number(body.widthPx) || 1200)),
        heightPx: Math.max(64, Math.min(7680, Number(body.heightPx) || 800)),
        paperFormat: String(body.paperFormat || 'A4'),
        colorSpace: body.colorSpace === 'CMYK' ? 'CMYK' : 'RGB',
        dpi: Math.min(600, Math.max(72, Number(body.dpi) || 300)),
        designJson:
          body.designJson && typeof body.designJson === 'object'
            ? (body.designJson as Record<string, unknown>)
            : {},
        previewDataUrl:
          typeof body.previewDataUrl === 'string' && body.previewDataUrl.length < 400_000
            ? body.previewDataUrl
            : '',
        isDraft: body.isDraft !== false,
      })
      .returning();

    res.status(201).json({ project });
  } catch (err) {
    console.error('[GJ_STUDIO] create project error:', err);
    res.status(500).json({ error: 'Gagal menyimpan proyek baru.' });
  }
});

gjStudioRouter.patch('/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID proyek tidak valid.' });

    const existing = await db
      .select()
      .from(gjStudioProjects)
      .where(and(eq(gjStudioProjects.id, id), eq(gjStudioProjects.userId, req.dbUser.id)))
      .limit(1);
    if (!existing.length) {
      return res.status(404).json({ error: 'Proyek tidak ditemukan atau bukan milik akun ini.' });
    }

    const prev = existing[0];
    const body = req.body || {};
    const [project] = await db
      .update(gjStudioProjects)
      .set({
        title: body.title ? String(body.title).trim().slice(0, 120) : prev.title,
        studioMode: body.studioMode ? String(body.studioMode) : prev.studioMode,
        category: body.category ? String(body.category) : prev.category,
        subFormat: typeof body.subFormat === 'string' ? body.subFormat : prev.subFormat,
        widthPx: body.widthPx ? Math.max(64, Math.min(7680, Number(body.widthPx))) : prev.widthPx,
        heightPx: body.heightPx ? Math.max(64, Math.min(7680, Number(body.heightPx))) : prev.heightPx,
        paperFormat: body.paperFormat ? String(body.paperFormat) : prev.paperFormat,
        colorSpace: body.colorSpace === 'CMYK' ? 'CMYK' : body.colorSpace === 'RGB' ? 'RGB' : prev.colorSpace,
        dpi: body.dpi ? Math.min(600, Math.max(72, Number(body.dpi))) : prev.dpi,
        designJson:
          body.designJson && typeof body.designJson === 'object'
            ? (body.designJson as Record<string, unknown>)
            : prev.designJson,
        previewDataUrl:
          typeof body.previewDataUrl === 'string' && body.previewDataUrl.length < 400_000
            ? body.previewDataUrl
            : prev.previewDataUrl,
        isDraft: typeof body.isDraft === 'boolean' ? body.isDraft : prev.isDraft,
        versionNumber: prev.versionNumber + 1,
        autosavedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(gjStudioProjects.id, id), eq(gjStudioProjects.userId, req.dbUser.id)))
      .returning();

    res.json({ project });
  } catch (err) {
    console.error('[GJ_STUDIO] update project error:', err);
    res.status(500).json({ error: 'Gagal memperbarui / autosave proyek.' });
  }
});

gjStudioRouter.post('/projects/:id/duplicate', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(gjStudioProjects)
      .where(and(eq(gjStudioProjects.id, id), eq(gjStudioProjects.userId, req.dbUser.id)))
      .limit(1);
    if (!existing.length) {
      return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    }
    const src = existing[0];
    const [project] = await db
      .insert(gjStudioProjects)
      .values({
        userId: req.dbUser.id,
        projectCode: makeCode('GJP'),
        title: `${src.title} (Salinan)`.slice(0, 120),
        studioMode: src.studioMode,
        category: src.category,
        subFormat: src.subFormat,
        widthPx: src.widthPx,
        heightPx: src.heightPx,
        paperFormat: src.paperFormat,
        colorSpace: src.colorSpace,
        dpi: src.dpi,
        designJson: src.designJson,
        previewDataUrl: src.previewDataUrl,
        isDraft: true,
        versionNumber: 1,
      })
      .returning();

    res.status(201).json({ project });
  } catch (err) {
    console.error('[GJ_STUDIO] duplicate project error:', err);
    res.status(500).json({ error: 'Gagal menduplikasi proyek.' });
  }
});

gjStudioRouter.delete('/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const deleted = await db
      .delete(gjStudioProjects)
      .where(and(eq(gjStudioProjects.id, id), eq(gjStudioProjects.userId, req.dbUser.id)))
      .returning();
    if (!deleted.length) {
      return res.status(404).json({ error: 'Proyek tidak ditemukan atau bukan milik akun ini.' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('[GJ_STUDIO] delete project error:', err);
    res.status(500).json({ error: 'Gagal menghapus proyek.' });
  }
});

// 8. Templates CRUD (+ Tambah / Upload / Buat / Simpan / Bagikan Template)
gjStudioRouter.post('/templates', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const title = String(body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Judul template wajib diisi.' });

    const [template] = await db
      .insert(gjStudioTemplates)
      .values({
        slug: makeSlug(title),
        title: title.slice(0, 120),
        category: String(body.category || 'Modern'),
        studioMode: String(body.studioMode || 'logo'),
        subFormat: String(body.subFormat || 'Custom'),
        widthPx: Math.max(64, Math.min(7680, Number(body.widthPx) || 1200)),
        heightPx: Math.max(64, Math.min(7680, Number(body.heightPx) || 800)),
        paperFormat: String(body.paperFormat || 'A4'),
        designJson:
          body.designJson && typeof body.designJson === 'object'
            ? (body.designJson as Record<string, unknown>)
            : {},
        thumbnailSvg:
          typeof body.thumbnailSvg === 'string' && body.thumbnailSvg.length < 150_000
            ? body.thumbnailSvg
            : '',
        isSystemFree: false,
        ownerUserId: req.dbUser.id,
        isPublic: Boolean(body.isPublic),
      })
      .returning();

    res.status(201).json({ template });
  } catch (err) {
    console.error('[GJ_STUDIO] create template error:', err);
    res.status(500).json({ error: 'Gagal menyimpan template baru.' });
  }
});

gjStudioRouter.delete('/templates/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const deleted = await db
      .delete(gjStudioTemplates)
      .where(and(eq(gjStudioTemplates.id, id), eq(gjStudioTemplates.ownerUserId, req.dbUser.id)))
      .returning();
    if (!deleted.length) {
      return res.status(404).json({ error: 'Template tidak ditemukan atau merupakan template bawaan sistem.' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('[GJ_STUDIO] delete template error:', err);
    res.status(500).json({ error: 'Gagal menghapus template.' });
  }
});

// 9. Log Client Export (SVG / PNG / JPG / WEBP) into Render History & My Downloads
gjStudioRouter.post('/log-export', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const [job] = await db
      .insert(gjStudioRenderJobs)
      .values({
        userId: req.dbUser.id,
        projectId: Number(body.projectId) || null,
        jobCode: makeCode('GJ-EXP'),
        jobType: String(body.jobType || 'design_export'),
        inputSpec: String(body.inputSpec || 'Studio Artwork').slice(0, 120),
        outputFormat: String(body.outputFormat || 'PNG').toUpperCase().slice(0, 12),
        outputWidth: Math.max(0, Number(body.outputWidth) || 0),
        outputHeight: Math.max(0, Number(body.outputHeight) || 0),
        fileSizeBytes: Math.max(0, Number(body.fileSizeBytes) || 0),
        status: 'completed',
        notes: String(body.notes || 'Export Center Download').slice(0, 160),
      })
      .returning();

    res.status(201).json({ job });
  } catch (err) {
    console.error('[GJ_STUDIO] log-export error:', err);
    res.status(500).json({ error: 'Gagal mencatat riwayat ekspor.' });
  }
});
