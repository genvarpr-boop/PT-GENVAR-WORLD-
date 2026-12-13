export interface OfflineEntertainmentEntry {
  key: string; // e.g. 'movie:1' or 'episode:4'
  kind: 'movie' | 'episode';
  id: number;
  title: string;
  posterUrl: string;
  licenseOwner: string;
  checksumToken: string;
  sizeBytes: number;
  savedAt: string;
  blob: Blob;
}

const DB_NAME = 'genvar_entertainment_offline';
const STORE_NAME = 'media_downloads';

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineMedia(entry: OfflineEntertainmentEntry): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listOfflineMedia(): Promise<OfflineEntertainmentEntry[]> {
  if (typeof indexedDB === 'undefined') return [];
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as OfflineEntertainmentEntry[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function removeOfflineMedia(key: string): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
