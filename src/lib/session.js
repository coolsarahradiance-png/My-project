// Сборка учебных сессий для всех режимов и применение результатов ответа.
import { shuffle, sample, rng, DAY, uid } from './util.js';
import { stage, isDue, isWeak, retrievability, review, finalGrade, newCard } from './srs.js';
import { EX_META, makeExercise, makeIntro, makeMatch, matchGroups } from './exercises.js';
import { checkAnswer, checkEnumeration, checkBricks } from './check.js';
import { answerXp, today } from './game.js';

export const MODES = {
  learn: { title: 'Изучение', desc: 'Первое знакомство: короткие порции материала и проверка понимания.' },
  memorize: { title: 'Запоминание', desc: 'Активное воспроизведение без предварительного показа ответа.' },
  review: { title: 'Повторение', desc: 'Факты, которые по плану интервального повторения нужно вспомнить сегодня.' },
  weak: { title: 'Слабые места', desc: 'Всё, на что вы отвечали неверно или неуверенно.' },
  exam: { title: 'Экзамен', desc: 'Случайная выборка из всего материала. Без подсказок и просмотра ответов.' },
  'chapter-exam': { title: 'Экзамен главы', desc: 'Итоговая проверка главы. Зачёт — от 80%.' },
  intensive: { title: 'Интенсив', desc: 'Быстрые задания на время для повторения большого объёма.' },
  marathon: { title: 'Марафон', desc: 'Последовательное прохождение целого раздела с чередованием типов заданий.' },
};

const STAGE_ORDER = { new: 0, learning: 1, consolidating: 2, mastered: 3 };

function exFor(f, idx, mem, mode, rand, phase) {
  const st = stage(mem[f.id]);
  const eff = mode === 'memorize' || mode === 'weak' ? (STAGE_ORDER[st] < 1 ? 'learning' : st) : st;
  return makeExercise(f, idx, { stage: eff, mode, rand, phase });
}

function fillQueue(facts, idx, mem, mode, rand, limit) {
  const items = [];
  const covered = new Set();
  for (const f of facts) {
    if (items.length >= limit) break;
    if (covered.has(f.id)) continue;
    const ex = exFor(f, idx, mem, mode, rand);
    if (!ex) continue;
    ex.factIds.forEach((id) => covered.add(id));
    items.push(ex);
  }
  return items;
}

/**
 * ctx: { facts (активные), idx, mem, course, profile, now }
 * opts: { lessonId?, chapterId?, size?, scope? }
 */
