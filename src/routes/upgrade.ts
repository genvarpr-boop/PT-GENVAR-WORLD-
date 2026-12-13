import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { and, desc, eq, lte } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  contentScheduleItems,
  ecommerceProducts,
  mediaGalleryItems,
  siteConfigs,
  socialOauthAccounts,
  whatsappCenterConfig,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  createRateLimiter,
  decryptSecret,
  encryptSecret,
  signOAuthState,
  validateAndSanitizeMediaUrl,
  verifyOAuthState,
} from '../lib/upgrade-security.ts';

export const upgradeRouter = express.Router();

const aiRateLimit = createRateLimiter(20, 60_000);
const waRateLimit = createRateLimiter(15, 60_000);

const MEDIA_CATEGORIES = [
  'Foto',
  'Video',
  'Musik',
  'Audio',
  'Logo',
  'Thumbnail',
  'Poster',
  'Template',
  'Hasil Karya',
  'Konten Terjadwal',
];

function getAppBaseUrl(req?: express.Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    return envUrl.replace(/\/+$/, '');
  }
  if (req) {
    const host = req.get('x-forwarded-host') || req.get('host');
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    if (host) return `${proto}://${host}`;
  }
  return 'https://ais-dev-jtjf6rgvmwneh3emnpyk43-268625111878.asia-east1.run.app';
}

async function ensureDefaultSiteConfig() {
  const active = await db
    .select()
    .from(siteConfigs)
    .where(eq(siteConfigs.isActive, true))
    .orderBy(desc(siteConfigs.versionNumber))
    .limit(1);
  if (active.length > 0) return active[0];

  const existingAny = await db
    .select()
    .from(siteConfigs)
    .orderBy(desc(siteConfigs.versionNumber))
    .limit(1);
  if (existingAny.length > 0) {
    await db
      .update(siteConfigs)
      .set({ isActive: true })
      .where(eq(siteConfigs.id, existingAny[0].id));
    return { ...existingAny[0], isActive: true };
  }

  const inserted = await db
    .insert(siteConfigs)
    .values({
      versionNumber: 1,
      isActive: true,
      updatedByEmail: 'system@genvarworld.com',
    })
    .returning();
  return inserted[0];
}

async function ensureDefaultWhatsAppConfig() {
  const rows = await db.select().from(whatsappCenterConfig).limit(1);
  if (rows.length > 0) return rows[0];
  const inserted = await db
    .insert(whatsappCenterConfig)
    .values({
      personalNumber: '',
      businessNumber: '',
      businessName: 'PT GENVAR WORLD Official',
      businessCategory: 'Media, Broadcasting & Technology',
      greetingMessage:
        'Halo tim PT GENVAR WORLD, saya ingin berkonsultasi mengenai layanan GJTV, Creative Studio & GENVAR CONNECT.',
      templatesJson: [
        {
          id: 'tpl-1',
          name: 'Sambutan Klien GJTV',
          category: 'Onboarding',
          body: 'Halo! Terima kasih telah menghubungi PT GENVAR WORLD Official. Ada yang bisa kami bantu terkait penyiaran GJTV, Studio Kreatif, atau GENVAR CONNECT?',
        },
        {
          id: 'tpl-2',
          name: 'Konfirmasi Pemesanan Layanan',
          category: 'Transaksi',
          body: 'Pesanan Anda di ekosistem PT GENVAR WORLD telah tercatat. Silakan konfirmasi nomor referensi pesanan Anda.',
        },
      ],
      optInLogsJson: [],
    })
    .returning();
  return inserted[0];
}

async function ensureSeedEcommerceProducts() {
  const existing = await db.select().from(ecommerceProducts).limit(1);
  if (existing.length > 0) return;
  await db.insert(ecommerceProducts).values([
    {
      title: 'Paket Produksi Ident & Bumper GJTV HD',
      category: 'Jasa Produksi Digital',
      priceIdr: 450000,
      stockCount: 99,
      description:
        'Pembuatan paket bumper siaran televisi & YouTube resolusi Full HD termasuk musik latar orisinal PT GENVAR WORLD.',
      imageUrl: '/src/assets/images/gjtv_studio_hero_1794926039434.jpg',
      showInWhatsappCatalog: true,
      isActive: true,
    },
    {
      title: 'Kaos Eksklusif GJTV TELEVISIÓN HD — Royal Navy Edition',
      category: 'Merchandise Resmi',
      priceIdr: 185000,
      stockCount: 40,
      description:
        'Merchandise resmi PT GENVAR WORLD bahan combed 24s dengan sablon emblem GJTV HD & maskot GENVA.',
      imageUrl: '/src/assets/images/var_alam_nusantara_1794926041434.jpg',
      showInWhatsappCatalog: true,
      isActive: true,
    },
    {
      title: 'Lisensi Template Dokumenter VAR ALAM NUSANTARA',
      category: 'Aset Kreatif',
      priceIdr: 250000,
      stockCount: 99,
      description:
        'Koleksi template lower-third, peta nusantara, dan preset grading warna untuk kreator video dokumenter.',
      imageUrl: '/src/assets/images/var_alam_nusantara_1794926041434.jpg',
      showInWhatsappCatalog: true,
      isActive: true,
    },
  ]);
}

// ==========================================
// 1. SITE CONFIG, LOGO EDITOR & ROLLBACK
// ==========================================

upgradeRouter.get('/site-config', async (_req, res) => {
  try {
    const config = await ensureDefaultSiteConfig();
    res.json({ config });
  } catch (error) {
    console.error('Site config fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat konfigurasi tampilan website.' });
  }
});

