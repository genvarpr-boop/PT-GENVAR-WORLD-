import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db } from '../db/index.ts';
import {
  musicAlbums,
  musicArtistFollows,
  musicArtists,
  musicCategories,
  musicComments,
  musicCountries,
  musicFavorites,
  musicInstruments,
  musicKaraokeRooms,
  musicPlayHistory,
  musicPlaylists,
  musicRecordings,
  musicReports,
  musicSiteSettings,
  musicTrackLikes,
  musicTracks,
  musicUserPreferences,
  users,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  OWNER_EMAILS,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  ensureMusicBootstrap,
  slugifyMusicText,
  validateSafeMediaUrl,
} from '../lib/music-engine.ts';

export const musicRouter = Router();

function isMusicAdmin(req: AuthRequest): boolean {
  const email = (req.user?.email || '').toLowerCase();
  return (
    OWNER_EMAILS.includes(email) ||
    req.dbUser?.role === 'super_admin' ||
    req.dbUser?.role === 'admin_gjtv'
  );
}

// 1. BOOTSTRAP: Settings, Categories, Countries, Artists, Albums, Tracks, Playlists, Instruments + User Context
musicRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMusicBootstrap();

    const [
      settingsRows,
      categories,
      countries,
      artists,
      albums,
      tracks,
      playlists,
      instruments,
      publicRecordings,
      karaokeRooms,
    ] = await Promise.all([
      db.select().from(musicSiteSettings).limit(1),
      db.select().from(musicCategories).orderBy(asc(musicCategories.sortOrder)),
      db.select().from(musicCountries).orderBy(asc(musicCountries.id)),
      db.select().from(musicArtists).orderBy(desc(musicArtists.followerCount)),
      db.select().from(musicAlbums).orderBy(desc(musicAlbums.id)),
      db.select().from(musicTracks).orderBy(desc(musicTracks.playsCount), desc(musicTracks.id)),
      db.select().from(musicPlaylists).orderBy(desc(musicPlaylists.isOfficial), desc(musicPlaylists.id)),
      db.select().from(musicInstruments).orderBy(asc(musicInstruments.sortOrder)),
      db.select().from(musicRecordings).where(eq(musicRecordings.isPublic, true)).orderBy(desc(musicRecordings.createdAt)).limit(40),
      db.select().from(musicKaraokeRooms).orderBy(desc(musicKaraokeRooms.createdAt)).limit(25),
    ]);

    const userId = req.dbUser?.id || null;
    let favoriteTrackIds: number[] = [];
    let likedTrackIds: number[] = [];
    let followedArtistIds: number[] = [];
    let historyTrackIds: number[] = [];
    let myRecordings: Array<typeof musicRecordings.$inferSelect> = [];
    let preferences: typeof musicUserPreferences.$inferSelect | null = null;

    if (userId) {
      const [favs, likes, follows, hist, recs, prefs] = await Promise.all([
        db.select().from(musicFavorites).where(eq(musicFavorites.userId, userId)),
        db.select().from(musicTrackLikes).where(eq(musicTrackLikes.userId, userId)),
        db.select().from(musicArtistFollows).where(eq(musicArtistFollows.userId, userId)),
        db
          .select()
          .from(musicPlayHistory)
          .where(eq(musicPlayHistory.userId, userId))
          .orderBy(desc(musicPlayHistory.playedAt))
          .limit(30),
        db
          .select()
          .from(musicRecordings)
          .where(eq(musicRecordings.userId, userId))
          .orderBy(desc(musicRecordings.createdAt)),
        db.select().from(musicUserPreferences).where(eq(musicUserPreferences.userId, userId)).limit(1),
      ]);
      favoriteTrackIds = favs.map((f) => f.trackId);
      likedTrackIds = likes.map((l) => l.trackId);
      followedArtistIds = follows.map((fl) => fl.artistId);
      historyTrackIds = hist.map((h) => h.trackId);
      myRecordings = recs;
      preferences = prefs[0] || null;
    }

    const visiblePlaylists = playlists.filter(
      (p) => p.isPublic || (userId !== null && p.ownerUserId === userId)
    );

    res.json({
      settings: settingsRows[0] || null,
      categories,
      countries,
      artists,
      albums,
      tracks,
      playlists: visiblePlaylists,
      instruments,
      publicRecordings,
      myRecordings,
      karaokeRooms,
      userState: {
        favoriteTrackIds,
        likedTrackIds,
        followedArtistIds,
        historyTrackIds,
        preferences,
      },
    });
  } catch (err) {
    console.error('Music bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat data GENVAR MUSIC WORLD.' });
  }
});

