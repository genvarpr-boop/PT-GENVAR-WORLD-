import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  masterStudioConfigs,
  masterStudioMedia,
  masterStudioSlideshows,
  megaModuleConfigs,
  siteConfigs,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  DEFAULT_STUDIO_BACKGROUND,
  DEFAULT_STUDIO_BUTTON_ICON,
  DEFAULT_STUDIO_EFFECTS_3D,
  DEFAULT_STUDIO_LOGO,
  DEFAULT_STUDIO_PAGE_SECTIONS,
  DEFAULT_STUDIO_THEME,
  DEFAULT_STUDIO_TYPOGRAPHY,
  DEFAULT_STUDIO_WELCOME,
  ensureMasterStudioAndEngineeringBootstrap,
  getPublishedMasterStudioConfig,
  validateStudioMediaUrl,
} from '../lib/master-studio-engine.ts';

export const masterStudioRouter = Router();

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function syncMasterConfigToLegacySiteConfig(
  studioRow: typeof masterStudioConfigs.$inferSelect,
  actorEmail: string
) {
  try {
    const logo = (studioRow.logoConfigJson || {}) as Record<string, unknown>;
    const theme = (studioRow.colorThemeJson || {}) as Record<string, unknown>;
    const bg = (studioRow.backgroundConfigJson || {}) as Record<string, unknown>;
    const welcome = (studioRow.welcomeConfigJson || {}) as Record<string, unknown>;
    const btn = (studioRow.buttonIconJson || {}) as Record<string, unknown>;

    const activeLegacy = await db
      .select()
      .from(siteConfigs)
      .where(eq(siteConfigs.isActive, true))
      .orderBy(desc(siteConfigs.versionNumber))
      .limit(1);

    if (activeLegacy.length) {
      const cur = activeLegacy[0];
      await db
        .update(siteConfigs)
        .set({
          customSiteLogoUrl: typeof logo.mainLogoUrl === 'string' ? logo.mainLogoUrl : cur.customSiteLogoUrl,
          customFaviconUrl: typeof logo.faviconUrl === 'string' ? logo.faviconUrl : cur.customFaviconUrl,
          logoSizePx: typeof logo.sizePx === 'number' ? Math.min(72, Math.max(24, logo.sizePx)) : cur.logoSizePx,
          logoPosition: logo.position === 'center' ? 'center' : 'left',
          primaryColor: typeof theme.primaryColor === 'string' ? theme.primaryColor : cur.primaryColor,
          accentColor: typeof theme.secondaryColor === 'string' ? theme.secondaryColor : cur.accentColor,
          heroImageUrl:
            typeof bg.globalImageUrl === 'string' && bg.globalImageUrl
              ? bg.globalImageUrl
              : cur.heroImageUrl,
          heroVideoBgUrl:
            typeof bg.globalVideoUrl === 'string' ? bg.globalVideoUrl : cur.heroVideoBgUrl,
          heroTitle:
            typeof welcome.heading === 'string' && welcome.heading
              ? cur.heroTitle
              : cur.heroTitle,
          uiSfxEnabled:
            typeof btn.clickSoundEnabled === 'boolean' ? btn.clickSoundEnabled : cur.uiSfxEnabled,
          updatedByEmail: actorEmail,
        })
        .where(eq(siteConfigs.id, cur.id));
    }
  } catch (err) {
    console.warn('[MASTER_STUDIO] Legacy site_configs sync warning:', err);
  }
}

// 1. PUBLIC ENDPOINT (Used by SiteConfigContext globally)
masterStudioRouter.get('/public', async (_req, res) => {
  try {
    const published = await getPublishedMasterStudioConfig();
    const slideshows = await db
      .select()
      .from(masterStudioSlideshows)
      .where(eq(masterStudioSlideshows.isActive, true))
      .orderBy(desc(masterStudioSlideshows.updatedAt));
    res.json({ config: published, slideshows });
  } catch (error) {
    console.error('Master studio public load error:', error);
    res.status(500).json({ error: 'Gagal memuat desain publik Master Studio.' });
  }
});

