// Hall of Shame pictures live in IndexedDB, not localStorage: each is ~30–60 KB, and many players
// would fill localStorage's ~5 MB. Only this device keeps them.
const DB_NAME = 'dontlook-shame';
const STORE = 'images';

let opening: Promise<IDBDatabase | null> | null = null;
/** Loaded pictures, so a wall opens without waiting twice. */
const cache = new Map<string, string>();

function db(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null); // private mode or no IndexedDB: pictures last for this visit only
    }
  });
  return opening;
}

function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T> | void) {
  return db().then(
    (database) =>
      new Promise<T | undefined>((resolve) => {
        if (!database) return resolve(undefined);
        const tx = database.transaction(STORE, mode);
        const request = act(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(request ? request.result : undefined);
        tx.onerror = () => resolve(undefined);
        tx.onabort = () => resolve(undefined);
      }),
  );
}

export function putShameImage(id: string, img: string): Promise<unknown> {
  cache.set(id, img);
  return run('readwrite', (store) => store.put(img, id));
}

export async function getShameImage(id: string): Promise<string | null> {
  const hit = cache.get(id);
  if (hit) return hit;
  const img = await run<unknown>('readonly', (store) => store.get(id));
  if (typeof img !== 'string') return null;
  cache.set(id, img);
  return img;
}

export function deleteShameImages(ids: readonly string[]): Promise<unknown> {
  for (const id of ids) cache.delete(id);
  if (!ids.length) return Promise.resolve();
  return run('readwrite', (store) => {
    for (const id of ids) store.delete(id);
  });
}
