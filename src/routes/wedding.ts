import { Router } from 'express';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  users,
  weddingBookings,
  weddingEvents,
  weddingGalleries,
  weddingGuests,
  weddingInvitations,
  weddingLiveStreams,
  weddingMessages,
  weddingPayments,
  weddingProfiles,
  weddingReviews,
  weddingRsvp,
  weddingServices,
  weddingSettings,
  weddingSubscriptions,
  weddingTemplates,
  weddingVendors,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  ensureWeddingBootstrap,
  generateRealQrDataUrl,
  getWeddingPaymentGateways,
  validateSafeWeddingUrl,
} from '../lib/wedding-engine.ts';
import {
  WEDDING_EVENT_TYPES,
  WEDDING_SUBSCRIPTION_PLANS,
  WEDDING_VENDOR_CATEGORIES,
} from '../lib/wedding-seed-data.ts';

export const weddingRouter = Router();

function makeSlug(text: string): string {
  return (
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || `wedding-${Date.now()}`
  );
}

// ========================
// PUBLIC BOOTSTRAP & CATALOG
// ========================
weddingRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureWeddingBootstrap();

    const [
      settingsRows,
      templates,
      vendors,
      services,
      publicGalleries,
      showcaseInvitations,
      reviews,
    ] = await Promise.all([
      db.select().from(weddingSettings).limit(1),
      db
        .select()
        .from(weddingTemplates)
        .where(eq(weddingTemplates.isActive, true))
        .orderBy(weddingTemplates.sortOrder, weddingTemplates.id),
      db
        .select()
        .from(weddingVendors)
        .where(eq(weddingVendors.isActive, true))
        .orderBy(desc(weddingVendors.rating), weddingVendors.id),
      db
        .select()
        .from(weddingServices)
        .where(eq(weddingServices.isActive, true))
        .orderBy(weddingServices.id),
      db
        .select()
        .from(weddingGalleries)
        .where(eq(weddingGalleries.isPublic, true))
        .orderBy(desc(weddingGalleries.id))
        .limit(40),
      db
        .select({
          id: weddingInvitations.id,
          slug: weddingInvitations.slug,
          title: weddingInvitations.title,
          templateSlug: weddingInvitations.templateSlug,
          akadDate: weddingInvitations.akadDate,
          resepsiDate: weddingInvitations.resepsiDate,
          akadVenue: weddingInvitations.akadVenue,
          isSampleDemo: weddingInvitations.isSampleDemo,
          viewsCount: weddingInvitations.viewsCount,
          profileId: weddingInvitations.profileId,
        })
        .from(weddingInvitations)
        .where(eq(weddingInvitations.isPublished, true))
        .orderBy(desc(weddingInvitations.id))
        .limit(12),
      db
        .select()
        .from(weddingReviews)
        .orderBy(desc(weddingReviews.id))
        .limit(30),
    ]);

    let myData = null;
    if (req.dbUser) {
      const uid = req.dbUser.id;
      const [
        myProfiles,
        myInvitations,
        myEvents,
        myBookings,
        myPayments,
        mySubscriptions,
        myStreams,
        myVendors,
      ] = await Promise.all([
        db.select().from(weddingProfiles).where(eq(weddingProfiles.userId, uid)).orderBy(desc(weddingProfiles.id)),
        db.select().from(weddingInvitations).where(eq(weddingInvitations.userId, uid)).orderBy(desc(weddingInvitations.id)),
        db.select().from(weddingEvents).where(eq(weddingEvents.userId, uid)).orderBy(desc(weddingEvents.id)),
        db.select().from(weddingBookings).where(eq(weddingBookings.userId, uid)).orderBy(desc(weddingBookings.id)),
        db.select().from(weddingPayments).where(eq(weddingPayments.userId, uid)).orderBy(desc(weddingPayments.id)),
        db.select().from(weddingSubscriptions).where(eq(weddingSubscriptions.userId, uid)).orderBy(desc(weddingSubscriptions.id)),
        db.select().from(weddingLiveStreams).where(eq(weddingLiveStreams.userId, uid)).orderBy(desc(weddingLiveStreams.id)),
        db.select().from(weddingVendors).where(eq(weddingVendors.ownerUserId, uid)).orderBy(desc(weddingVendors.id)),
      ]);
      myData = {
        profiles: myProfiles,
        invitations: myInvitations,
        events: myEvents,
        bookings: myBookings,
        payments: myPayments,
        subscriptions: mySubscriptions,
        liveStreams: myStreams,
        myVendors,
      };
    }

    res.json({
      settings: settingsRows[0] || null,
      templates,
      vendorCategories: WEDDING_VENDOR_CATEGORIES,
      eventTypes: WEDDING_EVENT_TYPES,
      subscriptionPlans: WEDDING_SUBSCRIPTION_PLANS,
      vendors,
      services,
      publicGalleries,
      showcaseInvitations,
      reviews,
      paymentGateways: getWeddingPaymentGateways(),
      myData,
    });
  } catch (err: unknown) {
    console.error('[Wedding bootstrap error]:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memuat GENVAR WEDDING' });
  }
});

// ========================
// REAL QR CODE GENERATOR
// ========================
weddingRouter.get('/qrcode', async (req, res) => {
  try {
    const rawTarget = String(req.query.text || '').trim();
    if (!rawTarget || rawTarget.length > 600) {
      return res.status(400).json({ error: 'Parameter text QR tidak valid.' });
    }
    const dataUrl = await generateRealQrDataUrl(rawTarget);
    res.json({ dataUrl, text: rawTarget });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal membuat QR Code' });
  }
});