export function buildSession(mode, opts, ctx) {
  const { idx, mem, course, profile } = ctx;
  const now = ctx.now || Date.now();
  const rand = rng(now);
  const active = ctx.facts.filter((f) => f.status === 'active');
  const S = profile.settings;
  let items = [];
  let title = MODES[mode]?.title || '';
  let subtitle = '';
  let scopeFacts = active;

  if (opts.chapterId) {
    const ch = course.find((c) => c.id === opts.chapterId);
    const set = new Set(ch ? ch.factIds : []);
    scopeFacts = active.filter((f) => set.has(f.id));
    subtitle = ch?.title || '';
  }

  if (mode === 'learn') {
    const lesson = course.flatMap((c) => c.lessons).find((l) => l.id === opts.lessonId);
    if (!lesson) return null;
    const lf = lesson.factIds.map((id) => idx.byId.get(id)).filter((f) => f && f.status === 'active');
    title = lesson.title + (lesson.part ? ` · часть ${lesson.part}` : '');
    subtitle = 'Урок';
    const fresh = lf.filter((f) => !mem[f.id] || mem[f.id].state === 'new');
    const seen = lf.filter((f) => mem[f.id] && mem[f.id].state !== 'new');
    if (!fresh.length) {
      subtitle = 'Практика урока';
      items = shuffle(fillQueue(lf, idx, mem, 'memorize', rand, 40), rand);
      const mg = matchGroups(lf)[0];
      if (mg) items.splice(Math.min(2, items.length), 0, makeMatch(mg));
    } else {
      for (let i = 0; i < fresh.length; i += 3) {
        const chunk = fresh.slice(i, i + 3);
        items.push(makeIntro(chunk));
        const recog = [];
        const groups = matchGroups(chunk.concat(fresh.slice(i + 3, i + 5)).filter((f) => chunk.includes(f)));
        const inMatch = new Set();
        if (groups[0] && groups[0].length >= 3) {
          const m = makeMatch(groups[0]);
          if (m) { recog.push(m); m.factIds.forEach((id) => inMatch.add(id)); }
        }
        for (const f of chunk) {
          if (inMatch.has(f.id)) continue;
          const ex = makeExercise(f, idx, { stage: 'new', mode, rand, phase: 'recognize' });
          if (ex) recog.push(ex);
        }
        items.push(...shuffle(recog, rand));
        const prod = [];
        for (const f of shuffle(chunk, rand)) {
          const ex = makeExercise(f, idx, { stage: 'learning', mode, rand });
          if (ex) prod.push(ex);
        }
        items.push(...prod);
      }
      const lm = matchGroups(fresh).find((g) => g.length >= 3);
      if (lm) { const m = makeMatch(lm); if (m) items.push(m); }
      // В конце урока — короткая проверка всего урока вперемешку.
      const recap = shuffle(fresh, rand).slice(0, Math.min(4, fresh.length));
      for (const f of recap) {
        const ex = makeExercise(f, idx, { stage: 'learning', mode, rand });
        if (ex) items.push(ex);
      }
      for (const f of seen.filter((x) => isDue(mem[x.id], now))) {
        const ex = exFor(f, idx, mem, 'review', rand);
        if (ex) items.push(ex);
      }
    }
    return mkSession(mode, title, subtitle, items, { lessonId: lesson.id, chapterId: lesson.chapterId, factIds: lf.map((f) => f.id) });
  }

  if (mode === 'review') {
    const due = scopeFacts.filter((f) => isDue(mem[f.id], now)).sort((a, b) => retrievability(mem[a.id], now) - retrievability(mem[b.id], now));
    items = fillQueue(due, idx, mem, mode, rand, opts.size || S.sessionLen);
    subtitle = subtitle || `${due.length} к повторению`;
  } else if (mode === 'memorize') {
    const pool = scopeFacts.filter((f) => ['learning', 'consolidating'].includes(stage(mem[f.id])));
    const sorted = pool.sort((a, b) => retrievability(mem[a.id], now) - retrievability(mem[b.id], now));
    items = shuffle(fillQueue(sorted, idx, mem, mode, rand, opts.size || S.sessionLen), rand);
  } else if (mode === 'weak') {
    const weak = scopeFacts.filter((f) => isWeak(mem[f.id])).sort((a, b) => (mem[b.id].lapses - mem[a.id].lapses) || (mem[b.id].d - mem[a.id].d));
    items = shuffle(fillQueue(weak, idx, mem, mode, rand, opts.size || S.sessionLen), rand);
  } else if (mode === 'exam' || mode === 'chapter-exam') {
    const size = opts.size || (mode === 'chapter-exam' ? 20 : S.examSize);
    let pool = scopeFacts;
    if (mode === 'chapter-exam') {
      const studied = pool.filter((f) => stage(mem[f.id]) !== 'new');
      if (studied.length >= size) pool = studied;
    }
    items = fillQueue(sample(pool, Math.min(pool.length, size * 2), rand), idx, mem, mode, rand, size);
  } else if (mode === 'intensive') {
    const studied = scopeFacts.filter((f) => stage(mem[f.id]) !== 'new');
    const pool = (studied.length >= 10 ? studied : scopeFacts).slice().sort((a, b) => retrievability(mem[a.id], now) - retrievability(mem[b.id], now));
    items = shuffle(fillQueue(pool.slice(0, 60), idx, mem, mode, rand, opts.size || 30), rand);
  } else if (mode === 'marathon') {
    const limit = opts.size || S.sessionLen * 3;
    const fresh = [];
    const covered = new Set();
    for (const f of scopeFacts) {
      if (items.length >= limit) break;
      if (covered.has(f.id)) continue;
      const st = stage(mem[f.id]);
      if (st === 'new') {
        fresh.push(f);
        if (fresh.length === 4) { flushFresh(); }
        continue;
      }
      const ex = exFor(f, idx, mem, 'marathon', rand);
      if (ex) { ex.factIds.forEach((id) => covered.add(id)); items.push(ex); }
    }
    flushFresh();
    function flushFresh() {
      if (!fresh.length) return;
      items.push(makeIntro(fresh.slice()));
      for (const f of fresh) {
        const ex = makeExercise(f, idx, { stage: 'new', mode: 'learn', rand, phase: 'recognize' });
        if (ex) items.push(ex);
      }
      for (const f of fresh) {
        const ex = makeExercise(f, idx, { stage: 'learning', mode: 'learn', rand });
        if (ex) items.push(ex);
      }
      fresh.forEach((f) => covered.add(f.id));
      fresh.length = 0;
    }
  }
  return mkSession(mode, title, subtitle, items.filter(Boolean), { chapterId: opts.chapterId || null });
}

