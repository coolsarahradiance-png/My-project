/** Записи своего произношения. Отдельная база, чтобы не трогать прогресс. Никуда не отправляются. */
const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('ngimannit-voice', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('voice')
  r.onsuccess = () => ok(r.result)
  r.onerror = () => no(r.error)
})
let db: Promise<IDBDatabase> | null = null
async function run<T>(mode: IDBTransactionMode, ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await (db ??= open())).transaction('voice', mode)
  const r = ask(tx.objectStore('voice'))
  return new Promise((ok, no) => {
    tx.oncomplete = () => ok(r.result)
    tx.onerror = tx.onabort = () => no(tx.error)
  })
}
export const loadVoice = (key: string) => run<Blob | undefined>('readonly', s => s.get(key))
export const saveVoice = (key: string, b: Blob) => run('readwrite', s => s.put(b, key))
export const dropVoice = (key: string) => run('readwrite', s => s.delete(key))
