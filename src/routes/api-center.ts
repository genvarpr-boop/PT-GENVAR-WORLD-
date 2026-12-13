import { Router } from 'express';
import { getDatabaseTargetInfo } from '../db/index.ts';
import { logActivity } from '../db/users.ts';
import {
  getAllApiProviderStatuses,
  hasGeminiConfigured,
  resolveGoogleMapsKey,
  runLiveProviderTest,
  syncApiCenterToDatabase,
} from '../lib/api-center-engine.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';

export const apiCenterRouter = Router();

// Public non-secret ecosystem capability booleans (never leaks keys, previews, or env var names)
apiCenterRouter.get('/public-capabilities', optionalAuth, async (_req, res) => {
  try {
    const overview = await getAllApiProviderStatuses();
    const dbInfo = getDatabaseTargetInfo();
    res.json({
      ok: true,
      publicAccessFree: true,
      serverManagedOnly: true,
      capabilities: {
        aiActive: hasGeminiConfigured(),
        mapsActive: Boolean(resolveGoogleMapsKey()),
        databaseActive: Boolean(dbInfo.driver),
        firebaseAuthActive: overview.summary.firebaseActive,
        whatsappLinkActive: true,
        nasaOpenApiActive: true,
        pwaReady: true,
      },
      summary: {
        totalModulesSupported: 95,
        connectedProvidersCount: overview.summary.connectedOrActive,
      },
    });
  } catch (error) {
    console.error('[API_CENTER] public capabilities error:', error);
    res.status(500).json({ error: 'Gagal memeriksa kapabilitas ekosistem publik.' });
  }
});

// Owner / Super Admin ONLY: Full GENVAR API CENTER status overview + masked owner preview
apiCenterRouter.get(
  '/overview',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      const sync = await syncApiCenterToDatabase();
      const overview = await getAllApiProviderStatuses();
      res.json({
        ok: true,
        sync,
        ...overview,
      });
    } catch (error) {
      console.error('[API_CENTER] overview error:', error);
      res.status(500).json({ error: 'Gagal memuat status GENVAR API CENTER.' });
    }
  }
);

// Owner / Super Admin ONLY: Force synchronize secrets registry with PostgreSQL provider tables
apiCenterRouter.post(
  '/sync',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const sync = await syncApiCenterToDatabase();
      const overview = await getAllApiProviderStatuses();
      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'API_CENTER_SYNC',
        'GENVAR API CENTER',
        `Synced devAssets=${sync.updatedDeveloperAssets}, connect=${sync.updatedConnectProviders}`
      );
      res.json({
        ok: true,
        sync,
        ...overview,
      });
    } catch (error) {
      console.error('[API_CENTER] sync error:', error);
      res.status(500).json({ error: 'Gagal menyinkronkan status API ke database.' });
    }
  }
);

// Owner / Super Admin ONLY: Run live non-destructive connection test for a specific provider
apiCenterRouter.post(
  '/test/:providerKey',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const providerKey = String(req.params.providerKey || '').trim();
      if (!/^[a-z0-9_]{2,48}$/.test(providerKey)) {
        return res.status(400).json({ error: 'Format providerKey tidak valid.' });
      }
      const result = await runLiveProviderTest(providerKey);
      const overview = await getAllApiProviderStatuses();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'API_CENTER_LIVE_TEST',
        'GENVAR API CENTER',
        `${providerKey} -> ${result.status}`
      );

      res.json({
        ok: true,
        providerKey,
        result,
        ...overview,
      });
    } catch (error) {
      console.error('[API_CENTER] live test error:', error);
      res.status(500).json({ error: 'Gagal menguji koneksi penyedia API.' });
    }
  }
);