function mkSession(mode, title, subtitle, items, extra = {}) {
  return {
    id: uid('s'), mode, title, subtitle, items, pos: 0, startedAt: Date.now(),
    xp: 0, answers: 0, correct: 0, mistakes: 0, requeued: {}, results: [], newMastered: 0, ...extra,
  };
}

// ---------- Проверка ответа ----------

export function grade(ex, answer) {
  const per = {};
  const setAll = (r) => ex.factIds.forEach((id) => (per[id] = r));
  let res;
  switch (ex.type) {
    case 'mcq':
      res = { correct: answer === ex.correct };
      setAll(res);
      break;
    case 'multi': {
      const want = new Set(ex.correctSet);
      const got = new Set(answer || []);
      const right = [...got].filter((x) => want.has(x)).length;
      const wrong = [...got].filter((x) => !want.has(x)).length;
      const correct = right === want.size && wrong === 0;
      res = { correct, partial: !correct && right >= want.size / 2 && wrong <= 1, score: Math.max(0, (right - wrong) / want.size) };
      setAll(res);
      break;
    }
    case 'match': {
      // answer: { [factId]: число ошибок }
      let allOk = true;
      for (const id of ex.factIds) {
        const ok = !(answer?.[id] > 0);
        per[id] = { correct: ok };
        if (!ok) allOk = false;
      }
      res = { correct: allOk, score: ex.factIds.filter((id) => per[id].correct).length / ex.factIds.length };
      break;
    }
    case 'flash':
      res = { correct: answer > 1, self: answer };
      setAll(res);
      break;
    case 'type':
    case 'ident':
    case 'cloze':
      if (ex.choice || (ex.type === 'ident' && ex.options)) res = { correct: answer === ex.correct };
      else res = checkAnswer(answer || '', ex.answer, { strictLatin: ex.strictLatin });
      setAll(res);
      break;
    case 'order': {
      const n = ex.items.length;
      const pos = (answer || []).filter((x, i) => x === ex.items[i]).length;
      res = { correct: pos === n, partial: pos >= n * 0.6 && pos < n, score: pos / n };
      setAll(res);
      break;
    }
    case 'bricks':
      res = checkBricks((answer || []).map((k) => ex.bank[k]), ex.answer);
      setAll(res);
      break;
    case 'enum':
      res = checkEnumeration(answer || '', ex.items);
      setAll(res);
      break;
    case 'complex': {
      const out = ex.fields.map((fl, i) => {
        const v = answer?.[i];
        const r = fl.bank ? checkBricks((Array.isArray(v) ? v : []).map((k) => fl.bank[k]), fl.answer) : checkAnswer(typeof v === 'string' ? v : '', fl.answer, { strictLatin: fl.strictLatin });
        per[fl.factId] = r;
        return r;
      });
      const ok = out.filter((r) => r.correct).length;
      const sum = out.reduce((a, r) => a + (r.correct ? 1 : r.partial ? 0.5 : 0), 0);
      res = { correct: ok === out.length, partial: ok < out.length && sum >= out.length / 2, score: sum / out.length, fields: out };
      break;
    }
    default:
      res = { correct: false };
      setAll(res);
  }
  return { ...res, per };
}

// Точность сессии: неполный ответ считается за половину.
export function sessionAcc(session) {
  return session.answers ? (session.correct + 0.5 * (session.partial || 0)) / session.answers : 0;
}

// Нужна ли самооценка после ответа.
export function needsSelfRating(ex, result, mode) {
  if (mode === 'exam' || mode === 'chapter-exam' || mode === 'intensive') return false;
  if (ex.type === 'flash' || ex.type === 'intro' || ex.type === 'match') return false;
  return !!(result.correct || result.partial);
}

/**
 * Применяет результат к памяти фактов и профилю.
 * state: { mem, profile, facts index (idx) } — мутируется.
 * Возвращает { xp, parts, grades, newlyMastered, requeue }
 */
