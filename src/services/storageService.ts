import type { PianoScore, StorageRecordMeta } from "@/types/music";

const DB_NAME = "pianoai-studio-db";
const DB_VERSION = 1;
const STORE_NAME = "scores";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB không khả dụng trên môi trường này."));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Service Adapter for score persistence.
 * MVP: IndexedDB on client.
 * Scale (Phase 3): Replace internals with PostgreSQL + Cloudflare R2/S3.
 */
export const storageService = {
  async saveScore(score: PianoScore): Promise<void> {
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put({
          ...score,
          updatedAt: Date.now(),
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Non-fatal in restricted browser modes
    }
  },

  async loadScore(id: string): Promise<PianoScore | null> {
    try {
      const db = await openDb();
      return await new Promise<PianoScore | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve((req.result as PianoScore) ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  },

  async listScores(): Promise<StorageRecordMeta[]> {
    try {
      const db = await openDb();
      return await new Promise<StorageRecordMeta[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          const rows = (req.result as Array<PianoScore & { updatedAt?: number }>) ?? [];
          resolve(
            rows
              .map((r) => ({
                id: r.id,
                title: r.title,
                composer: r.composer,
                updatedAt: r.updatedAt ?? 0,
                noteCount: r.notes?.length ?? 0,
              }))
              .sort((a, b) => b.updatedAt - a.updatedAt)
          );
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  },

  async deleteScore(id: string): Promise<void> {
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Ignore
    }
  },
};