// 2. ADMIN STUDIO BOOTSTRAP (Strict Admin/Owner RBAC)
masterStudioRouter.get(
  '/studio-bootstrap',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      await ensureMasterStudioAndEngineeringBootstrap();
      const [configs, media, slideshows, modules] = await Promise.all([
        db
          .select()
          .from(masterStudioConfigs)
          .orderBy(desc(masterStudioConfigs.versionNumber))
          .limit(25),
        db
          .select()
          .from(masterStudioMedia)
          .orderBy(desc(masterStudioMedia.createdAt)),
        db
          .select()
          .from(masterStudioSlideshows)
          .orderBy(desc(masterStudioSlideshows.updatedAt)),
        db.select().from(megaModuleConfigs).orderBy(megaModuleConfigs.sortOrder),
      ]);

      const published = configs.find((c) => c.isPublished) || configs[0];
      const latestDraft = configs.find((c) => c.isDraft) || published;
      const totalMediaBytes = media.reduce((acc, m) => acc + (m.sizeBytes || 0), 0);

      res.json({
        published,
        draft: latestDraft,
        history: configs,
        media,
        totalMediaBytes,
        slideshows,
        modules,
      });
    } catch (error) {
      console.error('Master studio bootstrap error:', error);
      res.status(500).json({ error: 'Gagal memuat GENVAR MASTER DESIGN STUDIO.' });
    }
  }
);

// 3. SAVE DRAFT CONFIG
masterStudioRouter.post(
  '/draft',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureMasterStudioAndEngineeringBootstrap();
      const body = req.body || {};
      const existingDraft = await db
        .select()
        .from(masterStudioConfigs)
        .where(eq(masterStudioConfigs.isDraft, true))
        .orderBy(desc(masterStudioConfigs.id))
        .limit(1);

      const latest = await db
        .select()
        .from(masterStudioConfigs)
        .orderBy(desc(masterStudioConfigs.versionNumber))
        .limit(1);
      const nextVersion = (latest[0]?.versionNumber || 1) + (existingDraft.length ? 0 : 1);

      const payload = {
        studioName: String(body.studioName || 'GENVAR WORLD MASTER DESIGN STUDIO').slice(0, 120),
        logoConfigJson: (body.logoConfigJson as Record<string, unknown>) || DEFAULT_STUDIO_LOGO,
        backgroundConfigJson: (body.backgroundConfigJson as Record<string, unknown>) || DEFAULT_STUDIO_BACKGROUND,
        colorThemeJson: (body.colorThemeJson as Record<string, unknown>) || DEFAULT_STUDIO_THEME,
        welcomeConfigJson: (body.welcomeConfigJson as Record<string, unknown>) || DEFAULT_STUDIO_WELCOME,
        pageSectionsJson: (body.pageSectionsJson as Record<string, unknown>) || DEFAULT_STUDIO_PAGE_SECTIONS,
        typographyJson: (body.typographyJson as Record<string, unknown>) || DEFAULT_STUDIO_TYPOGRAPHY,
        buttonIconJson: (body.buttonIconJson as Record<string, unknown>) || DEFAULT_STUDIO_BUTTON_ICON,
        effects3dJson: (body.effects3dJson as Record<string, unknown>) || DEFAULT_STUDIO_EFFECTS_3D,
        videoEditorJson: (body.videoEditorJson as Record<string, unknown>) || {},
        studioSettingsJson: (body.studioSettingsJson as Record<string, unknown>) || {
          manualEditMode: true,
          autoSyncNewModules: true,
          requirePublishConfirm: true,
          maxUploadMb: 10,
        },
        notes: String(body.notes || 'Draft tersimpan dari Master Design Studio').slice(0, 400),
        authorUserId: req.dbUser?.id || null,
        authorEmail: req.user?.email || '',
        updatedAt: new Date(),
      };

      let saved;
      if (existingDraft.length) {
        const updated = await db
          .update(masterStudioConfigs)
          .set(payload)
          .where(eq(masterStudioConfigs.id, existingDraft[0].id))
          .returning();
        saved = updated[0];
      } else {
        const inserted = await db
          .insert(masterStudioConfigs)
          .values({
            ...payload,
            versionNumber: nextVersion,
            isDraft: true,
            isPublished: false,
          })
          .returning();
        saved = inserted[0];
      }

      res.json({ draft: saved });
    } catch (error) {
      console.error('Save draft error:', error);
      res.status(500).json({ error: 'Gagal menyimpan draft desain studio.' });
    }
  }
);

