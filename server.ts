import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, desc, eq } from 'drizzle-orm';
import { db, ensureHealthyPool, getDatabaseTargetInfo } from './src/db/index.ts';
import {
  activityLogs,
  creatorTransactions,
  museumItems,
  newsArticles,
  newsComments,
  privateBusinessRecords,
  socialLinks,
  studioProjects,
  users,
} from './src/db/schema.ts';
import { listAllUsers, logActivity } from './src/db/users.ts';
import {
  type AuthRequest,
  MEGA_ROLES,
  OWNER_EMAILS,
  isMegaAdminRole,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from './src/middleware/auth.ts';
import { assetAuditRouter } from './src/routes/asset-audit.ts';
import { apiCenterRouter } from './src/routes/api-center.ts';
import {
  createSharedGeminiClient,
  resolveGoogleMapsKey,
  syncApiCenterToDatabase,
} from './src/lib/api-center-engine.ts';
import { connectRouter } from './src/routes/connect.ts';
import { handleNomerinWebhook } from './src/routes/nomerin-webhook.ts';
import { hasStrongSessionSecretConfigured } from './src/lib/connect-engine.ts';
import { startSchedulerWorker, upgradeRouter } from './src/routes/upgrade.ts';
import { recoveryRouter } from './src/routes/recovery.ts';
import { aiGlobalRouter } from './src/routes/ai-global.ts';
import { playstationRouter } from './src/routes/playstation.ts';
import { gamingRouter } from './src/routes/gaming.ts';
import { vanRouter } from './src/routes/van.ts';
import { musicRouter } from './src/routes/music.ts';
import { muslimRouter } from './src/routes/muslim.ts';
import { beautyRouter } from './src/routes/beauty.ts';
import { weddingRouter } from './src/routes/wedding.ts';
import { futureRouter } from './src/routes/future.ts';
import { megaRouter } from './src/routes/mega.ts';
import { expansionRouter } from './src/routes/expansion.ts';
import { entertainmentRouter } from './src/routes/entertainment.ts';
import { ensureEntertainmentBootstrap } from './src/lib/entertainment-engine.ts';
import { connectivityRouter } from './src/routes/connectivity.ts';
import { ensureConnectivityBootstrap } from './src/lib/connectivity-engine.ts';
import { gjStudioRouter } from './src/routes/gj-studio.ts';
import { ensureGjStudioBootstrap } from './src/lib/gj-studio-engine.ts';
import { suite51Router } from './src/routes/suite-51-70.ts';
import { ensureSuite51Bootstrap } from './src/lib/suite-51-70-engine.ts';
import { masterStudioRouter } from './src/routes/master-studio.ts';
import { engineeringRouter } from './src/routes/engineering.ts';
import { ensureMasterStudioAndEngineeringBootstrap } from './src/lib/master-studio-engine.ts';
import { appWorldRouter } from './src/routes/app-world.ts';
import { ensureAppWorldBootstrap } from './src/lib/app-world-engine.ts';
import { urlWorldRouter } from './src/routes/url-world.ts';
import { ensureUrlWorldBootstrap } from './src/lib/url-world-engine.ts';
import { gameWorldRouter } from './src/routes/game-world.ts';
import { ensureGameWorldBootstrap } from './src/lib/game-world-engine.ts';
import { sportsNetworkRouter } from './src/routes/sports-network.ts';
import { ensureSportsNetworkBootstrap } from './src/lib/sports-network-engine.ts';
import { govaRouter } from './src/routes/gova.ts';
import { ensureGovaBootstrap } from './src/lib/gova-engine.ts';
import { financeWorldRouter } from './src/routes/finance-world.ts';
import { ensureFinanceWorldBootstrap } from './src/lib/finance-world-engine.ts';
import { ultimateEcosystemRouter } from './src/routes/ultimate-ecosystem.ts';
import { ensureUltimateEcosystemBootstrap } from './src/lib/ultimate-ecosystem-engine.ts';
import { wildlifeNatureRouter } from './src/routes/wildlife-nature.ts';
import { ensureWildlifeNatureBootstrap } from './src/lib/wildlife-nature-engine.ts';
import { genmartRouter } from './src/routes/genmart.ts';
import { ensureGenmartBootstrap } from './src/lib/genmart-engine.ts';
import { authPortalRouter, oauthCallbackRouter } from './src/routes/auth-portal.ts';
import { ensureAuthPortalBootstrap, getUserLastLoginSummary } from './src/lib/auth-portal-engine.ts';
import { profileCenterRouter } from './src/routes/profile-center.ts';
import { ensureProfileCenterBootstrap } from './src/lib/profile-center-engine.ts';
import { healthWorldRouter } from './src/routes/health-world.ts';
import { ensureHealthWorldBootstrap } from './src/lib/health-world-engine.ts';
import { attachGamingWebSocketServer } from './src/lib/gaming-ws.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(
  express.json({
    limit: '15mb',
    verify: (req, _res, buf) => {
      (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Lazy Gemini AI client (used ONLY when user explicitly activates AI Assist)
function getGeminiClient() {
  return createSharedGeminiClient();
}

// Health & Public Config (no secrets exposed except public client Maps key if configured)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'PT GENVAR WORLD - GJTV TELEVISIÓN HD',
    nodeEnv: process.env.NODE_ENV || 'development',
    hasStrongSessionSecret: hasStrongSessionSecretConfigured(),
    database: getDatabaseTargetInfo(),
  });
});

app.get('/api/public-config', (_req, res) => {
  res.json({
    mapsApiKey: resolveGoogleMapsKey(),
    appUrl: process.env.APP_URL || '',
    company: 'PT GENVAR WORLD',
    platform: 'GJTV TELEVISIÓN HD',
  });
});

app.post('/webhook/nomerin', handleNomerinWebhook);
app.use('/api/connect', connectRouter);
app.use('/api/upgrade', upgradeRouter);
app.use('/api/recovery', recoveryRouter);
app.use('/api/ai-global', aiGlobalRouter);
app.use('/api/playstation', playstationRouter);
app.use('/api/gaming', gamingRouter);
app.use('/api/van', vanRouter);
app.use('/api/music', musicRouter);
app.use('/api/muslim', muslimRouter);
app.use('/api/beauty', beautyRouter);
app.use('/api/wedding', weddingRouter);
app.use('/api/future', futureRouter);
app.use('/api/mega', megaRouter);
app.use('/api/expansion', expansionRouter);
app.use('/api/entertainment', entertainmentRouter);
app.use('/api/connectivity', connectivityRouter);
app.use('/api/gj-studio', gjStudioRouter);
app.use('/api/suite51', suite51Router);
app.use('/api/master-studio', masterStudioRouter);
app.use('/api/engineering', engineeringRouter);
app.use('/api/app-world', appWorldRouter);
app.use('/api/url-world', urlWorldRouter);
app.use('/api/game-world', gameWorldRouter);
app.use('/api/sports-network', sportsNetworkRouter);
app.use('/api/gova', govaRouter);
app.use('/api/finance-world', financeWorldRouter);
app.use('/api/ultimate-ecosystem', ultimateEcosystemRouter);
app.use('/api/gwn', wildlifeNatureRouter);
app.use('/api/genmart', genmartRouter);
app.use('/api/auth-portal', authPortalRouter);
app.use('/api/auth/oauth', oauthCallbackRouter);
app.use('/api/profile-center', profileCenterRouter);
app.use('/api/health-world', healthWorldRouter);
app.use('/api/ecosystem', assetAuditRouter);
app.use('/api/api-center', apiCenterRouter);

// Auth Sync & Profile
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = (req.user?.email || '').toLowerCase();
    const isOwner = OWNER_EMAILS.includes(email);
    const lastSummary = req.dbUser?.id ? await getUserLastLoginSummary(req.dbUser.id) : { lastLoginAt: null, lastLoginMethod: null };
    res.json({
      user: req.dbUser
        ? {
            ...req.dbUser,
            lastLoginAt: lastSummary.lastLoginAt,
            lastLoginMethod: lastSummary.lastLoginMethod,
          }
        : null,
      isOwner,
      isAdmin:
        isOwner ||
        req.dbUser?.role === 'super_admin' ||
        req.dbUser?.role === 'direktur' ||
        req.dbUser?.role === 'admin_genvar_world' ||
        req.dbUser?.role === 'admin_gjtv',
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Profile fetch failed';
    res.status(500).json({ error: msg });
  }
});