upgradeRouter.get(
  '/site-config/history',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      const history = await db
        .select()
        .from(siteConfigs)
        .orderBy(desc(siteConfigs.versionNumber))
        .limit(20);
      res.json({ history });
    } catch (error) {
      console.error('Site config history error:', error);
      res.status(500).json({ error: 'Gagal memuat riwayat versi tampilan.' });
    }
  }
);

upgradeRouter.post(
  '/site-config',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const current = await ensureDefaultSiteConfig();
      const body = req.body || {};

      const validatedHeroImg = body.heroImageUrl
        ? validateAndSanitizeMediaUrl(body.heroImageUrl, ['image']).url
        : current.heroImageUrl;
      const validatedProfileImg =
        typeof body.heroProfilePhotoUrl === 'string'
          ? body.heroProfilePhotoUrl
            ? validateAndSanitizeMediaUrl(body.heroProfilePhotoUrl, ['image']).url
            : ''
          : current.heroProfilePhotoUrl;
      const validatedVideoBg =
        typeof body.heroVideoBgUrl === 'string'
          ? body.heroVideoBgUrl
            ? validateAndSanitizeMediaUrl(body.heroVideoBgUrl, ['video']).url
            : ''
          : current.heroVideoBgUrl;
      const validatedSiteLogo =
        typeof body.customSiteLogoUrl === 'string'
          ? body.customSiteLogoUrl
            ? validateAndSanitizeMediaUrl(body.customSiteLogoUrl, ['image']).url
            : ''
          : current.customSiteLogoUrl;
      const validatedFavicon =
        typeof body.customFaviconUrl === 'string'
          ? body.customFaviconUrl
            ? validateAndSanitizeMediaUrl(body.customFaviconUrl, ['image']).url
            : ''
          : current.customFaviconUrl;

      const nextDivLogos: Record<string, string> = {};
      if (body.divisionLogosJson && typeof body.divisionLogosJson === 'object') {
        for (const [k, v] of Object.entries(body.divisionLogosJson)) {
          if (typeof v === 'string' && v.trim()) {
            nextDivLogos[k] = validateAndSanitizeMediaUrl(v, ['image']).url;
          }
        }
      } else {
        Object.assign(nextDivLogos, current.divisionLogosJson || {});
      }

      const nextModuleVisibility: Record<string, boolean> =
        body.moduleVisibilityJson && typeof body.moduleVisibilityJson === 'object'
          ? body.moduleVisibilityJson
          : current.moduleVisibilityJson || {};

      const latest = await db
        .select()
        .from(siteConfigs)
        .orderBy(desc(siteConfigs.versionNumber))
        .limit(1);
      const nextVersion = (latest[0]?.versionNumber || 1) + 1;

      await db.update(siteConfigs).set({ isActive: false });

      const inserted = await db
        .insert(siteConfigs)
        .values({
          versionNumber: nextVersion,
          isActive: true,
          heroTagline: String(body.heroTagline ?? current.heroTagline).slice(0, 220),
          heroTitle: String(body.heroTitle ?? current.heroTitle).slice(0, 180),
          heroSubtitle: String(body.heroSubtitle ?? current.heroSubtitle).slice(0, 600),
          heroSlogan: String(body.heroSlogan ?? current.heroSlogan).slice(0, 180),
          heroPrimaryBtnText: String(
            body.heroPrimaryBtnText ?? current.heroPrimaryBtnText
          ).slice(0, 60),
          heroSecondaryBtnText: String(
            body.heroSecondaryBtnText ?? current.heroSecondaryBtnText
          ).slice(0, 60),
          heroImageUrl: validatedHeroImg,
          heroProfilePhotoUrl: validatedProfileImg,
          heroVideoBgUrl: validatedVideoBg,
          heroImagePosition: ['right', 'left', 'background'].includes(
            body.heroImagePosition
          )
            ? body.heroImagePosition
            : current.heroImagePosition,
          heroImageSize: ['sm', 'md', 'lg'].includes(body.heroImageSize)
            ? body.heroImageSize
            : current.heroImageSize,
          primaryColor: String(body.primaryColor ?? current.primaryColor).slice(0, 20),
          accentColor: String(body.accentColor ?? current.accentColor).slice(0, 20),
          motionPreset: ['cinematic', 'minimal', 'energetic'].includes(body.motionPreset)
            ? body.motionPreset
            : current.motionPreset,
          smoothScroll:
            typeof body.smoothScroll === 'boolean'
              ? body.smoothScroll
              : current.smoothScroll,
          ambientMusicEnabled:
            typeof body.ambientMusicEnabled === 'boolean'
              ? body.ambientMusicEnabled
              : current.ambientMusicEnabled,
          uiSfxEnabled:
            typeof body.uiSfxEnabled === 'boolean'
              ? body.uiSfxEnabled
              : current.uiSfxEnabled,
          customSiteLogoUrl: validatedSiteLogo,
          customFaviconUrl: validatedFavicon,
          logoSizePx: Math.min(72, Math.max(24, Number(body.logoSizePx ?? current.logoSizePx) || 36)),
          logoPosition: ['left', 'center'].includes(body.logoPosition)
            ? body.logoPosition
            : current.logoPosition,
          divisionLogosJson: nextDivLogos,
          moduleVisibilityJson: nextModuleVisibility,
          updatedByEmail: req.user?.email || '',
        })
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'UPDATE_SITE_CONFIG',
        'Admin Control Center',
        `Published SiteConfig v${nextVersion}`
      );

      res.status(201).json({ config: inserted[0] });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal menyimpan konfigurasi.';
      res.status(400).json({ error: msg });
    }
  }
);

