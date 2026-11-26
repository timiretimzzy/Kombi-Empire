import {
  deserializeSnapshot,
  serializeSnapshot,
  type SaveSnapshotV11,
} from './serializer';

const DB_NAME = 'kombi-empire-db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const FALLBACK_PREFIX = 'kombi_empire_save_';

export const SAVE_SLOT_IDS = ['autosave', 'slot-1', 'slot-2', 'slot-3'] as const;
export type SaveSlotId = (typeof SAVE_SLOT_IDS)[number];

export interface SaveSlotSummary {
  slotId: SaveSlotId;
  label: string;
  exists: boolean;
  savedAtIso?: string;
  day?: number;
  cash?: number;
  fleetCount?: number;
  companyName?: string;
  schemaVersion?: number;
}

const SLOT_LABELS: Record<SaveSlotId, string> = {
  autosave: 'Autosave',
  'slot-1': 'Slot 1 · Primary',
  'slot-2': 'Slot 2 · Expansion',
  'slot-3': 'Slot 3 · Archive',
};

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
  snapshot: SaveSnapshotV11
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
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('kombi_empire_has_save', '1');
    }
    return 'indexeddb';
  } catch {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${FALLBACK_PREFIX}${snapshot.slotId}`, raw);
      localStorage.setItem('kombi_empire_has_save', '1');
      return 'localstorage';
    }
    throw new Error('No browser storage available for save persistence.');
  }
}

export async function loadGameFromLocalStore(
  slotId: string = 'autosave'
): Promise<SaveSnapshotV11 | null> {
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

export async function deleteSaveSlot(slotId: string): Promise<void> {
  try {
    const db = await openSaveDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IDB delete failed'));
    });
    db.close();
  } catch {
    // Ignore IDB failure
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(`${FALLBACK_PREFIX}${slotId}`);
  }
}

export async function listSaveSlots(): Promise<SaveSlotSummary[]> {
  const summaries: SaveSlotSummary[] = [];
  for (const slotId of SAVE_SLOT_IDS) {
    try {
      const snap = await loadGameFromLocalStore(slotId);
      if (snap) {
        summaries.push({
          slotId,
          label: SLOT_LABELS[slotId],
          exists: true,
          savedAtIso: snap.savedAtIso,
          day: snap.clock.day,
          cash: snap.company.finances.cash,
          fleetCount: snap.fleet.length,
          companyName: snap.company.name,
          schemaVersion: snap.schemaVersion,
        });
        continue;
      }
    } catch {
      // Treat corrupted slot as empty
    }
    summaries.push({
      slotId,
      label: SLOT_LABELS[slotId],
      exists: false,
    });
  }
  return summaries;
}