// 4. PUBLISH DESIGN GLOBALLY
masterStudioRouter.post(
  '/publish',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureMasterStudioAndEngineeringBootstrap();
      const body = req.body || {};
      const latest = await db
        .select()
        .from(masterStudioConfigs)
        .orderBy(desc(masterStudioConfigs.versionNumber))
        .limit(1);
      const nextVersion = (latest[0]?.versionNumber || 1) + 1;

      await db.update(masterStudioConfigs).set({ isPublished: false });

      const inserted = await db
        .insert(masterStudioConfigs)
        .values({
          versionNumber: nextVersion,
          isDraft: false,
          isPublished: true,
          studioName: String(body.studioName || 'GENVAR WORLD MASTER DESIGN STUDIO').slice(0, 120),
          logoConfigJson: (body.logoConfigJson as Record<string, unknown>) || DEFAULT_STUDIO_LOGO,
          backgroundConfigJson: (body.backgroundConfigJson as Record<string, unknown>) || DEFAULT_STUDIO_BACKGROUND,
          colorThemeJson: (body.colorThemeJson as Record<string, unknown>) || DEFAULT_STUDIO_THEME,
          welcomeConfigJson: (body.welcomeConfigJson as Record<string, unknown>) || DEFAULT_STUDIO_WELCOME,
          pageSectionsJson: (body.pageSectionsJson as Record<string, unknown>) || DEFAULT_STUDIO_PAGE_SECTIONS,
          typographyJson: (body.typographyJson as Record<string, unknown>) || DEFAULT_STUDIO_TYPOGRAPHY,
          buttonIconJson: (body.buttonIconJson as Record<string, unknown>) || DEFAULT_STUDIO_BUTTON_ICON,
          effects3dJson: (body.effects3dJson as Record<string, unknown>) || DEFAULT_STUDIO_EFFECTS_3D,
          videoEditorJson: (body.videoEditorJson as Record<string, unknown>) || {},
          studioSettingsJson: (body.studioSettingsJson as Record<string, unknown>) || {
            manualEditMode: true,
            autoSyncNewModules: true,
            requirePublishConfirm: true,
            maxUploadMb: 10,
          },
          notes: String(body.notes || `Published Master Studio v${nextVersion}`).slice(0, 400),
          authorUserId: req.dbUser?.id || null,
          authorEmail: req.user?.email || '',
        })
        .returning();

      await syncMasterConfigToLegacySiteConfig(inserted[0], req.user?.email || '');

      await logActivity(
        req.user!.uid,
        req.user?.email || '',
        'PUBLISH_MASTER_STUDIO',
        'Master Design Studio',
        `Published global website appearance v${nextVersion}`
      );

      res.status(201).json({ config: inserted[0], versionNumber: nextVersion });
    } catch (error) {
      console.error('Publish studio error:', error);
      res.status(500).json({ error: 'Gagal mempublikasikan desain ke website.' });
    }
  }
);

// 5. ROLLBACK TO PREVIOUS VERSION
masterStudioRouter.post(
  '/rollback/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const rows = await db
        .select()
        .from(masterStudioConfigs)
        .where(eq(masterStudioConfigs.id, id))
        .limit(1);
      if (!rows.length) {
        return res.status(404).json({ error: 'Versi desain tidak ditemukan.' });
      }
      await db.update(masterStudioConfigs).set({ isPublished: false });
      const updated = await db
        .update(masterStudioConfigs)
        .set({ isPublished: true, isDraft: false, updatedAt: new Date() })
        .where(eq(masterStudioConfigs.id, id))
        .returning();

      await syncMasterConfigToLegacySiteConfig(updated[0], req.user?.email || '');

      await logActivity(
        req.user!.uid,
        req.user?.email || '',
        'ROLLBACK_MASTER_STUDIO',
        'Master Design Studio',
        `Rolled back to version v${updated[0].versionNumber}`
      );
      res.json({ config: updated[0] });
    } catch (error) {
      console.error('Rollback studio error:', error);
      res.status(500).json({ error: 'Gagal memulihkan versi desain.' });
    }
  }
);

