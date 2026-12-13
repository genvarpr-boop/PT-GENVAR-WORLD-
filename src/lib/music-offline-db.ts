import type { MusicTrackItem } from '../types/ecosystem.ts';

const DB_NAME = 'genvar_music_offline_v1';
const STORE_NAME = 'offline_tracks';

export interface OfflineTrackRecord {
  trackId: number;
  track: MusicTrackItem;
  audioBlob: Blob | null;
  byteSize: number;
  savedAt: string;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di peramban ini.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'trackId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka penyimpanan offline.'));
  });
}

export async function saveTrackOffline(track: MusicTrackItem): Promise<OfflineTrackRecord> {
  if (!track.allowOffline) {
    throw new Error('Lagu ini tidak mengizinkan unduhan offline oleh pemilik lisensi.');
  }
  let audioBlob: Blob | null = null;
  if (track.audioUrl && !track.audioUrl.startsWith('blob:')) {
    try {
      const resp = await fetch(track.audioUrl);
      if (resp.ok) {
        audioBlob = await resp.blob();
      }
    } catch {
      audioBlob = null;
    }
  }
  const metadataBytes = new Blob([JSON.stringify(track)]).size;
  const record: OfflineTrackRecord = {
    trackId: track.id,
    track,
    audioBlob,
    byteSize: (audioBlob?.size || 0) + metadataBytes,
    savedAt: new Date().toISOString(),
  };

  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan ke IndexedDB.'));
  });
}

export async function getOfflineTracks(): Promise<OfflineTrackRecord[]> {
  try {
    const db = await openOfflineDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as OfflineTrackRecord[]) || []);
      req.onerror = () => reject(req.error || new Error('Gagal membaca daftar offline.'));
    });
  } catch {
    return [];
  }
}

export async function removeOfflineTrack(trackId: number): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(trackId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal menghapus cache offline.'));
  });
}

export async function clearAllOfflineTracks(): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal membersihkan penyimpanan offline.'));
  });
}
