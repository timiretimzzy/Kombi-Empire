import {
  deserializeSnapshot,
  serializeSnapshot,
  type SaveSnapshotV4,
} from './serializer';

const DB_NAME = 'kombi-empire-db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const FALLBACK_PREFIX = 'kombi_empire_save_';

function openSaveDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IDB open failed'));
  });
}

export async function saveGameToLocalStore(
  snapshot: SaveSnapshotV4
): Promise<'indexeddb' | 'localstorage'> {
  const raw = serializeSnapshot(snapshot);
  try {
    const db = await openSaveDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(raw, snapshot.slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IDB write failed'));
    });
    db.close();
    return 'indexeddb';
  } catch {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${FALLBACK_PREFIX}${snapshot.slotId}`, raw);
      return 'localstorage';
    }
    throw new Error('No browser storage available for save persistence.');
  }
}

export async function loadGameFromLocalStore(
  slotId: string = 'autosave'
): Promise<SaveSnapshotV4 | null> {
  try {
    const db = await openSaveDb();
    const raw = await new Promise<string | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(slotId);
      req.onsuccess = () => resolve(req.result as string | undefined);
      req.onerror = () => reject(req.error ?? new Error('IDB read failed'));
    });
    db.close();
    if (typeof raw === 'string') {
      return deserializeSnapshot(raw);
    }
  } catch {
    // Fall through to localStorage fallback
  }

  if (typeof localStorage !== 'undefined') {
    const fallbackRaw = localStorage.getItem(`${FALLBACK_PREFIX}${slotId}`);
    if (fallbackRaw) {
      return deserializeSnapshot(fallbackRaw);
    }
  }

  return null;
}