// 6. RESET TO OFFICIAL DEFAULT
masterStudioRouter.post(
  '/reset',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const latest = await db
        .select()
        .from(masterStudioConfigs)
        .orderBy(desc(masterStudioConfigs.versionNumber))
        .limit(1);
      const nextVersion = (latest[0]?.versionNumber || 1) + 1;
      await db.update(masterStudioConfigs).set({ isPublished: false });
      const inserted = await db
        .insert(masterStudioConfigs)
        .values({
          versionNumber: nextVersion,
          isDraft: false,
          isPublished: true,
          studioName: 'GENVAR WORLD MASTER DESIGN STUDIO',
          logoConfigJson: DEFAULT_STUDIO_LOGO as unknown as Record<string, unknown>,
          backgroundConfigJson: DEFAULT_STUDIO_BACKGROUND as unknown as Record<string, unknown>,
          colorThemeJson: DEFAULT_STUDIO_THEME as unknown as Record<string, unknown>,
          welcomeConfigJson: DEFAULT_STUDIO_WELCOME as unknown as Record<string, unknown>,
          pageSectionsJson: DEFAULT_STUDIO_PAGE_SECTIONS as unknown as Record<string, unknown>,
          typographyJson: DEFAULT_STUDIO_TYPOGRAPHY as unknown as Record<string, unknown>,
          buttonIconJson: DEFAULT_STUDIO_BUTTON_ICON as unknown as Record<string, unknown>,
          effects3dJson: DEFAULT_STUDIO_EFFECTS_3D as unknown as Record<string, unknown>,
          videoEditorJson: { autoplayBg: true, loopBg: true, mutedBg: true, playbackRate: 1 },
          studioSettingsJson: {
            manualEditMode: true,
            autoSyncNewModules: true,
            requirePublishConfirm: true,
            maxUploadMb: 10,
          },
          notes: `Reset to Official PT GENVAR WORLD Default (v${nextVersion})`,
          authorUserId: req.dbUser?.id || null,
          authorEmail: req.user?.email || '',
        })
        .returning();

      await syncMasterConfigToLegacySiteConfig(inserted[0], req.user?.email || '');
      res.json({ config: inserted[0] });
    } catch (error) {
      console.error('Reset studio error:', error);
      res.status(500).json({ error: 'Gagal mereset tampilan ke default.' });
    }
  }
);

// 7. BACKUP & RESTORE JSON
masterStudioRouter.get(
  '/backup',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      const published = await getPublishedMasterStudioConfig();
      const slideshows = await db.select().from(masterStudioSlideshows);
      res.json({
        backupFormat: 'PT_GENVAR_WORLD_MASTER_STUDIO_V1',
        exportedAt: new Date().toISOString(),
        config: published,
        slideshows,
      });
    } catch (error) {
      console.error('Studio backup error:', error);
      res.status(500).json({ error: 'Gagal mengekspor cadangan desain.' });
    }
  }
);

masterStudioRouter.post(
  '/restore',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { config } = req.body || {};
      if (!config || typeof config !== 'object') {
        return res.status(400).json({ error: 'File JSON cadangan desain tidak valid.' });
      }
      const latest = await db
        .select()
        .from(masterStudioConfigs)
        .orderBy(desc(masterStudioConfigs.versionNumber))
        .limit(1);
      const nextVersion = (latest[0]?.versionNumber || 1) + 1;
      await db.update(masterStudioConfigs).set({ isPublished: false });

      const restored = await db
        .insert(masterStudioConfigs)
        .values({
          versionNumber: nextVersion,
          isDraft: false,
          isPublished: true,
          studioName: String(config.studioName || 'GENVAR WORLD MASTER DESIGN STUDIO').slice(0, 120),
          logoConfigJson: config.logoConfigJson || DEFAULT_STUDIO_LOGO,
          backgroundConfigJson: config.backgroundConfigJson || DEFAULT_STUDIO_BACKGROUND,
          colorThemeJson: config.colorThemeJson || DEFAULT_STUDIO_THEME,
          welcomeConfigJson: config.welcomeConfigJson || DEFAULT_STUDIO_WELCOME,
          pageSectionsJson: config.pageSectionsJson || DEFAULT_STUDIO_PAGE_SECTIONS,
          typographyJson: config.typographyJson || DEFAULT_STUDIO_TYPOGRAPHY,
          buttonIconJson: config.buttonIconJson || DEFAULT_STUDIO_BUTTON_ICON,
          effects3dJson: config.effects3dJson || DEFAULT_STUDIO_EFFECTS_3D,
          videoEditorJson: config.videoEditorJson || {},
          studioSettingsJson: config.studioSettingsJson || {
            manualEditMode: true,
            autoSyncNewModules: true,
            requirePublishConfirm: true,
            maxUploadMb: 10,
          },
          notes: `Restored from Backup JSON (v${nextVersion})`,
          authorUserId: req.dbUser?.id || null,
          authorEmail: req.user?.email || '',
        })
        .returning();

      await syncMasterConfigToLegacySiteConfig(restored[0], req.user?.email || '');
      res.json({ config: restored[0] });
    } catch (error) {
      console.error('Studio restore error:', error);
      res.status(500).json({ error: 'Gagal memulihkan desain dari file JSON.' });
    }
  }
);