app.patch('/api/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { displayName, bio, creatorProgram, photoUrl } = req.body;
    let safePhotoUrl = req.dbUser.photoUrl;
    if (typeof photoUrl === 'string' && photoUrl.trim()) {
      const trimmed = photoUrl.trim();
      if (
        trimmed.startsWith('data:image/') ||
        trimmed.startsWith('/') ||
        /^https?:\/\//i.test(trimmed)
      ) {
        safePhotoUrl = trimmed;
      } else {
        return res.status(400).json({ error: 'Format URL/foto profil tidak valid.' });
      }
    }

    const updated = await db
      .update(users)
      .set({
        displayName:
          typeof displayName === 'string' && displayName.trim()
            ? displayName.trim()
            : req.dbUser.displayName,
        bio: typeof bio === 'string' ? bio.trim() : req.dbUser.bio,
        creatorProgram:
          typeof creatorProgram === 'string' && creatorProgram.trim()
            ? creatorProgram.trim()
            : req.dbUser.creatorProgram,
        photoUrl: safePhotoUrl,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.dbUser.id))
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'UPDATE_PROFILE',
      'Account',
      'Updated creator/user profile'
    );
    res.json({ user: updated[0] });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

app.get('/api/auth/activity', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const logs = await db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.actorEmail, req.dbUser.email))
      .orderBy(desc(activityLogs.createdAt))
      .limit(30);
    res.json({ activities: logs });
  } catch (error) {
    console.error('Fetch auth activity error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat aktivitas akun.' });
  }
});

// ========================
// SOCIAL MEDIA CENTER
// ========================
app.get('/api/social-links', optionalAuth, async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(socialLinks)
      .orderBy(desc(socialLinks.createdAt));
    res.json({ items: rows });
  } catch (error) {
    console.error('Fetch social links error:', error);
    res.status(500).json({ error: 'Failed to load social links' });
  }
});

