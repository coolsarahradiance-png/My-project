// Прогресс: сразу в браузер, а на claude.ai ещё и в личное хранилище, общее для устройств.
import { mergeState } from './engine.js';

const KEY = 'glossa:v1';
const blank = () => ({ v: 1, course: null, goal: 30, openAll: false, days: {}, courses: {}, updated: 0, resetAt: 0 });
let state = blank(), doc = null, busy = false, dirty = false;

export function load() {
  try { state = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* хранилище недоступно */ }
  return state;
}
export const get = () => state;
export function courseState(id) {
  return state.courses[id] ||= { done: {}, words: {} };
}
const local = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* нет места или доступа */ } };

export function save() {
  state.updated = Date.now();
  local();
  push();
}
async function push() {
  if (!doc) return;
  if (busy) { dirty = true; return; }
  busy = true;
  try { await doc.set(JSON.parse(JSON.stringify(state))); } catch (e) { console.warn('Прогресс не синхронизирован', e); }
  busy = false;
  if (dirty) { dirty = false; push(); }
}
export function reset() {
  state = { ...blank(), course: state.course, goal: state.goal, openAll: state.openAll, resetAt: Date.now() };
  save();
}
export async function connect(onChange) {
  try {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    const id = db && user && await user.id();
    if (!id) return;
    const ref = db.doc(`data/users/${id}/progress`);
    const snap = await ref.get();
    if (snap.metadata?.fromCache) return; // устаревшей копией чужое устройство не перезаписываем
    if (snap.exists) state = { ...blank(), ...mergeState(state, JSON.parse(JSON.stringify(snap.data()))) };
    doc = ref;
    local();
    push();
    onChange();
  } catch (e) { console.warn('Синхронизация недоступна', e); }
}
