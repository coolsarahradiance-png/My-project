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

/** Все записи для файла с прогрессом: ключ → data:URL. */
export async function exportVoices(): Promise<Record<string, string>> {
  const [keys, blobs] = await Promise.all([run('readonly', s => s.getAllKeys()), run<Blob[]>('readonly', s => s.getAll())])
  const urls = await Promise.all(blobs.map(b => new Promise<string>((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(r.result as string)
    r.onerror = () => no(r.error)
    r.readAsDataURL(b)
  })))
  return Object.fromEntries(keys.map((k, i) => [String(k), urls[i]!]))
}
/** Добавляет записи из файла; для той же фразы берётся запись из файла. */
export async function importVoices(all: Record<string, string>): Promise<void> {
  for (const [key, url] of Object.entries(all)) {
    const [head, body] = [url.slice(5, url.indexOf(';base64,')), url.slice(url.indexOf(';base64,') + 8)]
    await saveVoice(key, new Blob([Uint8Array.from(atob(body), c => c.charCodeAt(0))], { type: head }))
  }
}