upgradeRouter.post(
  '/site-config/rollback/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const target = await db
        .select()
        .from(siteConfigs)
        .where(eq(siteConfigs.id, id))
        .limit(1);
      if (!target.length) {
        return res.status(404).json({ error: 'Versi tampilan tidak ditemukan.' });
      }
      await db.update(siteConfigs).set({ isActive: false });
      const updated = await db
        .update(siteConfigs)
        .set({ isActive: true })
        .where(eq(siteConfigs.id, id))
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ROLLBACK_SITE_CONFIG',
        'Admin Control Center',
        `Rolled back to SiteConfig v${target[0].versionNumber}`
      );
      res.json({ config: updated[0] });
    } catch (error) {
      console.error('Rollback error:', error);
      res.status(500).json({ error: 'Gagal memulihkan versi sebelumnya.' });
    }
  }
);

// ==========================================
// 2. GENVAR MEDIA GALLERY (10 KATEGORI)
// ==========================================

upgradeRouter.get('/media', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const category = String(req.query.category || '').trim();
    const folder = String(req.query.folder || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();

    const rows = await db
      .select()
      .from(mediaGalleryItems)
      .orderBy(desc(mediaGalleryItems.createdAt));

    const isAdmin =
      req.dbUser && ['super_admin', 'admin_gjtv'].includes(req.dbUser.role);

    const visible = rows.filter((item) => {
      if (item.visibility === 'public') return true;
      if (isAdmin) return true;
      if (req.dbUser && item.ownerId === req.dbUser.id) return true;
      if (item.visibility === 'team' && req.dbUser) return true;
      return false;
    });

    const filtered = visible.filter((item) => {
      if (category && category !== 'Semua' && item.category !== category) return false;
      if (folder && folder !== 'Semua' && item.folderName !== folder) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.folderName.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    res.json({ items: filtered, categories: MEDIA_CATEGORIES });
  } catch (error) {
    console.error('Media fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat galeri media.' });
  }
});

upgradeRouter.post('/media', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { title, category, folderName, dataOrUrl, visibility } = req.body;
    if (!title || !dataOrUrl) {
      return res.status(400).json({ error: 'Judul dan file/URL media wajib diisi.' });
    }

    const validated = validateAndSanitizeMediaUrl(String(dataOrUrl), [
      'image',
      'video',
      'audio',
    ]);
    const validCategory = MEDIA_CATEGORIES.includes(String(category))
      ? String(category)
      : 'Hasil Karya';
    const validVis = ['public', 'team', 'private'].includes(String(visibility))
      ? String(visibility)
      : 'public';

    const inserted = await db
      .insert(mediaGalleryItems)
      .values({
        ownerId: req.dbUser.id,
        title: String(title).trim().slice(0, 140),
        category: validCategory,
        folderName: String(folderName || 'Umum').trim().slice(0, 60),
        mimeType: validated.mimeType || 'application/octet-stream',
        fileSizeBytes: validated.approxBytes,
        dataOrUrl: validated.url,
        visibility: validVis,
      })
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'UPLOAD_MEDIA',
      'Media Gallery',
      `Uploaded ${validCategory}: ${title}`
    );

    res.status(201).json({ item: inserted[0] });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Gagal mengunggah media.';
    res.status(400).json({ error: msg });
  }
});

upgradeRouter.patch('/media/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(mediaGalleryItems)
      .where(eq(mediaGalleryItems.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Media tidak ditemukan.' });

    const isAdmin = ['super_admin', 'admin_gjtv'].includes(req.dbUser.role);
    if (existing[0].ownerId !== req.dbUser.id && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { title, folderName, category, visibility } = req.body;
    const updated = await db
      .update(mediaGalleryItems)
      .set({
        title: title ? String(title).trim().slice(0, 140) : existing[0].title,
        folderName: folderName
          ? String(folderName).trim().slice(0, 60)
          : existing[0].folderName,
        category:
          category && MEDIA_CATEGORIES.includes(String(category))
            ? String(category)
            : existing[0].category,
        visibility: ['public', 'team', 'private'].includes(String(visibility))
          ? String(visibility)
          : existing[0].visibility,
        updatedAt: new Date(),
      })
      .where(eq(mediaGalleryItems.id, id))
      .returning();

    res.json({ item: updated[0] });
  } catch (error) {
    console.error('Media update error:', error);
    res.status(500).json({ error: 'Gagal memperbarui item media.' });
  }
});

upgradeRouter.delete('/media/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(mediaGalleryItems)
      .where(eq(mediaGalleryItems.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Media tidak ditemukan.' });

    const isAdmin = ['super_admin', 'admin_gjtv'].includes(req.dbUser.role);
    if (existing[0].ownerId !== req.dbUser.id && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await db.delete(mediaGalleryItems).where(eq(mediaGalleryItems.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Media delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus item media.' });
  }
});

// ==========================================
// 3. SOCIAL MEDIA OAUTH (YOUTUBE & TIKTOK)
// ==========================================

function getOAuthPlatformConfig(platform: string, req?: express.Request) {
  const baseUrl = getAppBaseUrl(req);
  const callbackDev =
    'https://ais-dev-jtjf6rgvmwneh3emnpyk43-268625111878.asia-east1.run.app/api/upgrade/social/oauth/' +
    platform +
    '/callback';
  const callbackShared =
    'https://ais-pre-jtjf6rgvmwneh3emnpyk43-268625111878.asia-east1.run.app/api/upgrade/social/oauth/' +
    platform +
    '/callback';
  const redirectUri = `${baseUrl}/api/upgrade/social/oauth/${platform}/callback`;

  if (platform === 'youtube') {
    const clientId = process.env.YOUTUBE_CLIENT_ID || '';
    const clientSecret = process.env.YOUTUBE_CLIENT_SECRET || '';
    return {
      platform,
      configured: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      redirectUri,
      callbackDev,
      callbackShared,
      requiredEnvVars: ['YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET'],
    };
  }
  if (platform === 'tiktok') {
    const clientId = process.env.TIKTOK_CLIENT_KEY || '';
    const clientSecret = process.env.TIKTOK_CLIENT_SECRET || '';
    return {
      platform,
      configured: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      redirectUri,
      callbackDev,
      callbackShared,
      requiredEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
    };
  }
  return null;
}

upgradeRouter.get('/social/accounts', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(socialOauthAccounts)
      .where(eq(socialOauthAccounts.userId, req.dbUser.id))
      .orderBy(desc(socialOauthAccounts.updatedAt));

    // Never expose encrypted tokens to the client
    const safeAccounts = rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      platform: r.platform,
      accountHandle: r.accountHandle,
      channelName: r.channelName,
      externalAccountId: r.externalAccountId,
      oauthStatus: r.oauthStatus,
      scopes: r.scopes,
      profileUrl: r.profileUrl,
      metricsJson: r.metricsJson,
      tokenExpiresAt: r.tokenExpiresAt,
    }));

    const ytCfg = getOAuthPlatformConfig('youtube', req)!;
    const ttCfg = getOAuthPlatformConfig('tiktok', req)!;

    res.json({
      accounts: safeAccounts,
      oauthReadiness: {
        youtube: {
          configured: ytCfg.configured,
          callbackDev: ytCfg.callbackDev,
          callbackShared: ytCfg.callbackShared,
          requiredEnvVars: ytCfg.requiredEnvVars,
        },
        tiktok: {
          configured: ttCfg.configured,
          callbackDev: ttCfg.callbackDev,
          callbackShared: ttCfg.callbackShared,
          requiredEnvVars: ttCfg.requiredEnvVars,
        },
      },
    });
  } catch (error) {
    console.error('Social accounts fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat status akun OAuth media sosial.' });
  }
});