// 2. TRACK SEARCH & UPLOAD (Authenticated creators & admins)
musicRouter.get('/tracks', optionalAuth, async (req, res) => {
  try {
    await ensureMusicBootstrap();
    const q = String(req.query.q || '').trim();
    const category = String(req.query.category || '').trim();
    const country = String(req.query.country || '').trim();

    let rows = await db.select().from(musicTracks).orderBy(desc(musicTracks.createdAt));
    if (category && category !== 'all') {
      rows = rows.filter((t) => t.categorySlug === category);
    }
    if (country && country !== 'all') {
      rows = rows.filter((t) => t.countryCode.toUpperCase() === country.toUpperCase());
    }
    if (q) {
      const ql = q.toLowerCase();
      rows = rows.filter(
        (t) =>
          t.title.toLowerCase().includes(ql) ||
          t.artistName.toLowerCase().includes(ql) ||
          t.categorySlug.toLowerCase().includes(ql) ||
          t.regionLabel.toLowerCase().includes(ql) ||
          t.countryCode.toLowerCase().includes(ql)
      );
    }
    res.json({ tracks: rows });
  } catch (err) {
    console.error('Fetch tracks error:', err);
    res.status(500).json({ error: 'Gagal memuat daftar lagu.' });
  }
});

musicRouter.post('/tracks', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Silakan masuk GENVAR ACCOUNT terlebih dahulu.' });

    const {
      title,
      artistName,
      albumTitle,
      categorySlug,
      countryCode,
      regionLabel,
      bpm,
      musicalKey,
      durationSec,
      coverUrl,
      audioUrl,
      synthPreset,
      lyricsText,
      licenseStatus,
      licenseOwner,
      allowOffline,
      isKaraokeReady,
    } = req.body;

    if (!title || !artistName || !licenseOwner) {
      return res.status(400).json({ error: 'Judul lagu, nama artis, dan pemilik lisensi resmi wajib diisi.' });
    }

    const coverCheck = validateSafeMediaUrl(String(coverUrl || ''));
    if (!coverCheck.ok) return res.status(400).json({ error: coverCheck.error });

    const audioCheck = validateSafeMediaUrl(String(audioUrl || ''));
    if (!audioCheck.ok) return res.status(400).json({ error: audioCheck.error });

    const parsedLyrics =
      typeof lyricsText === 'string' && lyricsText.trim()
        ? lyricsText
            .split('\n')
            .map((line, idx) => ({
              timeSec: idx * 7,
              line: line.trim(),
            }))
            .filter((l) => l.line.length > 0)
        : [{ timeSec: 0, line: `♪ ${String(title).trim()} — ${String(artistName).trim()} ♪` }];

    const slug = `${slugifyMusicText(String(title))}-${Date.now().toString(36)}`;
    const allowedLicense = ['official_studio', 'creative_commons', 'user_licensed'].includes(licenseStatus)
      ? licenseStatus
      : 'user_licensed';

    const [created] = await db
      .insert(musicTracks)
      .values({
        slug,
        title: String(title).trim().slice(0, 120),
        artistName: String(artistName).trim().slice(0, 100),
        albumTitle: String(albumTitle || 'Single Independen').trim().slice(0, 100),
        categorySlug: String(categorySlug || 'pop-indonesia').trim(),
        countryCode: String(countryCode || 'ID').trim().toUpperCase().slice(0, 5),
        regionLabel: String(regionLabel || 'Nasional').trim().slice(0, 80),
        bpm: Math.min(220, Math.max(50, Number(bpm) || 118)),
        musicalKey: String(musicalKey || 'C Major').trim().slice(0, 30),
        durationSec: Math.min(3600, Math.max(15, Number(durationSec) || 120)),
        coverUrl: coverCheck.normalized || '/src/assets/images/music_world_hero_1795423641072.jpg',
        audioUrl: audioCheck.normalized,
        synthPreset: String(synthPreset || 'pop_groove'),
        lyricsJson: parsedLyrics,
        licenseStatus: allowedLicense,
        licenseOwner: String(licenseOwner).trim().slice(0, 120),
        allowOffline: typeof allowOffline === 'boolean' ? allowOffline : true,
        isFeaturedToday: isMusicAdmin(req) && Boolean(req.body.isFeaturedToday),
        isEditorPick: isMusicAdmin(req) && Boolean(req.body.isEditorPick),
        isTrending: isMusicAdmin(req) && Boolean(req.body.isTrending),
        isKaraokeReady: typeof isKaraokeReady === 'boolean' ? isKaraokeReady : true,
        uploadedByUserId: req.dbUser.id,
      })
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'MUSIC_UPLOAD_TRACK',
      'GENVAR MUSIC WORLD',
      `Uploaded licensed track: ${created.title} (${created.licenseOwner})`
    );
    res.status(201).json({ track: created });
  } catch (err) {
    console.error('Upload music track error:', err);
    res.status(500).json({ error: 'Gagal menyimpan lagu baru.' });
  }
});

