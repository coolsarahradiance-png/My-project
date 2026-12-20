// Генерация упражнений из фактов.
// Ответы всегда берутся из исходного факта дословно; шаблонна только формулировка вопроса.
import { norm, shuffle, sample, uniqBy, words } from './util.js';
import { isLatin, expandLatin } from './extract/latin.js';
import { isLongAnswer, answerTokens, canon } from './check.js';

export const EX_META = {
  intro: { label: 'Знакомство', xp: 0, strength: 0 },
  mcq: { label: 'Выбор ответа', xp: 5, strength: 0.5, recognition: true },
  multi: { label: 'Выбор нескольких', xp: 6, strength: 0.6, recognition: true },
  match: { label: 'Соединение пар', xp: 8, strength: 0.5, recognition: true },
  flash: { label: 'Карточка', xp: 6, strength: 0.9 },
  type: { label: 'Свободный ввод', xp: 10, strength: 1, free: true },
  cloze: { label: 'Заполните пропуск', xp: 8, strength: 1, free: true },
  order: { label: 'Последовательность', xp: 10, strength: 0.9 },
  enum: { label: 'Перечисление', xp: 12, strength: 1, free: true },
  complex: { label: 'Комплексный вопрос', xp: 20, strength: 1.1, free: true, complex: true },
  ident: { label: 'Идентификация', xp: 10, strength: 1 },
  bricks: { label: 'Сборка ответа', xp: 9, strength: 0.85 },
};

// Ответы длиннее bricksOver слов собираются из «кирпичиков» (слов ответа + отвлекающих слов).
// 0 — выключено. Значение задаётся в настройках профиля.
export const exConfig = { bricksOver: 4, bricksMax: 40 };

export function bricksFor(answer) {
  if (!exConfig.bricksOver) return false;
  const n = answerTokens(answer).length;
  return n > exConfig.bricksOver && n <= exConfig.bricksMax;
}

// Отвлекающие слова — из ответов на похожие вопросы (тот же столбец таблицы, та же тема, глава).
function distractorWords(f, idx, answer, n, rand) {
  const own = new Set(answerTokens(answer).map(canon));
  const d = f.data || {};
  const pools = [];
  if (f.kind === 'attr') pools.push((idx.byTableAttr.get(d.table + '|' + norm(d.attribute)) || []), (idx.byAttr.get(norm(d.attribute)) || []));
  pools.push(idx.byTopic.get(f.topic) || [], idx.byChapter.get(f.chapter) || []);
  const out = [];
  const seen = new Set(own);
  for (const pool of pools) {
    const cand = [];
    for (const x of pool) {
      if (x.id === f.id || x.status === 'excluded') continue;
      for (const w of answerTokens(factAnswerText(x))) cand.push(w);
    }
    for (const w of shuffle(cand, rand)) {
      const k = canon(w);
      if (!k || seen.has(k) || k.length < 3) continue;
      seen.add(k);
      out.push(w);
      if (out.length >= n) return out;
    }
  }
  return out;
}

export function makeBank(f, idx, answer, rand = Math.random, exam = false) {
  const tokens = answerTokens(answer);
  const nd = Math.max(3, Math.min(exam ? 10 : 8, Math.round(tokens.length * (exam ? 0.7 : 0.5))));
  const extra = distractorWords(f, idx, answer, nd, rand);
  // Заглавная буква у первого слова подсказала бы начало ответа — у кирпичиков её нет
  // (аббревиатуры вроде CIII, ThIII и латинские сокращения не трогаем).
  const lower = (w) => (/^[А-ЯЁ][а-яё-]+$/.test(w) ? w[0].toLowerCase() + w.slice(1) : w);
  const bank = shuffle([...tokens, ...extra].map(lower), rand);
  return { tokens, bank };
}

function toBricks(ex, f, idx, rand, exam) {
  const { bank } = makeBank(f, idx, ex.answer, rand, exam);
  return {
    type: 'bricks', factIds: ex.factIds, prompt: ex.prompt, main: ex.main, label: ex.label,
    before: ex.type === 'cloze' ? ex.before : undefined, after: ex.type === 'cloze' ? ex.after : undefined,
    answer: ex.answer, bank,
  };
}