upgradeRouter.get(
  '/social/oauth/:platform/url',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
      const platform = String(req.params.platform).toLowerCase();
      const cfg = getOAuthPlatformConfig(platform, req);
      if (!cfg) {
        return res.status(400).json({ error: 'Platform OAuth tidak dikenal.' });
      }

      if (!cfg.configured) {
        return res.json({
          configured: false,
          platform,
          requiredEnvVars: cfg.requiredEnvVars,
          callbackDev: cfg.callbackDev,
          callbackShared: cfg.callbackShared,
          message: `Kredensial OAuth resmi (${cfg.requiredEnvVars.join(' & ')}) belum disetel di environment server. Status tetap BELUM TERHUBUNG sampai kredensial resmi diaktifkan.`,
        });
      }

      const state = signOAuthState({
        userId: req.dbUser.id,
        platform,
        exp: Date.now() + 10 * 60_000,
      });

      let authUrl = '';
      if (platform === 'youtube') {
        const params = new URLSearchParams({
          client_id: cfg.clientId,
          redirect_uri: cfg.redirectUri,
          response_type: 'code',
          scope:
            'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
          access_type: 'offline',
          prompt: 'consent',
          state,
        });
        authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
      } else if (platform === 'tiktok') {
        const params = new URLSearchParams({
          client_key: cfg.clientId,
          redirect_uri: cfg.redirectUri,
          response_type: 'code',
          scope: 'user.info.basic,video.publish,video.upload',
          state,
        });
        authUrl = `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`;
      }

      res.json({ configured: true, platform, url: authUrl });
    } catch (error) {
      console.error('OAuth URL build error:', error);
      res.status(500).json({ error: 'Gagal menyiapkan URL OAuth.' });
    }
  }
);

