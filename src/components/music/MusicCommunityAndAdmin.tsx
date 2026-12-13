import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Flag,
  Globe,
  HardDrive,
  Heart,
  Lock,
  MessageSquare,
  Moon,
  Palette,
  Pause,
  Play,
  Plus,
  Shield,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  Users,
  WifiOff,
} from 'lucide-react';
import type { OfflineTrackRecord } from '../../lib/music-offline-db.ts';
import type {
  DbUser,
  MusicAlbumItem,
  MusicArtistItem,
  MusicCategoryItem,
  MusicCommentItem,
  MusicCountryItem,
  MusicInstrumentItem,
  MusicLanguage,
  MusicPlaylistItem,
  MusicRecordingItem,
  MusicReportItem,
  MusicSiteSettingsItem,
  MusicTrackItem,
  MusicUserPreferencesItem,
} from '../../types/ecosystem.ts';
import {
  MUSIC_ICON_KEYS,
  MUSIC_LANGUAGE_OPTIONS,
  MusicCustomIcon,
} from './MusicIconsAndI18n.tsx';

// =======================================
// 1. GENVAR MUSIC WORLD INTERNASIONAL (NEGARA & BAHASA)
// =======================================
export const GenvarWorldMusicTab: React.FC<{
  countries: MusicCountryItem[];
  tracks: MusicTrackItem[];
  artists: MusicArtistItem[];
  playlists: MusicPlaylistItem[];
  language: MusicLanguage;
  onChangeLanguage: (l: MusicLanguage) => void;
  onPlayTrack: (t: MusicTrackItem) => void;
}> = ({
  countries,
  tracks,
  artists,
  playlists,
  language,
  onChangeLanguage,
  onPlayTrack,
}) => {
  const [selectedCode, setSelectedCode] = useState<string>(countries[0]?.code || 'ID');
  const activeCountry = countries.find((c) => c.code === selectedCode) || countries[0];
  const countryTracks = tracks.filter((t) => t.countryCode === selectedCode);
  const countryArtists = artists.filter((a) => a.countryCode === selectedCode);
  const countryPlaylists = playlists.filter((p) => p.countryCode === selectedCode);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-display">GENVAR MUSIC WORLD Internasional</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Jelajahi halaman musik tradisional & modern berbagai negara serta pilih bahasa tampilan antarmuka.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Globe className="w-4 h-4 text-sky-500" />
          <span className="font-semibold">Bahasa:</span>
          <select
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value as MusicLanguage)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1525] px-3 py-1.5 text-xs font-semibold"
          >
            {MUSIC_LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.native}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Country Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {countries.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedCode(c.code)}
            className={`rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
              selectedCode === c.code
                ? 'border-amber-500 bg-amber-500/15 font-bold'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] hover:border-sky-400'
            }`}
          >
            <p className="font-mono-tabular text-[11px] text-amber-500 font-bold">{c.code}</p>
            <p className="truncate font-bold mt-0.5">{c.name}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{c.languageLabel}</p>
          </button>
        ))}
      </div>

      {activeCountry && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 sm:p-6 space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h3 className="text-lg font-extrabold font-display">
              Panggung Musik {activeCountry.name} ({activeCountry.code})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Musik Tradisional: {activeCountry.traditionalStyle} · Musik Modern: {activeCountry.modernScene}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-500">
                Lagu Populer Negara ({countryTracks.length})
              </h4>
              {countryTracks.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada lagu terdaftar untuk negara ini. Kreator atau Admin dapat mengunggahnya.</p>
              ) : (
                countryTracks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{t.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {t.artistName} · {t.categorySlug}
                      </p>
                    </div>
                    <button
                      onClick={() => onPlayTrack(t)}
                      className="rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 px-3 py-1.5 font-bold shrink-0 cursor-pointer"
                    >
                      Putar
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-sky-500">
                  Artis Lokal & Komposer ({countryArtists.length})
                </h4>
                {countryArtists.length === 0 ? (
                  <p className="text-xs text-slate-500">Artis negara ini akan segera ditambahkan.</p>
                ) : (
                  countryArtists.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs"
                    >
                      <p className="font-bold">{a.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{a.bio}</p>
                    </div>
                  ))
                )}
              </div>

              {countryPlaylists.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                    Playlist Kurasi Negara
                  </h4>
                  {countryPlaylists.map((pl) => (
                    <div
                      key={pl.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs"
                    >
                      <p className="font-bold">{pl.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{pl.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =======================================
// 2. KOMUNITAS MUSIK & UNGGAH KARYA BERLISENSI
// =======================================
export const GenvarMusicCommunityTab: React.FC<{
  tracks: MusicTrackItem[];
  artists: MusicArtistItem[];
  categories: MusicCategoryItem[];
  publicRecordings: MusicRecordingItem[];
  followedArtistIds: number[];
  isSignedIn: boolean;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onFollowArtist: (artistId: number) => Promise<void>;
  onPlayTrack: (t: MusicTrackItem) => void;
  onRefreshBootstrap: () => Promise<void>;
}> = ({
  tracks,
  artists,
  categories,
  publicRecordings,
  followedArtistIds,
  isSignedIn,
  authFetch,
  onFollowArtist,
  onPlayTrack,
  onRefreshBootstrap,
}) => {
  const [title, setTitle] = useState('');
  const [artistName, setArtistName] = useState('');
  const [categorySlug, setCategorySlug] = useState(categories[0]?.slug || 'pop-indonesia');
  const [licenseOwner, setLicenseOwner] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [lyricsText, setLyricsText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');

  const [commentTrackId, setCommentTrackId] = useState<number>(tracks[0]?.id || 0);
  const [comments, setComments] = useState<MusicCommentItem[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [reportNotice, setReportNotice] = useState('');

  const loadComments = async (trackId: number) => {
    setCommentTrackId(trackId);
    const res = await fetch(`/api/music/comments?targetType=track&targetId=${trackId}`);
    if (res.ok) {
      const data = await res.json();
      setComments(data.comments || []);
    }
  };

  const handleUploadTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadMsg('');
    setUploading(true);
    try {
      const res = await authFetch('/api/music/tracks', {
        method: 'POST',
        body: JSON.stringify({
          title,
          artistName,
          categorySlug,
          licenseOwner,
          licenseStatus: 'user_licensed',
          audioUrl,
          lyricsText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadMsg(data.error || 'Gagal mengunggah lagu.');
      } else {
        setTitle('');
        setArtistName('');
        setLicenseOwner('');
        setAudioUrl('');
        setLyricsText('');
        setUploadMsg('Lagu berlisensi berhasil dipublikasikan ke Galeri Musik!');
        await onRefreshBootstrap();
      }
    } finally {
      setUploading(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim() || !commentTrackId) return;
    const res = await authFetch('/api/music/comments', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'track',
        targetId: commentTrackId,
        content: commentBody.trim(),
      }),
    });
    if (res.ok) {
      setCommentBody('');
      await loadComments(commentTrackId);
    }
  };

  const handleReportTrack = async (trackId: number) => {
    if (!isSignedIn) return;
    const res = await authFetch('/api/music/reports', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'track',
        targetId: trackId,
        reason: 'Verifikasi Hak Cipta / Konten',
        details: 'Diminta peninjauan oleh anggota komunitas GENVAR.',
      }),
    });
    if (res.ok) {
      setReportNotice(`Laporan untuk lagu #${trackId} telah masuk ke antrean moderasi Admin.`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold font-display">Komunitas Musik & Panggung Kreator</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Ikuti musisi favorit, dengarkan rekaman karaoke komunitas, unggah musik orisinal berlisensi resmi, dan diskusikan karya.
        </p>
      </div>

      {reportNotice && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-500">
          {reportNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Upload Licensed Track */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Upload className="w-4 h-4 text-amber-500" />
            Unggah Musik Orisinal / Berlisensi
          </h3>
          {!isSignedIn ? (
            <p className="text-xs text-slate-500">Masuk dengan GENVAR ACCOUNT untuk mengunggah musik orisinal atau berlisensi resmi.</p>
          ) : (
            <form onSubmit={handleUploadTrack} className="space-y-2.5 text-xs">
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul Lagu"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                required
                type="text"
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
                placeholder="Nama Artis / Kreator"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <select
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#050811] px-3 py-2"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                required
                type="text"
                value={licenseOwner}
                onChange={(e) => setLicenseOwner(e.target.value)}
                placeholder="Pemilik Hak Cipta / Lisensi Resmi (Wajib)"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="text"
                value={audioUrl}
                onChange={(e) => setAudioUrl(e.target.value)}
                placeholder="URL Audio MP3/WAV Resmi (opsional — atau pakai synth studio)"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <textarea
                rows={3}
                value={lyricsText}
                onChange={(e) => setLyricsText(e.target.value)}
                placeholder="Tulis lirik per baris untuk mode Karaoke (opsional)..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              {uploadMsg && <p className="text-xs text-emerald-500">{uploadMsg}</p>}
              <button
                disabled={uploading}
                type="submit"
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 py-2.5 font-bold cursor-pointer"
              >
                {uploading ? 'Mengunggah...' : 'Publikasikan Musik Berlisensi'}
              </button>
            </form>
          )}
        </div>

        {/* Community Stage: Public Recordings + Artist Follow + Comments */}
        <div className="lg:col-span-7 space-y-5">
          {/* Artist Follow List */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-500" />
              Artis & DJ Resmi PT GENVAR WORLD
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {artists.slice(0, 6).map((a) => {
                const following = followedArtistIds.includes(a.id);
                return (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{a.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                        {a.followerCount.toLocaleString('id-ID')} pengikut · {a.countryCode}
                      </p>
                    </div>
                    {isSignedIn && (
                      <button
                        onClick={() => void onFollowArtist(a.id)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                          following
                            ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/40'
                            : 'bg-sky-600 text-white'
                        }`}
                      >
                        {following ? 'Mengikuti' : 'Ikuti'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Shared Karaoke & DJ Mixes */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
            <h3 className="text-sm font-bold">Panggung Rekaman Komunitas ({publicRecordings.length})</h3>
            {publicRecordings.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada rekaman publik komunitas. Jadilah yang pertama membagikan karaoke atau remix DJ Anda.</p>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto">
                {publicRecordings.map((r) => (
                  <div key={r.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-2">
                    <div className="flex justify-between">
                      <span className="font-bold">{r.title}</span>
                      <span className="text-slate-500">oleh {r.authorName} · {r.sourceType}</span>
                    </div>
                    {r.mimeType.startsWith('video') ? (
                      <video controls src={r.mediaDataUrl} className="w-full rounded-lg max-h-40" />
                    ) : (
                      <audio controls src={r.mediaDataUrl} className="w-full" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Track Comments & Copyright Report */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-amber-500" />
                Komentar & Diskusi Lagu
              </h3>
              <div className="flex items-center gap-2">
                <select
                  value={commentTrackId}
                  onChange={(e) => void loadComments(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#050811] px-2.5 py-1 text-xs"
                >
                  {tracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
                {isSignedIn && commentTrackId > 0 && (
                  <button
                    onClick={() => void handleReportTrack(commentTrackId)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 text-rose-500 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                  >
                    <Flag className="w-3 h-3" />
                    Laporkan
                  </button>
                )}
              </div>
            </div>

            {isSignedIn && (
              <form onSubmit={handlePostComment} className="flex gap-2">
                <input
                  type="text"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Tulis apresiasi atau komentar..."
                  className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-sky-600 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Kirim
                </button>
              </form>
            )}

            <div className="space-y-2 max-h-40 overflow-y-auto">
              {comments.length === 0 ? (
                <p className="text-xs text-slate-500">Pilih lagu untuk melihat atau menulis komentar.</p>
              ) : (
                comments.map((cm) => (
                  <div key={cm.id} className="rounded-lg bg-slate-100 dark:bg-slate-900 p-2.5 text-xs">
                    <span className="font-bold">{cm.authorName}: </span>
                    <span>{cm.content}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// =======================================
// 3. PENGELOLA UNDUHAN & MODE OFFLINE
// =======================================
export const GenvarOfflineDownloadsTab: React.FC<{
  offlineRecords: OfflineTrackRecord[];
  isBrowserOffline: boolean;
  onPlayOfflineTrack: (rec: OfflineTrackRecord) => void;
  onRemoveOffline: (trackId: number) => Promise<void>;
  onClearAllOffline: () => Promise<void>;
}> = ({
  offlineRecords,
  isBrowserOffline,
  onPlayOfflineTrack,
  onRemoveOffline,
  onClearAllOffline,
}) => {
  const totalBytes = offlineRecords.reduce((acc, r) => acc + r.byteSize, 0);
  const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">Pengelola Unduhan & Mode Offline</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Simpan lagu berlisensi resmi ke IndexedDB perangkat agar tetap dapat diputar bersama DJ Studio, Alat Musik, dan Disco Light tanpa koneksi internet.
          </p>
        </div>
        {offlineRecords.length > 0 && (
          <button
            onClick={() => void onClearAllOffline()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 text-rose-500 px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Kosongkan Cache Offline
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4 flex items-center gap-3">
          <HardDrive className="w-5 h-5 text-amber-500 shrink-0" />
          <div>
            <p className="text-slate-500">Penyimpanan Terpakai</p>
            <p className="text-base font-bold font-mono-tabular">{totalMb} MB</p>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4 flex items-center gap-3">
          <Download className="w-5 h-5 text-sky-500 shrink-0" />
          <div>
            <p className="text-slate-500">Lagu Tersimpan</p>
            <p className="text-base font-bold font-mono-tabular">{offlineRecords.length} Lagu</p>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4 flex items-center gap-3">
          <WifiOff className={`w-5 h-5 shrink-0 ${isBrowserOffline ? 'text-amber-500' : 'text-emerald-500'}`} />
          <div>
            <p className="text-slate-500">Status Jaringan Perangkat</p>
            <p className="text-base font-bold">
              {isBrowserOffline ? 'Sedang Offline (Lokal Aktif)' : 'Online & Siap Sinkron'}
            </p>
          </div>
        </div>
      </div>

      {offlineRecords.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
          Belum ada lagu yang disimpan untuk mode offline. Klik tombol <strong>Simpan Offline</strong> pada lagu berlisensi di Galeri Musik atau Pemutar.
        </div>
      ) : (
        <div className="space-y-2.5">
          {offlineRecords.map((rec) => (
            <div
              key={rec.trackId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4 text-xs"
            >
              <div className="min-w-0">
                <p className="font-bold text-sm truncate">{rec.track.title}</p>
                <p className="text-slate-500 dark:text-slate-400">
                  {rec.track.artistName} · {rec.track.licenseOwner} · {(rec.byteSize / 1024).toFixed(1)} KB
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onPlayOfflineTrack(rec)}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-3.5 py-2 font-bold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Putar Offline
                </button>
                <button
                  onClick={() => void onRemoveOffline(rec.trackId)}
                  className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 text-rose-500 cursor-pointer"
                  title="Hapus dari offline"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// =======================================
// 4. PENGATURAN LENGKAP
// =======================================
export const GenvarMusicSettingsTab: React.FC<{
  prefs: MusicUserPreferencesItem;
  dbUser: DbUser | null;
  isSignedIn: boolean;
  onSavePrefs: (next: MusicUserPreferencesItem) => Promise<void>;
}> = ({ prefs, dbUser, isSignedIn, onSavePrefs }) => {
  const [draft, setDraft] = useState<MusicUserPreferencesItem>(prefs);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const handleSave = async () => {
    setSaving(true);
    setSavedNotice('');
    try {
      await onSavePrefs(draft);
      setSavedNotice('Pengaturan musik berhasil disimpan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">Pengaturan Lengkap GENVAR MUSIC WORLD</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Atur tema terang/gelap, warna aksen, kualitas audio studio, privasi, mikrofon, dan sinkronisasi GENVAR ACCOUNT.
          </p>
        </div>
        <button
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 text-xs font-bold cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </div>

      {savedNotice && (
        <p className="text-xs text-emerald-500 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-2">
          {savedNotice}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-4">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Palette className="w-4 h-4 text-amber-500" />
            Tampilan, Tema & Bahasa
          </h3>
          <div className="flex items-center justify-between">
            <span>Mode Tema Tampilan</span>
            <div className="flex gap-2">
              <button
                onClick={() => setDraft({ ...draft, themeMode: 'dark' })}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold border cursor-pointer ${
                  draft.themeMode === 'dark' ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-slate-700'
                }`}
              >
                <Moon className="w-3.5 h-3.5" /> Gelap
              </button>
              <button
                onClick={() => setDraft({ ...draft, themeMode: 'light' })}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold border cursor-pointer ${
                  draft.themeMode === 'light' ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-slate-700'
                }`}
              >
                <Sun className="w-3.5 h-3.5" /> Terang
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between">
            <span>Warna Aksen Utama</span>
            <input
              type="color"
              value={draft.accentColor}
              onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
              className="w-10 h-8 rounded border-0 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4">
            <span>Gaya Latar Belakang</span>
            <select
              value={draft.bgStyle}
              onChange={(e) => setDraft({ ...draft, bgStyle: e.target.value as MusicUserPreferencesItem['bgStyle'] })}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#050811] px-3 py-1.5"
            >
              <option value="concert">Panggung Konser</option>
              <option value="minimal">Minimalis Studio</option>
              <option value="animated_wave">Gelombang Audio</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-4">
            <span>Bahasa Modul Musik</span>
            <select
              value={draft.language}
              onChange={(e) => setDraft({ ...draft, language: e.target.value as MusicLanguage })}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#050811] px-3 py-1.5"
            >
              {MUSIC_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.native}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-4">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-sky-500" />
            Audio, Perangkat & GENVAR ACCOUNT
          </h3>

          <label className="flex items-center justify-between gap-4">
            <span>Kualitas Audio</span>
            <select
              value={draft.audioQuality}
              onChange={(e) =>
                setDraft({ ...draft, audioQuality: e.target.value as MusicUserPreferencesItem['audioQuality'] })
              }
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#050811] px-3 py-1.5"
            >
              <option value="standard">Hemat Data (128 kbps)</option>
              <option value="high">Tinggi (256 kbps)</option>
              <option value="studio">Studio Lossless</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="flex justify-between">
              <span>Sensitivitas Mikrofon Karaoke</span>
              <span className="font-mono-tabular">{draft.micGain}%</span>
            </span>
            <input
              type="range"
              min={20}
              max={180}
              value={draft.micGain}
              onChange={(e) => setDraft({ ...draft, micGain: Number(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </label>

          <label className="flex items-center justify-between">
            <span>Aktifkan Notifikasi Rilis Musik</span>
            <input
              type="checkbox"
              checked={draft.notificationsEnabled}
              onChange={(e) => setDraft({ ...draft, notificationsEnabled: e.target.checked })}
            />
          </label>

          <label className="flex items-center justify-between">
            <span>Tampilkan Profil Pecinta Musik Secara Publik</span>
            <input
              type="checkbox"
              checked={draft.isProfilePublic}
              onChange={(e) => setDraft({ ...draft, isProfilePublic: e.target.checked })}
            />
          </label>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-[#070C17]">
            <p className="font-bold">GENVAR ACCOUNT Terhubung</p>
            <p className="text-slate-500 dark:text-slate-400 mt-0.5">
              {isSignedIn && dbUser
                ? `${dbUser.displayName} · ${dbUser.email} · Peran: ${dbUser.role}`
                : 'Belum masuk. Silakan klik tombol Masuk di pojok kanan atas aplikasi.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// =======================================
// 5. DASHBOARD ADMIN PT GENVAR WORLD
// =======================================
export const GenvarMusicAdminTab: React.FC<{
  settings: MusicSiteSettingsItem;
  categories: MusicCategoryItem[];
  countries: MusicCountryItem[];
  tracks: MusicTrackItem[];
  instruments: MusicInstrumentItem[];
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefreshBootstrap: () => Promise<void>;
}> = ({
  settings,
  categories,
  countries,
  tracks,
  instruments,
  authFetch,
  onRefreshBootstrap,
}) => {
  const [brandDraft, setBrandDraft] = useState(settings);
  const [reports, setReports] = useState<MusicReportItem[]>([]);
  const [usersList, setUsersList] = useState<Array<{ id: number; email: string; displayName: string; role: string }>>([]);
  const [loadedAdmin, setLoadedAdmin] = useState(false);

  const [newCatName, setNewCatName] = useState('');
  const [newCatGroup, setNewCatGroup] = useState<'genre' | 'regional'>('genre');
  const [newCountryCode, setNewCountryCode] = useState('');
  const [newCountryName, setNewCountryName] = useState('');
  const [newArtistName, setNewArtistName] = useState('');
  const [newAlbumTitle, setNewAlbumTitle] = useState('');
  const [adminMsg, setAdminMsg] = useState('');

  const loadAdminOverview = async () => {
    const res = await authFetch('/api/music/admin/overview');
    if (res.ok) {
      const data = await res.json();
      setReports(data.reports || []);
      setUsersList(data.users || []);
      setLoadedAdmin(true);
    }
  };

  const saveBrandAndIcons = async () => {
    const res = await authFetch('/api/music/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(brandDraft),
    });
    if (res.ok) {
      setAdminMsg('Logo, slogan, warna tema, dan 12 ikon musik berhasil diperbarui.');
      await onRefreshBootstrap();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-500" />
            Dashboard Admin PT GENVAR WORLD — Musik & Lisensi
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kelola katalog lagu, kategori genre & daerah, negara, artis, album, instrumen virtual, ikon, verifikasi hak cipta, dan laporan komunitas.
          </p>
        </div>
        <button
          onClick={() => void loadAdminOverview()}
          className="rounded-xl bg-sky-600 hover:bg-sky-500 text-white px-4 py-2 text-xs font-bold cursor-pointer"
        >
          {loadedAdmin ? 'Segarkan Data Moderasi & Pengguna' : 'Muat Panel Moderasi & Pengguna'}
        </button>
      </div>

      {adminMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-500">
          {adminMsg}
        </div>
      )}

      {/* Brand & Custom 12 Music Icons Editor */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Editor Tampilan & 12 Ikon Musik Resmi</h3>
          <button
            onClick={() => void saveBrandAndIcons()}
            className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 font-bold cursor-pointer"
          >
            Terbitkan Tampilan & Ikon
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={brandDraft.brandName}
            onChange={(e) => setBrandDraft({ ...brandDraft, brandName: e.target.value })}
            placeholder="Nama Modul"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
          />
          <input
            type="text"
            value={brandDraft.slogan}
            onChange={(e) => setBrandDraft({ ...brandDraft, slogan: e.target.value })}
            placeholder="Slogan"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {MUSIC_ICON_KEYS.map((item) => (
            <div
              key={item.key}
              className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5"
            >
              <MusicCustomIcon
                iconKey={item.key}
                customUrl={brandDraft.customIconsJson?.[item.key]}
                size={20}
                className="text-amber-500"
              />
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{item.label}</p>
                <input
                  type="text"
                  value={brandDraft.customIconsJson?.[item.key] || ''}
                  onChange={(e) =>
                    setBrandDraft({
                      ...brandDraft,
                      customIconsJson: {
                        ...brandDraft.customIconsJson,
                        [item.key]: e.target.value,
                      },
                    })
                  }
                  placeholder="URL ikon kustom (opsional)"
                  className="w-full mt-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 text-[11px]"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Category, Country, Artist, Album Management */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
          <h3 className="text-sm font-bold">Tambah Kategori Genre / Musik Daerah ({categories.length})</h3>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Nama genre/daerah baru..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <select
              value={newCatGroup}
              onChange={(e) => setNewCatGroup(e.target.value as 'genre' | 'regional')}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#050811] px-3 py-2"
            >
              <option value="genre">Genre</option>
              <option value="regional">Daerah Nusantara</option>
            </select>
            <button
              onClick={async () => {
                if (!newCatName.trim()) return;
                const res = await authFetch('/api/music/admin/categories', {
                  method: 'POST',
                  body: JSON.stringify({ name: newCatName.trim(), groupType: newCatGroup }),
                });
                if (res.ok) {
                  setNewCatName('');
                  setAdminMsg('Kategori baru berhasil ditambahkan.');
                  await onRefreshBootstrap();
                }
              }}
              className="rounded-xl bg-amber-500 text-slate-950 px-3.5 py-2 font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="max-h-44 overflow-y-auto space-y-1.5">
            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1.5">
                <span>
                  {c.name} <span className="opacity-60">({c.groupType})</span>
                </span>
                <button
                  onClick={async () => {
                    await authFetch(`/api/music/admin/categories/${c.id}`, { method: 'DELETE' });
                    await onRefreshBootstrap();
                  }}
                  className="text-rose-500 hover:underline cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
          <h3 className="text-sm font-bold">Tambah Negara, Artis & Album ({countries.length} Negara)</h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={newCountryCode}
              onChange={(e) => setNewCountryCode(e.target.value)}
              placeholder="Kode (FR)"
              className="w-24 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <input
              type="text"
              value={newCountryName}
              onChange={(e) => setNewCountryName(e.target.value)}
              placeholder="Nama negara baru..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <button
              onClick={async () => {
                if (!newCountryCode.trim() || !newCountryName.trim()) return;
                const res = await authFetch('/api/music/admin/countries', {
                  method: 'POST',
                  body: JSON.stringify({ code: newCountryCode, name: newCountryName }),
                });
                if (res.ok) {
                  setNewCountryCode('');
                  setNewCountryName('');
                  setAdminMsg('Negara baru berhasil ditambahkan.');
                  await onRefreshBootstrap();
                }
              }}
              className="rounded-xl bg-sky-600 text-white px-3.5 py-2 font-bold cursor-pointer"
            >
              Tambah
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newArtistName}
              onChange={(e) => setNewArtistName(e.target.value)}
              placeholder="Tambah Artis / DJ Resmi..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <button
              onClick={async () => {
                if (!newArtistName.trim()) return;
                const res = await authFetch('/api/music/admin/artists', {
                  method: 'POST',
                  body: JSON.stringify({ name: newArtistName }),
                });
                if (res.ok) {
                  setNewArtistName('');
                  setAdminMsg('Artis baru berhasil didaftarkan.');
                  await onRefreshBootstrap();
                }
              }}
              className="rounded-xl bg-amber-500 text-slate-950 px-3.5 py-2 font-bold cursor-pointer"
            >
              Simpan Artis
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newAlbumTitle}
              onChange={(e) => setNewAlbumTitle(e.target.value)}
              placeholder="Tambah Album Resmi..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <button
              onClick={async () => {
                if (!newAlbumTitle.trim()) return;
                const res = await authFetch('/api/music/admin/albums', {
                  method: 'POST',
                  body: JSON.stringify({ title: newAlbumTitle, artistName: 'Orkes Nusantara GENVAR' }),
                });
                if (res.ok) {
                  setNewAlbumTitle('');
                  setAdminMsg('Album baru berhasil ditambahkan.');
                  await onRefreshBootstrap();
                }
              }}
              className="rounded-xl bg-emerald-600 text-white px-3.5 py-2 font-bold cursor-pointer"
            >
              Simpan Album
            </button>
          </div>
        </div>
      </div>

      {/* Tracks License & Delete Control + Virtual Instruments Control */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
          <h3 className="text-sm font-bold">Moderasi Lagu & Lisensi Hak Cipta ({tracks.length})</h3>
          <div className="max-h-60 overflow-y-auto space-y-2">
            {tracks.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5">
                <div className="min-w-0">
                  <p className="font-bold truncate">{t.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {t.licenseOwner} · {t.licenseStatus}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={async () => {
                      await authFetch(`/api/music/admin/tracks/${t.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ isFeaturedToday: !t.isFeaturedToday }),
                      });
                      await onRefreshBootstrap();
                    }}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                      t.isFeaturedToday ? 'bg-amber-500 text-slate-950' : 'border border-slate-700'
                    }`}
                  >
                    {t.isFeaturedToday ? 'Pilihan Hari Ini' : 'Jadikan Pilihan'}
                  </button>
                  <button
                    onClick={async () => {
                      await authFetch(`/api/music/tracks/${t.id}`, { method: 'DELETE' });
                      await onRefreshBootstrap();
                    }}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
          <h3 className="text-sm font-bold">Kelola 16 Alat Musik Virtual</h3>
          <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto">
            {instruments.map((inst) => (
              <button
                key={inst.id}
                onClick={async () => {
                  await authFetch(`/api/music/admin/instruments/${inst.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ isEnabled: !inst.isEnabled }),
                  });
                  await onRefreshBootstrap();
                }}
                className={`rounded-xl border px-3 py-2 text-left cursor-pointer ${
                  inst.isEnabled
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-slate-700 opacity-50'
                }`}
              >
                <p className="font-bold truncate">{inst.name}</p>
                <p className="text-[10px]">{inst.isEnabled ? 'Aktif di Studio' : 'Nonaktif'}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Reports & Users (loaded on click) */}
      {loadedAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
            <h3 className="text-sm font-bold">Laporan Konten & Hak Cipta ({reports.length})</h3>
            {reports.length === 0 ? (
              <p className="text-slate-500">Tidak ada laporan terbuka.</p>
            ) : (
              reports.map((rep) => (
                <div key={rep.id} className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <div>
                    <p className="font-bold">{rep.reason} (#{rep.targetId})</p>
                    <p className="text-slate-500">Status: {rep.status}</p>
                  </div>
                  {rep.status === 'open' && (
                    <button
                      onClick={async () => {
                        await authFetch(`/api/music/admin/reports/${rep.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: 'resolved' }),
                        });
                        await loadAdminOverview();
                      }}
                      className="rounded-lg bg-emerald-600 text-white px-3 py-1 font-bold cursor-pointer"
                    >
                      Selesaikan
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-2">
            <h3 className="text-sm font-bold">Pengguna Ekosistem ({usersList.length})</h3>
            <div className="max-h-48 overflow-y-auto space-y-1.5">
              {usersList.map((u) => (
                <div key={u.id} className="flex justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1.5">
                  <span className="truncate font-semibold">{u.displayName} ({u.email})</span>
                  <span className="font-mono-tabular text-amber-500 shrink-0">{u.role}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
