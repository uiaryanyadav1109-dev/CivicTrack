import type { IssuePriority } from '../types/civic';
import type { PhotoEvidenceOrigin } from './mediaCapture';

export type OfflineDraftStatus = 'draft' | 'pending_upload' | 'failed' | 'submitted';

export interface OfflineDraftPhotoMeta {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  caption: string;
  origin: PhotoEvidenceOrigin;
  capturedAt: string;
  exifLatitude?: number;
  exifLongitude?: number;
  uploadedUrl?: string;
}

export interface OfflineComplaintDraft {
  draftId: string;
  uid: string;
  status: OfflineDraftStatus;
  categoryId: string;
  subcategory: string;
  title: string;
  priority: IssuePriority;
  description: string;
  whenStarted?: string;
  isOngoing?: boolean;
  stateUt: string;
  district: string;
  cityTown: string;
  municipalityType:
    | 'Municipal Corporation'
    | 'Municipal Council'
    | 'Nagar Panchayat'
    | 'Urban Local Body';
  areaWard: string;
  pinCode: string;
  landmark: string;
  houseNumber: string;
  locationAddress: string;
  latitude: number | null;
  longitude: number | null;
  locationSource: PhotoEvidenceOrigin;
  photos: OfflineDraftPhotoMeta[];
  step: 1 | 2 | 3 | 4 | 5;
  lastError?: string;
  submittedIssueId?: string;
  submittedComplaintNumber?: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_PREFIX = 'civictrack_offline_drafts_v1:';
const IDB_NAME = 'civictrack-offline-media-v1';
const IDB_STORE = 'draft_photos';

export function getDraftStorageKey(uid: string): string {
  return `${STORAGE_PREFIX}${uid || 'anonymous'}`;
}

export function parseDraftListJson(raw: string | null): OfflineComplaintDraft[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is OfflineComplaintDraft =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.draftId === 'string' &&
        typeof item.uid === 'string' &&
        ['draft', 'pending_upload', 'failed', 'submitted'].includes(item.status)
    );
  } catch {
    return [];
  }
}

export function upsertDraftInList(
  list: OfflineComplaintDraft[],
  draft: OfflineComplaintDraft
): OfflineComplaintDraft[] {
  const idx = list.findIndex((d) => d.draftId === draft.draftId);
  const next = idx >= 0 ? [...list.slice(0, idx), draft, ...list.slice(idx + 1)] : [draft, ...list];
  return next
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, 15);
}

export function markDraftStatus(
  list: OfflineComplaintDraft[],
  draftId: string,
  status: OfflineDraftStatus,
  extra: Partial<Pick<OfflineComplaintDraft, 'lastError' | 'submittedIssueId' | 'submittedComplaintNumber'>> = {}
): OfflineComplaintDraft[] {
  return list.map((item) =>
    item.draftId === draftId
      ? {
          ...item,
          status,
          ...extra,
          updatedAt: new Date().toISOString(),
        }
      : item
  );
}

export function removeDraftFromList(
  list: OfflineComplaintDraft[],
  draftId: string
): OfflineComplaintDraft[] {
  return list.filter((item) => item.draftId !== draftId);
}

export function createEmptyDraftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `draft-${crypto.randomUUID()}`;
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// --- IndexedDB Blob Store for Offline Compressed Photo Files ---

function openPhotoDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'photoKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveOfflinePhotoBlob(params: {
  uid: string;
  draftId: string;
  photoId: string;
  file: File;
}): Promise<boolean> {
  const db = await openPhotoDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put({
        photoKey: `${params.uid}:${params.draftId}:${params.photoId}`,
        fileName: params.file.name,
        mimeType: params.file.type,
        blob: params.file,
        savedAt: Date.now(),
      });
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadOfflinePhotoBlob(params: {
  uid: string;
  draftId: string;
  photoId: string;
}): Promise<File | null> {
  const db = await openPhotoDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(`${params.uid}:${params.draftId}:${params.photoId}`);
      req.onsuccess = () => {
        const record = req.result as
          | { fileName: string; mimeType: string; blob: Blob }
          | undefined;
        db.close();
        if (!record || !record.blob) {
          resolve(null);
          return;
        }
        resolve(
          record.blob instanceof File
            ? record.blob
            : new File([record.blob], record.fileName || `${params.photoId}.jpg`, {
                type: record.mimeType || 'image/jpeg',
              })
        );
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteOfflinePhotoBlobsForDraft(uid: string, draftId: string, photoIds: string[]): Promise<void> {
  const db = await openPhotoDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      for (const pid of photoIds) {
        store.delete(`${uid}:${draftId}:${pid}`);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

// --- UID-scoped LocalStorage Draft API ---

export function listUserOfflineDrafts(uid: string): OfflineComplaintDraft[] {
  if (typeof localStorage === 'undefined' || !uid) return [];
  return parseDraftListJson(localStorage.getItem(getDraftStorageKey(uid)));
}

export function saveUserOfflineDraft(draft: OfflineComplaintDraft): OfflineComplaintDraft[] {
  if (typeof localStorage === 'undefined' || !draft.uid) return [];
  const existing = listUserOfflineDrafts(draft.uid);
  const next = upsertDraftInList(existing, draft);
  try {
    localStorage.setItem(getDraftStorageKey(draft.uid), JSON.stringify(next));
  } catch {
    // Storage quota exceeded: drop submitted drafts and retry
    const trimmed = next.filter((d) => d.status !== 'submitted').slice(0, 6);
    try {
      localStorage.setItem(getDraftStorageKey(draft.uid), JSON.stringify(trimmed));
    } catch {
      // Ignore unrecoverable quota error gracefully
    }
    return trimmed;
  }
  return next;
}

export async function deleteUserOfflineDraft(uid: string, draftId: string): Promise<OfflineComplaintDraft[]> {
  const existing = listUserOfflineDrafts(uid);
  const target = existing.find((d) => d.draftId === draftId);
  const next = removeDraftFromList(existing, draftId);
  if (typeof localStorage !== 'undefined' && uid) {
    localStorage.setItem(getDraftStorageKey(uid), JSON.stringify(next));
  }
  if (target && target.photos.length > 0) {
    await deleteOfflinePhotoBlobsForDraft(
      uid,
      draftId,
      target.photos.map((p) => p.id)
    );
  }
  return next;
}