app.post('/api/social-links', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { platform, username, profileUrl, oauthConnected } = req.body;
    if (!platform || !username || !profileUrl) {
      return res
        .status(400)
        .json({ error: 'Platform, username, and profile URL are required.' });
    }
    const inserted = await db
      .insert(socialLinks)
      .values({
        userId: req.dbUser.id,
        platform: String(platform).trim(),
        username: String(username).trim(),
        profileUrl: String(profileUrl).trim(),
        oauthConnected: Boolean(oauthConnected),
        isOfficial: true,
      })
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'ADD_SOCIAL_LINK',
      'SocialMedia',
      `Added ${platform} (${username})`
    );
    res.status(201).json({ item: inserted[0] });
  } catch (error) {
    console.error('Create social link error:', error);
    res.status(500).json({ error: 'Failed to save social link' });
  }
});

app.put('/api/social-links/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid social link ID' });
    }
    const existing = await db.select().from(socialLinks).where(eq(socialLinks.id, id)).limit(1);
    if (!existing.length) {
      return res.status(404).json({ error: 'Social link not found' });
    }
    if (existing[0].userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden: Not allowed to edit this social link' });
    }
    const { platform, username, profileUrl, oauthConnected } = req.body;
    const updated = await db
      .update(socialLinks)
      .set({
        platform: platform ? String(platform).trim() : undefined,
        username: username ? String(username).trim() : undefined,
        profileUrl: profileUrl ? String(profileUrl).trim() : undefined,
        oauthConnected:
          typeof oauthConnected === 'boolean' ? oauthConnected : undefined,
        updatedAt: new Date(),
      })
      .where(eq(socialLinks.id, id))
      .returning();

    res.json({ item: updated[0] });
  } catch (error) {
    console.error('Update social link error:', error);
    res.status(500).json({ error: 'Failed to update social link' });
  }
});

app.delete(
  '/api/social-links/:id',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid social link ID' });
      }
      const existing = await db.select().from(socialLinks).where(eq(socialLinks.id, id)).limit(1);
      if (!existing.length) {
        return res.status(404).json({ error: 'Social link not found' });
      }
      if (existing[0].userId !== req.dbUser.id && !isMegaAdminRole(req)) {
        return res.status(403).json({ error: 'Forbidden: Not allowed to delete this social link' });
      }
      await db.delete(socialLinks).where(eq(socialLinks.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete social link error:', error);
      res.status(500).json({ error: 'Failed to delete social link' });
    }
  }
);

// ========================
// GJTV NEWS PORTAL & SITEMAPS
// ========================
async function ensureSeedNews() {
  const existing = await db.select().from(newsArticles).limit(1);
  if (existing.length > 0) return;
  const seedArticles = [
    {
      title:
        'PT GENVAR WORLD Resmi Meluncurkan Ekosistem Penyiaran Digital GJTV TELEVISIÓN HD',
      subtitle:
        'Integrasi portal redaksi independen, studio produksi film, animasi orisinal Nusantara, serta ruang kreator dalam satu platform terpadu.',
      slug: 'pt-genvar-world-luncurkan-gjtv-television-hd',
      category: 'Teknologi',
      body: 'PT GENVAR WORLD secara resmi memperkenalkan platform GJTV TELEVISIÓN HD sebagai pusat penyiaran dan kreativitas digital generasi baru di Indonesia. Platform ini menggabungkan lini GJ STUDIO, GJTV NEWS, GJTV ANIMATION, serta inisiatif pelestarian alam VAR ALAM NUSANTARA.\n\nMelalui infrastruktur berbasis cloud dan standar produksi penyiaran resolusi tinggi, para jurnalis, sineas, animator, serta kreator lokal kini memiliki akses ke perangkat kerja terintegrasi dari tahap penulisan naskah hingga distribusi.\n\nRedaksi GJTV menegaskan komitmen terhadap jurnalisme terverifikasi dengan mencantumkan identitas penulis, sumber primer yang dapat diaudit, serta proses pemeriksaan fakta sebelum publikasi.',
      journalistName: 'Redaksi Utama GJTV',
      sourceInfo: 'Siaran Pers Resmi PT GENVAR WORLD — Biro Pusat Jakarta',
      tags: 'GJTV,PT GENVAR WORLD,Teknologi Penyiaran,Indonesia',
      mediaImageUrl: '',
      mediaVideoUrl: '',
      status: 'published',
      factChecked: true,
      revisionCount: 1,
    },
    {
      title:
        'VAR ALAM NUSANTARA: Dokumentasi Konservasi Hutan Tropis dan Ekosistem Pesisir Nusantara',
      subtitle:
        'Program dokumenter lingkungan dan pemetaan spasial 3D mendokumentasikan keanekaragaman hayati dari Sumatra hingga Papua.',
      slug: 'var-alam-nusantara-dokumentasi-konservasi-hutan-tropis',
      category: 'Lingkungan',
      body: 'Divisi VAR ALAM NUSANTARA di bawah naungan PT GENVAR WORLD memulai ekspedisi dokumentasi visual resolusi tinggi untuk memetakan kawasan konservasi hutan tropis dan terumbu karang di kepulauan Indonesia.\n\nTim produksi dokumenter GJTV menggunakan pemetaan geospasial dan perekaman audio lapangan untuk menghadirkan laporan mendalam yang dapat diakses oleh peneliti, pelajar, serta masyarakat luas.\n\nSeluruh data lokasi dan narasi ilmiah diverifikasi bersama mitra peneliti ekologi regional sebelum ditayangkan di kanal GJTV Documentary.',
      journalistName: 'Tim Liputan Lingkungan GJTV',
      sourceInfo: 'Laporan Lapangan Biro Ekologi Nusantara & Arsip Dokumenter GJTV',
      tags: 'Var Alam Nusantara,Lingkungan,Konservasi,Dokumenter',
      mediaImageUrl: '',
      mediaVideoUrl: '',
      status: 'published',
      factChecked: true,
      revisionCount: 1,
    },
    {
      title:
        'Kebangkitan Studio Animasi Orisinal Nusantara: Membangun Kekayaan Intelektual Lokal Berkualitas Global',
      subtitle:
        'GJTV Animation Studio membuka ruang produksi 2D dan 3D bagi animator muda untuk menciptakan karakter orisinal berdaya saing internasional.',
      slug: 'kebangkitan-studio-animasi-orisinal-nusantara-gjtv',
      category: 'Film dan Musik',
      body: 'Industri animasi nasional memasuki babak baru dengan hadirnya perangkat pembuatan karakter, rigging kerangka, dan lini masa animasi langsung di peramban melalui GJTV Animation Studio.\n\nBerbeda dari pola alih daya semata, GJTV mendorong penciptaan kekayaan intelektual (IP) orisinal berakar pada budaya dan imajinasi Nusantara yang siap tayang di jaringan televisi maupun platform digital.',
      journalistName: 'Biro Seni & Produksi GJTV',
      sourceInfo: 'Wawancara Internal Divisi GJTV Animation Studio',
      tags: 'Animasi,IP Orisinal,GJTV Animation,Industri Kreatif',
      mediaImageUrl: '',
      mediaVideoUrl: '',
      status: 'published',
      factChecked: true,
      revisionCount: 1,
    },
  ];

  for (const item of seedArticles) {
    await db.insert(newsArticles).values(item).onConflictDoNothing();
  }
}