// 3. PLAY COUNTER + HISTORY, FAVORITE, LIKE, FOLLOW
musicRouter.post('/tracks/:id/play', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID lagu tidak valid.' });

    const [updated] = await db
      .update(musicTracks)
      .set({ playsCount: sql`${musicTracks.playsCount} + 1` })
      .where(eq(musicTracks.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Lagu tidak ditemukan.' });

    if (req.dbUser) {
      await db.insert(musicPlayHistory).values({
        userId: req.dbUser.id,
        trackId: id,
      });
    }
    res.json({ playsCount: updated.playsCount });
  } catch (err) {
    console.error('Play history error:', err);
    res.status(500).json({ error: 'Gagal mencatat pemutaran lagu.' });
  }
});

musicRouter.post('/tracks/:id/favorite', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const trackId = Number(req.params.id);
    const existing = await db
      .select()
      .from(musicFavorites)
      .where(and(eq(musicFavorites.userId, req.dbUser.id), eq(musicFavorites.trackId, trackId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(musicFavorites).where(eq(musicFavorites.id, existing[0].id));
      return res.json({ favorited: false });
    }
    await db.insert(musicFavorites).values({ userId: req.dbUser.id, trackId });
    res.json({ favorited: true });
  } catch (err) {
    console.error('Favorite toggle error:', err);
    res.status(500).json({ error: 'Gagal memperbarui favorit.' });
  }
});

musicRouter.post('/tracks/:id/like', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const trackId = Number(req.params.id);
    const existing = await db
      .select()
      .from(musicTrackLikes)
      .where(and(eq(musicTrackLikes.userId, req.dbUser.id), eq(musicTrackLikes.trackId, trackId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(musicTrackLikes).where(eq(musicTrackLikes.id, existing[0].id));
      const [trk] = await db
        .update(musicTracks)
        .set({ likesCount: sql`GREATEST(0, ${musicTracks.likesCount} - 1)` })
        .where(eq(musicTracks.id, trackId))
        .returning();
      return res.json({ liked: false, likesCount: trk?.likesCount ?? 0 });
    }
    await db.insert(musicTrackLikes).values({ userId: req.dbUser.id, trackId });
    const [trk] = await db
      .update(musicTracks)
      .set({ likesCount: sql`${musicTracks.likesCount} + 1` })
      .where(eq(musicTracks.id, trackId))
      .returning();
    res.json({ liked: true, likesCount: trk?.likesCount ?? 0 });
  } catch (err) {
    console.error('Like toggle error:', err);
    res.status(500).json({ error: 'Gagal memperbarui suka.' });
  }
});

musicRouter.post('/artists/:id/follow', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const artistId = Number(req.params.id);
    const existing = await db
      .select()
      .from(musicArtistFollows)
      .where(and(eq(musicArtistFollows.userId, req.dbUser.id), eq(musicArtistFollows.artistId, artistId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(musicArtistFollows).where(eq(musicArtistFollows.id, existing[0].id));
      const [art] = await db
        .update(musicArtists)
        .set({ followerCount: sql`GREATEST(0, ${musicArtists.followerCount} - 1)` })
        .where(eq(musicArtists.id, artistId))
        .returning();
      return res.json({ following: false, followerCount: art?.followerCount ?? 0 });
    }
    await db.insert(musicArtistFollows).values({ userId: req.dbUser.id, artistId });
    const [art] = await db
      .update(musicArtists)
      .set({ followerCount: sql`${musicArtists.followerCount} + 1` })
      .where(eq(musicArtists.id, artistId))
      .returning();
    res.json({ following: true, followerCount: art?.followerCount ?? 0 });
  } catch (err) {
    console.error('Artist follow error:', err);
    res.status(500).json({ error: 'Gagal memperbarui status ikuti artis.' });
  }
});

