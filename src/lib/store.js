// Центральное состояние приложения с сохранением между сессиями.
import { openStorage } from './db.js';
import { openCloud } from './platform.js';
import { extractFacts } from './extract/index.js';
import { buildCourse, findConflicts } from './course.js';
import { buildIndex, exConfig } from './exercises.js';
import { sessionAcc } from './session.js';
import { defaultProfile, checkAchievements, touchStreak, today, dailyChallenge } from './game.js';
import { factStats } from './course.js';
import { hash } from './util.js';

const VERSION = 1;

export const state = {
  ready: false,
  storageKind: '',
  cloud: 'off', // off | connecting | on | error
  docs: {},
  facts: [],
  mem: {},
  profile: defaultProfile(),
  course: [],
  conflicts: [],
  idx: buildIndex([]),
  toasts: [],
  v: 0,
};

let storage = null;
let cloud = null;
const listeners = new Set();
const dirty = new Set();
const cloudDirty = new Set();
let saveTimer = null, cloudTimer = null;

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit() {
  state.v++;
  for (const fn of listeners) fn(state.v);
}

function recompute() {
  const active = state.facts.filter((f) => f.status === 'active');
  state.idx = buildIndex(active);
  state.course = buildCourse(state.docs, state.facts);
  state.conflicts = findConflicts(state.facts, state.docs);
}

function markDirty(...keys) {
  for (const k of keys) { dirty.add(k); cloudDirty.add(k); }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushLocal, 500);
  if (cloud) {
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(flushCloud, 4000);
  }
}

function valueFor(key, { forCloud = false } = {}) {
  if (key === 'meta') return { version: VERSION, savedAt: Date.now(), docIds: Object.keys(state.docs) };
  if (key === 'mem') return state.mem;
  if (key === 'profile') return state.profile;
  if (key.startsWith('doc:')) {
    const d = state.docs[key.slice(4)];
    if (!d) return null;
    if (forCloud) {
      // Изображения в облако не отправляем (ограничение объёма) — они остаются в браузере.
      return { ...d, images: {}, imagesLocalOnly: Object.keys(d.images || {}).length > 0 };
    }
    return d;
  }
  if (key.startsWith('facts:')) return state.facts.filter((f) => f.docId === key.slice(6));
  return null;
}

async function flushLocal() {
  if (!storage) return;
  const keys = [...dirty];
  dirty.clear();
  if (!keys.includes('meta')) keys.push('meta');
  for (const k of keys) {
    try {
      const v = valueFor(k);
      if (v == null) await storage.del(k);
      else await storage.set(k, v);
    } catch (e) {
      console.error('save failed', k, e);
      toast('Не удалось сохранить данные в браузере: ' + e.message, 'error');
    }
  }
}

async function flushCloud() {
  if (!cloud) return;
  const keys = [...cloudDirty];
  cloudDirty.clear();
  if (!keys.includes('meta')) keys.push('meta');
  try {
    for (const k of keys.filter((x) => x !== 'meta')) {
      const v = valueFor(k, { forCloud: true });
      if (v == null) await cloud.delKey(k);
      else await cloud.writeKey(k, v);
    }
    await cloud.writeKey('meta', valueFor('meta'));
    if (state.cloud !== 'on') { state.cloud = 'on'; emit(); }
  } catch (e) {
    console.warn('cloud save failed', e);
    keys.forEach((k) => cloudDirty.add(k));
    state.cloud = 'error';
    emit();
  }
}

export function saveNow() {
  clearTimeout(saveTimer);
  return flushLocal();
}

async function loadFrom(src, read) {
  const meta = await read('meta');
  if (!meta) return false;
  const docs = {}, facts = [];
  for (const id of meta.docIds || []) {
    const d = await read('doc:' + id);
    if (!d) continue;
    docs[id] = d;
    const fs = (await read('facts:' + id)) || [];
    facts.push(...fs);
  }
  state.docs = docs;
  state.facts = facts;
  state.mem = (await read('mem')) || {};
  state.profile = { ...defaultProfile(), ...((await read('profile')) || {}) };
  state.profile.settings = { ...defaultProfile().settings, ...(state.profile.settings || {}) };
  exConfig.bricksOver = state.profile.settings.bricksOver;
  state.profile.counters = { ...defaultProfile().counters, ...(state.profile.counters || {}) };
  return meta;
}

