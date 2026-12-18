import { IModKit } from '../../interfaces';

const DB_NAME = 'lotr-modkit';
const STORE_NAME = 'mod';
const MOD_KEY = 'current';

let dbPromise: Promise<IDBDatabase> | undefined;
let preloadedMod: IModKit | undefined;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  return dbPromise;
}

async function runRequest<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const req = run(tx.objectStore(STORE_NAME));
    // a put can succeed and still fail at commit (quota), which only the transaction reports
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error ?? req.error);
  });
}

// runs before bootstrap so ModService can read the stored mod synchronously
export async function preloadStoredMod(): Promise<void> {
  try {
    preloadedMod = await runRequest('readonly', (s) => s.get(MOD_KEY));
  } catch (e) {
    console.error(e);
  }
}

export function getPreloadedMod(): IModKit | undefined {
  return preloadedMod;
}

export function storeMod(mod: IModKit): Promise<IDBValidKey> {
  return runRequest('readwrite', (s) => s.put(mod, MOD_KEY));
}