const GENERIC_TERM = /^(вывод|пример|итог|клиническое значение|содержимое|стенки?|границы?|спереди|сзади|сверху|снизу|медиально|латерально|функция|функции|дно|вход|выход|важно|запомни|почему.*|как.*|что.*)$/i;

// ---------- индекс для подбора дистракторов ----------

export function buildIndex(facts) {
  const idx = { byId: new Map(), byTableAttr: new Map(), byAttr: new Map(), byEntity: new Map(), terms: [], defs: [], lists: [], clozeLatin: [], clozeBold: [], labels: new Map(), byTopic: new Map(), byChapter: new Map() };
  for (const f of facts) {
    idx.byId.set(f.id, f);
    const push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
    push(idx.byTopic, f.topic, f);
    push(idx.byChapter, f.chapter, f);
    if (f.kind === 'attr') {
      push(idx.byTableAttr, f.data.table + '|' + norm(f.data.attribute), f);
      push(idx.byAttr, norm(f.data.attribute), f);
      push(idx.byEntity, f.data.table + '|' + f.data.entity, f);
    } else if (f.kind === 'term') idx.terms.push(f);
    else if (f.kind === 'def') idx.defs.push(f);
    else if (f.kind === 'list') idx.lists.push(f);
    else if (f.kind === 'cloze') (f.data.akind === 'latin' ? idx.clozeLatin : idx.clozeBold).push(f);
    else if (f.kind === 'label') push(idx.labels, f.data.imageId, f);
  }
  return idx;
}

function pickDistractors(correct, candidates, n, rand) {
  const c = norm(correct);
  const seen = new Set([c]);
  const out = [];
  for (const x of shuffle(candidates, rand)) {
    const k = norm(x);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(x);
    if (out.length >= n) break;
  }
  return out;
}

function mcqFrom(correct, pools, rand, n = 3) {
  let distract = [];
  for (const p of pools) {
    if (distract.length >= n) break;
    distract = distract.concat(pickDistractors(correct, p.filter((x) => !distract.includes(x)), n - distract.length, rand));
  }
  if (distract.length < 2) return null;
  const options = shuffle([correct, ...distract], rand);
  return { options, correct: options.indexOf(correct) };
}

// ---------- представление факта ----------

export function factContext(f) {
  const parts = [];
  if (f.data.ctx && !parts.includes(f.data.ctx)) parts.push(f.data.ctx);
  if (f.kind === 'attr' && f.data.caption) parts.push(f.data.caption);
  return { topic: f.topic, extra: parts.filter((p) => p !== f.topic) };
}

export function factTitle(f) {
  const d = f.data;
  switch (f.kind) {
    case 'term': return `${d.ru} — ${d.la}`;
    case 'attr': return `${d.entity}: ${d.attribute}`;
    case 'def': return d.term;
    case 'list': return d.lead;
    case 'cloze': return d.text;
    case 'label': return `№${d.n} — ${d.answer}`;
    default: return '';
  }
}

export function factAnswerText(f) {
  const d = f.data;
  switch (f.kind) {
    case 'term': return d.la;
    case 'attr': return d.value;
    case 'def': return d.def;
    case 'list': return d.items.join('; ');
    case 'cloze': return d.answer;
    case 'label': return d.answer;
    default: return '';
  }
}

function hintFor(answer) {
  return answer
    .split(/(\s+)/)
    .map((w) => (/\s/.test(w) ? w : w.length <= 2 ? w : w[0] + w.slice(1).replace(/[A-Za-zА-Яа-яЁё]/g, '·')))
    .join('');
}

function entityShown(d) {
  return d.entity;
}

// ---------- конструкторы упражнений ----------

