// Чистая логика без DOM: сборка занятий, проверка ответов, повторения, серия дней.

export const HEARTS = 5;
const DAY = 864e5;
const INTERVALS = [0, 1, 3, 7, 14, 30]; // дни до следующего повторения по «крепости» слова

// Одни и те же строки курса разбираются тысячи раз, поэтому результат запоминается.
const memo = f => {
  const seen = new Map();
  return s => {
    if (!seen.has(s)) {
      if (seen.size > 2e4) seen.clear();
      seen.set(s, f(s));
    }
    return seen.get(s);
  };
};

export const norm = memo(s => String(s).normalize('NFC').toLowerCase().replace(/ё/g, 'е')
  .replace(/[.,!?;:«»"“”„()…]/g, ' ').replace(/\s[–—-]\s/g, ' ').replace(/\s+/g, ' ').trim());

export const tokens = s => String(s).normalize('NFC').replace(/[.,!?;:«»"“”„()…]/g, ' ')
  .replace(/\s[–—-]\s/g, ' ').split(/\s+/).filter(Boolean);

export function shuffle(a, rnd = Math.random) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Отдельные значения перевода без пояснений в скобках: по ним видно, что два слова пересекаются.
const senses = memo(t => String(t).replace(/\([^)]*\)/g, '').split(/[,/;]/).map(norm).filter(Boolean));
const overlap = (a, b) => senses(a).some(x => senses(b).includes(x));

// Омонимы пишутся одинаково, но учатся отдельно: у второго значения свой key.
export const keyOf = w => w.key || w.w;

export const allLessons = course => course.units.flatMap(u => u.lessons);
export const allWords = course => allLessons(course).flatMap(l => l.words || []);
export const checkId = unit => unit.id + ':check';

// Узлы пути по порядку: уроки раздела, затем его итоговая проверка.
export const pathNodes = course => course.units.flatMap(u => [
  ...u.lessons.map(l => ({ id: l.id, title: l.title, kind: 'lesson', unit: u, lesson: l })),
  { id: checkId(u), title: 'Итог раздела', kind: 'check', unit: u },
]);

// Буквы, которых нет на обычной клавиатуре: заданы в курсе или собраны из его слов.
export function specialKeys(course) {
  if (course.keys) return course.keys;
  const seen = new Set();
  const seg = new Intl.Segmenter('und', { granularity: 'grapheme' });
  for (const l of allLessons(course)) {
    for (const s of [...(l.words || []).map(w => w.w), ...(l.sentences || []).map(x => x.s)]) {
      for (const { segment } of seg.segment(s.normalize('NFC').toLowerCase())) {
        if (/[\p{L}\p{M}]/u.test(segment) && !/^[a-zа-яё]$/.test(segment)) seen.add(segment);
      }
    }
  }
  return [...seen].sort();
}

function distractors(pool, answer, key, n, rnd) {
  const out = [], used = new Set([norm(answer)]);
  for (const w of shuffle(pool, rnd)) {
    const k = norm(w[key]);
    if (used.has(k)) continue;
    used.add(k);
    out.push(w[key]);
    if (out.length === n) break;
  }
  return out;
}

const pick = (word, dir, pool, rnd) => {
  const [from, to] = dir === 'f' ? ['w', 't'] : ['t', 'w'];
  // Синонимы (то же слово или общее значение) не могут быть неверными вариантами.
  const others = pool.filter(x => norm(x.w) !== norm(word.w) && !overlap(x.t, word.t));
  // Сначала одна форма того же корня, затем слова того же класса, затем остальные.
  const kin = word.root ? distractors(others.filter(x => x.root === word.root), word[to], to, 1, rnd) : [];
  const wrong = [...kin];
  for (const group of [others.filter(x => x.cls === word.cls), others]) {
    for (const d of distractors(group, word[to], to, 3, rnd)) {
      if (wrong.length < 3 && !wrong.some(x => norm(x) === norm(d))) wrong.push(d);
    }
  }
  return {
    type: 'pick', dir, q: word[from], ipa: dir === 'f' ? word.ipa : undefined, answer: word[to],
    hint: dir === 'r' ? word.cls : undefined, options: shuffle([word[to], ...wrong], rnd), words: [keyOf(word)], root: word.root,
  };
};

// Форма с приставкой или суффиксом: неверные варианты — другие формы того же корня и той же приставки.
function formStep(f, forms, i, rnd) {
  if (i % 3 === 2) return { type: 'type', q: f.t, root: f.root, answers: [f.w, ...(f.alt || [])], words: [f.base] };
  const dir = i % 3 ? 'r' : 'f', [from, to] = dir === 'f' ? ['w', 't'] : ['t', 'w'];
  const others = forms.filter(x => x.w !== f.w && x.t !== f.t);
  const wrong = [...new Set([...distractors(others.filter(x => f.root && x.root === f.root), f[to], to, 2, rnd), ...distractors(others, f[to], to, 3, rnd)])].slice(0, 3);
  return { type: 'pick', dir, q: f[from], answer: f[to], options: shuffle([f[to], ...wrong], rnd), words: [f.base], root: f.root };
}

// Если под перевод подходит и другое слово курса, оно тоже засчитывается.
function typeWord(word, pool) {
  const need = senses(word.t);
  const twins = pool.filter(x => x.w !== word.w && !x.aff && (!word.cls || x.cls === word.cls) && need.every(s => senses(x.t).includes(s)));
  return {
    type: 'type', q: word.t, hint: word.cls, root: word.root,
    answers: [word.w, ...(word.alt || []), ...twins.map(x => x.w)], words: [keyOf(word)],
  };
}

const inSentence = (s, words) => {
  const hay = ` ${norm(s.s)} `;
  return words.filter(w => hay.includes(` ${norm(w.w)} `)).map(keyOf);
};

function build(s, dir, sentences, words, rnd) {
  const [q, a, alts] = dir === 'f' ? [s.s, s.t, s.altT] : [s.t, s.s, s.altS];
  const lowerFirst = ts => ts.map((t, i) => (i ? t : t[0].toLowerCase() + t.slice(1)));
  const right = lowerFirst(tokens(a));
  const used = new Set(right.map(norm));
  const extra = [];
  const pool = sentences.flatMap(x => lowerFirst(tokens(dir === 'f' ? x.t : x.s)));
  for (const t of shuffle(pool, rnd)) {
    if (used.has(norm(t))) continue;
    used.add(norm(t));
    extra.push(t);
    if (extra.length === 3) break;
  }
  return { type: 'build', dir, q, answers: [a, ...(alts || [])], tiles: shuffle([...right, ...extra], rnd), words: inSentence(s, words), text: s.s };
}

function gap(s, sentences, words, rnd) {
  const ts = tokens(s.s);
  if (ts.length < 2) return null;
  const i = Math.floor(rnd() * ts.length);
  const pool = [...sentences.flatMap(x => tokens(x.s)), ...words.filter(w => !w.aff).map(w => w.w).filter(w => !/\s/.test(w))].map(w => ({ w: norm(w) }));
  // Вариант, который даёт другой допустимый ответ, неверным быть не может.
  const ok = new Set([s.s, ...(s.altS || [])].map(norm));
  const safe = pool.filter(p => !ok.has(norm(ts.map((t, j) => (j === i ? p.w : t)).join(' '))));
  const opts = distractors(safe, ts[i], 'w', 3, rnd);
  return {
    type: 'gap', before: ts.slice(0, i).join(' '), after: ts.slice(i + 1).join(' '), hint: s.t,
    answer: norm(ts[i]), options: shuffle([norm(ts[i]), ...opts], rnd), full: s.s, words: inSentence(s, words), text: ts[i],
  };
}

const typeSentence = (s, words) => ({ type: 'type', q: s.t, answers: [s.s, ...(s.altS || [])], words: inSentence(s, words), long: true, text: s.s });

const match = (words, rnd) => {
  const uniq = [], a = new Set();
  for (const w of shuffle(words, rnd)) {
    if (a.has(norm(w.w)) || uniq.some(x => overlap(x.t, w.t))) continue;
    a.add(norm(w.w));
    uniq.push({ w: w.w, t: w.t, key: keyOf(w) });
    if (uniq.length === 5) break;
  }
  return uniq.length < 3 ? null
    : { type: 'match', left: shuffle(uniq.map(x => x.w), rnd), right: shuffle(uniq.map(x => x.t), rnd), pairs: uniq, words: uniq.map(x => x.key) };
};

const sentenceStep = (s, i, sentences, words, rnd) =>
  [() => build(s, 'f', sentences, words, rnd), () => build(s, 'r', sentences, words, rnd),
    () => gap(s, sentences, words, rnd), () => typeSentence(s, words)][i % 4]() || build(s, 'r', sentences, words, rnd);

// Урок: новые слова порциями по 2–3, сразу проверка, затем пары и предложения.
export function lessonSession(course, lessonId, rnd = Math.random) {
  const lessons = allLessons(course);
  const at = lessons.findIndex(l => l.id === lessonId);
  const lesson = lessons[at];
  const words = lesson.words || [], sentences = lesson.sentences || [];
  const seen = lessons.slice(0, at + 1).flatMap(l => l.words || []);
  const pool = seen.length >= 4 ? seen : allWords(course);
  const known = lessons.slice(0, at + 1).flatMap(l => l.sentences || []);
  const steps = [];
  const later = [];
  for (let i = 0; i < words.length; i += 3) {
    const part = words.slice(i, i + 3);
    if (part.length === 3 && part.every(w => w.root && w.root === part[0].root)) {
      // Корень с тремя формами: одна карточка, одна проверка сразу, остальные вперемешку позже.
      steps.push({ type: 'root', root: part[0].root, forms: part, words: [] });
      const [first, ...rest] = shuffle(part, rnd);
      steps.push(pick(first, 'f', pool, rnd));
      later.push(...rest);
    } else {
      part.forEach(word => steps.push({ type: 'intro', word, words: [] }));
      shuffle(part, rnd).forEach((w, j) => steps.push(pick(w, (i + j) % 2 ? 'r' : 'f', pool, rnd)));
    }
  }
  shuffle(later, rnd).forEach((w, i) => steps.push(i % 3 === 2 ? typeWord(w, seen) : pick(w, i % 3 ? 'f' : 'r', pool, rnd)));
  steps.push(match(words, rnd));
  const forms = lesson.forms || [];
  shuffle(forms, rnd).slice(0, 9).forEach((f, i) => steps.push(formStep(f, forms, i, rnd)));
  const order = shuffle(sentences, rnd);
  order.forEach((s, i) => steps.push(sentenceStep(s, i, known, seen, rnd)));
  // Урок из одних фраз короток, поэтому каждая встречается ещё раз в другом задании.
  if (!words.length && order.length < 7) order.forEach((s, i) => steps.push(sentenceStep(s, i + 1, known, seen, rnd)));
  const plain = words.filter(w => !w.aff);
  if (plain.length && !later.length) steps.push(typeWord(shuffle(plain, rnd)[0], seen));
  return steps.filter(Boolean);
}

export function checkSession(course, unitId, rnd = Math.random) {
  const unit = course.units.find(u => u.id === unitId);
  const words = unit.lessons.flatMap(l => l.words || []), sentences = unit.lessons.flatMap(l => l.sentences || []);
  const pool = words.length >= 4 ? words : allWords(course);
  const forms = unit.lessons.flatMap(l => l.forms || []);
  const count = Math.max(5, 14 - Math.min(8, sentences.length) - Math.min(4, forms.length));
  return shuffle([
    ...shuffle(words, rnd).slice(0, count).map((w, i) => (i % 5 > 2 && !w.aff ? typeWord(w, allWords(course)) : pick(w, i % 2 ? 'r' : 'f', pool, rnd))),
    ...shuffle(forms, rnd).slice(0, 4).map((f, i) => formStep(f, forms, i, rnd)),
    ...shuffle(sentences, rnd).slice(0, 8).map((s, i) => sentenceStep(s, i, sentences, words, rnd)),
    match(words, rnd),
  ].filter(Boolean), rnd);
}

// Повторение: сначала просроченные, затем самые слабые из изученных слов.
export function reviewSession(course, stats, now = Date.now(), rnd = Math.random) {
  const all = allWords(course), learnt = all.filter(w => stats[keyOf(w)]);
  const chosen = shuffle(learnt, rnd).sort((a, b) =>
    (stats[keyOf(b)].due <= now) - (stats[keyOf(a)].due <= now) || stats[keyOf(a)].box - stats[keyOf(b)].box).slice(0, 12);
  const pool = learnt.length >= 4 ? learnt : all;
  const steps = chosen.map((w, i) => (i % 3 === 2 && !w.aff ? typeWord(w, all) : pick(w, i % 3 ? 'r' : 'f', pool, rnd)));
  return [...steps, match(chosen, rnd)].filter(Boolean);
}

export const dueCount = (stats, now = Date.now()) => Object.values(stats).filter(s => s.due <= now).length;

export function isRight(step, value) {
  if (step.type === 'pick' || step.type === 'gap') return norm(value) === norm(step.answer);
  return step.answers.some(a => norm(a) === norm(value));
}

export const rightAnswer = step => step.full || step.answer || step.answers[0];

// Корень слова во фразе: само слово, слово с приставкой или суффиксом, слово с чередованием гласных.
function rootOf(course, token) {
  const bare = s => s.replace(/[aeiouy-]/g, '');
  const rooted = allWords(course).filter(w => w.root), t = norm(token);
  return rooted.find(w => norm(w.w) === t)
    || rooted.find(w => t.endsWith(norm(w.w)) || t.startsWith(norm(w.w)))
    || rooted.find(w => bare(t) !== bare(w.root) && bare(t).endsWith(bare(w.root)));
}

// Подсказка: корни того, о чём спрашивают. Пустой список — подсказать нечего.
export function rootHint(course, step) {
  if (step.root) return [{ root: step.root }];
  if (!step.text) return [];
  const found = new Map();
  for (const token of tokens(step.text)) {
    const w = allWords(course).some(x => !x.root && norm(x.w) === norm(token)) ? null : rootOf(course, token);
    // При переводе на русский рядом с корнем стоит само слово, а не его значение.
    if (w) found.set(w.root, { root: w.root, of: step.type === 'gap' ? '' : step.dir === 'f' ? token : String(w.t).replace(/\([^)]*\)/g, '').split(/[,/]/)[0].trim() });
  }
  return [...found.values()].sort((a, b) => (a.root < b.root ? -1 : 1));
}

// Одно занятие меняет крепость слова не больше чем на шаг.
// Ответ с подсказкой засчитан, но слово не крепнет и вернётся завтра.
export function updateWord(stat, right, now = Date.now(), hinted = false) {
  const box = stat ? stat.box : 0;
  if (right && stat && stat.due > now) return stat; // рано: слово ещё не «остыло»
  if (right && hinted) return { box, due: now + DAY };
  const next = right ? Math.min(5, box + 1) : Math.max(0, box - 1);
  return { box: next, due: now + INTERVALS[next] * DAY };
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const lastDays = (n, today = new Date()) => Array.from({ length: n }, (_, i) =>
  new Date(today.getFullYear(), today.getMonth(), today.getDate() - (n - 1 - i)));

export function streak(days, today = new Date()) {
  const at = i => days[dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i))] > 0;
  let i = at(0) ? 0 : 1, n = 0; // сегодня ещё не занимались — серия не сгорает до конца дня
  while (at(i)) { n++; i++; }
  return n;
}

// Объединение прогресса с двух устройств: ничего пройденного не теряется.
export function mergeState(a, b) {
  if (!a) return b;
  if (!b) return a;
  if ((a.resetAt || 0) !== (b.resetAt || 0)) return (a.resetAt || 0) > (b.resetAt || 0) ? a : b;
  const [old, fresh] = (a.updated || 0) <= (b.updated || 0) ? [a, b] : [b, a];
  const out = { ...old, ...fresh, days: { ...old.days }, courses: { ...old.courses } };
  for (const [k, v] of Object.entries(fresh.days || {})) out.days[k] = Math.max(v, out.days[k] || 0);
  for (const [id, c] of Object.entries(fresh.courses || {})) {
    const o = out.courses[id] || { done: {}, words: {} };
    const done = { ...o.done };
    for (const [k, n] of Object.entries(c.done)) done[k] = Math.max(n, done[k] || 0);
    out.courses[id] = { done, words: { ...o.words, ...c.words } };
  }
  return out;
}