// ========================
// PUBLIC INVITATION READER (/wedding/<slug>)
// Strictly excludes private guest roster (emails/phones)!
// ========================
weddingRouter.get('/invitations/:slug', async (req, res) => {
  try {
    await ensureWeddingBootstrap();
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const [inv] = await db
      .select()
      .from(weddingInvitations)
      .where(eq(weddingInvitations.slug, slug))
      .limit(1);

    if (!inv || !inv.isPublished) {
      return res.status(404).json({ error: 'Undangan tidak ditemukan atau masih berupa draf privat.' });
    }

    // Increment view counter cleanly
    await db
      .update(weddingInvitations)
      .set({ viewsCount: sql`${weddingInvitations.viewsCount} + 1` })
      .where(eq(weddingInvitations.id, inv.id))
      .catch(() => {});

    const [profileRows, templateRows, messages, rsvps, galleries, streams] = await Promise.all([
      inv.profileId
        ? db.select().from(weddingProfiles).where(eq(weddingProfiles.id, inv.profileId)).limit(1)
        : Promise.resolve([]),
      db.select().from(weddingTemplates).where(eq(weddingTemplates.slug, inv.templateSlug)).limit(1),
      db
        .select()
        .from(weddingMessages)
        .where(and(eq(weddingMessages.invitationId, inv.id), eq(weddingMessages.isApproved, true)))
        .orderBy(desc(weddingMessages.id))
        .limit(60),
      db
        .select({
          attendanceStatus: weddingRsvp.attendanceStatus,
          guestsCount: weddingRsvp.guestsCount,
        })
        .from(weddingRsvp)
        .where(eq(weddingRsvp.invitationId, inv.id)),
      db
        .select()
        .from(weddingGalleries)
        .where(and(eq(weddingGalleries.invitationId, inv.id), eq(weddingGalleries.isPublic, true)))
        .orderBy(desc(weddingGalleries.id))
        .limit(30),
      db
        .select({
          streamKey: weddingLiveStreams.streamKey,
          title: weddingLiveStreams.title,
          privacyMode: weddingLiveStreams.privacyMode,
          isLive: weddingLiveStreams.isLive,
          streamUrl: weddingLiveStreams.streamUrl,
          replayUrl: weddingLiveStreams.replayUrl,
        })
        .from(weddingLiveStreams)
        .where(eq(weddingLiveStreams.invitationId, inv.id))
        .limit(1),
    ]);

    const summary = {
      totalResponses: rsvps.length,
      attendingGuests: rsvps
        .filter((r) => r.attendanceStatus === 'hadir')
        .reduce((acc, r) => acc + Math.max(1, r.guestsCount), 0),
    };

    const inviteUrl = `${req.protocol}://${req.get('host')}/?wedding=${encodeURIComponent(inv.slug)}`;
    const qrDataUrl = await generateRealQrDataUrl(inviteUrl).catch(() => '');

    const publicStream = streams[0]
      ? {
          streamKey: streams[0].streamKey,
          title: streams[0].title,
          privacyMode: streams[0].privacyMode,
          isLive: streams[0].isLive,
          streamUrl: streams[0].privacyMode === 'public' ? streams[0].streamUrl : '',
          replayUrl: streams[0].privacyMode === 'public' ? streams[0].replayUrl : '',
        }
      : null;

    res.json({
      invitation: inv,
      profile: profileRows[0] || null,
      template: templateRows[0] || null,
      messages,
      rsvpSummary: summary,
      galleries,
      liveStream: publicStream,
      shareUrl: inviteUrl,
      qrDataUrl,
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memuat undangan' });
  }
});

// ========================
// PUBLIC GUEST RSVP & DIGITAL WISHES
// ========================
weddingRouter.post('/invitations/:slug/rsvp', async (req, res) => {
  try {
    await ensureWeddingBootstrap();
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const [inv] = await db
      .select()
      .from(weddingInvitations)
      .where(eq(weddingInvitations.slug, slug))
      .limit(1);

    if (!inv || !inv.isPublished) {
      return res.status(404).json({ error: 'Undangan tidak ditemukan.' });
    }

    const guestName = String(req.body.guestName || '').trim().slice(0, 80);
    const attendanceStatus = ['hadir', 'tidak_hadir', 'ragu'].includes(String(req.body.attendanceStatus))
      ? String(req.body.attendanceStatus)
      : 'hadir';
    const guestsCount = Math.min(10, Math.max(1, Number(req.body.guestsCount) || 1));
    const eventChoice = String(req.body.eventChoice || 'Akad & Resepsi').trim().slice(0, 60);
    const relationship = String(req.body.relationship || 'Tamu Undangan').trim().slice(0, 50);
    const notes = String(req.body.notes || '').trim().slice(0, 400);
    const inviteToken = String(req.body.inviteToken || '').trim();

    if (!guestName) {
      return res.status(400).json({ error: 'Nama tamu wajib diisi.' });
    }

    let matchedGuestId: number | null = null;
    let checkinToken = `RSVP-${inv.id}-${Date.now().toString(36).toUpperCase()}`;

    if (inviteToken) {
      const [g] = await db
        .select()
        .from(weddingGuests)
        .where(and(eq(weddingGuests.invitationId, inv.id), eq(weddingGuests.inviteToken, inviteToken)))
        .limit(1);
      if (g) {
        matchedGuestId = g.id;
        checkinToken = g.inviteToken;
        await db
          .update(weddingGuests)
          .set({ rsvpStatus: attendanceStatus, attendeesCount: guestsCount })
          .where(eq(weddingGuests.id, g.id));
      }
    }

    const [savedRsvp] = await db
      .insert(weddingRsvp)
      .values({
        invitationId: inv.id,
        guestId: matchedGuestId,
        guestName,
        attendanceStatus,
        guestsCount,
        eventChoice,
        notes,
        checkinToken,
      })
      .returning();

    let savedMessage = null;
    if (notes) {
      const [m] = await db
        .insert(weddingMessages)
        .values({
          invitationId: inv.id,
          senderName: guestName,
          relationship,
          message: notes,
          isApproved: true,
        })
        .returning();
      savedMessage = m;
    }

    const qrDataUrl = await generateRealQrDataUrl(checkinToken).catch(() => '');
    res.status(201).json({ rsvp: savedRsvp, message: savedMessage, checkinToken, qrDataUrl });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal mengirim RSVP' });
  }
});

// ========================
// PUBLIC AMPLOP DIGITAL (No Sensitive Card Info)
// ========================
weddingRouter.post('/invitations/:slug/gift', async (req, res) => {
  try {
    await ensureWeddingBootstrap();
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const [inv] = await db
      .select()
      .from(weddingInvitations)
      .where(eq(weddingInvitations.slug, slug))
      .limit(1);
    if (!inv) return res.status(404).json({ error: 'Undangan tidak ditemukan.' });

    const senderName = String(req.body.senderName || '').trim().slice(0, 80);
    const amountIdr = Math.max(10000, Math.min(500_000_000, Number(req.body.amountIdr) || 0));
    const paymentMethod = String(req.body.paymentMethod || 'bank_transfer_manual').slice(0, 40);
    const proofNote = String(req.body.proofNote || '').trim().slice(0, 300);

    if (!senderName) return res.status(400).json({ error: 'Nama pengirim amplop wajib diisi.' });

    const gateways = getWeddingPaymentGateways();
    if (paymentMethod === 'qris_va_online' && !gateways.onlineGatewayConfigured) {
      return res.status(400).json({
        error: 'Gateway QRIS/VA otomatis belum dikonfigurasi pada Secrets server. Gunakan konfirmasi transfer manual.',
      });
    }

    const referenceCode = `GIFT-${Date.now().toString(36).toUpperCase()}`;
    const [payment] = await db
      .insert(weddingPayments)
      .values({
        invitationId: inv.id,
        paymentKind: 'amplop_digital',
        senderOrPayerName: senderName,
        amountIdr,
        paymentMethod,
        gatewayProvider: gateways.onlineGatewayConfigured && paymentMethod === 'qris_va_online'
          ? gateways.configuredProviders[0]
          : 'manual_confirmation',
        referenceCode,
        proofNoteOrUrl: proofNote,
        paymentStatus: 'awaiting_confirmation',
      })
      .returning();

    res.status(201).json({ payment });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal mencatat amplop digital' });
  }
});

// ========================
// AUTHENTICATED COUPLE PROFILE & INVITATION STUDIO
// ========================
weddingRouter.post('/invitations', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureWeddingBootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });

    const uid = req.dbUser.id;
    const groomName = String(req.body.groomName || '').trim();
    const brideName = String(req.body.brideName || '').trim();
    if (!groomName || !brideName) {
      return res.status(400).json({ error: 'Nama lengkap mempelai pria & wanita wajib diisi.' });
    }

    const groomPhotoUrl = validateSafeWeddingUrl(req.body.groomPhotoUrl || '', { allowDataMedia: true });
    const bridePhotoUrl = validateSafeWeddingUrl(req.body.bridePhotoUrl || '', { allowDataMedia: true });
    const couplePhotoUrl = validateSafeWeddingUrl(req.body.couplePhotoUrl || '', { allowDataMedia: true });
    const preweddingVideoUrl = validateSafeWeddingUrl(req.body.preweddingVideoUrl || '', { allowDataMedia: true });
    const customMusicUrl = validateSafeWeddingUrl(req.body.customMusicUrl || '', { allowDataMedia: true });

    let profileId = req.body.profileId ? Number(req.body.profileId) : null;
    if (profileId) {
      const [existingProf] = await db
        .select()
        .from(weddingProfiles)
        .where(and(eq(weddingProfiles.id, profileId), eq(weddingProfiles.userId, uid)))
        .limit(1);
      if (existingProf) {
        await db
          .update(weddingProfiles)
          .set({
            groomName,
            groomParents: String(req.body.groomParents || ''),
            groomInstagram: String(req.body.groomInstagram || ''),
            brideName,
            brideParents: String(req.body.brideParents || ''),
            brideInstagram: String(req.body.brideInstagram || ''),
            coupleTagline: String(req.body.coupleTagline || 'The Wedding Celebration'),
            loveStoryJson: Array.isArray(req.body.loveStoryJson) ? req.body.loveStoryJson : existingProf.loveStoryJson,
            groomPhotoUrl,
            bridePhotoUrl,
            couplePhotoUrl,
            preweddingVideoUrl,
            preferredLanguage: String(req.body.preferredLanguage || 'id'),
            updatedAt: new Date(),
          })
          .where(eq(weddingProfiles.id, existingProf.id));
      } else {
        profileId = null;
      }
    }

    if (!profileId) {
      const [createdProf] = await db
        .insert(weddingProfiles)
        .values({
          userId: uid,
          groomName,
          groomParents: String(req.body.groomParents || ''),
          groomInstagram: String(req.body.groomInstagram || ''),
          brideName,
          brideParents: String(req.body.brideParents || ''),
          brideInstagram: String(req.body.brideInstagram || ''),
          coupleTagline: String(req.body.coupleTagline || 'The Wedding Celebration'),
          loveStoryJson: Array.isArray(req.body.loveStoryJson) ? req.body.loveStoryJson : [],
          groomPhotoUrl,
          bridePhotoUrl,
          couplePhotoUrl,
          preweddingVideoUrl,
          preferredLanguage: String(req.body.preferredLanguage || 'id'),
        })
        .returning();
      profileId = createdProf.id;
    }

    const baseSlug = makeSlug(req.body.slug || `${groomName.split(' ')[0]}-${brideName.split(' ')[0]}`);
    const existingInvId = req.body.invitationId ? Number(req.body.invitationId) : null;

    if (existingInvId) {
      const [ownInv] = await db
        .select()
        .from(weddingInvitations)
        .where(and(eq(weddingInvitations.id, existingInvId), eq(weddingInvitations.userId, uid)))
        .limit(1);
      if (!ownInv) return res.status(403).json({ error: 'Akses undangan ditolak.' });

      const [updated] = await db
        .update(weddingInvitations)
        .set({
          profileId,
          templateSlug: String(req.body.templateSlug || ownInv.templateSlug),
          title: String(req.body.title || `The Wedding of ${groomName} & ${brideName}`),
          openingGreeting: String(req.body.openingGreeting || ownInv.openingGreeting),
          akadDate: String(req.body.akadDate || ownInv.akadDate),
          akadTime: String(req.body.akadTime || ownInv.akadTime),
          akadVenue: String(req.body.akadVenue || ownInv.akadVenue),
          akadAddress: String(req.body.akadAddress || ownInv.akadAddress),
          resepsiDate: String(req.body.resepsiDate || ownInv.resepsiDate),
          resepsiTime: String(req.body.resepsiTime || ownInv.resepsiTime),
          resepsiVenue: String(req.body.resepsiVenue || ownInv.resepsiVenue),
          resepsiAddress: String(req.body.resepsiAddress || ownInv.resepsiAddress),
          latitude: Number(req.body.latitude) || ownInv.latitude,
          longitude: Number(req.body.longitude) || ownInv.longitude,
          dressCodeJson: Array.isArray(req.body.dressCodeJson) ? req.body.dressCodeJson : ownInv.dressCodeJson,
          rundownJson: Array.isArray(req.body.rundownJson) ? req.body.rundownJson : ownInv.rundownJson,
          musicTrackKey: String(req.body.musicTrackKey || ownInv.musicTrackKey),
          customMusicUrl,
          customColorsJson: req.body.customColorsJson || ownInv.customColorsJson,
          decor3dConfigJson: req.body.decor3dConfigJson || ownInv.decor3dConfigJson,
          giftAccountsJson: Array.isArray(req.body.giftAccountsJson) ? req.body.giftAccountsJson : ownInv.giftAccountsJson,
          isPublished: req.body.isPublished !== false,
          updatedAt: new Date(),
        })
        .where(eq(weddingInvitations.id, ownInv.id))
        .returning();

      return res.json({ invitation: updated, profileId });
    }

    const [dup] = await db.select({ id: weddingInvitations.id }).from(weddingInvitations).where(eq(weddingInvitations.slug, baseSlug)).limit(1);
    const finalSlug = dup ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;

    const [createdInv] = await db
      .insert(weddingInvitations)
      .values({
        userId: uid,
        profileId,
        templateSlug: String(req.body.templateSlug || 'elegant-gold-wedding'),
        slug: finalSlug,
        title: String(req.body.title || `The Wedding of ${groomName} & ${brideName}`),
        openingGreeting: String(
          req.body.openingGreeting ||
            'Dengan memohon rahmat dan ridho Tuhan Yang Maha Esa, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri hari bahagia kami.'
        ),
        akadDate: String(req.body.akadDate || '2027-08-22'),
        akadTime: String(req.body.akadTime || '08:00 - 10:00 WIB'),
        akadVenue: String(req.body.akadVenue || 'Grand Ballroom PT GENVAR WORLD'),
        akadAddress: String(req.body.akadAddress || 'Jakarta Pusat, Indonesia'),
        resepsiDate: String(req.body.resepsiDate || req.body.akadDate || '2027-08-22'),
        resepsiTime: String(req.body.resepsiTime || '11:00 - 14:30 WIB'),
        resepsiVenue: String(req.body.resepsiVenue || req.body.akadVenue || 'Grand Ballroom PT GENVAR WORLD'),
        resepsiAddress: String(req.body.resepsiAddress || req.body.akadAddress || 'Jakarta Pusat, Indonesia'),
        latitude: Number(req.body.latitude) || -6.2088,
        longitude: Number(req.body.longitude) || 106.8456,
        dressCodeJson: Array.isArray(req.body.dressCodeJson)
          ? req.body.dressCodeJson
          : ['#FFFFFF', '#D4AF37', '#1D4ED8', '#059669'],
        rundownJson: Array.isArray(req.body.rundownJson)
          ? req.body.rundownJson
          : [
              { time: '08:00', title: 'Akad Nikah', iconKey: 'rings', notes: 'Prosesi sakral' },
              { time: '11:00', title: 'Resepsi Pernikahan', iconKey: 'sparkles', notes: 'Ramah tamah & foto' },
            ],
        musicTrackKey: String(req.body.musicTrackKey || 'romantic_piano_waltz'),
        customMusicUrl,
        customColorsJson: req.body.customColorsJson || {},
        decor3dConfigJson: req.body.decor3dConfigJson || {
          presetName: 'Royal Champagne Arch',
          themeColor: '#1D4ED8',
          goldAccent: '#D4AF37',
          flowerColor: '#F9A8D4',
          lightWarmth: 0.7,
          lightIntensity: 1.2,
          stageScale: 1,
          flowerDensity: 12,
          backdropStyle: 'royal_arch',
          cameraPreset: 'overview',
        },
        giftAccountsJson: Array.isArray(req.body.giftAccountsJson) ? req.body.giftAccountsJson : [],
        isPublished: req.body.isPublished !== false,
        isSampleDemo: false,
      })
      .returning();

    await logActivity(req.user!.uid, req.user!.email || '', 'CREATE_WEDDING_INVITATION', 'GENVAR WEDDING', `Created ${createdInv.slug}`);
    res.status(201).json({ invitation: createdInv, profileId });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan undangan' });
  }
});

