// Хранилище «ключ → значение»: IndexedDB, при недоступности — localStorage, затем память.

const DB_NAME = 'anatomy-quest';
const STORE = 'kv';

function openIdb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('no indexedDB'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbAdapter(db) {
  const tx = (mode, fn) =>
    new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const st = t.objectStore(STORE);
      const r = fn(st);
      t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  return {
    kind: 'indexeddb',
    get: (k) => tx('readonly', (st) => st.get(k)),
    set: (k, v) => tx('readwrite', (st) => st.put(v, k)),
    del: (k) => tx('readwrite', (st) => st.delete(k)),
    keys: () => tx('readonly', (st) => st.getAllKeys()),
  };
}

function lsAdapter() {
  const P = 'aq:';
  localStorage.setItem(P + '__test', '1');
  localStorage.removeItem(P + '__test');
  return {
    kind: 'localstorage',
    get: async (k) => { const v = localStorage.getItem(P + k); return v == null ? undefined : JSON.parse(v); },
    set: async (k, v) => localStorage.setItem(P + k, JSON.stringify(v)),
    del: async (k) => localStorage.removeItem(P + k),
    keys: async () => Object.keys(localStorage).filter((k) => k.startsWith(P)).map((k) => k.slice(P.length)),
  };
}

function memAdapter() {
  const m = new Map();
  return {
    kind: 'memory',
    get: async (k) => m.get(k),
    set: async (k, v) => void m.set(k, v),
    del: async (k) => void m.delete(k),
    keys: async () => [...m.keys()],
  };
}

export async function openStorage() {
  try {
    const db = await openIdb();
    const a = idbAdapter(db);
    await a.set('__probe', 1);
    return a;
  } catch {
    try { return lsAdapter(); } catch { return memAdapter(); }
  }
}