app.get('/api/news', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedNews();
    const statusParam = String(req.query.status || 'published');
    const categoryParam = String(req.query.category || '');

    let rows = await db
      .select()
      .from(newsArticles)
      .orderBy(desc(newsArticles.publishedAt));

    const isEditor =
      req.dbUser &&
      ['super_admin', 'admin_gjtv', 'news_editor'].includes(req.dbUser.role);

    if (!isEditor && statusParam !== 'published') {
      rows = rows.filter((r) => r.status === 'published');
    } else if (statusParam !== 'all') {
      rows = rows.filter((r) => r.status === statusParam);
    }

    if (categoryParam && categoryParam !== 'Semua') {
      rows = rows.filter((r) => r.category === categoryParam);
    }

    res.json({ articles: rows });
  } catch (error) {
    console.error('Fetch news error:', error);
    res.status(500).json({ error: 'Failed to load news articles' });
  }
});

app.post('/api/news', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      title,
      subtitle,
      category,
      body,
      journalistName,
      sourceInfo,
      tags,
      mediaImageUrl,
      mediaVideoUrl,
      status,
      factChecked,
      scheduledFor,
    } = req.body;

    if (!title || !body || !journalistName || !sourceInfo || !category) {
      return res.status(400).json({
        error:
          'Judul, kategori, isi berita, nama wartawan, dan sumber informasi wajib diisi.',
      });
    }

    const baseSlug = String(title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 64);
    const slug = `${baseSlug}-${Date.now().toString(36)}`;

    const inserted = await db
      .insert(newsArticles)
      .values({
        authorId: req.dbUser.id,
        title: String(title).trim(),
        subtitle: String(subtitle || '').trim(),
        slug,
        category: String(category).trim(),
        body: String(body).trim(),
        journalistName: String(journalistName).trim(),
        sourceInfo: String(sourceInfo).trim(),
        tags: String(tags || '').trim(),
        mediaImageUrl: String(mediaImageUrl || ''),
        mediaVideoUrl: String(mediaVideoUrl || ''),
        status: ['draft', 'scheduled', 'published', 'archived'].includes(status)
          ? status
          : 'published',
        factChecked: Boolean(factChecked),
        scheduledFor: String(scheduledFor || ''),
        publishedAt: new Date(),
      })
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'CREATE_NEWS',
      'GJTV News',
      `Created article: ${title}`
    );
    res.status(201).json({ article: inserted[0] });
  } catch (error) {
    console.error('Create news error:', error);
    res.status(500).json({ error: 'Failed to save news article' });
  }
});