export function applyResult(session, ex, result, { self = 3, hint = false, state, now = Date.now() }) {
  const meta = EX_META[ex.type];
  const { mem, profile } = state;
  const day = today(profile, now);
  const mode = session.mode;
  const grades = {};
  let newlyMastered = 0;
  let maxElapsed = 0;
  let anyWrong = false;
  for (const id of ex.factIds) {
    const r = result.per[id] || result;
    const prev = mem[id] || newCard();
    const elapsed = prev.last ? (now - prev.last) / DAY : 0;
    let selfG = ex.type === 'flash' ? result.self : self;
    if (mode === 'exam' || mode === 'chapter-exam' || mode === 'intensive' || ex.type === 'match') selfG = 3;
    const g = finalGrade({ correct: r.correct, partial: r.partial, self: selfG, hint, recognition: meta.recognition || (ex.choice ?? false) });
    let strength = meta.strength;
    if (ex.choice) strength = 0.5;
    if (mode === 'intensive') strength = Math.min(strength, 0.7);
    if (prev.state === 'new') day.newFacts++;
    if (mode === 'review') day.reviews++;
    const wasStage = stage(prev);
    const next = review(prev, g, { strength, now, ex: ex.type });
    mem[id] = next;
    if (stage(next) === 'mastered' && wasStage !== 'mastered') { newlyMastered++; day.mastered++; }
    grades[id] = g;
    if (g > 1) maxElapsed = Math.max(maxElapsed, elapsed);
    if (!r.correct) anyWrong = true;
    if (r.correct && elapsed >= 7) { profile.counters.longReviews++; day.ch.long = (day.ch.long || 0) + 1; }
  }

  const { xp: ansXp, parts } = answerXp({ meta, correct: result.correct, partial: result.partial, hint, elapsedDays: maxElapsed, mode });
  let xp = ansXp;
  if (newlyMastered) { parts.push({ label: `освоено фактов: ${newlyMastered}`, xp: 15 * newlyMastered }); xp += 15 * newlyMastered; }

  // Счётчики
  profile.counters.answers++;
  day.answers++;
  if (result.correct) {
    profile.counters.correct++;
    day.correct++;
    if (meta.free && !(ex.choice)) { profile.counters.free++; day.ch.free = (day.ch.free || 0) + 1; }
    if (ex.strictLatin && !ex.choice) { profile.counters.latin++; day.ch.latin = (day.ch.latin || 0) + 1; }
    if (ex.type === 'type' && ex.strictLatin === true) { /* учтено выше */ }
    if (ex.type === 'complex') { profile.counters.complex++; day.ch.complex = (day.ch.complex || 0) + 1; }
    if (mode === 'weak') { profile.counters.weakFixed++; day.ch.weak = (day.ch.weak || 0) + 1; }
    if (mode === 'review') day.ch.review = (day.ch.review || 0) + 1;
  }
  if (ex.type === 'complex') {
    result.fields?.forEach((r, i) => { if (r.correct && ex.fields[i].strictLatin) { profile.counters.latin++; day.ch.latin = (day.ch.latin || 0) + 1; } });
  }
  profile.xp += xp;
  day.xp += xp;
  session.xp += xp;
  session.answers++;
  if (result.correct) session.correct++;
  else if (result.partial) session.partial = (session.partial || 0) + 1;
  else session.mistakes++;
  session.newMastered += newlyMastered;
  session.results.push({ key: ex.key, type: ex.type, factIds: ex.factIds, correct: !!result.correct, partial: !!result.partial, grades, xp });

  // Повторная постановка забытого в эту же сессию (кроме экзамена).
  let requeue = null;
  if (anyWrong && mode !== 'exam' && mode !== 'chapter-exam') {
    const wrongIds = ex.factIds.filter((id) => !(result.per[id] || result).correct);
    const id = wrongIds[0];
    const times = session.requeued[id] || 0;
    if (times < 2 && state.idx.byId.get(id)) {
      session.requeued[id] = times + 1;
      const f = state.idx.byId.get(id);
      const again = makeExercise(f, state.idx, { stage: times === 0 ? 'learning' : 'new', mode: mode === 'intensive' ? 'intensive' : 'learn', rand: Math.random, phase: times === 0 ? 'recall' : 'recognize' });
      if (again) {
        again.again = true;
        const at = Math.min(session.items.length, session.pos + 1 + 3);
        session.items.splice(at, 0, again);
        requeue = again;
      }
    }
  }
  return { xp, parts, grades, newlyMastered, requeue };
}