// 8. MEDIA LIBRARY CRUD (Folders + Upload + Delete In-Use Guard)
masterStudioRouter.post(
  '/media',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { folder, title, fileName, mimeType, sizeBytes, mediaUrl, tags, usedInSlots } =
        req.body || {};

      const validFolders = ['Foto', 'Video', 'Logo', 'Background', 'Banner', 'Slideshow', 'Desain', 'Lainnya'];
      const chosenFolder = validFolders.includes(folder) ? folder : 'Foto';

      const checked = validateStudioMediaUrl(String(mediaUrl || ''), [
        'image',
        'video',
        'audio',
        'document',
      ]);
      if (!checked.valid) {
        return res.status(400).json({ error: checked.reason || 'File atau URL tidak valid.' });
      }

      const slots = Array.isArray(usedInSlots) ? usedInSlots.map(String) : [];

      const inserted = await db
        .insert(masterStudioMedia)
        .values({
          folder: chosenFolder,
          mediaKind: checked.kind,
          title: String(title || fileName || 'Aset Media Studio').trim().slice(0, 140),
          fileName: String(fileName || 'media-asset').slice(0, 140),
          mimeType: String(mimeType || 'image/png').slice(0, 80),
          sizeBytes: Math.max(0, Number(sizeBytes) || checked.cleaned.length),
          mediaUrl: checked.cleaned,
          tags: String(tags || '').slice(0, 200),
          isInUse: slots.length > 0,
          usedInSlotsJson: slots,
          ownerUserId: req.dbUser?.id || null,
          ownerEmail: req.user?.email || '',
        })
        .returning();

      res.status(201).json({ item: inserted[0] });
    } catch (error) {
      console.error('Media upload error:', error);
      res.status(500).json({ error: 'Gagal menyimpan file ke Media Library.' });
    }
  }
);

masterStudioRouter.patch(
  '/media/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await db
        .select()
        .from(masterStudioMedia)
        .where(eq(masterStudioMedia.id, id))
        .limit(1);
      if (!existing.length) {
        return res.status(404).json({ error: 'Media tidak ditemukan.' });
      }
      const { title, folder, tags, isInUse, usedInSlots } = req.body || {};
      const updated = await db
        .update(masterStudioMedia)
        .set({
          title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 140) : existing[0].title,
          folder: typeof folder === 'string' && folder.trim() ? folder : existing[0].folder,
          tags: typeof tags === 'string' ? tags.slice(0, 200) : existing[0].tags,
          isInUse: typeof isInUse === 'boolean' ? isInUse : existing[0].isInUse,
          usedInSlotsJson: Array.isArray(usedInSlots) ? usedInSlots.map(String) : existing[0].usedInSlotsJson,
          updatedAt: new Date(),
        })
        .where(eq(masterStudioMedia.id, id))
        .returning();
      res.json({ item: updated[0] });
    } catch (error) {
      console.error('Media update error:', error);
      res.status(500).json({ error: 'Gagal memperbarui metadata media.' });
    }
  }
);

