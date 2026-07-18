const SETTINGS_KEY = 'web4p.settings';
const HANDLE_DB = 'web4p';
const HANDLE_STORE = 'rootHandle';

// --- Settings (localStorage) ---
export function saveSettings(obj, ls) {
  (ls || localStorage).setItem(SETTINGS_KEY, JSON.stringify(obj));
}
export function loadSettings(ls) {
  const s = (ls || localStorage).getItem(SETTINGS_KEY);
  return s ? JSON.parse(s) : {};
}

// --- Root directory handle (IndexedDB) ---
// The injected idbApi only needs put(value) and get(); tests pass a fake,
// bypassing the real IndexedDB implementation below.
function openStore() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(HANDLE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HANDLE_STORE)) db.createObjectStore(HANDLE_STORE);
    };
    req.onsuccess = () => {
      const db = req.result;
      resolve({
        async put(v) {
          return new Promise((res, rej) => {
            const tx = db.transaction(HANDLE_STORE, 'readwrite');
            tx.objectStore(HANDLE_STORE).put(v, 'root');
            tx.oncomplete = () => res();
            tx.onerror = () => rej(tx.error);
          });
        },
        async get() {
          return new Promise((res, rej) => {
            const tx = db.transaction(HANDLE_STORE, 'readonly');
            const r = tx.objectStore(HANDLE_STORE).get('root');
            r.onsuccess = () => res(r.result);
            r.onerror = () => rej(r.error);
          });
        },
      });
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveRootHandle(handle, idbApi) {
  const store = idbApi || await openStore();
  await store.put(handle);
}

export async function loadRootHandle(idbApi) {
  const store = idbApi || await openStore();
  return (await store.get()) ?? null;
}
