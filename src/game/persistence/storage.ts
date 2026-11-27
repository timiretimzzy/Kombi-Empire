import {
  deserializeSnapshot,
  serializeSnapshot,
  type SaveSnapshotV11,
} from './serializer';

const DB_NAME = 'kombi-empire-db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const FALLBACK_PREFIX = 'kombi_empire_save_';
const BACKUP_PREFIX = 'backup_';
const ACTIVE_SLOT_KEY = 'kombi_empire_active_slot';

export const SAVE_SLOT_IDS = ['autosave', 'slot-1', 'slot-2', 'slot-3'] as const;
export type SaveSlotId = (typeof SAVE_SLOT_IDS)[number];

export interface SaveSlotSummary {
  slotId: SaveSlotId;
  label: string;
  exists: boolean;
  hasBackup?: boolean;
  savedAtIso?: string;
  day?: number;
  cash?: number;
  fleetCount?: number;
  companyName?: string;
  tierTitle?: string;
  campaignMode?: 'fresh_beta' | 'classic_sandbox';
  schemaVersion?: number;
}

const SLOT_LABELS: Record<SaveSlotId, string> = {
  autosave: 'Autosave',
  'slot-1': 'Campaign Slot 1',
  'slot-2': 'Campaign Slot 2',
  'slot-3': 'Campaign Slot 3',
};

export function getActiveSaveSlotId(): SaveSlotId {
  try {
    if (typeof localStorage !== 'undefined') {
      const val = localStorage.getItem(ACTIVE_SLOT_KEY) as SaveSlotId | null;
      if (val && (SAVE_SLOT_IDS as readonly string[]).includes(val)) {
        return val;
      }
    }
  } catch {
    // ignore
  }
  return 'slot-1';
}

export function setActiveSaveSlotId(slotId: SaveSlotId): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACTIVE_SLOT_KEY, slotId);
    }
  } catch {
    // ignore
  }
}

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

async function readRawFromStore(key: string): Promise<string | null> {
  try {
    const db = await openSaveDb();
    const raw = await new Promise<string | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as string | undefined);
      req.onerror = () => reject(req.error ?? new Error('IDB read failed'));
    });
    db.close();
    if (typeof raw === 'string') return raw;
  } catch {
    // Fall through to localStorage fallback
  }
  if (typeof localStorage !== 'undefined') {
    const fallbackRaw = localStorage.getItem(`${FALLBACK_PREFIX}${key}`);
    if (fallbackRaw) return fallbackRaw;
  }
  return null;
}

async function writeRawToStore(key: string, raw: string): Promise<'indexeddb' | 'localstorage'> {
  try {
    const db = await openSaveDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(raw, key);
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
      try {
        localStorage.setItem(`${FALLBACK_PREFIX}${key}`, raw);
        localStorage.setItem('kombi_empire_has_save', '1');
        return 'localstorage';
      } catch (err) {
        // QuotaExceededError recovery: prune rolling backup keys once & retry primary save cleanly
        const isQuota =
          err instanceof Error &&
          (err.name === 'QuotaExceededError' ||
            err.message.toLowerCase().includes('quota') ||
            err.message.toLowerCase().includes('storage'));
        if (isQuota && !key.startsWith(BACKUP_PREFIX)) {
          try {
            const keysToDrop: string[] = [];
            for (let i = 0; i < localStorage.length; i += 1) {
              const k = localStorage.key(i);
              if (k && k.startsWith(`${FALLBACK_PREFIX}${BACKUP_PREFIX}`)) {
                keysToDrop.push(k);
              }
            }
            for (const k of keysToDrop) localStorage.removeItem(k);
            localStorage.setItem(`${FALLBACK_PREFIX}${key}`, raw);
            localStorage.setItem('kombi_empire_has_save', '1');
            return 'localstorage';
          } catch {
            throw new Error(
              'Browser storage quota full — clear an older save slot or free browser storage to save.'
            );
          }
        }
        throw new Error(
          isQuota
            ? 'Browser storage quota full — clear an older save slot or free browser storage to save.'
            : 'Unable to persist save data in browser storage.'
        );
      }
    }
    throw new Error('No browser storage available for save persistence.');
  }
}

/**
 * Writes a snapshot with rolling pre-overwrite safety backup (`backup_<slotId>`)
 * so interrupted writes or accidental overwrites can always be recovered cleanly!
 */
export async function saveGameToLocalStore(
  snapshot: SaveSnapshotV11
): Promise<'indexeddb' | 'localstorage'> {
  const raw = serializeSnapshot(snapshot);
  // Preserve prior valid state as rolling backup before overwriting
  try {
    const prevRaw = await readRawFromStore(snapshot.slotId);
    if (prevRaw && prevRaw !== raw) {
      await writeRawToStore(`${BACKUP_PREFIX}${snapshot.slotId}`, prevRaw);
    }
  } catch {
    // Backup failure must never block primary save
  }
  return writeRawToStore(snapshot.slotId, raw);
}

/**
 * Loads a local save slot, automatically falling back to its rolling backup if the primary
 * record was interrupted or corrupted mid-write!
 */
export async function loadGameFromLocalStore(
  slotId: string = 'autosave'
): Promise<SaveSnapshotV11 | null> {
  const raw = await readRawFromStore(slotId);
  if (raw) {
    try {
      return deserializeSnapshot(raw);
    } catch {
      // Attempt automatic rolling-backup recovery
    }
  }
  const backupRaw = await readRawFromStore(`${BACKUP_PREFIX}${slotId}`);
  if (backupRaw) {
    try {
      return deserializeSnapshot(backupRaw);
    } catch {
      return null;
    }
  }
  return null;
}

export async function restoreBackupForSlot(slotId: SaveSlotId): Promise<SaveSnapshotV11 | null> {
  const backupRaw = await readRawFromStore(`${BACKUP_PREFIX}${slotId}`);
  if (!backupRaw) return null;
  const snap = deserializeSnapshot(backupRaw);
  await writeRawToStore(slotId, serializeSnapshot({ ...snap, slotId }));
  return snap;
}

export async function deleteSaveSlot(slotId: string): Promise<void> {
  try {
    const db = await openSaveDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(slotId);
      tx.objectStore(STORE_NAME).delete(`${BACKUP_PREFIX}${slotId}`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IDB delete failed'));
    });
    db.close();
  } catch {
    // Ignore IDB failure
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(`${FALLBACK_PREFIX}${slotId}`);
    localStorage.removeItem(`${FALLBACK_PREFIX}${BACKUP_PREFIX}${slotId}`);
  }
}

export async function hasAnyLocalSave(): Promise<boolean> {
  const slots = await listSaveSlots();
  return slots.some((s) => s.exists);
}

export async function listSaveSlots(): Promise<SaveSlotSummary[]> {
  const summaries: SaveSlotSummary[] = [];
  for (const slotId of SAVE_SLOT_IDS) {
    try {
      const snap = await loadGameFromLocalStore(slotId);
      const hasBackup = Boolean(await readRawFromStore(`${BACKUP_PREFIX}${slotId}`));
      if (snap) {
        summaries.push({
          slotId,
          label: SLOT_LABELS[slotId],
          exists: true,
          hasBackup,
          savedAtIso: snap.savedAtIso,
          day: snap.clock.day,
          cash: snap.company.finances.cash,
          fleetCount: snap.fleet.length,
          companyName: snap.company.name,
          tierTitle: snap.company.tierTitle,
          campaignMode: snap.company.campaignMode ?? 'classic_sandbox',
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
      hasBackup: false,
    });
  }
  return summaries;
}