// 4. PLAYLISTS (Personal, Public, Official)
musicRouter.post('/playlists', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { title, description, isPublic, trackIds, countryCode } = req.body;
    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Nama playlist wajib diisi.' });
    }
    const cleanIds = Array.isArray(trackIds)
      ? trackIds.map((n) => Number(n)).filter((n) => Number.isFinite(n))
      : [];

    const [playlist] = await db
      .insert(musicPlaylists)
      .values({
        title: title.trim().slice(0, 100),
        description: String(description || '').trim().slice(0, 300),
        ownerUserId: req.dbUser.id,
        ownerName: req.dbUser.displayName || 'Anggota GENVAR',
        countryCode: String(countryCode || 'ID').trim().toUpperCase(),
        isPublic: isPublic !== false,
        isOfficial: isMusicAdmin(req) && Boolean(req.body.isOfficial),
        trackIdsJson: cleanIds,
        coverUrl: '/src/assets/images/music_world_hero_1795423641072.jpg',
      })
      .returning();
    res.status(201).json({ playlist });
  } catch (err) {
    console.error('Create playlist error:', err);
    res.status(500).json({ error: 'Gagal membuat playlist.' });
  }
});

musicRouter.patch('/playlists/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db.select().from(musicPlaylists).where(eq(musicPlaylists.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Playlist tidak ditemukan.' });

    if (existing[0].ownerUserId !== req.dbUser.id && !isMusicAdmin(req)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke playlist ini.' });
    }

    const { title, description, isPublic, trackIds } = req.body;
    const [updated] = await db
      .update(musicPlaylists)
      .set({
        title: typeof title === 'string' && title.trim() ? title.trim() : existing[0].title,
        description: typeof description === 'string' ? description.trim() : existing[0].description,
        isPublic: typeof isPublic === 'boolean' ? isPublic : existing[0].isPublic,
        trackIdsJson: Array.isArray(trackIds)
          ? trackIds.map((n) => Number(n)).filter((n) => Number.isFinite(n))
          : existing[0].trackIdsJson,
      })
      .where(eq(musicPlaylists.id, id))
      .returning();
    res.json({ playlist: updated });
  } catch (err) {
    console.error('Update playlist error:', err);
    res.status(500).json({ error: 'Gagal memperbarui playlist.' });
  }
});

musicRouter.delete('/playlists/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db.select().from(musicPlaylists).where(eq(musicPlaylists.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Playlist tidak ditemukan.' });
    if (existing[0].ownerUserId !== req.dbUser.id && !isMusicAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(musicPlaylists).where(eq(musicPlaylists.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete playlist error:', err);
    res.status(500).json({ error: 'Gagal menghapus playlist.' });
  }
});

// 5. RECORDINGS (Karaoke, Instrument, DJ Mix, Mic, Video Karaoke)
musicRouter.post('/recordings', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { title, sourceType, trackId, mimeType, durationSec, mediaDataUrl, isPublic } = req.body;
    if (!title || !mediaDataUrl) {
      return res.status(400).json({ error: 'Judul rekaman dan data media wajib diisi.' });
    }
    const mediaCheck = validateSafeMediaUrl(String(mediaDataUrl));
    if (!mediaCheck.ok) return res.status(400).json({ error: mediaCheck.error });

    const validTypes = ['karaoke', 'instrument', 'dj_mix', 'microphone', 'video_karaoke'];
    const [recording] = await db
      .insert(musicRecordings)
      .values({
        userId: req.dbUser.id,
        authorName: req.dbUser.displayName || 'Kreator GENVAR',
        title: String(title).trim().slice(0, 120),
        sourceType: validTypes.includes(sourceType) ? sourceType : 'microphone',
        trackId: Number.isFinite(Number(trackId)) ? Number(trackId) : null,
        mimeType: String(mimeType || 'audio/webm').slice(0, 60),
        durationSec: Math.max(0, Math.round(Number(durationSec) || 0)),
        mediaDataUrl: mediaCheck.normalized,
        isPublic: Boolean(isPublic),
      })
      .returning();

    res.status(201).json({ recording });
  } catch (err) {
    console.error('Save recording error:', err);
    res.status(500).json({ error: 'Gagal menyimpan rekaman musik.' });
  }
});

musicRouter.patch('/recordings/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db.select().from(musicRecordings).where(eq(musicRecordings.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Rekaman tidak ditemukan.' });
    if (existing[0].userId !== req.dbUser.id && !isMusicAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const { title, isPublic } = req.body;
    const [updated] = await db
      .update(musicRecordings)
      .set({
        title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : existing[0].title,
        isPublic: typeof isPublic === 'boolean' ? isPublic : existing[0].isPublic,
      })
      .where(eq(musicRecordings.id, id))
      .returning();
    res.json({ recording: updated });
  } catch (err) {
    console.error('Update recording error:', err);
    res.status(500).json({ error: 'Gagal memperbarui rekaman.' });
  }
});

