// Возможности платформы Claude (когда приложение открыто как артефакт claude.ai):
//  - db: облачное сохранение прогресса пользователя между устройствами/сессиями;
//  - sample: распознавание изображений и дополнительные (помеченные) вопросы.
// В обычном браузере всё это отсутствует, и приложение работает только с локальным хранилищем.

function useCap(name, timeout = 8000) {
  const c = typeof window !== 'undefined' ? window.claude : null;
  if (!c || typeof c.use !== 'function') return Promise.resolve(null);
  return Promise.race([
    c.use(name).catch(() => null),
    new Promise((r) => setTimeout(() => r(null), timeout)),
  ]);
}

let samplePromise = null;
export function getSample() {
  if (!samplePromise) samplePromise = useCap('sample');
  return samplePromise;
}

// ---------- облачное хранилище ----------
const CHUNK = 300000; // символов JSON в одном документе

export async function openCloud() {
  const [db, user] = await Promise.all([useCap('db', 12000), useCap('user', 12000)]);
  if (!db || !user) return null;
  let id;
  try { id = await user.id(); } catch { return null; }
  if (!id) return null;
  const base = 'data/users/' + id;
  const docRef = (k) => db.doc(`${base}/${k.replace(/[^A-Za-z0-9_-]/g, '_')}`);

  async function writeKey(key, value) {
    const json = JSON.stringify(value);
    const parts = Math.max(1, Math.ceil(json.length / CHUNK));
    for (let i = 0; i < parts; i++) {
      await docRef(`${key}__${i}`).set({ key, i, parts, v: json.slice(i * CHUNK, (i + 1) * CHUNK), t: Date.now() });
    }
    // удаляем «хвосты» от более длинной прошлой версии
    for (let i = parts; i < parts + 50; i++) {
      const s = await docRef(`${key}__${i}`).get();
      if (!s.exists) break;
      await docRef(`${key}__${i}`).delete();
    }
  }

  async function readKey(key) {
    const first = await docRef(`${key}__0`).get();
    if (!first.exists) return undefined;
    const d0 = first.data();
    let json = d0.v;
    for (let i = 1; i < d0.parts; i++) {
      const s = await docRef(`${key}__${i}`).get();
      if (!s.exists) return undefined;
      json += s.data().v;
    }
    return JSON.parse(json);
  }

  async function delKey(key) {
    for (let i = 0; i < 200; i++) {
      const s = await docRef(`${key}__${i}`).get();
      if (!s.exists) break;
      await docRef(`${key}__${i}`).delete();
    }
  }

  return { kind: 'claude-db', readKey, writeKey, delKey };
}
