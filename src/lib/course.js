// Курс: главы и уроки из фактов, поиск противоречий между материалами, статистика.
import { hash, norm, words, DAY, dayKey, startOfDay } from './util.js';
import { stage, isDue, isWeak, masteryScore } from './srs.js';
import { expandLatin } from './extract/latin.js';

const LESSON_MAX = 9;

function blockNum(f) {
  return parseInt(String(f.blockId).slice(1), 10) || 0;
}

// Ключ «учебной единицы»: факты одной строки таблицы держим в одном уроке.
function unitKey(f) {
  if (f.kind === 'attr') return f.data.table + ':' + f.data.entity;
  if (f.kind === 'term' && f.data.ctx) return 'termrow:' + f.blockId + ':' + f.data.ru;
  return f.id;
}

export function buildCourse(docs, facts) {
  const chapters = [];
  const docList = Object.values(docs).sort((a, b) => a.addedAt - b.addedAt);
  for (const doc of docList) {
    const dfacts = facts.filter((f) => f.docId === doc.id && f.status === 'active');
    // Сопоставляем термины со строками таблиц (чтобы шли вместе с атрибутами).
    const termRow = new Map();
    for (const f of dfacts) if (f.kind === 'attr' && f.data.entityLa) termRow.set(f.blockId + ':' + f.data.entityRu, f.data.table + ':' + f.data.entity);
    const chMap = new Map();
    for (const f of dfacts) {
      if (!chMap.has(f.chapter)) chMap.set(f.chapter, new Map());
      const tp = chMap.get(f.chapter);
      if (!tp.has(f.topic)) tp.set(f.topic, []);
      tp.get(f.topic).push(f);
    }
    for (const [chTitle, topics] of chMap) {
      const chId = 'c' + hash(doc.id + '|' + chTitle);
      const lessons = [];
      for (const [topic, tfacts] of topics) {
        tfacts.sort((a, b) => blockNum(a) - blockNum(b));
        const units = new Map();
        for (const f of tfacts) {
          let k = unitKey(f);
          if (f.kind === 'term' && termRow.has(f.blockId + ':' + f.data.ru)) k = termRow.get(f.blockId + ':' + f.data.ru);
          if (!units.has(k)) units.set(k, []);
          units.get(k).push(f);
        }
        const chunks = [];
        let cur = [];
        for (const u of units.values()) {
          if (cur.length && cur.length + u.length > LESSON_MAX) { chunks.push(cur); cur = []; }
          cur.push(...u);
        }
        if (cur.length) {
          // Слишком маленький хвост присоединяем к предыдущему уроку.
          if (cur.length < 3 && chunks.length && chunks[chunks.length - 1].length + cur.length <= LESSON_MAX + 3) chunks[chunks.length - 1].push(...cur);
          else chunks.push(cur);
        }
        chunks.forEach((ch, i) => {
          lessons.push({
            id: 'l' + hash(chId + '|' + topic + '|' + i),
            chapterId: chId,
            title: topic,
            part: chunks.length > 1 ? i + 1 : 0,
            parts: chunks.length,
            factIds: ch.map((f) => f.id),
          });
        });
      }
      chapters.push({ id: chId, docId: doc.id, docName: doc.name, title: chTitle, lessons, factIds: lessons.flatMap((l) => l.factIds) });
    }
  }
  // Крошечные «главы» (например, вступление до первого раздела) присоединяем к следующей главе того же файла.
  for (let i = chapters.length - 2; i >= 0; i--) {
    const c = chapters[i], n = chapters[i + 1];
    if (c.factIds.length < 4 && n.docId === c.docId && n.lessons.length) {
      n.lessons[0] = { ...n.lessons[0], factIds: [...c.factIds, ...n.lessons[0].factIds] };
      n.factIds = [...c.factIds, ...n.factIds];
      chapters.splice(i, 1);
    }
  }
  return chapters;
}

// ---------- Противоречия ----------

function tokenSet(s) {
  return new Set(words(s).filter((w) => w.length > 2).map((w) => w.slice(0, 5)));
}

function similarity(a, b) {
  const A = tokenSet(a), B = tokenSet(b);
  if (!A.size || !B.size) return norm(a) === norm(b) ? 1 : 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / Math.min(A.size, B.size);
}

const ATTR_CANON = [
  [/^(начало|origo)/i, 'начало'],
  [/^(прикреплен|insertio)/i, 'прикрепление'],
  [/^(функц|действ|functio)/i, 'функция'],
  [/^(иннерв|нерв$|innervatio)/i, 'иннервация'],
  [/^(кровоснабж)/i, 'кровоснабжение'],
];

function canonAttr(a) {
  for (const [re, k] of ATTR_CANON) if (re.test(a.trim())) return k;
  return norm(a);
}