app.put('/api/news/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid article ID' });
    }
    const existing = await db
      .select()
      .from(newsArticles)
      .where(eq(newsArticles.id, id))
      .limit(1);
    if (!existing.length) {
      return res.status(404).json({ error: 'Article not found' });
    }
    const prev = existing[0];
    const isNewsModerator =
      isMegaAdminRole(req) || ['news_editor', 'editor'].includes(req.dbUser.role);
    if (prev.authorId !== req.dbUser.id && !isNewsModerator) {
      return res.status(403).json({ error: 'Forbidden: Editor or author access required' });
    }
    const {
      title,
      subtitle,
      category,
      body,
      journalistName,
      sourceInfo,
      tags,
      mediaImageUrl,
      mediaVideoUrl,
      status,
      factChecked,
      scheduledFor,
    } = req.body;

    const updated = await db
      .update(newsArticles)
      .set({
        title: title ?? prev.title,
        subtitle: subtitle ?? prev.subtitle,
        category: category ?? prev.category,
        body: body ?? prev.body,
        journalistName: journalistName ?? prev.journalistName,
        sourceInfo: sourceInfo ?? prev.sourceInfo,
        tags: tags ?? prev.tags,
        mediaImageUrl: mediaImageUrl ?? prev.mediaImageUrl,
        mediaVideoUrl: mediaVideoUrl ?? prev.mediaVideoUrl,
        status: status ?? prev.status,
        factChecked:
          typeof factChecked === 'boolean' ? factChecked : prev.factChecked,
        scheduledFor: scheduledFor ?? prev.scheduledFor,
        revisionCount: prev.revisionCount + 1,
        updatedAt: new Date(),
      })
      .where(eq(newsArticles.id, id))
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'REVISE_NEWS',
      'GJTV News',
      `Revised article #${id} (rev ${prev.revisionCount + 1})`
    );
    res.json({ article: updated[0] });
  } catch (error) {
    console.error('Update news error:', error);
    res.status(500).json({ error: 'Failed to update article' });
  }
});

app.get('/api/news/:id/comments', async (req, res) => {
  try {
    const articleId = Number(req.params.id);
    const comments = await db
      .select()
      .from(newsComments)
      .where(eq(newsComments.articleId, articleId))
      .orderBy(desc(newsComments.createdAt));
    res.json({ comments });
  } catch (error) {
    console.error('Fetch comments error:', error);
    res.status(500).json({ error: 'Failed to load comments' });
  }
});

app.post('/api/news/:id/comments', async (req, res) => {
  try {
    const articleId = Number(req.params.id);
    const { authorName, content } = req.body;
    if (!authorName || !content) {
      return res.status(400).json({ error: 'Nama dan komentar wajib diisi.' });
    }
    const inserted = await db
      .insert(newsComments)
      .values({
        articleId,
        authorName: String(authorName).trim(),
        content: String(content).trim(),
        moderationStatus: 'pending',
      })
      .returning();
    res.status(201).json({ comment: inserted[0] });
  } catch (error) {
    console.error('Create comment error:', error);
    res.status(500).json({ error: 'Failed to submit comment' });
  }
});

app.patch(
  '/api/news/comments/:commentId',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
      const isNewsModerator =
        isMegaAdminRole(req) || ['news_editor', 'editor', 'moderator'].includes(req.dbUser.role);
      if (!isNewsModerator) {
        return res.status(403).json({ error: 'Forbidden: News moderator access required' });
      }
      const commentId = Number(req.params.commentId);
      const { moderationStatus } = req.body;
      const updated = await db
        .update(newsComments)
        .set({
          moderationStatus: ['approved', 'rejected', 'pending'].includes(
            moderationStatus
          )
            ? moderationStatus
            : 'pending',
        })
        .where(eq(newsComments.id, commentId))
        .returning();
      res.json({ comment: updated[0] });
    } catch (error) {
      console.error('Moderate comment error:', error);
      res.status(500).json({ error: 'Failed to moderate comment' });
    }
  }
);

// Dynamic XML Sitemaps for Google Search Console & Google News
app.get('/sitemap.xml', async (req, res) => {
  try {
    const baseUrl =
      process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const published = await db
      .select()
      .from(newsArticles)
      .where(eq(newsArticles.status, 'published'))
      .orderBy(desc(newsArticles.publishedAt));

    const urls = published
      .map(
        (a) =>
          `<url><loc>${baseUrl}/news/${a.slug}</loc><lastmod>${new Date(
            a.updatedAt
          ).toISOString()}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`
      )
      .join('');

    res.header('Content-Type', 'application/xml');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${baseUrl}/</loc><priority>1.0</priority></url>${urls}</urlset>`
    );
  } catch {
    res.status(500).send('Failed to generate sitemap');
  }
});

app.get('/news-sitemap.xml', async (req, res) => {
  try {
    const baseUrl =
      process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const published = await db
      .select()
      .from(newsArticles)
      .where(eq(newsArticles.status, 'published'))
      .orderBy(desc(newsArticles.publishedAt));

    const items = published
      .map(
        (a) =>
          `<url><loc>${baseUrl}/news/${a.slug}</loc><news:news><news:publication><news:name>GJTV NEWS</news:name><news:language>id</news:language></news:publication><news:publication_date>${new Date(
            a.publishedAt
          ).toISOString()}</news:publication_date><news:title>${a.title.replace(
            /[&<>]/g,
            ''
          )}</news:title></news:news></url>`
      )
      .join('');

    res.header('Content-Type', 'application/xml');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${items}</urlset>`
    );
  } catch {
    res.status(500).send('Failed to generate news sitemap');
  }
});

