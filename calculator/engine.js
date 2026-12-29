// Расчёты для телесного языка по документу «Грамматика телесного языка».
// Работает и в браузере (window.Engine), и в Node (require) для тестов.
(function (root) {
'use strict';
const CONS = 'p b t d k g m n ŋ f θ ð s z š x c č l r j w'.split(' '), VOW = ['a', 'i', 'u'];

// id: [форма, глосса, значение, группа]
const AFF = {
  big: ['ga', 'большой', 'большой', 'size'], small: ['bi', 'маленький', 'маленький', 'size'],
  o1: ['ta', 'мой', 'мой', 'owner'], o2: ['ki', 'твой', 'твой', 'owner'], o3: ['nu', 'его', 'его, её, их', 'owner'], o1p: ['tu', 'наш', 'наш', 'owner'], o2p: ['ku', 'ваш', 'ваш', 'owner'],
  du: ['ja', 'два', 'два', 'num'], pl: ['ra', 'много', 'много', 'num'],
  erg: ['θu', 'ERG', 'деятель; чей', 'case'], ins: ['su', 'INS', 'чем; какой-то объект', 'case'], loc: ['li', 'LOC', 'где', 'case'], all: ['ka', 'ALL', 'куда, кому', 'case'], abl: ['ða', 'ABL', 'откуда', 'case'], per: ['wi', 'PERL', 'через, по', 'case'], sim: ['ma', 'SIM', 'как', 'case'],
  have: ['gu', 'иметь', 'иметь', 'n2v'], make: ['pa', 'делать', 'делать', 'n2v'], cons: ['xu', 'есть.пить', 'есть или пить', 'n2v'], be: ['ŋi', 'быть', 'быть кем-то', 'n2v'],
  want: ['du', 'хотеть', 'хотеть', 'will'], can: ['ja', 'мочь', 'мочь', 'will'], need: ['θi', 'нуждаться', 'нуждаться', 'will'], must: ['či', 'должен', 'быть должным', 'will'], love: ['ba', 'любить', 'любить делать', 'will'], try: ['na', 'пробовать', 'пробовать', 'will'],
  start: ['ti', 'начинать', 'начинать', 'phase'], now: ['pu', 'сейчас', 'как раз сейчас', 'phase'], still: ['wu', 'всё.ещё', 'всё ещё', 'phase'], again: ['gi', 'снова', 'снова', 'phase'], done: ['ðu', 'закончить', 'уже закончить', 'phase'], stop: ['zu', 'перестать', 'перестать', 'phase'], become: ['ca', 'стать', 'становиться', 'phase'], almost: ['sa', 'почти', 'почти', 'phase'],
  self: ['mu', 'себя', 'самого себя', 'part'], each: ['zi', 'друг.друга', 'друг друга', 'part'], together: ['ji', 'вместе', 'вместе', 'part'], for: ['fa', 'для', 'для кого-то', 'part'], cause: ['da', 'заставить', 'заставлять', 'part'], tell: ['ði', 'велеть', 'велеть', 'part'],
  well: ['za', 'хорошо', 'хорошо', 'degree'], very: ['ga', 'очень', 'очень', 'degree'], too: ['ča', 'слишком', 'слишком', 'degree'], bit: ['bi', 'чуть-чуть', 'чуть-чуть', 'degree'], fierce: ['xi', 'яростно', 'яростно', 'degree'], seem: ['si', 'казаться', 'казаться', 'degree'], poor: ['šu', 'бедняга', '«бедняга»', 'degree'],
  neg: ['ša', 'не', 'не', 'neg'], nom: ['ni', 'тот.кто', 'тот, кто', 'v2n'],
  today: ['wa', 'сегодня', 'сегодня', 'tense'], recent: ['ri', 'недавно', 'недавно', 'tense'], long: ['ŋu', 'давно', 'давно', 'tense'], fut: ['fi', 'буд', 'будущее', 'tense'],
  see: ['cu', 'видел', 'вижу сам', 'ev'], say: ['la', 'говорят', 'говорят', 'ev'], guess: ['ši', 'похоже', 'похоже, что', 'ev'], ask: ['di', 'ВОПРОС', 'вопрос', 'ev'],
  b1: ['mi', 'меня', 'меня, мне', 'obj'], b2: ['ci', 'тебя', 'тебя, тебе', 'obj'], b3: ['lu', 'его', 'его, её, это', 'obj'], b1p: ['pi', 'нас', 'нас, нам', 'obj'], b2p: ['ču', 'вас', 'вас, вам', 'obj'], b3p: ['ru', 'их', 'их, им', 'obj'],
  s1: ['ta', 'я', 'я', 'subj'], s2: ['ki', 'ты', 'ты', 'subj'], s1p: ['tu', 'мы', 'мы', 'subj'], s2p: ['ku', 'вы', 'вы', 'subj'], s3p: ['ra', 'они', 'они', 'subj'],
  when: ['bu', 'когда', 'когда', 'link'], if: ['ŋa', 'если', 'если', 'link'], since: ['fu', 'потому.что', 'потому что', 'link'], so: ['θa', 'чтобы', 'чтобы', 'link'], though: ['xa', 'хотя', 'хотя', 'link'], and: ['ju', 'и', 'и, затем', 'link']
};
const GROUPS = { size: 'Размер', n2v: 'Имя становится глаголом', will: 'Желание и возможность', phase: 'Ход действия', part: 'Участники', degree: 'Степень и оценка', neg: 'Отрицание', v2n: 'Глагол становится именем', owner: 'Чей', num: 'Число', case: 'Падеж', tense: 'Время', ev: 'Источник знания, вопрос', obj: 'Кого, кому', subj: 'Кто', link: 'Союз' };
const NONE = { owner: 'ничей', num: 'один', case: 'абсолютив', tense: 'настоящее', ev: 'не указан', obj: 'не назван', subj: 'он, она, оно', link: 'нет' };
const ids = g => Object.keys(AFF).filter(k => AFF[k][3] === g);
const PIECES = ['will', 'phase', 'part', 'degree', 'neg'], END_N = ['owner', 'num', 'case'], END_V = ['tense', 'ev', 'obj', 'subj', 'link'], DIR = ['loc', 'all', 'abl', 'per'];

// [слово, значение, тип, место]; типы: n имя, t глагол с объектом, v глагол без объекта, s состояние
const LEX = [
  ['θaku', 'есть', 't'], ['kušu', 'видеть', 't'], ['naθi', 'идти', 'v'], ['suna', 'спать', 'v'], ['ðamu', 'говорить', 'v'], ['laŋa', 'быть большим', 's'], ['cibu', 'быть маленьким', 's'],
  ['miwu', 'кошка', 'n'], ['wira', 'человек', 'n'], ['tiða', 'дом', 'n'], ['lufa', 'рыба', 'n'], ['jalu', 'вода', 'n'],
  ['mula', 'нутро', 'n', 'внутри'], ['šaxa', 'кожа', 'n', 'снаружи'], ['sima', 'лицо', 'n', 'перед'], ['ðuka', 'спина', 'n', 'за'], ['čaŋa', 'темя', 'n', 'над'], ['tipu', 'стопа', 'n', 'под'], ['fata', 'ладонь', 'n', 'на'], ['jiba', 'бок', 'n', 'рядом'], ['zizu', 'зубы', 'n', 'между'], ['pubu', 'пупок', 'n', 'посреди'], ['giku', 'колено', 'n', 'за углом'], ['batu', 'сердце', 'n', 'слева'], ['xiŋa', 'печень', 'n', 'справа'],
  ['cuwa', 'глаз', 'n'], ['laxu', 'ухо', 'n'], ['šini', 'нос', 'n'], ['ðimu', 'рот', 'n'], ['dasi', 'рука', 'n'], ['θiga', 'живот', 'n'], ['čika', 'кость', 'n'], ['wudu', 'лёгкие', 'n'], ['naru', 'язык', 'n'], ['biθu', 'палец', 'n'],
  ['θura', 'кровь', 'n'], ['lita', 'таз', 'n'], ['kala', 'нога', 'n'], ['ðaki', 'пятка', 'n'], ['wima', 'глотка', 'n'], ['suba', 'кулак', 'n'], ['maru', 'тень', 'n'], ['walu', 'вдох', 'n'], ['rina', 'ноготь', 'n'], ['ŋuda', 'пуповина', 'n'], ['fiša', 'лоб', 'n'],
  ['buxa', 'веко', 'n'], ['ŋaru', 'сустав', 'n'], ['fuli', 'позвоночник', 'n'], ['xami', 'шрам', 'n'], ['juna', 'сухожилие', 'n'],
  ['θigalu', 'голод', 'n'], ['cuwana', 'свидетель', 'n'], ['šinimu', 'запах', 'n'], ['mulana', 'душа', 'n']
];
const DIGITS = 'nibi rudu zaŋu cupa puxu kina rilu wuka dama liða θaba'.split(' ');
const POINTS = ['мизинец', 'безымянный', 'средний', 'указательный', 'большой палец', 'запястье', 'предплечье', 'локоть', 'плечо', 'ключица', 'грудина'];

const form = (S, id) => (S.aff && S.aff[id]) ?? AFF[id][0];
const clean = s => String(s).normalize('NFC').toLowerCase().normalize('NFD').replace(/\u0301/g, '').normalize('NFC').replace(/[^\p{L}]/gu, '');
const syl = w => String(w).match(/[^aiu]*[aiu]|[^aiu]+$/g) || [];
const accent = w => { const s = syl(w); if (s.length < 2) return w; const i = s.length - 2; s[i] = s[i].replace(/[aiu]/, v => v + '\u0301'); return s.join('').normalize('NFC'); };
// Что не так с формой по звуковым правилам; '' если всё в порядке
function badForm(w, suffix) {
  if (!w) return 'пустая форма';
  const un = [...new Set([...w].filter(c => !CONS.includes(c) && !VOW.includes(c)))];
  if (un.length) return 'нет таких звуков: ' + un.join(', ');
  if (!/^[^aiu]?[aiu]([^aiu][aiu])*$/.test(w)) return 'слоги должны быть вида (C)V';
  const n = syl(w).length;
  if (!suffix && (n < 2 || n > 3)) return 'в корне 2–3 слога';
  return '';
}

// ---------- слово ----------
// W: {inc, root, place, dir, chain[], owner, num, case, tense, ev, obj, subj, link}; inc, root, place – сами слова
const entry = (S, f) => S.lex.find(r => r[0] === f) || (S.digits.includes(f) ? [f, POINTS[S.digits.indexOf(f)] + '; ' + (S.digits.indexOf(f) + 1), 'n'] : null);
const isN = (S, f) => { const e = entry(S, f); return !e || e[2] === 'n'; };
// Часть речи после цепочки или null, если порядок невозможен
function category(chain, startN) {
  let N = startN, fresh = startN;
  for (const id of chain) {
    const g = AFF[id]?.[3];
    if (g === 'size') { if (!N || !fresh) return null; fresh = false; }
    else if (g === 'n2v') { if (!N) return null; N = false; }
    else if (g === 'v2n') { if (N) return null; N = fresh = true; }
    else if (PIECES.includes(g)) { if (N) return null; }
    else return null;
  }
  return N ? 'N' : 'V';
}
function build(S, W) {
  const m = [], startN = isN(S, W.root), a = id => ({ f: form(S, id), g: AFF[id][1], label: AFF[id][2], id });
  const r = (f, k) => { const e = entry(S, f); return { f, g: e ? e[1].split(';')[0].replace(/ /g, '.') : '?', label: e ? e[1] : 'нет в словаре', root: true, id: k }; };
  if (!startN && W.inc) m.push(r(W.inc, 'inc'));
  m.push(r(W.root, 'root'));
  if (!startN && W.place) { const e = entry(S, W.place); m.push({ ...r(W.place, 'place'), label: e && e[3] ? `${e[1]}: ${e[3]}` : e ? e[1] : '?' }, { ...a(W.dir || 'loc'), id: 'dir' }); }
  (W.chain || []).forEach((id, i) => m.push({ ...a(id), chain: i }));
  const cat = category(W.chain || [], startN);
  for (const k of cat === 'N' ? END_N : END_V) if (W[k]) m.push(a(W[k]));
  const text = m.map(x => x.f).join('');
  return { morphs: m, cat, text, accent: accent(text), split: m.map(x => x.f).join('-'), gloss: m.map(x => x.g).join('-'), syl: syl(text).length };
}

// ---------- разбор ----------
function parse(S, word, max = 6) {
  const w = clean(word), out = [], seen = new Set();
  const at = (i, id) => { const f = form(S, id); return f && w.startsWith(f, i) ? i + f.length : -1; };
  const nouns = [...new Set([...S.lex.filter(r => r[2] === 'n').map(r => r[0]), ...S.digits])].filter(Boolean), verbs = S.lex.filter(r => r[2] !== 'n' && r[0]).map(r => r[0]);
  const add = W => { const k = JSON.stringify(W); if (!seen.has(k)) { seen.add(k); out.push(W); } };
  const ends = (i, W, groups) => {
    if (i === w.length) add(W);
    groups.forEach((g, k) => ids(g).forEach(id => { const j = at(i, id); if (j > 0) ends(j, { ...W, [g]: id }, groups.slice(k + 1)); }));
  };
  const step = (i, W, id, next) => { const j = at(i, id); if (j > 0) next(j, { ...W, chain: [...W.chain, id] }); };
  const N = (i, W, size) => {
    ends(i, W, END_N);
    if (S.digits.includes(W.root) && !W.chain.length && w.slice(i) === form(S, 'done')) add({ ...W, far: true });
    if (size) ids('size').forEach(id => step(i, W, id, (j, X) => N(j, X, false)));
    ids('n2v').forEach(id => step(i, W, id, V));
  };
  const V = (i, W) => {
    ends(i, W, END_V);
    PIECES.forEach(g => ids(g).forEach(id => step(i, W, id, V)));
    step(i, W, 'nom', (j, X) => N(j, X, true));
  };
  const VR = (i, W) => {
    V(i, W);
    S.lex.filter(r => r[3] && w.startsWith(r[0], i)).forEach(r => DIR.forEach(d => { const j = at(i + r[0].length, d); if (j > 0) V(j, { ...W, place: r[0], dir: d }); }));
  };
  for (const n of nouns) if (w.startsWith(n)) {
    N(n.length, { root: n, chain: [] }, true);
    for (const v of verbs) if (w.startsWith(v, n.length)) VR(n.length + v.length, { inc: n, root: v, chain: [] });
  }
  for (const v of verbs) if (w.startsWith(v)) VR(v.length, { root: v, chain: [] });
  const cost = W => build(S, W).morphs.length;
  return out.sort((a, b) => cost(a) - cost(b)).slice(0, max);
}
const show = (S, W) => W.far ? (b => ({ ...b, morphs: [...b.morphs, { f: form(S, 'done'), g: 'обратная.сторона', label: 'обратная сторона', id: 'far' }], text: b.text + form(S, 'done'), split: b.split + '-' + form(S, 'done'), gloss: b.gloss + '-обратная.сторона' }))(build(S, W)) : build(S, W);
function analyse(S, text) {
  const words = String(text).split(/\s+/).map(raw => ({ raw, w: clean(raw) })).filter(x => x.w).map(x => { const p = parse(S, x.w); return { ...x, parses: p, best: p[0] ? show(S, p[0]) : null }; });
  const ok = words.filter(x => x.best), m = ok.reduce((n, x) => n + x.best.morphs.length, 0);
  return { words, known: ok.length, morphs: m, index: ok.length ? m / ok.length : 0, longest: Math.max(0, ...ok.map(x => x.best.morphs.length)) };
}
const synthType = x => !x ? '' : x < 2 ? 'аналитический' : x < 3 ? 'синтетический' : 'полисинтетический';

// ---------- фраза: глагол – дополнение – подлежащее ----------
const SUBJ = { p1: 's1', p2: 's2', p3: '', p1p: 's1p', p2p: 's2p', p3p: 's3p' }, OBJ = { p1: 'b1', p2: 'b2', p3: 'b3', p1p: 'b1p', p2p: 'b2p', p3p: 'b3p' };
// q: {s, sn, v, piece, neg, tense, ev, o, on, how: inc|su|lu, place, dir, ground, link}; s, o – слово или p1…p3p
function sentence(S, q) {
  const notes = [], ve = entry(S, q.v), W = { root: q.v, chain: [] };
  if (!ve) return { words: [], notes: ['В словаре нет глаголов.'], text: '' };
  if (q.piece) W.chain.push(q.piece);
  if (q.neg) W.chain.push('neg');
  Object.assign(W, { tense: q.tense, ev: q.ev, link: q.link });
  const np = (f, num, cs, extra) => build(S, { root: f, chain: [], num, case: cs, ...extra });
  const adds = ['for', 'cause', 'tell'].includes(q.piece), takes = ve[2] === 't' || adds, sPron = q.s in SUBJ;
  let O = [], P = [], erg = false;
  if (q.o && takes) {
    if (q.o in OBJ) { W.obj = OBJ[q.o]; erg = true; }
    else {
      const how = adds ? 'lu' : q.how;
      if (adds && q.how !== 'lu') notes.push('Окончание объекта здесь называет того, для кого или кем это делается, поэтому он определённый.');
      if (how === 'inc') { W.inc = q.o; if (q.on) notes.push('Имя внутри глагола теряет число и падеж.'); }
      else if (how === 'su') O = [np(q.o, q.on, 'ins')];
      else { W.obj = q.on ? 'b3p' : 'b3'; O = [np(q.o, q.on)]; erg = true; }
    }
  } else if (q.o) notes.push('Этот глагол не берёт дополнения. Добавьте кусочек «для кого-то», «заставлять» или «велеть».');
  if (q.place) {
    if (!W.obj && !O.length) {
      Object.assign(W, { place: q.place, dir: q.dir });
      if (q.ground) { W.obj = 'b3'; O = [np(q.ground)]; erg = true; notes.push('Место вошло в глагол, а предмет стал объектом.'); }
    } else {
      P = [np(q.place, '', q.dir, q.ground ? { owner: 'o3' } : {})]; if (q.ground) P.push(np(q.ground, '', 'erg'));
      notes.push('Объект уже есть, поэтому место стоит отдельно. В грамматике не сказано, где именно; здесь оно в конце.');
    }
  } else if (q.ground) { P = [np(q.ground, '', q.dir)]; }
  if (sPron) W.subj = SUBJ[q.s]; else if (q.sn === 'pl') W.subj = 's3p';
  const Sj = sPron ? [] : [np(q.s, q.sn, erg ? 'erg' : '')];
  notes.unshift(sPron ? 'Местоимение не нужно: лицо видно по глаголу.' : erg ? 'У глагола есть объект, поэтому деятель стоит в эргативе.' : 'Определённого объекта нет, поэтому подлежащее в абсолютиве.');
  const words = [build(S, W), ...O, ...Sj, ...P], t = words.map(w => w.text).join(' ');
  return { words, notes, text: t[0].toUpperCase() + t.slice(1) + (q.link ? ',' : q.ev === 'ask' ? '?' : '.') };
}

// ---------- счёт ----------
const LAP = 21, MAXN = 21 * 21 + 20;
const point = k => ({ idx: (k <= 11 ? k : 22 - k) - 1, far: k > 11 });
function numeral(S, n) {
  const one = k => { const p = point(k); return S.digits[p.idx] + (p.far ? form(S, 'done') : ''); };
  if (n < 1 || n > MAXN) return [];
  const laps = Math.floor(n / LAP), rest = n % LAP, out = [];
  if (laps > 1) out.push({ w: laps === LAP ? 'wira' : one(laps), v: laps });
  if (laps) out.push({ w: 'wira', v: LAP });
  if (rest) out.push({ w: one(rest), v: rest });
  return out;
}
function readNumber(S, text) {
  const t = String(text).split(/\s+/).map(clean).filter(Boolean), one = w => { if (w === 'wira') return LAP; let i = S.digits.indexOf(w); if (i >= 0) return i + 1; const d = form(S, 'done'); if (w.endsWith(d)) { i = S.digits.indexOf(w.slice(0, -d.length)); if (i >= 0 && i < 10) return 21 - i; } return null; };
  if (!t.length || t.length > 3) return null;
  const v = t.map(one); if (v.includes(null)) return null;
  if (t.length === 1) return v[0];
  if (t.length === 3) return t[1] === 'wira' && v[2] < LAP ? v[0] * LAP + v[2] : null;
  return t[1] === 'wira' ? v[0] * LAP : t[0] === 'wira' ? LAP + v[1] : null;
}

// ---------- слоги, корни, история ----------
function grid(S) {
  const g = {};
  for (const id in AFF) { const f = form(S, id); (g[f] = g[f] || []).push(id); }
  return g;
}
function randomRoot(n, rnd = Math.random) { let w = ''; const p = a => a[Math.floor(rnd() * a.length)]; for (let i = 0; i < n; i++) w += p(CONS) + p(VOW); return w; }
const rootCount = n => (CONS.length + 1) * 3 * Math.pow(CONS.length * 3, n - 1);
const LAWS = [
  ['Придыхательные стали щелевыми', w => w.replace(/tʰ/g, 'θ').replace(/dʰ/g, 'ð').replace(/pʰ/g, 'f').replace(/kʰ/g, 'x')],
  ['Перед e и j согласные смягчились', w => w.replace(/[tks](?=[ej])/g, c => ({ t: 'c', k: 'č', s: 'š' })[c]).replace(/([^aeiou])j/g, '$1')],
  ['Пять гласных сжались в три', w => w.replace(/e/g, 'i').replace(/o/g, 'u')],
  ['Конечные согласные отпали', w => w.replace(/[^aiu]+$/, '')]
];
function evolve(old) {
  let w = String(old).toLowerCase().replace(/([tdpk])h/g, '$1ʰ').replace(/[^\p{L}ʰ]/gu, ''); const steps = [{ w, law: 'Древняя форма' }];
  for (const [law, f] of LAWS) { const n = f(w); if (n !== w) steps.push({ w: n, law }); w = n; }
  return { steps, w, bad: w ? badForm(w, true) : '' };
}

const api = { CONS, VOW, AFF, GROUPS, NONE, ids, PIECES, END_N, END_V, DIR, LEX, DIGITS, POINTS, form, clean, syl, accent, badForm, entry, isN, category, build, parse, show, analyse, synthType, sentence, LAP, MAXN, point, numeral, readNumber, grid, randomRoot, rootCount, evolve };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