export function findConflicts(facts, docs) {
  const out = [];
  const active = facts.filter((f) => f.status !== 'deleted');
  // 1. Один и тот же атрибут одной структуры в разных материалах.
  const byKey = new Map();
  for (const f of active) {
    if (f.kind !== 'attr') continue;
    const ent = f.data.entityLa ? expandLatin(f.data.entityLa) : norm(f.data.entityRu || f.data.entity);
    const k = ent + '|' + canonAttr(f.data.attribute);
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(f);
  }
  for (const [k, list] of byKey) {
    const docsIn = new Set(list.map((f) => f.docId));
    if (docsIn.size < 2) continue;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.docId === b.docId) continue;
        if (similarity(a.data.value, b.data.value) < 0.34) {
          out.push({ id: 'x' + hash(a.id + b.id), type: 'attr', key: k, a: a.id, b: b.id, title: `${a.data.entityLa || a.data.entity} — ${a.data.attribute}` });
        }
      }
    }
  }
  // 2. Один русский термин — разные латинские названия.
  const byRu = new Map();
  for (const f of active) {
    if (f.kind !== 'term') continue;
    const k = norm(f.data.ru) + '|' + norm(f.data.ctx || '');
    if (!byRu.has(k)) byRu.set(k, []);
    byRu.get(k).push(f);
  }
  for (const [, list] of byRu) {
    const las = new Map();
    for (const f of list) las.set(expandLatin(f.data.la), f);
    if (las.size > 1) {
      const fs = [...las.values()];
      if (new Set(fs.map((f) => f.docId)).size < 2) continue;
      out.push({ id: 'x' + hash(fs.map((f) => f.id).join()), type: 'term', a: fs[0].id, b: fs[1].id, title: `«${fs[0].data.ru}»: ${fs.map((f) => f.data.la).join(' / ')}` });
    }
  }
  return out;
}

// ---------- Статистика ----------

export function factStats(facts, mem, now = Date.now()) {
  const res = { total: 0, new: 0, learning: 0, consolidating: 0, mastered: 0, due: 0, weak: 0, studied: 0 };
  for (const f of facts) {
    if (f.status !== 'active') continue;
    res.total++;
    const c = mem[f.id];
    const st = stage(c);
    res[st]++;
    if (st !== 'new') res.studied++;
    if (isDue(c, now)) res.due++;
    if (isWeak(c)) res.weak++;
  }
  return res;
}

export function lessonProgress(lesson, mem, now = Date.now()) {
  let sum = 0, studied = 0, mastered = 0, due = 0;
  for (const id of lesson.factIds) {
    const c = mem[id];
    sum += masteryScore(c, now);
    if (c && c.state !== 'new') studied++;
    if (stage(c) === 'mastered') mastered++;
    if (isDue(c, now)) due++;
  }
  const n = lesson.factIds.length || 1;
  return { mastery: sum / n, studied, mastered, due, total: lesson.factIds.length, started: studied > 0, complete: studied === lesson.factIds.length };
}

export function topicDifficulty(facts, mem) {
  const map = new Map();
  for (const f of facts) {
    const c = mem[f.id];
    if (!c || c.state === 'new') continue;
    const k = f.topic;
    if (!map.has(k)) map.set(k, { topic: k, chapter: f.chapter, n: 0, fails: 0, answers: 0, d: 0 });
    const t = map.get(k);
    t.n++;
    t.d += c.d;
    for (const h of c.hist) { t.answers++; if (h.g === 1) t.fails++; }
  }
  return [...map.values()]
    .map((t) => ({ ...t, failRate: t.answers ? t.fails / t.answers : 0, avgD: t.d / t.n }))
    .filter((t) => t.answers >= 3)
    .sort((a, b) => b.failRate - a.failRate || b.avgD - a.avgD);
}

export function mostForgotten(facts, mem, n = 10) {
  return facts
    .map((f) => ({ f, c: mem[f.id] }))
    .filter((x) => x.c && (x.c.lapses > 0 || x.c.hist.some((h) => h.g === 1)))
    .map((x) => ({ ...x, fails: x.c.hist.filter((h) => h.g === 1).length + x.c.lapses }))
    .sort((a, b) => b.fails - a.fails || b.c.d - a.c.d)
    .slice(0, n);
}

// Прогноз повторений на ближайшие дни.
export function dueForecast(facts, mem, days = 7, now = Date.now()) {
  const out = [];
  const s0 = startOfDay(now);
  for (let i = 0; i < days; i++) out.push({ day: dayKey(s0 + i * DAY), n: 0 });
  for (const f of facts) {
    if (f.status !== 'active') continue;
    const c = mem[f.id];
    if (!c || c.state === 'new') continue;
    const idx = Math.max(0, Math.floor((startOfDay(c.due) - s0) / DAY));
    if (idx < days) out[idx].n++;
  }
  return out;
}