masterStudioRouter.delete(
  '/media/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const confirmInUse = req.query.confirmInUse === 'true';
      const existing = await db
        .select()
        .from(masterStudioMedia)
        .where(eq(masterStudioMedia.id, id))
        .limit(1);
      if (!existing.length) {
        return res.status(404).json({ error: 'Media tidak ditemukan.' });
      }
      if (existing[0].isInUse && !confirmInUse) {
        return res.status(409).json({
          inUseWarning: true,
          usedInSlots: existing[0].usedInSlotsJson,
          error:
            'Media ini sedang dipakai pada tampilan aktif website. Konfirmasikan penghapusan jika ingin tetap menghapus.',
        });
      }
      await db.delete(masterStudioMedia).where(eq(masterStudioMedia.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Media delete error:', error);
      res.status(500).json({ error: 'Gagal menghapus media.' });
    }
  }
);

// 9. SLIDESHOW STUDIO CRUD
masterStudioRouter.post(
  '/slideshows',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { name, targetSlot, slidesJson, audioUrl, isActive, isTemplate } = req.body || {};
      if (!name || !Array.isArray(slidesJson)) {
        return res.status(400).json({ error: 'Nama slideshow dan daftar slide wajib diisi.' });
      }
      const inserted = await db
        .insert(masterStudioSlideshows)
        .values({
          name: String(name).trim().slice(0, 140),
          targetSlot: String(targetSlot || 'homepage').slice(0, 60),
          slidesJson: slidesJson as Array<Record<string, unknown>>,
          audioUrl: typeof audioUrl === 'string' ? audioUrl.slice(0, 1000) : '',
          isActive: typeof isActive === 'boolean' ? isActive : true,
          isTemplate: Boolean(isTemplate),
          ownerUserId: req.dbUser?.id || null,
        })
        .returning();
      res.status(201).json({ slideshow: inserted[0] });
    } catch (error) {
      console.error('Create slideshow error:', error);
      res.status(500).json({ error: 'Gagal menyimpan slideshow.' });
    }
  }
);

masterStudioRouter.patch(
  '/slideshows/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await db
        .select()
        .from(masterStudioSlideshows)
        .where(eq(masterStudioSlideshows.id, id))
        .limit(1);
      if (!existing.length) {
        return res.status(404).json({ error: 'Slideshow tidak ditemukan.' });
      }
      const { name, targetSlot, slidesJson, audioUrl, isActive, isTemplate } = req.body || {};
      const updated = await db
        .update(masterStudioSlideshows)
        .set({
          name: name ? String(name).slice(0, 140) : existing[0].name,
          targetSlot: targetSlot ? String(targetSlot).slice(0, 60) : existing[0].targetSlot,
          slidesJson: Array.isArray(slidesJson) ? slidesJson : existing[0].slidesJson,
          audioUrl: typeof audioUrl === 'string' ? audioUrl : existing[0].audioUrl,
          isActive: typeof isActive === 'boolean' ? isActive : existing[0].isActive,
          isTemplate: typeof isTemplate === 'boolean' ? isTemplate : existing[0].isTemplate,
          updatedAt: new Date(),
        })
        .where(eq(masterStudioSlideshows.id, id))
        .returning();
      res.json({ slideshow: updated[0] });
    } catch (error) {
      console.error('Update slideshow error:', error);
      res.status(500).json({ error: 'Gagal memperbarui slideshow.' });
    }
  }
);

masterStudioRouter.delete(
  '/slideshows/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(masterStudioSlideshows).where(eq(masterStudioSlideshows.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete slideshow error:', error);
      res.status(500).json({ error: 'Gagal menghapus slideshow.' });
    }
  }
);