// ========================
// STUDIO PROJECTS (Movie, Animation, Opening TV, Map 3D, Drawing, Design, Audio/Broadcast)
// ========================
app.get('/api/projects', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const moduleFilter = String(req.query.module || '');
    let rows = await db
      .select()
      .from(studioProjects)
      .orderBy(desc(studioProjects.updatedAt));

    rows = rows.filter((r) => {
      if (r.visibility === 'public') return true;
      return req.dbUser && r.ownerId === req.dbUser.id;
    });

    if (moduleFilter) {
      rows = rows.filter((r) => r.module === moduleFilter);
    }

    res.json({ projects: rows });
  } catch (error) {
    console.error('Fetch projects error:', error);
    res.status(500).json({ error: 'Failed to load studio projects' });
  }
});

app.post('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { module, title, category, summary, dataJson, thumbnailData, visibility } =
      req.body;
    if (!module || !title) {
      return res.status(400).json({ error: 'Module and title are required' });
    }
    const inserted = await db
      .insert(studioProjects)
      .values({
        ownerId: req.dbUser.id,
        module: String(module),
        title: String(title).trim(),
        category: String(category || 'General'),
        summary: String(summary || ''),
        dataJson: (dataJson as Record<string, unknown>) || {},
        thumbnailData: String(thumbnailData || ''),
        visibility: visibility === 'private' ? 'private' : 'public',
      })
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'SAVE_PROJECT',
      String(module),
      `Saved project: ${title}`
    );
    res.status(201).json({ project: inserted[0] });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ error: 'Failed to save studio project' });
  }
});

app.delete('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(studioProjects)
      .where(eq(studioProjects.id, id))
      .limit(1);
    if (!existing.length) {
      return res.status(404).json({ error: 'Project not found' });
    }
    const isAdmin = ['super_admin', 'admin_gjtv'].includes(req.dbUser.role);
    if (existing[0].ownerId !== req.dbUser.id && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(studioProjects).where(eq(studioProjects.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

// ========================
// GJTV MUSEUM — PRIVATE COLLECTION (Owner/Admin Only)
// ========================
app.get(
  '/api/museum',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      const items = await db
        .select()
        .from(museumItems)
        .orderBy(desc(museumItems.createdAt));
      res.json({ items });
    } catch (error) {
      console.error('Museum fetch error:', error);
      res.status(500).json({ error: 'Failed to load private museum archive' });
    }
  }
);

app.post(
  '/api/museum',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { title, category, year, description, personalNote, mediaUrl, albumName } =
        req.body;
      if (!title || !category) {
        return res.status(400).json({ error: 'Title and category are required' });
      }
      const inserted = await db
        .insert(museumItems)
        .values({
          ownerUid: req.user!.uid,
          title: String(title).trim(),
          category: String(category).trim(),
          year: String(year || '2026'),
          description: String(description || ''),
          personalNote: String(personalNote || ''),
          mediaUrl: String(mediaUrl || ''),
          albumName: String(albumName || 'Primary Archive'),
        })
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADD_MUSEUM_ITEM',
        'GJTV Museum',
        `Added museum item: ${title}`
      );
      res.status(201).json({ item: inserted[0] });
    } catch (error) {
      console.error('Museum create error:', error);
      res.status(500).json({ error: 'Failed to add museum item' });
    }
  }
);

app.delete(
  '/api/museum/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(museumItems).where(eq(museumItems.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Museum delete error:', error);
      res.status(500).json({ error: 'Failed to delete museum item' });
    }
  }
);

// ========================
// GENVAR BUSINESS — PRIVATE (Authorized Co-Owners Only)
// ========================
app.get(
  '/api/private-business',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      const records = await db
        .select()
        .from(privateBusinessRecords)
        .orderBy(desc(privateBusinessRecords.createdAt));
      res.json({ records });
    } catch (error) {
      console.error('Private business fetch error:', error);
      res.status(500).json({ error: 'Failed to load private business vault' });
    }
  }
);

app.post(
  '/api/private-business',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { section, title, content, amountIdr, recordDate, mediaUrl, coOwnerEmail } =
        req.body;
      if (!section || !title || !content) {
        return res
          .status(400)
          .json({ error: 'Section, title, and content are required' });
      }
      const inserted = await db
        .insert(privateBusinessRecords)
        .values({
          ownerUid: req.user!.uid,
          coOwnerEmail: String(coOwnerEmail || ''),
          section: String(section),
          title: String(title).trim(),
          content: String(content).trim(),
          amountIdr: Number(amountIdr) || 0,
          recordDate: String(recordDate || new Date().toISOString().slice(0, 10)),
          mediaUrl: String(mediaUrl || ''),
        })
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADD_PRIVATE_RECORD',
        'Genvar Private Business',
        `Added private record in ${section}`
      );
      res.status(201).json({ record: inserted[0] });
    } catch (error) {
      console.error('Private business create error:', error);
      res.status(500).json({ error: 'Failed to save private record' });
    }
  }
);

