import { SIGHTINGS_KEY } from '../types';
import type { SightingRecord } from '../types';

const DB_NAME = 'santaCamDB_v1';
const DB_VERSION = 1;
const STORE_NAME = 'sightings';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

function readLegacyLocalStorage(): SightingRecord[] {
  try {
    const raw = window.localStorage.getItem(SIGHTINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SightingRecord[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackLocalStorage(items: SightingRecord[]): void {
  try {
    window.localStorage.setItem(SIGHTINGS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors in fallback mode
  }
}

function sortNewestFirst(items: SightingRecord[]): SightingRecord[] {
  return [...items].sort((a, b) => (b.createdAt ?? b.id) - (a.createdAt ?? a.id));
}

export async function loadAllSightings(): Promise<SightingRecord[]> {
  try {
    const db = await openDatabase();
    const records = await new Promise<SightingRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as SightingRecord[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error('Failed to read sightings'));
    });

    if (records.length > 0) {
      db.close();
      return sortNewestFirst(records);
    }

    // One-time migration from legacy localStorage cache
    const legacy = readLegacyLocalStorage();
    if (legacy.length > 0) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const item of legacy) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to migrate sightings'));
      });
      try {
        window.localStorage.removeItem(SIGHTINGS_KEY);
      } catch {
        // Ignore cleanup failure
      }
      db.close();
      return sortNewestFirst(legacy);
    }

    db.close();
    return [];
  } catch {
    return sortNewestFirst(readLegacyLocalStorage());
  }
}

export async function saveSightingRecord(
  record: SightingRecord,
  allFallback?: SightingRecord[]
): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save sighting'));
    });
    db.close();
  } catch {
    if (allFallback) writeFallbackLocalStorage(allFallback);
  }
}

export async function deleteSightingRecord(
  id: number,
  allFallback?: SightingRecord[]
): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete sighting'));
    });
    db.close();
  } catch {
    if (allFallback) writeFallbackLocalStorage(allFallback);
  }
}

export async function clearAllSightingsRecords(): Promise<void> {
  try {
    window.localStorage.removeItem(SIGHTINGS_KEY);
  } catch {
    // Ignore
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear sightings'));
    });
    db.close();
  } catch {
    // Ignore if unavailable
  }
}