export async function init() {
  storage = await openStorage();
  // Немедленно сохранить при сворачивании/закрытии (важно для мобильного приложения).
  const flushNow = () => { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; flushLocal(); } };
  window.addEventListener('pagehide', flushNow);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });
  state.storageKind = storage.kind;
  let localMeta = false;
  try {
    localMeta = await loadFrom('local', (k) => storage.get(k));
  } catch (e) {
    console.error(e);
    toast('Ошибка чтения сохранённых данных: ' + e.message, 'error');
  }
  recompute();
  state.ready = true;
  emit();

  // Облачная синхронизация (только внутри артефакта Claude).
  state.cloud = 'connecting';
  emit();
  cloud = await openCloud();
  if (!cloud) { state.cloud = 'off'; emit(); return; }
  try {
    const cloudMeta = await cloud.readKey('meta');
    if (cloudMeta && (!localMeta || cloudMeta.savedAt > localMeta.savedAt + 1000)) {
      const localImages = Object.fromEntries(Object.entries(state.docs).map(([id, d]) => [id, d.images]));
      await loadFrom('cloud', (k) => cloud.readKey(k));
      for (const [id, d] of Object.entries(state.docs)) if (localImages[id]) d.images = localImages[id];
      recompute();
      for (const k of ['mem', 'profile', ...Object.keys(state.docs).flatMap((id) => ['doc:' + id, 'facts:' + id])]) dirty.add(k);
      await flushLocal();
      toast('Прогресс загружен из облачного сохранения.', 'info');
    } else if (!cloudMeta || (localMeta && localMeta.savedAt > cloudMeta.savedAt)) {
      for (const k of ['mem', 'profile', ...Object.keys(state.docs).flatMap((id) => ['doc:' + id, 'facts:' + id])]) cloudDirty.add(k);
      await flushCloud();
    }
    state.cloud = 'on';
  } catch (e) {
    console.warn('cloud init failed', e);
    state.cloud = 'error';
  }
  emit();
}

// ---------- уведомления ----------
export function toast(text, kind = 'info', extra = {}) {
  const t = { id: Math.random().toString(36).slice(2), text, kind, ...extra };
  state.toasts = [...state.toasts, t];
  emit();
  setTimeout(() => { state.toasts = state.toasts.filter((x) => x.id !== t.id); emit(); }, extra.ms || 4200);
}

// ---------- документы ----------
export function addDocument(doc) {
  const facts = extractFacts(doc);
  state.docs[doc.id] = doc;
  state.facts.push(...facts);
  recompute();
  markDirty('doc:' + doc.id, 'facts:' + doc.id, 'meta');
  achievements();
  emit();
  return { facts, flagged: facts.filter((f) => f.flags.length).length, review: facts.filter((f) => f.status === 'review').length };
}

export function removeDocument(id) {
  const ids = new Set(state.facts.filter((f) => f.docId === id).map((f) => f.id));
  delete state.docs[id];
  state.facts = state.facts.filter((f) => f.docId !== id);
  for (const fid of ids) delete state.mem[fid];
  recompute();
  markDirty('doc:' + id, 'facts:' + id, 'mem', 'meta');
  emit();
}

// Повторная обработка (например, после обновления парсера): прогресс по совпадающим фактам сохраняется.
export function reextract(id) {
  const doc = state.docs[id];
  if (!doc) return;
  const old = state.facts.filter((f) => f.docId === id);
  const keep = old.filter((f) => f.origin !== 'source');
  const fresh = extractFacts(doc);
  const oldById = new Map(old.map((f) => [f.id, f]));
  for (const f of fresh) {
    const o = oldById.get(f.id);
    if (o) { f.status = o.status; f.flags = o.flags; f.data = o.data; f.edited = o.edited; }
  }
  state.facts = state.facts.filter((f) => f.docId !== id).concat(fresh, keep);
  recompute();
  markDirty('facts:' + id);
  emit();
}

// ---------- факты ----------
function factById(id) {
  return state.facts.find((f) => f.id === id);
}

export function updateFact(id, patch) {
  const f = factById(id);
  if (!f) return;
  Object.assign(f, patch);
  if (patch.data) f.edited = Date.now();
  recompute();
  markDirty('facts:' + f.docId);
  emit();
}

export function confirmFact(id) {
  const f = factById(id);
  if (!f) return;
  f.flags = [];
  f.status = 'active';
  f.confirmed = Date.now();
  recompute();
  markDirty('facts:' + f.docId);
  emit();
}

export function setFactStatus(id, status) {
  const f = factById(id);
  if (!f) return;
  f.status = status;
  recompute();
  markDirty('facts:' + f.docId);
  emit();
}

export function addUserFact(base, kind, data, origin = 'user', quote = '') {
  const id = 'u' + hash(JSON.stringify([base.docId, kind, data, Date.now()]));
  const f = {
    id, kind, data, quote, origin, docId: base.docId, blockId: base.blockId, page: base.page ?? null,
    path: base.path || [], chapter: base.chapter, topic: base.topic, flags: origin === 'ai' ? ['ai'] : [], status: 'active', createdAt: Date.now(),
  };
  state.facts.push(f);
  recompute();
  markDirty('facts:' + f.docId);
  emit();
  return f;
}