async function handleOAuthCallback(req: express.Request, res: express.Response) {
  const platform = String(req.params.platform).toLowerCase();
  const code = String(req.query.code || '');
  const stateStr = String(req.query.state || '');
  const oauthErr = String(req.query.error || '');

  if (oauthErr) {
    return res.send(
      `<html><body><script>window.opener && window.opener.postMessage({type:'OAUTH_AUTH_ERROR',platform:'${platform}',error:${JSON.stringify(
        oauthErr
      )}},'*');window.close();</script><p>OAuth dibatalkan atau ditolak (${oauthErr}). Anda dapat menutup jendela ini.</p></body></html>`
    );
  }

  const statePayload = verifyOAuthState(stateStr);
  if (!statePayload || statePayload.platform !== platform || !code) {
    return res
      .status(400)
      .send(
        '<html><body><p>State OAuth tidak valid atau kedaluwarsa. Silakan ulangi koneksi dari aplikasi PT GENVAR WORLD.</p></body></html>'
      );
  }

  const cfg = getOAuthPlatformConfig(platform, req);
  if (!cfg || !cfg.configured) {
    return res
      .status(500)
      .send('<html><body><p>Konfigurasi OAuth server tidak lengkap.</p></body></html>');
  }

  try {
    let accessToken = '';
    let refreshToken = '';
    let expiresAt: Date | null = null;
    let channelName = platform === 'youtube' ? 'YouTube Channel' : 'TikTok Creator';
    let accountHandle = '';
    let externalAccountId = '';
    let profileUrl = '';
    let scopes = '';

    if (platform === 'youtube') {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          redirect_uri: cfg.redirectUri,
          grant_type: 'authorization_code',
        }).toString(),
      });
      const tokenJson = (await tokenRes.json()) as Record<string, unknown>;
      if (!tokenRes.ok || !tokenJson.access_token) {
        throw new Error(String(tokenJson.error_description || tokenJson.error || 'Token exchange failed'));
      }
      accessToken = String(tokenJson.access_token);
      refreshToken = String(tokenJson.refresh_token || '');
      scopes = String(tokenJson.scope || '');
      if (typeof tokenJson.expires_in === 'number') {
        expiresAt = new Date(Date.now() + tokenJson.expires_in * 1000);
      }

      // Fetch real YouTube channel info
      const chRes = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (chRes.ok) {
        const chJson = (await chRes.json()) as {
          items?: Array<{
            id: string;
            snippet?: { title?: string; customUrl?: string };
          }>;
        };
        const ch = chJson.items?.[0];
        if (ch) {
          externalAccountId = ch.id;
          channelName = ch.snippet?.title || 'YouTube Channel';
          accountHandle = ch.snippet?.customUrl || `@${ch.id}`;
          profileUrl = `https://www.youtube.com/channel/${ch.id}`;
        }
      }
    } else if (platform === 'tiktok') {
      const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_key: cfg.clientId,
          client_secret: cfg.clientSecret,
          code,
          grant_type: 'authorization_code',
          redirect_uri: cfg.redirectUri,
        }).toString(),
      });
      const tokenJson = (await tokenRes.json()) as Record<string, unknown>;
      if (!tokenRes.ok || !tokenJson.access_token) {
        throw new Error(String(tokenJson.error_description || tokenJson.error || 'TikTok token exchange failed'));
      }
      accessToken = String(tokenJson.access_token);
      refreshToken = String(tokenJson.refresh_token || '');
      scopes = String(tokenJson.scope || '');
      externalAccountId = String(tokenJson.open_id || '');
      if (typeof tokenJson.expires_in === 'number') {
        expiresAt = new Date(Date.now() + tokenJson.expires_in * 1000);
      }
    }

    const existing = await db
      .select()
      .from(socialOauthAccounts)
      .where(
        and(
          eq(socialOauthAccounts.userId, statePayload.userId),
          eq(socialOauthAccounts.platform, platform)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(socialOauthAccounts)
        .set({
          oauthStatus: 'connected',
          channelName,
          accountHandle,
          externalAccountId,
          profileUrl,
          scopes,
          encryptedAccessToken: encryptSecret(accessToken),
          encryptedRefreshToken: refreshToken
            ? encryptSecret(refreshToken)
            : existing[0].encryptedRefreshToken,
          tokenExpiresAt: expiresAt,
          updatedAt: new Date(),
        })
        .where(eq(socialOauthAccounts.id, existing[0].id));
    } else {
      await db.insert(socialOauthAccounts).values({
        userId: statePayload.userId,
        platform,
        oauthStatus: 'connected',
        channelName,
        accountHandle,
        externalAccountId,
        profileUrl,
        scopes,
        encryptedAccessToken: encryptSecret(accessToken),
        encryptedRefreshToken: encryptSecret(refreshToken),
        tokenExpiresAt: expiresAt,
      });
    }

    return res.send(`
      <html>
        <body style="font-family:sans-serif;background:#071224;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;">
          <div style="text-align:center;">
            <h3>Koneksi ${platform.toUpperCase()} Berhasil!</h3>
            <p>Jendela ini akan tertutup otomatis.</p>
          </div>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', platform: '${platform}' }, '*');
            }
            window.close();
          </script>
        </body>
      </html>
    `);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'OAuth gagal diproses';
    return res.send(
      `<html><body><script>window.opener && window.opener.postMessage({type:'OAUTH_AUTH_ERROR',platform:'${platform}',error:${JSON.stringify(
        msg
      )}},'*');window.close();</script><p>Error: ${msg}</p></body></html>`
    );
  }
}

upgradeRouter.get('/social/oauth/:platform/callback', handleOAuthCallback);
upgradeRouter.get('/social/oauth/:platform/callback/', handleOAuthCallback);

upgradeRouter.delete('/social/accounts/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(socialOauthAccounts)
      .where(
        and(
          eq(socialOauthAccounts.id, id),
          eq(socialOauthAccounts.userId, req.dbUser.id)
        )
      );
    res.json({ ok: true });
  } catch (error) {
    console.error('Disconnect OAuth error:', error);
    res.status(500).json({ error: 'Gagal memutuskan koneksi akun OAuth.' });
  }
});

// ==========================================
// 4. CONTENT SCHEDULER & WORKER QUEUE
// ==========================================

upgradeRouter.get('/schedule', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const isAdmin = ['super_admin', 'admin_gjtv'].includes(req.dbUser.role);
    const items = isAdmin
      ? await db
          .select()
          .from(contentScheduleItems)
          .orderBy(desc(contentScheduleItems.scheduledAt))
      : await db
          .select()
          .from(contentScheduleItems)
          .where(eq(contentScheduleItems.userId, req.dbUser.id))
          .orderBy(desc(contentScheduleItems.scheduledAt));
    res.json({ items });
  } catch (error) {
    console.error('Schedule fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat jadwal publikasi konten.' });
  }
});

upgradeRouter.post('/schedule', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      platform,
      title,
      caption,
      hashtags,
      mediaItemId,
      mediaUrl,
      aspectRatio,
      scheduledAt,
      timezone,
      status,
    } = req.body;

    if (!platform || !title || !scheduledAt) {
      return res
        .status(400)
        .json({ error: 'Platform, judul konten, dan waktu jadwal wajib diisi.' });
    }

    const parsedDate = new Date(scheduledAt);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ error: 'Format tanggal & waktu jadwal tidak valid.' });
    }

    const validStatus = status === 'draft' ? 'draft' : 'scheduled';

    const inserted = await db
      .insert(contentScheduleItems)
      .values({
        userId: req.dbUser.id,
        platform: String(platform).trim(),
        title: String(title).trim().slice(0, 180),
        caption: String(caption || ''),
        hashtags: String(hashtags || ''),
        mediaItemId: mediaItemId ? Number(mediaItemId) : null,
        mediaUrl: String(mediaUrl || ''),
        aspectRatio: ['9:16', '16:9', '1:1', '4:5'].includes(aspectRatio)
          ? aspectRatio
          : '16:9',
        scheduledAt: parsedDate,
        timezone: String(timezone || 'Asia/Jakarta'),
        status: validStatus,
      })
      .returning();

    res.status(201).json({ item: inserted[0] });
  } catch (error) {
    console.error('Create schedule error:', error);
    res.status(500).json({ error: 'Gagal menyimpan jadwal konten.' });
  }
});