// 10. AUTOMATIC MODULE CREATOR / UPDATER ("update atau nambah modul langsung secara otomatis")
masterStudioRouter.post(
  '/auto-module',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { slug, name, tagline, description, categoryGroup, primaryColor, accentColor, isEnabled, subcategories } =
        req.body || {};
      const cleanSlug = String(slug || '')
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 60);

      if (!cleanSlug || !name) {
        return res.status(400).json({ error: 'Slug modul dan nama modul wajib diisi.' });
      }

      const existing = await db
        .select()
        .from(megaModuleConfigs)
        .where(eq(megaModuleConfigs.slug, cleanSlug))
        .limit(1);

      let result;
      if (existing.length) {
        const updated = await db
          .update(megaModuleConfigs)
          .set({
            name: String(name).slice(0, 100),
            tagline: String(tagline ?? existing[0].tagline).slice(0, 220),
            description: String(description ?? existing[0].description).slice(0, 600),
            categoryGroup: String(categoryGroup ?? existing[0].categoryGroup).slice(0, 80),
            primaryColor: String(primaryColor ?? existing[0].primaryColor).slice(0, 20),
            accentColor: String(accentColor ?? existing[0].accentColor).slice(0, 20),
            isEnabled: typeof isEnabled === 'boolean' ? isEnabled : existing[0].isEnabled,
            subcategoriesJson: Array.isArray(subcategories)
              ? subcategories.map(String)
              : existing[0].subcategoriesJson,
            updatedByEmail: req.user?.email || '',
            updatedAt: new Date(),
          })
          .where(eq(megaModuleConfigs.id, existing[0].id))
          .returning();
        result = updated[0];
      } else {
        const inserted = await db
          .insert(megaModuleConfigs)
          .values({
            slug: cleanSlug,
            name: String(name).slice(0, 100),
            tagline: String(tagline || 'Modul Terintegrasi PT GENVAR WORLD').slice(0, 220),
            description: String(description || 'Modul baru dibuat otomatis melalui Master Design Studio.').slice(0, 600),
            categoryGroup: String(categoryGroup || 'Layanan & Digital').slice(0, 80),
            iconKey: 'sparkles',
            primaryColor: String(primaryColor || '#2563EB').slice(0, 20),
            accentColor: String(accentColor || '#10B981').slice(0, 20),
            sortOrder: 90,
            isEnabled: typeof isEnabled === 'boolean' ? isEnabled : true,
            isCorePermanent: false,
            subcategoriesJson: Array.isArray(subcategories) ? subcategories.map(String) : ['Umum'],
            extraPagesJson: [
              {
                slug: 'dashboard',
                title: String(name).slice(0, 80),
                template: 'catalog',
                summary: String(tagline || '').slice(0, 160),
              },
            ],
            updatedByEmail: req.user?.email || '',
          })
          .returning();
        result = inserted[0];
      }

      await logActivity(
        req.user!.uid,
        req.user?.email || '',
        'AUTO_SYNC_MODULE',
        'Master Design Studio',
        `Synced module ${cleanSlug} (${name})`
      );

      res.json({ module: result, action: existing.length ? 'updated' : 'created' });
    } catch (error) {
      console.error('Auto module sync error:', error);
      res.status(500).json({ error: 'Gagal mendaftarkan/memperbarui modul secara otomatis.' });
    }
  }
);

// 11. OPTIONAL AI DESIGN ADVISOR (Strictly manual button trigger by admin)
masterStudioRouter.post(
  '/ai-suggest',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { prompt } = req.body || {};
      if (!prompt) {
        return res.status(400).json({ error: 'Prompt desain wajib diisi.' });
      }
      const ai = getGeminiClient();
      if (!ai) {
        return res.json({
          suggestion:
            'Rekomendasi Manual (Server AI tidak aktif): Gunakan Royal Blue (#2563EB) + Emerald Green (#10B981) dengan background Dark Navy (#071224), glassmorphism blur 12px, serta kontras teks #F1F5F9 untuk keterbacaan optimal di desktop & HP.',
          source: 'fallback_preset',
        });
      }
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Berikan saran palet warna HEX (primary, secondary, background, text, glow), font, dan tata letak UI 3D futuristik untuk website PT GENVAR WORLD berdasarkan permintaan berikut:\n${String(prompt).slice(0, 500)}`,
        config: {
          systemInstruction:
            'Anda adalah UI/UX Art Director PT GENVAR WORLD. Jawab ringkas dalam Bahasa Indonesia, sertakan kode warna HEX yang kontras dan aksesibel.',
        },
      });
      res.json({ suggestion: response.text || '', source: 'gemini' });
    } catch (error) {
      console.error('AI suggest error:', error);
      res.status(500).json({ error: 'Gagal meminta saran desain AI.' });
    }
  }
);