const make = {
  intro(facts) {
    return { type: 'intro', factIds: facts.map((f) => f.id) };
  },

  termMcq(f, idx, rand, dir = 'ru-la') {
    const d = f.data;
    const pool = idx.terms.filter((t) => t.id !== f.id);
    const sameTopic = pool.filter((t) => t.topic === f.topic);
    const sameCtx = pool.filter((t) => d.ctx && t.data.ctx === d.ctx);
    const get = (t) => (dir === 'ru-la' ? t.data.la : t.data.ru);
    const correct = dir === 'ru-la' ? d.la : d.ru;
    const m = mcqFrom(correct, [sameTopic.map(get), sameCtx.map(get), pool.map(get)], rand);
    if (!m) return null;
    return {
      type: 'mcq', factIds: [f.id],
      prompt: dir === 'ru-la' ? 'Выберите латинское название' : 'Выберите русское название',
      main: dir === 'ru-la' ? d.ru : d.la, label: d.ctx, ...m,
    };
  },

  termType(f, dir = 'ru-la', withHint = true) {
    const d = f.data;
    const a = dir === 'ru-la' ? d.la : d.ru;
    return {
      type: 'type', factIds: [f.id],
      prompt: dir === 'ru-la' ? 'Напишите латинское название' : 'Напишите русское название',
      main: dir === 'ru-la' ? d.ru : d.la, label: d.ctx,
      answer: a, strictLatin: dir === 'ru-la', hint: withHint ? hintFor(a) : null,
    };
  },

  attrMcq(f, idx, rand) {
    const d = f.data;
    const same = (idx.byTableAttr.get(d.table + '|' + norm(d.attribute)) || []).filter((x) => x.id !== f.id).map((x) => x.data.value);
    const attrAll = (idx.byAttr.get(norm(d.attribute)) || []).filter((x) => x.id !== f.id).map((x) => x.data.value);
    const m = mcqFrom(d.value, [same, attrAll], rand);
    if (!m) return null;
    return { type: 'mcq', factIds: [f.id], prompt: `${d.attribute} — выберите верный вариант`, main: entityShown(d), label: d.header0, ...m };
  },

  attrReverse(f, idx, rand) {
    const d = f.data;
    const same = (idx.byTableAttr.get(d.table + '|' + norm(d.attribute)) || []).filter((x) => x.id !== f.id && norm(x.data.value) !== norm(d.value));
    const m = mcqFrom(d.entity, [same.map((x) => x.data.entity)], rand);
    if (!m) return null;
    return { type: 'mcq', factIds: [f.id], prompt: `Чему соответствует? (${d.header0 || 'структура'})`, main: `${d.attribute}: ${d.value}`, label: '', ...m };
  },

  attrFlash(f) {
    const d = f.data;
    return { type: 'flash', factIds: [f.id], prompt: d.attribute + '?', main: entityShown(d), label: d.header0, answer: d.value };
  },

  attrType(f) {
    const d = f.data;
    return { type: 'type', factIds: [f.id], prompt: d.attribute + '?', main: entityShown(d), label: d.header0, answer: d.value, long: isLongAnswer(d.value), hint: isLongAnswer(d.value) ? null : hintFor(d.value) };
  },

  complex(f, idx) {
    const d = f.data;
    if (GENERIC_TERM.test(d.entity) || /^(пример|примеры|итого|всего)$/i.test(d.entity.trim())) return null;
    let row = (idx.byEntity.get(d.table + '|' + d.entity) || []).filter((x) => x.status === 'active');
    if (row.length < 2) return null;
    // Не больше 5 полей: текущий факт + соседи по строке.
    row = [f, ...row.filter((x) => x.id !== f.id)].slice(0, 5).sort((a, b) => row.indexOf(a) - row.indexOf(b));
    const term = d.entityLa ? idx.terms.find((t) => t.blockId === f.blockId && expandLatin(t.data.la) === expandLatin(d.entityLa)) : null;
    const fields = [];
    if (term && d.entityRu) fields.push({ label: 'Латинское название', answer: d.entityLa, factId: term.id, strictLatin: true });
    for (const x of row) fields.push({ label: x.data.attribute, answer: x.data.value, factId: x.id, long: isLongAnswer(x.data.value) });
    return {
      type: 'complex', factIds: fields.map((x) => x.factId),
      prompt: 'Комплексный вопрос: дайте полную характеристику',
      main: term && d.entityRu ? d.entityRu : d.entity, label: d.header0 || d.caption || '', fields,
    };
  },

  defMcq(f, idx, rand, reverse = false) {
    const d = f.data;
    const pool = idx.defs.filter((x) => x.id !== f.id && x.data.style === d.style);
    const sameTopic = pool.filter((x) => x.topic === f.topic);
    const sameCh = pool.filter((x) => x.chapter === f.chapter);
    if (reverse) {
      const m = mcqFrom(d.term, [sameTopic.map((x) => x.data.term), sameCh.map((x) => x.data.term)], rand);
      if (!m) return null;
      return { type: 'mcq', factIds: [f.id], prompt: 'Какому понятию соответствует описание?', main: d.def, label: d.ctx, ...m };
    }
    const short = (arr) => arr.filter((x) => x.data.def.length < 260).map((x) => x.data.def);
    if (d.def.length > 260) return null;
    const m = mcqFrom(d.def, [short(sameTopic), short(sameCh)], rand);
    if (!m) return null;
    return { type: 'mcq', factIds: [f.id], prompt: d.style === 'qa' ? 'Выберите верный ответ' : 'Выберите верное описание', main: d.term, label: d.ctx, ...m };
  },

  defFlash(f) {
    const d = f.data;
    return { type: 'flash', factIds: [f.id], prompt: d.style === 'qa' ? 'Ответьте на вопрос' : 'Вспомните, что это', main: d.term, label: d.ctx, answer: d.def };
  },

  defTypeTerm(f) {
    const d = f.data;
    if (GENERIC_TERM.test(d.term) || d.style === 'qa' || words(d.term).length > 6 || d.def.length > 320) return null;
    return { type: 'type', factIds: [f.id], prompt: 'Назовите понятие по описанию', main: d.def, label: d.ctx, answer: d.term, strictLatin: false, hint: hintFor(d.term) };
  },

  defTypeDef(f) {
    const d = f.data;
    return { type: 'type', factIds: [f.id], prompt: d.style === 'qa' ? 'Ответьте своими словами' : 'Дайте определение / характеристику', main: d.term, label: d.ctx, answer: d.def, long: isLongAnswer(d.def), hint: null };
  },

  listMulti(f, idx, rand) {
    const d = f.data;
    const others = idx.lists.filter((x) => x.id !== f.id && x.chapter === f.chapter).flatMap((x) => x.data.items);
    const distract = pickDistractors('', others.filter((o) => !d.items.some((i) => norm(i) === norm(o))), Math.min(4, Math.max(2, d.items.length)), rand);
    if (distract.length < 2 || d.items.length > 8) return null;
    const options = shuffle([...d.items, ...distract], rand);
    return { type: 'multi', factIds: [f.id], prompt: 'Отметьте все верные элементы', main: d.lead, options, correctSet: d.items.map((i) => options.indexOf(i)) };
  },

  listOrder(f) {
    const d = f.data;
    if (d.items.length < 3) return null;
    return { type: 'order', factIds: [f.id], prompt: 'Восстановите последовательность', main: d.lead, items: d.items };
  },

  listEnum(f) {
    const d = f.data;
    return { type: 'enum', factIds: [f.id], prompt: `Перечислите (${d.items.length})`, main: d.lead, items: d.items, ordered: d.ordered };
  },

  clozeType(f) {
    const d = f.data;
    return {
      type: 'cloze', factIds: [f.id], prompt: 'Заполните пропуск', label: d.ctx,
      before: d.text.slice(0, d.at), after: d.text.slice(d.at + d.answer.length), answer: d.answer,
      strictLatin: d.akind === 'latin' || isLatin(d.answer), hint: hintFor(d.answer),
    };
  },

  clozeMcq(f, idx, rand) {
    const d = f.data;
    const pool = (d.akind === 'latin' ? idx.clozeLatin : idx.clozeBold).filter((x) => x.id !== f.id);
    const sameCh = pool.filter((x) => x.chapter === f.chapter).map((x) => x.data.answer);
    const termsPool = d.akind === 'latin' ? idx.terms.map((t) => t.data.la) : [];
    const m = mcqFrom(d.answer, [sameCh, pool.map((x) => x.data.answer), termsPool], rand);
    if (!m) return null;
    return { ...make.clozeType(f), choice: true, ...m };
  },

  identMcq(f, idx, rand) {
    const d = f.data;
    const others = (idx.labels.get(d.imageId) || []).filter((x) => x.id !== f.id).map((x) => x.data.answer);
    const m = mcqFrom(d.answer, [others], rand);
    if (!m) return make.identType(f);
    return { type: 'ident', factIds: [f.id], prompt: d.x != null ? 'Какая структура отмечена?' : `Какая структура обозначена цифрой ${d.n}?`, imageId: d.imageId, x: d.x, y: d.y, n: d.n, answer: d.answer, ...m };
  },

  identType(f) {
    const d = f.data;
    return { type: 'ident', factIds: [f.id], prompt: d.x != null ? 'Назовите отмеченную структуру' : `Назовите структуру под цифрой ${d.n}`, imageId: d.imageId, x: d.x, y: d.y, n: d.n, answer: d.answer, strictLatin: isLatin(d.answer), hint: hintFor(d.answer) };
  },

  match(facts, kind) {
    let pairs;
    if (kind === 'term') pairs = facts.map((f) => ({ l: f.data.ru + (f.data.ctx ? '' : ''), r: f.data.la, factId: f.id }));
    else if (kind === 'attr') pairs = facts.map((f) => ({ l: f.data.entityRu || f.data.entity, r: f.data.value, factId: f.id }));
    else if (kind === 'def') pairs = facts.map((f) => ({ l: f.data.term, r: f.data.def, factId: f.id }));
    else return null;
    pairs = uniqBy(uniqBy(pairs, (p) => norm(p.l)), (p) => norm(p.r));
    if (pairs.length < 3) return null;
    const title = kind === 'term' ? 'Соедините русские и латинские названия' : kind === 'attr' ? `Соедините: ${facts[0].data.header0 || 'структура'} — ${facts[0].data.attribute.toLowerCase()}` : 'Соедините понятие и описание';
    return { type: 'match', factIds: pairs.map((p) => p.factId), prompt: title, pairs };
  },
};