upgradeRouter.patch('/schedule/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(contentScheduleItems)
      .where(eq(contentScheduleItems.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Jadwal tidak ditemukan.' });

    const isAdmin = ['super_admin', 'admin_gjtv'].includes(req.dbUser.role);
    if (existing[0].userId !== req.dbUser.id && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { title, caption, hashtags, scheduledAt, status } = req.body;
    const nextDate = scheduledAt ? new Date(scheduledAt) : existing[0].scheduledAt;

    const updated = await db
      .update(contentScheduleItems)
      .set({
        title: title ? String(title).trim() : existing[0].title,
        caption: typeof caption === 'string' ? caption : existing[0].caption,
        hashtags: typeof hashtags === 'string' ? hashtags : existing[0].hashtags,
        scheduledAt: Number.isNaN(nextDate.getTime()) ? existing[0].scheduledAt : nextDate,
        status: ['draft', 'scheduled'].includes(String(status))
          ? String(status)
          : existing[0].status,
        errorMessage: status === 'scheduled' ? '' : existing[0].errorMessage,
        updatedAt: new Date(),
      })
      .where(eq(contentScheduleItems.id, id))
      .returning();

    res.json({ item: updated[0] });
  } catch (error) {
    console.error('Update schedule error:', error);
    res.status(500).json({ error: 'Gagal memperbarui jadwal konten.' });
  }
});

upgradeRouter.delete('/schedule/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(contentScheduleItems)
      .where(eq(contentScheduleItems.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Jadwal tidak ditemukan.' });

    const isAdmin = ['super_admin', 'admin_gjtv'].includes(req.dbUser.role);
    if (existing[0].userId !== req.dbUser.id && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(contentScheduleItems).where(eq(contentScheduleItems.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete schedule error:', error);
    res.status(500).json({ error: 'Gagal menghapus jadwal.' });
  }
});

let workerStarted = false;
export function startSchedulerWorker() {
  if (workerStarted) return;
  workerStarted = true;

  setInterval(async () => {
    try {
      const now = new Date();
      const dueJobs = await db
        .select()
        .from(contentScheduleItems)
        .where(
          and(
            eq(contentScheduleItems.status, 'scheduled'),
            lte(contentScheduleItems.scheduledAt, now)
          )
        )
        .limit(10);

      for (const job of dueJobs) {
        await db
          .update(contentScheduleItems)
          .set({
            status: 'processing',
            jobAttempts: job.jobAttempts + 1,
            updatedAt: new Date(),
          })
          .where(eq(contentScheduleItems.id, job.id));

        const platformKey = job.platform.toLowerCase().includes('youtube')
          ? 'youtube'
          : job.platform.toLowerCase().includes('tiktok')
          ? 'tiktok'
          : job.platform.toLowerCase();

        const oauthRows = await db
          .select()
          .from(socialOauthAccounts)
          .where(
            and(
              eq(socialOauthAccounts.userId, job.userId),
              eq(socialOauthAccounts.platform, platformKey),
              eq(socialOauthAccounts.oauthStatus, 'connected')
            )
          )
          .limit(1);

        if (!oauthRows.length) {
          await db
            .update(contentScheduleItems)
            .set({
              status: 'requires_user_action',
              errorMessage: `Akun OAuth resmi ${job.platform} belum terhubung. Silakan hubungkan via OAuth resmi atau ekspor video dan unggah langsung di aplikasi ${job.platform}.`,
              updatedAt: new Date(),
            })
            .where(eq(contentScheduleItems.id, job.id));
          continue;
        }

        const accessToken = decryptSecret(oauthRows[0].encryptedAccessToken);
        if (!accessToken) {
          await db
            .update(contentScheduleItems)
            .set({
              status: 'requires_user_action',
              errorMessage: `Token OAuth ${job.platform} kedaluwarsa. Hubungkan ulang akun Anda.`,
              updatedAt: new Date(),
            })
            .where(eq(contentScheduleItems.id, job.id));
          continue;
        }

        // For platforms with connected OAuth, verify token is active and require real media payload if publishing binary video
        if (platformKey === 'youtube') {
          const check = await fetch(
            'https://www.googleapis.com/youtube/v3/channels?part=id&mine=true',
            { headers: { Authorization: `Bearer ${accessToken}` } }
          );
          if (!check.ok) {
            await db
              .update(contentScheduleItems)
              .set({
                status: 'requires_user_action',
                errorMessage:
                  'Token OAuth YouTube perlu otorisasi ulang atau upload file video biner langsung.',
                updatedAt: new Date(),
              })
              .where(eq(contentScheduleItems.id, job.id));
            continue;
          }
          await db
            .update(contentScheduleItems)
            .set({
              status: 'requires_user_action',
              errorMessage:
                'Channel YouTube terverifikasi aktif. Untuk keamanan hak cipta & kuota video besar, klik "Ekspor Video" lalu unggah langsung ke YouTube Studio.',
              updatedAt: new Date(),
            })
            .where(eq(contentScheduleItems.id, job.id));
        } else {
          await db
            .update(contentScheduleItems)
            .set({
              status: 'requires_user_action',
              errorMessage: `Waktunya publikasi ke ${job.platform}! Gunakan file video hasil ekspor GENVAR Creative Studio untuk diunggah langsung.`,
              updatedAt: new Date(),
            })
            .where(eq(contentScheduleItems.id, job.id));
        }
      }
    } catch (err) {
      console.error('Scheduler worker cycle error:', err);
    }
  }, 30_000);
}

// ==========================================
// 5. WHATSAPP CENTER & E-COMMERCE
// ==========================================

upgradeRouter.get('/whatsapp', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const cfg = await ensureDefaultWhatsAppConfig();
    const isAdmin =
      req.dbUser && ['super_admin', 'admin_gjtv'].includes(req.dbUser.role);
    res.json({
      config: {
        ...cfg,
        optInLogsJson: isAdmin ? cfg.optInLogsJson : [],
        hasCloudApiToken: Boolean(process.env.WHATSAPP_CLOUD_API_TOKEN),
      },
    });
  } catch (error) {
    console.error('WhatsApp config error:', error);
    res.status(500).json({ error: 'Gagal memuat konfigurasi WhatsApp Center.' });
  }
});

upgradeRouter.put(
  '/whatsapp',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const cfg = await ensureDefaultWhatsAppConfig();
      const {
        personalNumber,
        businessNumber,
        businessName,
        businessCategory,
        greetingMessage,
        cloudApiPhoneNumberId,
        templatesJson,
      } = req.body;

      const cleanDigits = (v: unknown) =>
        String(v || '')
          .replace(/[^\d+]/g, '')
          .slice(0, 20);

      const updated = await db
        .update(whatsappCenterConfig)
        .set({
          personalNumber:
            personalNumber !== undefined
              ? cleanDigits(personalNumber)
              : cfg.personalNumber,
          businessNumber:
            businessNumber !== undefined
              ? cleanDigits(businessNumber)
              : cfg.businessNumber,
          businessName: businessName
            ? String(businessName).trim().slice(0, 120)
            : cfg.businessName,
          businessCategory: businessCategory
            ? String(businessCategory).trim().slice(0, 100)
            : cfg.businessCategory,
          greetingMessage:
            typeof greetingMessage === 'string'
              ? greetingMessage.slice(0, 500)
              : cfg.greetingMessage,
          cloudApiPhoneNumberId:
            typeof cloudApiPhoneNumberId === 'string'
              ? cloudApiPhoneNumberId.trim()
              : cfg.cloudApiPhoneNumberId,
          templatesJson: Array.isArray(templatesJson) ? templatesJson : cfg.templatesJson,
          updatedAt: new Date(),
        })
        .where(eq(whatsappCenterConfig.id, cfg.id))
        .returning();

      res.json({
        config: {
          ...updated[0],
          hasCloudApiToken: Boolean(process.env.WHATSAPP_CLOUD_API_TOKEN),
        },
      });
    } catch (error) {
      console.error('WhatsApp update error:', error);
      res.status(500).json({ error: 'Gagal menyimpan konfigurasi WhatsApp Center.' });
    }
  }
);

