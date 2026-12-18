export type QueueItemStatus = 'pending' | 'syncing' | 'failed' | 'conflict';

export interface OfflineQueueItem {
  id: string;
  idempotencyKey: string;
  userId: string;
  label: string;
  entity:
    | 'deposit'
    | 'pasar-uang'
    | 'operational'
    | 'target'
    | 'alokasi'
    | 'link-opportunity'
    | 'product'
    | 'mitra'
    | 'opportunity'
    | 'verify-deposit'
    | 'pay-operational'
    | 'reverse-deposit'
    | 'reverse-operational'
    | 'verify-mitra'
    | 'delete'
    | 'settings';
  method: 'POST' | 'PUT' | 'DELETE';
  url: string;
  body?: Record<string, unknown>;
  status: QueueItemStatus;
  errorMessage?: string;
  attempts: number;
  createdAt: string;
}

interface SnapshotRecord<T = unknown> {
  key: string;
  data: T;
  updatedAt: string;
}

const DB_NAME = 'mik_apps_offline_db';
const DB_VERSION = 1;
const STORE_SNAPSHOTS = 'snapshots';
const STORE_QUEUE = 'sync_queue';

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
        db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        const store = db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
        store.createIndex('by_user', 'userId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB.'));
  });
}

export async function saveCachedSnapshot<T>(key: string, data: T): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      const record: SnapshotRecord<T> = {
        key,
        data,
        updatedAt: new Date().toISOString(),
      };
      tx.objectStore(STORE_SNAPSHOTS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore cache write errors in restricted browsing modes
  }
}

export async function loadCachedSnapshot<T>(key: string): Promise<{ data: T; updatedAt: string } | null> {
  try {
    const db = await openOfflineDb();
    const record = await new Promise<SnapshotRecord<T> | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(STORE_SNAPSHOTS).get(key);
      req.onsuccess = () => resolve(req.result as SnapshotRecord<T> | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!record) return null;
    return { data: record.data, updatedAt: record.updatedAt };
  } catch {
    return null;
  }
}

export function createQueueIds(prefix = 'q'): { id: string; idempotencyKey: string } {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return {
    id: `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    idempotencyKey: `idem-${rand}`,
  };
}

export async function enqueueOfflineMutation(
  input: Omit<OfflineQueueItem, 'id' | 'idempotencyKey' | 'status' | 'attempts' | 'createdAt'> & {
    idempotencyKey?: string;
  },
): Promise<OfflineQueueItem> {
  const ids = createQueueIds(input.entity);
  const item: OfflineQueueItem = {
    ...input,
    id: ids.id,
    idempotencyKey: input.idempotencyKey || ids.idempotencyKey,
    body: input.body ? { ...input.body, idempotencyKey: input.idempotencyKey || ids.idempotencyKey } : undefined,
    status: 'pending',
    attempts: 0,
    createdAt: new Date().toISOString(),
  };

  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return item;
}

export async function listOfflineQueue(userId: string): Promise<OfflineQueueItem[]> {
  try {
    const db = await openOfflineDb();
    const items = await new Promise<OfflineQueueItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const index = tx.objectStore(STORE_QUEUE).index('by_user');
      const req = index.getAll(IDBKeyRange.only(userId));
      req.onsuccess = () => resolve((req.result as OfflineQueueItem[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  } catch {
    return [];
  }
}

export async function updateOfflineQueueItem(item: OfflineQueueItem): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function removeOfflineQueueItem(id: string): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
