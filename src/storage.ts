import type { State } from './engine/lesson'

/** Прогресс хранится в IndexedDB этого телефона, одной записью. */
const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('ngimannit', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('state')
  r.onsuccess = () => ok(r.result)
  r.onerror = () => no(r.error)
  r.onblocked = () => no(new Error('База занята'))
})
let db: Promise<IDBDatabase> | null = null

export async function load(): Promise<State | null> {
  const store = (await (db ??= open())).transaction('state').objectStore('state')
  return new Promise((ok, no) => {
    const r = store.get('progress')
    r.onsuccess = () => ok((r.result as State | undefined) ?? null)
    r.onerror = () => no(r.error)
  })
}
export async function save(s: State): Promise<void> {
  const tx = (await (db ??= open())).transaction('state', 'readwrite')
  tx.objectStore('state').put(s, 'progress')
  return new Promise((ok, no) => {
    tx.oncomplete = () => ok()
    tx.onerror = tx.onabort = () => no(tx.error)
  })
}