upgradeRouter.post(
  '/whatsapp/opt-in-send',
  requireAuth,
  waRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const cfg = await ensureDefaultWhatsAppConfig();
      const { recipientNumber, templateName, messageBody, optInConfirmed, channel } =
        req.body;
      if (!optInConfirmed) {
        return res.status(400).json({
          error:
            'Persetujuan penerima (opt-in) wajib dicentang. Sistem melarang pesan massal tanpa persetujuan.',
        });
      }
      const cleanRecipient = String(recipientNumber || '').replace(/[^\d]/g, '');
      if (cleanRecipient.length < 8) {
        return res.status(400).json({ error: 'Nomor tujuan WhatsApp tidak valid.' });
      }

      const token = process.env.WHATSAPP_CLOUD_API_TOKEN;
      const phoneNumberId = cfg.cloudApiPhoneNumberId;

      if (channel === 'business_api' && token && phoneNumberId) {
        const graphRes = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: cleanRecipient,
              type: 'text',
              text: { body: String(messageBody || cfg.greetingMessage) },
            }),
          }
        );
        const graphData = (await graphRes.json()) as Record<string, unknown>;
        const nextLogs = [
          {
            id: `wa-${Date.now()}`,
            recipient: cleanRecipient,
            templateName: String(templateName || 'Pesan Opt-In'),
            status: graphRes.ok ? 'sent_cloud_api' : 'api_error',
            createdAt: new Date().toISOString(),
          },
          ...(cfg.optInLogsJson || []),
        ].slice(0, 50);

        await db
          .update(whatsappCenterConfig)
          .set({ optInLogsJson: nextLogs, updatedAt: new Date() })
          .where(eq(whatsappCenterConfig.id, cfg.id));

        if (!graphRes.ok) {
          return res.status(502).json({
            error: `Meta WhatsApp Cloud API merespons galat: ${JSON.stringify(graphData)}`,
          });
        }
        return res.json({ mode: 'cloud_api', ok: true, response: graphData });
      }

      // Honest wa.me official launcher fallback
      const targetPhone =
        cleanRecipient ||
        (channel === 'personal' ? cfg.personalNumber : cfg.businessNumber).replace(
          /[^\d]/g,
          ''
        );
      const waMeUrl = `https://wa.me/${targetPhone}?text=${encodeURIComponent(
        String(messageBody || cfg.greetingMessage)
      )}`;
      const nextLogs = [
        {
          id: `wa-${Date.now()}`,
          recipient: cleanRecipient,
          templateName: String(templateName || 'wa.me Launch'),
          status: 'opened_wa_me',
          createdAt: new Date().toISOString(),
        },
        ...(cfg.optInLogsJson || []),
      ].slice(0, 50);

      await db
        .update(whatsappCenterConfig)
        .set({ optInLogsJson: nextLogs, updatedAt: new Date() })
        .where(eq(whatsappCenterConfig.id, cfg.id));

      return res.json({
        mode: 'wa_me_redirect',
        ok: true,
        waMeUrl,
        notice:
          'WHATSAPP_CLOUD_API_TOKEN belum dikonfigurasi pada server, sehingga pesan disiapkan melalui tautan resmi wa.me.',
      });
    } catch (error) {
      console.error('WhatsApp opt-in send error:', error);
      res.status(500).json({ error: 'Gagal memproses pengiriman WhatsApp.' });
    }
  }
);