// ========================
// PRIVATE GUEST MANAGEMENT & QR CHECK-IN (Owner-Only!)
// ========================
weddingRouter.get('/guests', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const invitationId = Number(req.query.invitationId);
    const rows = invitationId
      ? await db
          .select()
          .from(weddingGuests)
          .where(and(eq(weddingGuests.userId, req.dbUser.id), eq(weddingGuests.invitationId, invitationId)))
          .orderBy(desc(weddingGuests.id))
      : await db
          .select()
          .from(weddingGuests)
          .where(eq(weddingGuests.userId, req.dbUser.id))
          .orderBy(desc(weddingGuests.id));
    res.json({ guests: rows });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memuat tamu' });
  }
});

weddingRouter.post('/guests', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const invitationId = Number(req.body.invitationId);
    const [inv] = await db
      .select()
      .from(weddingInvitations)
      .where(and(eq(weddingInvitations.id, invitationId), eq(weddingInvitations.userId, req.dbUser.id)))
      .limit(1);
    if (!inv) return res.status(403).json({ error: 'Undangan tidak dimiliki oleh akun ini.' });

    const bulkList: Array<{ guestName: string; familyGroup?: string; phoneNumber?: string; email?: string; vipTier?: string }> =
      Array.isArray(req.body.bulkGuests)
        ? req.body.bulkGuests
        : [
            {
              guestName: String(req.body.guestName || '').trim(),
              familyGroup: String(req.body.familyGroup || 'Keluarga & Sahabat'),
              phoneNumber: String(req.body.phoneNumber || ''),
              email: String(req.body.email || ''),
              vipTier: String(req.body.vipTier || 'Regular'),
            },
          ];

    const inserted = [];
    for (const g of bulkList) {
      const name = String(g.guestName || '').trim().slice(0, 90);
      if (!name) continue;
      const token = `GW-${inv.id}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const [row] = await db
        .insert(weddingGuests)
        .values({
          userId: req.dbUser.id,
          invitationId: inv.id,
          guestName: name,
          familyGroup: String(g.familyGroup || 'Keluarga & Sahabat').slice(0, 60),
          phoneNumber: String(g.phoneNumber || '').slice(0, 30),
          email: String(g.email || '').slice(0, 90),
          vipTier: String(g.vipTier || 'Regular').slice(0, 30),
          inviteToken: token,
        })
        .returning();
      inserted.push(row);
    }
    res.status(201).json({ guests: inserted });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menambah tamu' });
  }
});

weddingRouter.post('/guests/check-in', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const token = String(req.body.inviteToken || '').trim();
    if (!token) return res.status(400).json({ error: 'Token QR wajib diisi.' });

    const [guest] = await db
      .select()
      .from(weddingGuests)
      .where(and(eq(weddingGuests.inviteToken, token), eq(weddingGuests.userId, req.dbUser.id)))
      .limit(1);

    if (!guest) {
      return res.status(404).json({ error: 'Token QR tamu tidak ditemukan pada undangan Anda.' });
    }

    const [updated] = await db
      .update(weddingGuests)
      .set({ checkedIn: true, checkedInAt: new Date(), rsvpStatus: 'hadir' })
      .where(eq(weddingGuests.id, guest.id))
      .returning();

    res.json({ guest: updated });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Check-in gagal' });
  }
});

// ========================
// WEDDING EVENT PLANNING & BUDGETS (9 Event Types)
// ========================
weddingRouter.post('/events', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const title = String(req.body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Judul acara wajib diisi.' });

    const [row] = await db
      .insert(weddingEvents)
      .values({
        userId: req.dbUser.id,
        invitationId: req.body.invitationId ? Number(req.body.invitationId) : null,
        eventType: String(req.body.eventType || 'Akad Nikah'),
        title,
        eventDate: String(req.body.eventDate || ''),
        eventTime: String(req.body.eventTime || ''),
        venueName: String(req.body.venueName || ''),
        budgetLimitIdr: Math.max(0, Number(req.body.budgetLimitIdr) || 0),
        budgetSpentIdr: Math.max(0, Number(req.body.budgetSpentIdr) || 0),
        checklistJson: Array.isArray(req.body.checklistJson) ? req.body.checklistJson : [],
        tasksJson: Array.isArray(req.body.tasksJson) ? req.body.tasksJson : [],
        needsJson: Array.isArray(req.body.needsJson) ? req.body.needsJson : [],
        vendorAssignmentsJson: Array.isArray(req.body.vendorAssignmentsJson) ? req.body.vendorAssignmentsJson : [],
        reminderDaysBefore: Math.max(1, Number(req.body.reminderDaysBefore) || 7),
        status: String(req.body.status || 'planned'),
      })
      .returning();

    res.status(201).json({ event: row });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan acara' });
  }
});

weddingRouter.patch('/events/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const [existing] = await db
      .select()
      .from(weddingEvents)
      .where(and(eq(weddingEvents.id, id), eq(weddingEvents.userId, req.dbUser.id)))
      .limit(1);
    if (!existing) return res.status(404).json({ error: 'Acara tidak ditemukan.' });

    const [updated] = await db
      .update(weddingEvents)
      .set({
        budgetLimitIdr: req.body.budgetLimitIdr !== undefined ? Math.max(0, Number(req.body.budgetLimitIdr)) : existing.budgetLimitIdr,
        budgetSpentIdr: req.body.budgetSpentIdr !== undefined ? Math.max(0, Number(req.body.budgetSpentIdr)) : existing.budgetSpentIdr,
        checklistJson: Array.isArray(req.body.checklistJson) ? req.body.checklistJson : existing.checklistJson,
        tasksJson: Array.isArray(req.body.tasksJson) ? req.body.tasksJson : existing.tasksJson,
        needsJson: Array.isArray(req.body.needsJson) ? req.body.needsJson : existing.needsJson,
        status: req.body.status ? String(req.body.status) : existing.status,
      })
      .where(eq(weddingEvents.id, id))
      .returning();

    res.json({ event: updated });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memperbarui acara' });
  }
});

// ========================
// WEDDING BOOKINGS & VENDOR PARTNER REGISTRATION
// ========================
weddingRouter.post('/bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const vendorId = Number(req.body.vendorId);
    const serviceId = req.body.serviceId ? Number(req.body.serviceId) : null;
    const eventDate = String(req.body.eventDate || '').trim();
    if (!vendorId || !eventDate) {
      return res.status(400).json({ error: 'Vendor dan tanggal acara wajib dipilih.' });
    }

    const [vendor] = await db.select().from(weddingVendors).where(eq(weddingVendors.id, vendorId)).limit(1);
    if (!vendor) return res.status(404).json({ error: 'Vendor tidak ditemukan.' });

    let serverPrice = vendor.priceStartIdr;
    if (serviceId) {
      const [svc] = await db
        .select()
        .from(weddingServices)
        .where(and(eq(weddingServices.id, serviceId), eq(weddingServices.vendorId, vendor.id)))
        .limit(1);
      if (svc) serverPrice = svc.priceIdr;
    }

    const bookingCode = `WB-${Date.now().toString(36).toUpperCase()}`;
    const [booking] = await db
      .insert(weddingBookings)
      .values({
        userId: req.dbUser.id,
        vendorId: vendor.id,
        serviceId,
        invitationId: req.body.invitationId ? Number(req.body.invitationId) : null,
        bookingCode,
        eventDate,
        venueCity: String(req.body.venueCity || vendor.city),
        notes: String(req.body.notes || '').slice(0, 500),
        totalPriceIdr: serverPrice,
        bookingStatus: 'pending_vendor',
        paymentStatus: 'awaiting_confirmation',
      })
      .returning();

    res.status(201).json({ booking });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Booking gagal' });
  }
});

weddingRouter.post('/business/register', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const businessName = String(req.body.businessName || '').trim();
    const categorySlug = String(req.body.categorySlug || 'wedding_organizer').trim();
    const city = String(req.body.city || 'Jakarta').trim();
    if (!businessName) return res.status(400).json({ error: 'Nama usaha wajib diisi.' });

    const coverImageUrl = validateSafeWeddingUrl(req.body.coverImageUrl || '', { allowDataMedia: true }) ||
      '/assets/aistudio/Screenshot_20261125-093033_6e0cc925.png';
    const slug = `${makeSlug(businessName)}-${req.dbUser.id}`;

    const [vendor] = await db
      .insert(weddingVendors)
      .values({
        ownerUserId: req.dbUser.id,
        slug,
        categorySlug,
        businessName,
        city,
        tagline: String(req.body.tagline || 'Mitra Resmi GENVAR WEDDING').slice(0, 120),
        description: String(req.body.description || '').slice(0, 600),
        priceStartIdr: Math.max(100000, Number(req.body.priceStartIdr) || 3500000),
        contactPhone: String(req.body.contactPhone || '').slice(0, 30),
        contactEmail: String(req.body.contactEmail || req.dbUser.email),
        coverImageUrl,
        portfolioJson: [coverImageUrl],
        isVerifiedPartner: false,
        isActive: true,
      })
      .onConflictDoNothing()
      .returning();

    if (vendor && req.body.serviceTitle) {
      await db.insert(weddingServices).values({
        vendorId: vendor.id,
        slug: `${slug}-pkg`,
        title: String(req.body.serviceTitle).slice(0, 90),
        categorySlug,
        description: String(req.body.description || ''),
        priceIdr: Math.max(100000, Number(req.body.priceStartIdr) || 3500000),
        durationLabel: 'Full Day',
        inclusionsJson: ['Konsultasi Konsep', 'Dokumentasi / Pelaksanaan Profesional'],
      });
    }

    res.status(201).json({ vendor });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Registrasi partner gagal' });
  }
});

weddingRouter.post('/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const vendorId = Number(req.body.vendorId);
    const comment = String(req.body.comment || '').trim().slice(0, 400);
    const rating = Math.min(5, Math.max(1, Number(req.body.rating) || 5));
    if (!vendorId || !comment) return res.status(400).json({ error: 'Ulasan tidak lengkap.' });

    const [review] = await db
      .insert(weddingReviews)
      .values({
        userId: req.dbUser.id,
        vendorId,
        reviewerName: req.dbUser.displayName || 'Member GENVAR',
        rating,
        comment,
      })
      .returning();

    res.status(201).json({ review });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal mengirim ulasan' });
  }
});

// ========================
// PHOTO & VIDEO STUDIO + LIVE STREAMING + SUBSCRIPTIONS
// ========================
weddingRouter.post('/galleries', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const mediaUrl = validateSafeWeddingUrl(req.body.mediaUrl || '', { allowDataMedia: true });
    if (!mediaUrl) return res.status(400).json({ error: 'File/URL foto atau video wajib diisi.' });

    const [item] = await db
      .insert(weddingGalleries)
      .values({
        userId: req.dbUser.id,
        invitationId: req.body.invitationId ? Number(req.body.invitationId) : null,
        mediaKind: ['photo', 'video', 'collage'].includes(String(req.body.mediaKind)) ? String(req.body.mediaKind) : 'photo',
        title: String(req.body.title || 'Momen Pernikahan').slice(0, 100),
        caption: String(req.body.caption || '').slice(0, 300),
        mediaUrl,
        filterPresetJson: req.body.filterPresetJson || {},
        musicKey: String(req.body.musicKey || 'romantic_piano_waltz'),
        isPublic: req.body.isPublic !== false,
      })
      .returning();

    res.status(201).json({ gallery: item });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal mengunggah galeri' });
  }
});

weddingRouter.post('/live-streams', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const title = String(req.body.title || 'Siaran Pernikahan Keluarga').trim();
    const streamUrl = validateSafeWeddingUrl(req.body.streamUrl || '', { allowDataMedia: false });
    const replayUrl = validateSafeWeddingUrl(req.body.replayUrl || '', { allowDataMedia: false });
    const privacyMode = req.body.privacyMode === 'public' ? 'public' : 'private_family';
    const streamKey = `gwlive-${req.dbUser.id}-${Date.now().toString(36)}`;

    // Honest status: cannot be isLive unless a valid streamUrl is configured
    const isLive = Boolean(streamUrl && req.body.isLive === true);

    const [stream] = await db
      .insert(weddingLiveStreams)
      .values({
        userId: req.dbUser.id,
        invitationId: req.body.invitationId ? Number(req.body.invitationId) : null,
        streamKey,
        title,
        streamUrl,
        privacyMode,
        accessCode: String(req.body.accessCode || '').slice(0, 32),
        isLive,
        replayUrl,
      })
      .returning();

    res.status(201).json({ liveStream: stream });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal membuat ruang live streaming' });
  }
});

weddingRouter.post('/subscriptions', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const planSlug = String(req.body.planSlug || '');
    const plan = WEDDING_SUBSCRIPTION_PLANS.find((p) => p.slug === planSlug);
    if (!plan) return res.status(404).json({ error: 'Paket langganan tidak ditemukan.' });

    const [sub] = await db
      .insert(weddingSubscriptions)
      .values({
        userId: req.dbUser.id,
        planSlug: plan.slug,
        planName: plan.name,
        planType: plan.planType,
        priceIdr: plan.priceIdr,
        featuresJson: plan.features,
        status: plan.priceIdr === 0 ? 'active' : 'awaiting_payment',
      })
      .returning();

    let payment = null;
    if (plan.priceIdr > 0) {
      const [pay] = await db
        .insert(weddingPayments)
        .values({
          userId: req.dbUser.id,
          paymentKind: 'subscription',
          senderOrPayerName: req.dbUser.displayName || req.dbUser.email,
          amountIdr: plan.priceIdr,
          paymentMethod: String(req.body.paymentMethod || 'bank_transfer_manual'),
          gatewayProvider: 'manual_confirmation',
          referenceCode: `SUB-${Date.now().toString(36).toUpperCase()}`,
          paymentStatus: 'awaiting_confirmation',
        })
        .returning();
      payment = pay;
    }

    res.status(201).json({ subscription: sub, payment });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memilih paket' });
  }
});

// ========================
// SUPER ADMIN PT GENVAR WORLD CONTROL CENTER
// ========================
weddingRouter.get('/admin/overview', requireAuth, requireOwnerOrAdmin, async (_req, res) => {
  try {
    const [allBookings, allPayments, allSubs, allVendors, allInvitations, allUsers] = await Promise.all([
      db.select().from(weddingBookings).orderBy(desc(weddingBookings.id)).limit(100),
      db.select().from(weddingPayments).orderBy(desc(weddingPayments.id)).limit(100),
      db.select().from(weddingSubscriptions).orderBy(desc(weddingSubscriptions.id)).limit(100),
      db.select().from(weddingVendors).orderBy(desc(weddingVendors.id)),
      db.select().from(weddingInvitations).orderBy(desc(weddingInvitations.id)).limit(100),
      db.select({ id: users.id, email: users.email, displayName: users.displayName, role: users.role }).from(users).limit(100),
    ]);

    res.json({
      bookings: allBookings,
      payments: allPayments,
      subscriptions: allSubs,
      vendors: allVendors,
      invitations: allInvitations,
      users: allUsers,
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memuat overview admin' });
  }
});

weddingRouter.post('/admin/templates', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Nama template wajib diisi.' });
    const slug = `${makeSlug(name)}-${Date.now().toString(36).slice(-4)}`;
    const previewImageUrl =
      validateSafeWeddingUrl(req.body.previewImageUrl || '', { allowDataMedia: true }) ||
      '/assets/aistudio/Screenshot_20261125-093033_6e0cc925.png';

    const [created] = await db
      .insert(weddingTemplates)
      .values({
        slug,
        name,
        category: String(req.body.category || 'Custom Admin'),
        cultureOrigin: String(req.body.cultureOrigin || 'Nusantara & Global'),
        tagline: String(req.body.tagline || 'Template Kustom PT GENVAR WORLD'),
        description: String(req.body.description || ''),
        previewImageUrl,
        paletteJson: req.body.paletteJson || {
          primary: '#1D4ED8',
          secondary: '#FFFFFF',
          gold: '#D4AF37',
          bg: '#FAF8F5',
          surface: '#FFFFFF',
          text: '#0F172A',
          accent: '#059669',
        },
        fontFamily: String(req.body.fontFamily || 'Playfair Display'),
        ornamentStyle: String(req.body.ornamentStyle || 'floral_gold'),
        animationPreset: String(req.body.animationPreset || 'floating_petals'),
        isPremium: Boolean(req.body.isPremium),
        priceIdr: Math.max(0, Number(req.body.priceIdr) || 0),
        isActive: true,
        sortOrder: Number(req.body.sortOrder) || 99,
      })
      .returning();

    res.status(201).json({ template: created });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menambah template' });
  }
});

weddingRouter.patch('/admin/settings', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const [existing] = await db.select().from(weddingSettings).limit(1);
    if (!existing) return res.status(404).json({ error: 'Settings belum siap.' });

    const [updated] = await db
      .update(weddingSettings)
      .set({
        brandName: req.body.brandName ? String(req.body.brandName) : existing.brandName,
        slogan: req.body.slogan ? String(req.body.slogan) : existing.slogan,
        logoUrl: req.body.logoUrl !== undefined ? validateSafeWeddingUrl(req.body.logoUrl, { allowDataMedia: true }) : existing.logoUrl,
        heroBannerUrl: req.body.heroBannerUrl !== undefined ? validateSafeWeddingUrl(req.body.heroBannerUrl, { allowDataMedia: true }) : existing.heroBannerUrl,
        royalBlueColor: req.body.royalBlueColor ? String(req.body.royalBlueColor) : existing.royalBlueColor,
        champagneGoldColor: req.body.champagneGoldColor ? String(req.body.champagneGoldColor) : existing.champagneGoldColor,
        motionEnabled: req.body.motionEnabled !== undefined ? Boolean(req.body.motionEnabled) : existing.motionEnabled,
        floatingPetalsEnabled:
          req.body.floatingPetalsEnabled !== undefined ? Boolean(req.body.floatingPetalsEnabled) : existing.floatingPetalsEnabled,
        customLanguagesJson: Array.isArray(req.body.customLanguagesJson)
          ? req.body.customLanguagesJson
          : existing.customLanguagesJson,
        updatedByEmail: req.user?.email || '',
        updatedAt: new Date(),
      })
      .where(eq(weddingSettings.id, existing.id))
      .returning();

    res.json({ settings: updated });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memperbarui pengaturan' });
  }
});

weddingRouter.patch('/admin/payments/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body.paymentStatus || 'verified');
    const [updated] = await db
      .update(weddingPayments)
      .set({ paymentStatus: status })
      .where(eq(weddingPayments.id, id))
      .returning();
    res.json({ payment: updated });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal verifikasi pembayaran' });
  }
});

weddingRouter.get('/admin/backup', requireAuth, requireOwnerOrAdmin, async (_req, res) => {
  try {
    const [settings, templates, vendors, services, invitations, events, bookings, payments] = await Promise.all([
      db.select().from(weddingSettings),
      db.select().from(weddingTemplates),
      db.select().from(weddingVendors),
      db.select().from(weddingServices),
      db.select().from(weddingInvitations),
      db.select().from(weddingEvents),
      db.select().from(weddingBookings),
      db.select().from(weddingPayments),
    ]);
    res.json({
      exportedAt: new Date().toISOString(),
      module: 'GENVAR WEDDING — PT GENVAR WORLD',
      data: { settings, templates, vendors, services, invitations, events, bookings, payments },
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Backup gagal' });
  }
});