// Стратегия: какой тип упражнения дать факту на его стадии освоения и в данном режиме.
export function makeExercise(f, idx, { stage = 'new', mode = 'learn', rand = Math.random, phase = 'recall' } = {}) {
  const pick = (...fns) => {
    for (const fn of fns) {
      const ex = fn && fn();
      if (ex) return ex;
    }
    return null;
  };
  const exam = mode === 'exam' || mode === 'chapter-exam';
  const fast = mode === 'intensive';
  const recog = phase === 'recognize' || (stage === 'new' && !exam);
  const r = rand;
  const coin = (p = 0.5) => r() < p;
  const d = f.data;
  let ex = null;

  switch (f.kind) {
    case 'term':
      if (exam) ex = coin(0.7) ? make.termType(f, 'ru-la', false) : make.termType(f, 'la-ru', false);
      else if (fast) ex = pick(() => make.termMcq(f, idx, r, coin() ? 'ru-la' : 'la-ru'), () => make.termType(f, 'la-ru', false));
      else if (recog) ex = pick(() => make.termMcq(f, idx, r, 'ru-la'), () => make.termType(f, 'la-ru'));
      else if (stage === 'learning') ex = coin(0.5) ? make.termType(f, 'la-ru') : make.termType(f, 'ru-la', true);
      else ex = coin(0.75) ? make.termType(f, 'ru-la', false) : make.termType(f, 'la-ru', false);
      break;
    case 'attr':
      if (exam) ex = pick(() => (coin(0.3) ? make.complex(f, idx) : null), () => ({ ...make.attrType(f), hint: null }));
      else if (fast) ex = pick(() => make.attrMcq(f, idx, r), () => make.attrReverse(f, idx, r), () => make.attrFlash(f));
      else if (recog) ex = pick(() => make.attrMcq(f, idx, r), () => make.attrReverse(f, idx, r), () => make.attrFlash(f));
      else if (stage === 'learning') ex = pick(() => (coin(0.35) ? make.attrReverse(f, idx, r) : null), () => (isLongAnswer(d.value) && !bricksFor(d.value) ? make.attrFlash(f) : make.attrType(f)));
      else ex = pick(() => (coin(0.3) ? make.complex(f, idx) : null), () => (coin(0.5) || !isLongAnswer(d.value) || bricksFor(d.value) ? make.attrType(f) : make.attrFlash(f)));
      break;
    case 'def':
      if (exam) ex = pick(() => make.defTypeTerm(f), () => make.defTypeDef(f));
      else if (fast) ex = pick(() => make.defMcq(f, idx, r, coin()), () => make.defMcq(f, idx, r, false), () => make.defFlash(f));
      else if (recog) ex = pick(() => make.defMcq(f, idx, r, false), () => make.defMcq(f, idx, r, true), () => make.defFlash(f));
      else if (stage === 'learning') ex = pick(() => (coin(0.5) ? make.defTypeTerm(f) : null), () => (bricksFor(d.def) ? make.defTypeDef(f) : make.defFlash(f)));
      else ex = pick(() => (coin(0.4) ? make.defTypeTerm(f) : null), () => (d.def.length <= 400 || bricksFor(d.def) ? make.defTypeDef(f) : make.defFlash(f)));
      break;
    case 'list':
      if (exam) ex = d.ordered ? make.listOrder(f) || make.listEnum(f) : make.listEnum(f);
      else if (fast || recog) ex = pick(() => (d.ordered ? make.listOrder(f) : null), () => make.listMulti(f, idx, r), () => make.listOrder(f), () => make.listEnum(f));
      else ex = pick(() => (d.ordered && coin(0.6) ? make.listOrder(f) : null), () => make.listEnum(f));
      break;
    case 'cloze':
      if (exam) ex = { ...make.clozeType(f), hint: null };
      else if (fast || recog) ex = pick(() => make.clozeMcq(f, idx, r), () => make.clozeType(f));
      else ex = make.clozeType(f);
      break;
    case 'label':
      ex = exam || (!recog && stage !== 'learning') ? { ...make.identType(f), hint: exam ? null : make.identType(f).hint } : make.identMcq(f, idx, r);
      break;
    default:
      ex = null;
  }
  if (ex && exam) ex.hint = null;
  // Длинный ответ — собирается из кирпичиков.
  if (ex && (ex.type === 'type' || ex.type === 'cloze') && !ex.choice && !ex.options && bricksFor(ex.answer)) ex = toBricks(ex, f, idx, r, exam);
  if (ex && ex.type === 'complex') {
    ex.fields = ex.fields.map((fl) => (bricksFor(fl.answer) ? { ...fl, long: false, bank: makeBank(idx.byId.get(fl.factId) || f, idx, fl.answer, r, exam).bank } : fl));
  }
  if (ex) ex.key = ex.type + ':' + ex.factIds.join(',') + ':' + Math.floor(r() * 1e6);
  return ex;
}

export function makeMatch(facts) {
  const kind = facts[0]?.kind;
  if (!facts.every((f) => f.kind === kind)) return null;
  const ex = make.match(facts, kind);
  if (ex) ex.key = 'match:' + ex.factIds.join(',');
  return ex;
}

export function makeIntro(facts) {
  const ex = make.intro(facts);
  ex.key = 'intro:' + ex.factIds.join(',');
  return ex;
}

// Группы фактов, пригодные для упражнения «соедини пары» (одна колонка таблицы / термины).
export function matchGroups(facts) {
  const groups = [];
  const terms = facts.filter((f) => f.kind === 'term');
  if (terms.length >= 3) groups.push(terms.slice(0, 5));
  const byCol = new Map();
  for (const f of facts.filter((x) => x.kind === 'attr' && !isLongAnswer(x.data.value) && x.data.value.length < 90)) {
    const k = f.data.table + '|' + norm(f.data.attribute);
    if (!byCol.has(k)) byCol.set(k, []);
    byCol.get(k).push(f);
  }
  for (const g of byCol.values()) if (g.length >= 3) groups.push(g.slice(0, 5));
  return groups;
}

export { sample };