app.delete(
  '/api/private-business/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await db
        .delete(privateBusinessRecords)
        .where(eq(privateBusinessRecords.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Private business delete error:', error);
      res.status(500).json({ error: 'Failed to delete private record' });
    }
  }
);

// ========================
// CREATOR & MONETIZATION LEDGER
// ========================
app.get('/api/creator/directory', async (_req, res) => {
  try {
    const allUsers = await listAllUsers();
    res.json({
      creators: allUsers.map((u) => ({
        id: u.id,
        displayName: u.displayName,
        photoUrl: u.photoUrl,
        creatorTier: u.creatorTier,
        creatorProgram: u.creatorProgram,
        bio: u.bio,
        followersCount: u.followersCount,
      })),
    });
  } catch (error) {
    console.error('Creator directory error:', error);
    res.status(500).json({ error: 'Failed to load creator directory' });
  }
});

app.get(
  '/api/creator/transactions',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
      const isFinance = ['super_admin', 'admin_gjtv', 'finance_admin'].includes(
        req.dbUser.role
      );
      const rows = isFinance
        ? await db
            .select()
            .from(creatorTransactions)
            .orderBy(desc(creatorTransactions.createdAt))
        : await db
            .select()
            .from(creatorTransactions)
            .where(eq(creatorTransactions.creatorId, req.dbUser.id))
            .orderBy(desc(creatorTransactions.createdAt));

      res.json({ transactions: rows });
    } catch (error) {
      console.error('Transactions fetch error:', error);
      res.status(500).json({ error: 'Failed to load transaction ledger' });
    }
  }
);

app.post(
  '/api/creator/transactions',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
      const { type, description, amountIdr, paymentMethod } = req.body;
      const numericAmount = Number(amountIdr);
      if (!type || !description || !paymentMethod || !Number.isFinite(numericAmount) || numericAmount <= 0) {
        return res
          .status(400)
          .json({ error: 'Data transaksi dan nominal IDR yang valid wajib diisi.' });
      }
      const refCode = `GJTV-${Date.now().toString(36).toUpperCase()}`;
      const inserted = await db
        .insert(creatorTransactions)
        .values({
          creatorId: req.dbUser.id,
          type: String(type),
          description: String(description).trim(),
          amountIdr: Math.round(numericAmount),
          paymentMethod: String(paymentMethod),
          referenceCode: refCode,
          status: 'pending',
        })
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'RECORD_TRANSACTION',
        'Creator Monetization',
        `Ref ${refCode} · IDR ${Math.round(numericAmount)}`
      );
      res.status(201).json({ transaction: inserted[0] });
    } catch (error) {
      console.error('Transaction create error:', error);
      res.status(500).json({ error: 'Failed to record transaction' });
    }
  }
);

// ========================
// ADMIN & RBAC MANAGEMENT
// ========================
app.get(
  '/api/admin/overview',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      const [allUsers, logs, projects, articles, transactions] =
        await Promise.all([
          listAllUsers(),
          db
            .select()
            .from(activityLogs)
            .orderBy(desc(activityLogs.createdAt))
            .limit(50),
          db.select().from(studioProjects),
          db.select().from(newsArticles),
          db.select().from(creatorTransactions),
        ]);

      res.json({
        users: allUsers,
        logs,
        counts: {
          users: allUsers.length,
          projects: projects.length,
          articles: articles.length,
          transactions: transactions.length,
        },
      });
    } catch (error) {
      console.error('Admin overview error:', error);
      res.status(500).json({ error: 'Failed to load admin console' });
    }
  }
);

app.patch(
  '/api/admin/users/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }
      const { role, creatorTier } = req.body;
      if (role !== undefined && !MEGA_ROLES.includes(String(role) as (typeof MEGA_ROLES)[number])) {
        return res.status(400).json({ error: 'Role tidak valid.' });
      }
      const existing = await db.select().from(users).where(eq(users.id, id)).limit(1);
      if (!existing.length) {
        return res.status(404).json({ error: 'User not found' });
      }
      if (
        OWNER_EMAILS.includes(existing[0].email.toLowerCase()) &&
        role &&
        String(role) !== 'super_admin'
      ) {
        return res.status(403).json({ error: 'Peran Owner Utama tidak dapat diturunkan.' });
      }
      const updated = await db
        .update(users)
        .set({
          role: role ? String(role) : undefined,
          creatorTier: creatorTier ? String(creatorTier).slice(0, 40) : undefined,
          updatedAt: new Date(),
        })
        .where(eq(users.id, id))
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_UPDATE_ROLE',
        'Admin RBAC',
        `Updated user #${id} role=${role} tier=${creatorTier}`
      );
      res.json({ user: updated[0] });
    } catch (error) {
      console.error('Admin update user error:', error);
      res.status(500).json({ error: 'Failed to update user permissions' });
    }
  }
);