musicRouter.delete('/recordings/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db.select().from(musicRecordings).where(eq(musicRecordings.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Rekaman tidak ditemukan.' });
    if (existing[0].userId !== req.dbUser.id && !isMusicAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(musicRecordings).where(eq(musicRecordings.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete recording error:', err);
    res.status(500).json({ error: 'Gagal menghapus rekaman.' });
  }
});

// 6. KARAOKE ROOMS & COMPETITIONS
musicRouter.post('/karaoke-rooms', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { title, trackId, isCompetition } = req.body;
    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Judul ruang karaoke wajib diisi.' });
    }
    const roomCode = `KR-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const [room] = await db
      .insert(musicKaraokeRooms)
      .values({
        roomCode,
        title: title.trim().slice(0, 100),
        trackId: Number.isFinite(Number(trackId)) ? Number(trackId) : null,
        hostUserId: req.dbUser.id,
        hostName: req.dbUser.displayName || 'Host GENVAR',
        isCompetition: Boolean(isCompetition),
        participantsJson: [
          { userId: req.dbUser.id, name: req.dbUser.displayName || 'Host', score: 92 },
        ],
        isLive: true,
      })
      .returning();
    res.status(201).json({ room });
  } catch (err) {
    console.error('Create karaoke room error:', err);
    res.status(500).json({ error: 'Gagal membuat ruang karaoke.' });
  }
});

musicRouter.post('/karaoke-rooms/:id/join', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db.select().from(musicKaraokeRooms).where(eq(musicKaraokeRooms.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Ruang karaoke tidak ditemukan.' });

    const list = [...existing[0].participantsJson];
    const submittedScore = Number.isFinite(Number(req.body?.score))
      ? Math.min(100, Math.max(0, Math.round(Number(req.body.score))))
      : 88;
    const idx = list.findIndex((p) => p.userId === req.dbUser!.id);
    if (idx >= 0) {
      list[idx].score = Math.max(list[idx].score, submittedScore);
    } else {
      list.push({
        userId: req.dbUser.id,
        name: req.dbUser.displayName || 'Penyanyi GENVAR',
        score: submittedScore,
      });
    }

    const [updated] = await db
      .update(musicKaraokeRooms)
      .set({ participantsJson: list })
      .where(eq(musicKaraokeRooms.id, id))
      .returning();
    res.json({ room: updated });
  } catch (err) {
    console.error('Join karaoke room error:', err);
    res.status(500).json({ error: 'Gagal bergabung ke ruang karaoke.' });
  }
});

// 7. COMMENTS & REPORTS
musicRouter.get('/comments', async (req, res) => {
  try {
    const targetType = String(req.query.targetType || 'track');
    const targetId = Number(req.query.targetId || 0);
    if (!targetId) return res.json({ comments: [] });
    const rows = await db
      .select()
      .from(musicComments)
      .where(and(eq(musicComments.targetType, targetType), eq(musicComments.targetId, targetId)))
      .orderBy(desc(musicComments.createdAt))
      .limit(50);
    res.json({ comments: rows });
  } catch (err) {
    console.error('Fetch comments error:', err);
    res.status(500).json({ error: 'Gagal memuat komentar.' });
  }
});

musicRouter.post('/comments', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { targetType, targetId, content } = req.body;
    if (!targetId || !content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'Komentar tidak boleh kosong.' });
    }
    const [comment] = await db
      .insert(musicComments)
      .values({
        targetType: targetType === 'recording' ? 'recording' : 'track',
        targetId: Number(targetId),
        userId: req.dbUser.id,
        authorName: req.dbUser.displayName || 'Anggota GENVAR',
        content: content.trim().slice(0, 500),
      })
      .returning();
    res.status(201).json({ comment });
  } catch (err) {
    console.error('Create comment error:', err);
    res.status(500).json({ error: 'Gagal mengirim komentar.' });
  }
});

musicRouter.post('/reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { targetType, targetId, reason, details } = req.body;
    if (!targetType || !targetId || !reason) {
      return res.status(400).json({ error: 'Target dan alasan laporan wajib diisi.' });
    }
    const [report] = await db
      .insert(musicReports)
      .values({
        reporterUserId: req.dbUser.id,
        targetType: String(targetType).slice(0, 40),
        targetId: Number(targetId),
        reason: String(reason).slice(0, 120),
        details: String(details || '').slice(0, 500),
        status: 'open',
      })
      .returning();
    res.status(201).json({ report });
  } catch (err) {
    console.error('Submit music report error:', err);
    res.status(500).json({ error: 'Gagal mengirim laporan konten.' });
  }
});

// 8. USER PREFERENCES
musicRouter.put('/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const b = req.body || {};
    const existing = await db
      .select()
      .from(musicUserPreferences)
      .where(eq(musicUserPreferences.userId, req.dbUser.id))
      .limit(1);

    const payload = {
      themeMode: b.themeMode === 'light' ? 'light' : 'dark',
      accentColor: typeof b.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(b.accentColor) ? b.accentColor : '#D97706',
      bgStyle: ['concert', 'minimal', 'animated_wave'].includes(b.bgStyle) ? b.bgStyle : 'concert',
      audioQuality: ['standard', 'high', 'studio'].includes(b.audioQuality) ? b.audioQuality : 'high',
      language: ['id', 'su', 'jv', 'en', 'ar', 'ja', 'es'].includes(b.language) ? b.language : 'id',
      eqPresetJson:
        b.eqPresetJson && typeof b.eqPresetJson === 'object'
          ? {
              bass: Number(b.eqPresetJson.bass) || 0,
              lowMid: Number(b.eqPresetJson.lowMid) || 0,
              mid: Number(b.eqPresetJson.mid) || 0,
              highMid: Number(b.eqPresetJson.highMid) || 0,
              treble: Number(b.eqPresetJson.treble) || 0,
            }
          : { bass: 2, lowMid: 0, mid: 0, highMid: 1, treble: 2 },
      notificationsEnabled: typeof b.notificationsEnabled === 'boolean' ? b.notificationsEnabled : true,
      isProfilePublic: typeof b.isProfilePublic === 'boolean' ? b.isProfilePublic : true,
      micGain: Math.min(200, Math.max(0, Number(b.micGain) || 100)),
      cameraAllowed: Boolean(b.cameraAllowed),
      updatedAt: new Date(),
    };

    if (existing.length > 0) {
      const [updated] = await db
        .update(musicUserPreferences)
        .set(payload)
        .where(eq(musicUserPreferences.userId, req.dbUser.id))
        .returning();
      return res.json({ preferences: updated });
    }
    const [created] = await db
      .insert(musicUserPreferences)
      .values({ userId: req.dbUser.id, ...payload })
      .returning();
    res.json({ preferences: created });
  } catch (err) {
    console.error('Save music preferences error:', err);
    res.status(500).json({ error: 'Gagal menyimpan pengaturan musik.' });
  }
});

// 9. ADMIN PT GENVAR WORLD — GOVERNANCE & CONTENT MANAGEMENT
musicRouter.get('/admin/overview', requireAuth, requireOwnerOrAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureMusicBootstrap();
    const [reports, allUsers, tracks, categories, countries, artists, albums, instruments, playlists, recordings] =
      await Promise.all([
        db.select().from(musicReports).orderBy(desc(musicReports.createdAt)),
        db.select({ id: users.id, email: users.email, displayName: users.displayName, role: users.role }).from(users),
        db.select().from(musicTracks).orderBy(desc(musicTracks.id)),
        db.select().from(musicCategories).orderBy(asc(musicCategories.sortOrder)),
        db.select().from(musicCountries).orderBy(asc(musicCountries.id)),
        db.select().from(musicArtists).orderBy(desc(musicArtists.id)),
        db.select().from(musicAlbums).orderBy(desc(musicAlbums.id)),
        db.select().from(musicInstruments).orderBy(asc(musicInstruments.sortOrder)),
        db.select().from(musicPlaylists).orderBy(desc(musicPlaylists.id)),
        db.select().from(musicRecordings).orderBy(desc(musicRecordings.createdAt)).limit(50),
      ]);
    res.json({
      reports,
      users: allUsers,
      counts: {
        tracks: tracks.length,
        categories: categories.length,
        countries: countries.length,
        artists: artists.length,
        albums: albums.length,
        instruments: instruments.length,
        playlists: playlists.length,
        recordings: recordings.length,
        openReports: reports.filter((r) => r.status === 'open').length,
      },
    });
  } catch (err) {
    console.error('Admin music overview error:', err);
    res.status(500).json({ error: 'Gagal memuat panel admin musik.' });
  }
});

musicRouter.put('/admin/settings', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureMusicBootstrap();
    const rows = await db.select().from(musicSiteSettings).limit(1);
    if (!rows.length) return res.status(404).json({ error: 'Settings missing' });
    const prev = rows[0];
    const b = req.body || {};
    const bannerCheck = validateSafeMediaUrl(String(b.heroBannerUrl ?? prev.heroBannerUrl));
    if (!bannerCheck.ok) return res.status(400).json({ error: bannerCheck.error });
    const logoCheck = validateSafeMediaUrl(String(b.logoUrl ?? prev.logoUrl));
    if (!logoCheck.ok) return res.status(400).json({ error: logoCheck.error });

    const [updated] = await db
      .update(musicSiteSettings)
      .set({
        brandName: typeof b.brandName === 'string' && b.brandName.trim() ? b.brandName.trim() : prev.brandName,
        slogan: typeof b.slogan === 'string' && b.slogan.trim() ? b.slogan.trim() : prev.slogan,
        primaryColor: typeof b.primaryColor === 'string' ? b.primaryColor : prev.primaryColor,
        accentColor: typeof b.accentColor === 'string' ? b.accentColor : prev.accentColor,
        heroBannerUrl: bannerCheck.normalized || prev.heroBannerUrl,
        logoUrl: logoCheck.normalized,
        defaultAudioQuality: typeof b.defaultAudioQuality === 'string' ? b.defaultAudioQuality : prev.defaultAudioQuality,
        customIconsJson:
          b.customIconsJson && typeof b.customIconsJson === 'object' ? b.customIconsJson : prev.customIconsJson,
        updatedByEmail: req.user?.email || '',
        updatedAt: new Date(),
      })
      .where(eq(musicSiteSettings.id, prev.id))
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'ADMIN_MUSIC_SETTINGS',
      'GENVAR MUSIC WORLD',
      'Updated music brand, icons & theme'
    );
    res.json({ settings: updated });
  } catch (err) {
    console.error('Update music settings error:', err);
    res.status(500).json({ error: 'Gagal menyimpan konfigurasi musik.' });
  }
});

musicRouter.post('/admin/categories', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, groupType, description } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Nama kategori musik wajib diisi.' });
    }
    const slug = `${slugifyMusicText(name)}-${Date.now().toString(36).slice(-3)}`;
    const [category] = await db
      .insert(musicCategories)
      .values({
        slug,
        name: name.trim(),
        groupType: groupType === 'regional' ? 'regional' : 'genre',
        description: String(description || ''),
        sortOrder: 50,
        isActive: true,
      })
      .returning();
    res.status(201).json({ category });
  } catch (err) {
    console.error('Admin add category error:', err);
    res.status(500).json({ error: 'Gagal menambah kategori.' });
  }
});

musicRouter.patch('/admin/categories/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { name, description, isActive } = req.body;
    const [updated] = await db
      .update(musicCategories)
      .set({
        name: typeof name === 'string' && name.trim() ? name.trim() : undefined,
        description: typeof description === 'string' ? description : undefined,
        isActive: typeof isActive === 'boolean' ? isActive : undefined,
      })
      .where(eq(musicCategories.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
    res.json({ category: updated });
  } catch (err) {
    console.error('Update category error:', err);
    res.status(500).json({ error: 'Gagal memperbarui kategori.' });
  }
});

musicRouter.delete('/admin/categories/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(musicCategories).where(eq(musicCategories.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete category error:', err);
    res.status(500).json({ error: 'Gagal menghapus kategori.' });
  }
});

musicRouter.post('/admin/countries', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const { code, name, languageLabel, traditionalStyle, modernScene, featuredGenres } = req.body;
    if (!code || !name) return res.status(400).json({ error: 'Kode dan nama negara wajib diisi.' });
    const [country] = await db
      .insert(musicCountries)
      .values({
        code: String(code).trim().toUpperCase().slice(0, 5),
        name: String(name).trim(),
        languageLabel: String(languageLabel || ''),
        traditionalStyle: String(traditionalStyle || ''),
        modernScene: String(modernScene || ''),
        featuredGenres: String(featuredGenres || 'pop-internasional'),
        isActive: true,
      })
      .returning();
    res.status(201).json({ country });
  } catch (err) {
    console.error('Add country error:', err);
    res.status(500).json({ error: 'Gagal menambah negara.' });
  }
});

musicRouter.post('/admin/artists', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const { name, artistType, countryCode, genreSlug, bio, avatarUrl } = req.body;
    if (!name) return res.status(400).json({ error: 'Nama artis wajib diisi.' });
    const avCheck = validateSafeMediaUrl(String(avatarUrl || ''));
    if (!avCheck.ok) return res.status(400).json({ error: avCheck.error });

    const [artist] = await db
      .insert(musicArtists)
      .values({
        name: String(name).trim(),
        artistType: ['singer', 'band', 'dj', 'creator', 'orchestra'].includes(artistType) ? artistType : 'singer',
        countryCode: String(countryCode || 'ID').toUpperCase(),
        genreSlug: String(genreSlug || 'pop-indonesia'),
        bio: String(bio || ''),
        avatarUrl: avCheck.normalized || '/src/assets/images/music_world_hero_1795423641072.jpg',
        isVerified: true,
      })
      .returning();
    res.status(201).json({ artist });
  } catch (err) {
    console.error('Add artist error:', err);
    res.status(500).json({ error: 'Gagal menambah artis.' });
  }
});

musicRouter.post('/admin/albums', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const { title, artistName, countryCode, genreSlug, releaseYear, licenseType } = req.body;
    if (!title || !artistName) return res.status(400).json({ error: 'Judul album dan artis wajib diisi.' });
    const [album] = await db
      .insert(musicAlbums)
      .values({
        title: String(title).trim(),
        artistName: String(artistName).trim(),
        countryCode: String(countryCode || 'ID').toUpperCase(),
        genreSlug: String(genreSlug || 'pop-indonesia'),
        releaseYear: String(releaseYear || '2026'),
        licenseType: String(licenseType || 'Lisensi Resmi Studio PT GENVAR WORLD'),
        coverUrl: '/src/assets/images/music_world_hero_1795423641072.jpg',
      })
      .returning();
    res.status(201).json({ album });
  } catch (err) {
    console.error('Add album error:', err);
    res.status(500).json({ error: 'Gagal menambah album.' });
  }
});

musicRouter.patch('/admin/tracks/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body || {};
    const [updated] = await db
      .update(musicTracks)
      .set({
        isFeaturedToday: typeof b.isFeaturedToday === 'boolean' ? b.isFeaturedToday : undefined,
        isEditorPick: typeof b.isEditorPick === 'boolean' ? b.isEditorPick : undefined,
        isTrending: typeof b.isTrending === 'boolean' ? b.isTrending : undefined,
        allowOffline: typeof b.allowOffline === 'boolean' ? b.allowOffline : undefined,
        licenseStatus: ['official_studio', 'creative_commons', 'user_licensed'].includes(b.licenseStatus)
          ? b.licenseStatus
          : undefined,
      })
      .where(eq(musicTracks.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Lagu tidak ditemukan.' });
    res.json({ track: updated });
  } catch (err) {
    console.error('Update track admin error:', err);
    res.status(500).json({ error: 'Gagal memperbarui status lagu.' });
  }
});

musicRouter.delete('/tracks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db.select().from(musicTracks).where(eq(musicTracks.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Lagu tidak ditemukan.' });
    if (existing[0].uploadedByUserId !== req.dbUser.id && !isMusicAdmin(req)) {
      return res.status(403).json({ error: 'Hanya pemilik unggahan atau Admin PT GENVAR WORLD yang dapat menghapus.' });
    }
    await db.delete(musicTracks).where(eq(musicTracks.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete track error:', err);
    res.status(500).json({ error: 'Gagal menghapus lagu.' });
  }
});

musicRouter.patch('/admin/instruments/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { isEnabled, description } = req.body;
    const [updated] = await db
      .update(musicInstruments)
      .set({
        isEnabled: typeof isEnabled === 'boolean' ? isEnabled : undefined,
        description: typeof description === 'string' ? description : undefined,
      })
      .where(eq(musicInstruments.id, id))
      .returning();
    res.json({ instrument: updated });
  } catch (err) {
    console.error('Toggle instrument error:', err);
    res.status(500).json({ error: 'Gagal memperbarui alat musik.' });
  }
});

musicRouter.patch('/admin/reports/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    const [updated] = await db
      .update(musicReports)
      .set({
        status: ['open', 'resolved', 'dismissed'].includes(status) ? status : 'resolved',
        reviewedByEmail: req.user?.email || '',
      })
      .where(eq(musicReports.id, id))
      .returning();
    res.json({ report: updated });
  } catch (err) {
    console.error('Resolve music report error:', err);
    res.status(500).json({ error: 'Gagal memproses laporan.' });
  }
});