export function deleteFact(id) {
  const f = factById(id);
  if (!f) return;
  state.facts = state.facts.filter((x) => x.id !== id);
  delete state.mem[id];
  recompute();
  markDirty('facts:' + f.docId, 'mem');
  emit();
}

// ---------- прогресс ----------
export function commitProgress() {
  markDirty('mem', 'profile');
  emit();
}

export function stats() {
  const s = factStats(state.facts, state.mem);
  return { ...s, docs: Object.keys(state.docs).length };
}

export function achievements() {
  const fresh = checkAchievements(state.profile, stats());
  for (const a of fresh) toast(`Достижение: ${a.title}`, 'achievement', { ms: 5000, desc: a.desc });
  if (fresh.length) markDirty('profile');
  return fresh;
}

// Завершение сессии: серия, цель дня, испытание, бонусы урока.
export function finishSession(session) {
  const p = state.profile;
  const day = today(p);
  const bonus = [];
  day.sessions++;
  day.ms += Date.now() - session.startedAt;
  p.counters.sessions++;
  const streakUp = session.answers > 0 && touchStreak(p);
  if (session.mode === 'learn' && session.lessonId) {
    const perfect = session.mistakes === 0 && session.answers > 0;
    const prev = p.lessons[session.lessonId];
    p.lessons[session.lessonId] = { ts: Date.now(), acc: sessionAcc(session), times: (prev?.times || 0) + 1 };
    bonus.push({ label: 'урок завершён', xp: 10 });
    if (perfect) { bonus.push({ label: 'без ошибок', xp: 5 }); p.counters.perfectLessons++; day.ch.perfect = (day.ch.perfect || 0) + 1; }
  }
  if (session.mode === 'chapter-exam' && session.chapterId) {
    const acc = sessionAcc(session);
    const prev = p.exams[session.chapterId];
    p.exams[session.chapterId] = { best: Math.max(prev?.best || 0, acc), last: acc, ts: Date.now(), tries: (prev?.tries || 0) + 1 };
    if (acc >= 0.8 && !(prev?.best >= 0.8)) bonus.push({ label: 'экзамен главы сдан', xp: 50 });
  }
  if (session.mode === 'exam' && session.answers >= 10) {
    const acc = sessionAcc(session);
    if (acc >= 0.9) bonus.push({ label: 'экзамен ≥ 90%', xp: 20 });
  }
  const goalWas = day.goalHit;
  const bonusXp = bonus.reduce((s, b) => s + b.xp, 0);
  p.xp += bonusXp;
  day.xp += bonusXp;
  session.xp += bonusXp;
  if (!goalWas && day.xp >= p.settings.dailyGoal) { day.goalHit = true; bonus.push({ label: 'дневная цель выполнена', xp: 0 }); }
  const ch = dailyChallenge();
  if (!day.chDone && (day.ch[ch.counter] || 0) >= ch.target) {
    day.chDone = true;
    p.counters.challenges++;
    p.xp += 30; day.xp += 30; session.xp += 30;
    bonus.push({ label: 'испытание дня', xp: 30 });
  }
  const st = stats();
  day.snap = { mastered: st.mastered, studied: st.studied };
  const fresh = achievements();
  markDirty('mem', 'profile');
  emit();
  return { bonus, streakUp, achievements: fresh, goalHit: !goalWas && day.goalHit };
}

// ---------- резервная копия ----------
export function exportBackup() {
  return JSON.stringify({ app: 'anatomy-quest', version: VERSION, exportedAt: Date.now(), docs: state.docs, facts: state.facts, mem: state.mem, profile: state.profile });
}

export async function importBackup(json) {
  const data = JSON.parse(json);
  if (data.app !== 'anatomy-quest') throw new Error('Это не резервная копия Anatomy Quest');
  state.docs = data.docs || {};
  state.facts = data.facts || [];
  state.mem = data.mem || {};
  state.profile = { ...defaultProfile(), ...(data.profile || {}) };
  recompute();
  for (const id of Object.keys(state.docs)) markDirty('doc:' + id, 'facts:' + id);
  markDirty('mem', 'profile', 'meta');
  emit();
}

export async function resetProgress() {
  state.mem = {};
  state.profile = { ...defaultProfile(), settings: state.profile.settings };
  markDirty('mem', 'profile');
  emit();
}

export function updateSettings(patch) {
  state.profile.settings = { ...state.profile.settings, ...patch };
  exConfig.bricksOver = state.profile.settings.bricksOver;
  markDirty('profile');
  emit();
}

export function claimChest(chId) {
  const p = state.profile;
  p.chests = p.chests || {};
  if (p.chests[chId]) return;
  p.chests[chId] = Date.now();
  p.xp += 40;
  today(p).xp += 40;
  toast('Награда главы: +40 XP', 'achievement');
  markDirty('profile');
  emit();
}