app.get(
  '/api/admin/backup',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      const [u, s, n, p, m, pb, t] = await Promise.all([
        db.select().from(users),
        db.select().from(socialLinks),
        db.select().from(newsArticles),
        db.select().from(studioProjects),
        db.select().from(museumItems),
        db.select().from(privateBusinessRecords),
        db.select().from(creatorTransactions),
      ]);
      res.json({
        exportedAt: new Date().toISOString(),
        company: 'PT GENVAR WORLD',
        data: {
          users: u,
          socialLinks: s,
          newsArticles: n,
          studioProjects: p,
          museumItems: m,
          privateBusinessRecords: pb,
          creatorTransactions: t,
        },
      });
    } catch (error) {
      console.error('Backup error:', error);
      res.status(500).json({ error: 'Failed to export backup' });
    }
  }
);

// ========================
// OPTIONAL AI CREATIVE ASSIST (Only when user toggles AI ON)
// ========================
app.post('/api/ai/assist', requireAuth, async (req: AuthRequest, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'Layanan AI belum dikonfigurasi pada Secrets server. Anda tetap dapat menggunakan seluruh fitur studio secara manual.',
      });
    }
    const { mode, prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt wajib diisi.' });
    }
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: String(prompt),
      config: {
        systemInstruction: `Anda adalah asisten kreatif profesional untuk PT GENVAR WORLD & GJTV TELEVISIÓN HD (mode: ${
          mode || 'creative'
        }). Berikan output yang ringkas, terstruktur, orisinal, dan bebas dari pelanggaran hak cipta.`,
      },
    });
    res.json({ text: response.text || '' });
  } catch (error: unknown) {
    console.error('Gemini assist error:', error);
    const msg = error instanceof Error ? error.message : 'AI assist failed';
    res.status(500).json({ error: msg });
  }
});

// ========================
// VITE / STATIC SERVING
// ========================
async function startServer() {
  const poolHealth = await ensureHealthyPool();
  console.log('[DB] Startup pool check:', poolHealth, getDatabaseTargetInfo());
  await ensureEntertainmentBootstrap().catch((err) =>
    console.warn('[ENTERTAINMENT] Startup bootstrap warning:', err)
  );
  await ensureConnectivityBootstrap().catch((err) =>
    console.warn('[CONNECTIVITY] Startup bootstrap warning:', err)
  );
  await ensureGjStudioBootstrap().catch((err) =>
    console.warn('[GJ_STUDIO] Startup bootstrap warning:', err)
  );
  await ensureSuite51Bootstrap().catch((err) =>
    console.warn('[SUITE51] Startup bootstrap warning:', err)
  );
  await ensureMasterStudioAndEngineeringBootstrap().catch((err) =>
    console.warn('[MASTER_STUDIO_ENG] Startup bootstrap warning:', err)
  );
  await ensureAppWorldBootstrap().catch((err) =>
    console.warn('[APP_WORLD] Startup bootstrap warning:', err)
  );
  await ensureUrlWorldBootstrap().catch((err) =>
    console.warn('[URL_WORLD] Startup bootstrap warning:', err)
  );
  await ensureGameWorldBootstrap().catch((err) =>
    console.warn('[GAME_WORLD] Startup bootstrap warning:', err)
  );
  await ensureSportsNetworkBootstrap().catch((err) =>
    console.warn('[SPORTS_NETWORK] Startup bootstrap warning:', err)
  );
  await ensureGovaBootstrap().catch((err) =>
    console.warn('[GOVA] Startup bootstrap warning:', err)
  );
  await ensureFinanceWorldBootstrap().catch((err) =>
    console.warn('[GFW] Startup bootstrap warning:', err)
  );
  await ensureUltimateEcosystemBootstrap().catch((err) =>
    console.warn('[ULTIMATE_ECOSYSTEM] Startup bootstrap warning:', err)
  );
  await ensureWildlifeNatureBootstrap().catch((err) =>
    console.warn('[GWN] Startup bootstrap warning:', err)
  );
  await ensureGenmartBootstrap().catch((err) =>
    console.warn('[GENMART] Startup bootstrap warning:', err)
  );
  await ensureAuthPortalBootstrap().catch((err) =>
    console.warn('[AUTH_PORTAL] Startup bootstrap warning:', err)
  );
  await ensureProfileCenterBootstrap().catch((err) =>
    console.warn('[PROFILE_CENTER] Startup bootstrap warning:', err)
  );
  await ensureHealthWorldBootstrap().catch((err) =>
    console.warn('[HEALTH_WORLD] Startup bootstrap warning:', err)
  );
  await syncApiCenterToDatabase().catch((err) =>
    console.warn('[API_CENTER] Startup registry sync warning:', err)
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    if (process.env.NODE_ENV === 'production' && !hasStrongSessionSecretConfigured()) {
      console.warn(
        '[SECURITY WARNING] CONNECT_SESSION_SECRET belum disetel (>= 32 karakter acak) di environment produksi!'
      );
    }
    console.log(
      `PT GENVAR WORLD — GJTV TELEVISIÓN HD server listening on http://0.0.0.0:${PORT}`
    );
    startSchedulerWorker();
  });

  attachGamingWebSocketServer(httpServer);
}

startServer();