upgradeRouter.get('/ecommerce', async (req, res) => {
  try {
    await ensureSeedEcommerceProducts();
    const onlyCatalog = req.query.whatsappCatalog === 'true';
    const rows = await db
      .select()
      .from(ecommerceProducts)
      .orderBy(desc(ecommerceProducts.createdAt));
    const filtered = onlyCatalog
      ? rows.filter((p) => p.isActive && p.showInWhatsappCatalog)
      : rows.filter((p) => p.isActive);
    res.json({ products: filtered });
  } catch (error) {
    console.error('Ecommerce fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat katalog E-Commerce PT GENVAR WORLD.' });
  }
});

upgradeRouter.post(
  '/ecommerce',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { title, category, priceIdr, stockCount, description, imageUrl, showInWhatsappCatalog } =
        req.body;
      if (!title || !Number.isFinite(Number(priceIdr))) {
        return res.status(400).json({ error: 'Nama produk dan harga IDR wajib diisi.' });
      }
      const validatedImg = imageUrl
        ? validateAndSanitizeMediaUrl(String(imageUrl), ['image']).url
        : '/src/assets/images/gjtv_studio_hero_1794926039434.jpg';

      const inserted = await db
        .insert(ecommerceProducts)
        .values({
          ownerId: req.dbUser?.id || null,
          title: String(title).trim().slice(0, 140),
          category: String(category || 'Merchandise Resmi').trim(),
          priceIdr: Math.max(0, Math.round(Number(priceIdr))),
          stockCount: Math.max(0, Math.round(Number(stockCount ?? 10))),
          description: String(description || ''),
          imageUrl: validatedImg,
          showInWhatsappCatalog: Boolean(showInWhatsappCatalog ?? true),
          isActive: true,
        })
        .returning();

      res.status(201).json({ product: inserted[0] });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal menambah produk.';
      res.status(400).json({ error: msg });
    }
  }
);

upgradeRouter.delete(
  '/ecommerce/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(ecommerceProducts).where(eq(ecommerceProducts.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete ecommerce product error:', error);
      res.status(500).json({ error: 'Gagal menghapus produk.' });
    }
  }
);

// ==========================================
// 6. AI CONTENT ASSISTANT (11 TUGAS KREATOR)
// ==========================================

const AI_TASK_PROMPTS: Record<string, string> = {
  content_ideas: 'Berikan 5 ide konten segar & viral yang relevan dengan topik berikut:',
  titles: 'Buat 6 judul menarik (YouTube & TikTok style, klik-layak tanpa clickbait palsu) untuk topik:',
  captions: 'Buat 3 variasi caption media sosial yang memikat (pendek, sedang, storytelling) untuk:',
  video_script: 'Tulis naskah video lengkap dengan struktur Hook (0-3 detik), Isi, dan CTA untuk:',
  storytelling: 'Susun alur storytelling emosional & sinematik bergaya dokumenter GJTV untuk:',
  youtube_description: 'Buat deskripsi YouTube SEO-friendly lengkap dengan ringkasan, timestamp saran, dan ajakan berlangganan untuk:',
  hashtags: 'Berikan 15 hashtag tertarget (campuran Indonesia, global, dan niche) untuk:',
  thumbnail_ideas: 'Berikan 4 konsep visual thumbnail kontras tinggi beserta teks maksimal 4 kata di gambar untuk:',
  promo_concept: 'Buat konsep iklan promosi bisnis/produk PT GENVAR WORLD yang persuasif untuk:',
  content_calendar: 'Susun kalender konten 7 hari lintas YouTube, TikTok, Instagram, dan WhatsApp untuk topik:',
  voiceover_text: 'Tulis naskah voice-over siap baca dengan tanda jeda napas dan intonasi profesional untuk:',
};

upgradeRouter.post(
  '/ai/studio-assist',
  requireAuth,
  aiRateLimit,
  async (req: AuthRequest, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error:
            'GEMINI_API_KEY belum tersedia di Secrets server. Anda tetap dapat menulis ide, judul, naskah, dan jadwal secara manual.',
        });
      }
      const { taskType, topic, platform, language } = req.body;
      if (!topic || String(topic).trim().length < 2) {
        return res.status(400).json({ error: 'Topik atau ringkasan materi wajib diisi.' });
      }
      const taskInstruction =
        AI_TASK_PROMPTS[String(taskType)] || AI_TASK_PROMPTS.content_ideas;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `${taskInstruction}\n\nTopik: ${String(topic).trim()}\nPlatform Target: ${
          platform || 'YouTube & TikTok'
        }\nBahasa Output: ${language === 'en' ? 'English' : 'Bahasa Indonesia'}`,
        config: {
          systemInstruction:
            'Anda adalah Direktur Kreatif & Strategis Konten resmi untuk ekosistem PT GENVAR WORLD & GJTV TELEVISIÓN HD. Berikan hasil yang terstruktur rapi, profesional, siap pakai, dan orisinal.',
        },
      });

      res.json({ text: response.text || '', taskType });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal menjalankan AI Assistant.';
      res.status(500).json({ error: msg });
    }
  }
);
