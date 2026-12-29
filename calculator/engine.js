// Расчётная часть калькулятора: звуки, сборка слов, фраза, числа, индекс синтеза.
// Работает и в браузере (window.Engine), и в Node (require) для тестов.
(function (root) {
'use strict';

// Паспорт. Названия признаков и вариантов совпадают с «Конструктором конланга», чтобы разбирать его скопированный текст.
const FEATURES = [
  ['cons', 'Сколько согласных', ['Мало, 6–14', 'Скорее мало, 15–18', 'Средне, 19–25', 'Скорее много, 26–33', 'Много, 34 и больше'], 2],
  ['vow', 'Сколько гласных', ['Мало, 2–4', 'Средне, 5–6', 'Много, 7–14'], 1],
  ['syl', 'Слог', ['Простой: (C)V', 'Умеренно сложный', 'Сложный'], 1],
  ['stress', 'Место ударения', ['Не фиксировано', 'Первый слог', 'Второй слог', 'Третий слог', 'Третий от конца', 'Предпоследний слог', 'Последний слог'], 5],
  ['rare', 'Необычные согласные', ['Нет', 'Щелчки', 'Губно-велярные', 'Фарингальные', 'Межзубные θ, ð', 'Щелчки, фарингальные и θ', 'Фарингальные и θ'], 0],
  ['fuse', 'Как грамматика крепится к слову', ['Только присоединение', 'Только изоляция', 'Только тон', 'Тон и изоляция', 'Тон и присоединение', 'Чередование и присоединение', 'Изоляция и присоединение'], 6],
  ['aff', 'Приставки или суффиксы', ['Почти нет аффиксов', 'В основном суффиксы', 'Чуть больше суффиксов', 'Поровну', 'Чуть больше приставок', 'В основном приставки'], 2],
  ['cases', 'Сколько падежей', ['Нет падежей', '2 падежа', '3 падежа', '4 падежа', '5 падежей', '6–7 падежей', '8–9 падежей', '10 и больше', 'Только пограничные'], 2],
  ['gender', 'Роды и классы', ['Нет', 'Два', 'Три', 'Четыре', 'Пять и больше'], 0],
  ['past', 'Прошедшее время', ['Есть, одно', 'Есть, 2–3 степени', 'Есть, 4 и больше', 'Нет'], 0],
  ['neg', 'Отрицание', ['Аффикс', 'Частица', 'Вспомогательный глагол', 'Слово: глагол или частица, неясно', 'То слово, то аффикс', 'Двойное'], 1],
  ['subj', 'Где живёт «я»', ['Обязательное местоимение', 'Аффикс на глаголе', 'Клитика на любом слове', 'Местоимение на особом месте', 'Можно опустить', 'Смешанный тип'], 1],
  ['order', 'Порядок слов', ['SOV', 'SVO', 'VSO', 'VOS', 'OVS', 'OSV', 'Нет основного'], 0],
  ['adp', 'Предлог или послелог', ['Послелоги', 'Предлоги', 'Внутри группы', 'Нет основного', 'Нет совсем'], 0],
  ['align', 'Кто отмечен падежом', ['Нейтральная', 'Номинатив – аккузатив', 'Отмеченный номинатив', 'Эргативная', 'Трёхчастная', 'Активная'], 1],
  ['count', 'Счёт', ['Десятками', 'Двадцатками и десятками', 'Только двадцатками', 'Другая основа', 'По частям тела', 'Ограниченный'], 0]
].map(([id, name, opts, def]) => ({ id, name, opts, def }));

const defaultPassport = () => Object.fromEntries(FEATURES.map(f => [f.id, f.def]));
const norm = s => s.toLowerCase().replace(/[–—−]/g, '-').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
function parsePassport(text) {
  const found = {}, missed = [];
  for (const line of String(text).split('\n')) {
    const l = norm(line);
    const f = FEATURES.find(f => l.startsWith(norm(f.name) + ':'));
    if (!f) continue;
    const v = l.slice(norm(f.name).length + 1).trim();
    const i = f.opts.findIndex(o => norm(o) === v);
    if (i >= 0) found[f.id] = i; else missed.push(f.name);
  }
  return { found, missed };
}

// ---------- Звуки ----------
const CONS = 'm n p t k s l r j w h b d ɡ f v z ʃ ʒ x t͡ʃ ŋ ʔ q ɲ ɣ β t͡s d͡z d͡ʒ pʰ tʰ kʰ ʎ ɬ pʼ tʼ kʼ χ ʁ'.split(' ');
const VOW = 'a i u e o ɛ ɔ y ø'.split(' ');
const RARE = [[], ['ǀ', 'ǃ', 'ǁ'], ['k͡p', 'ɡ͡b'], ['ʕ', 'ħ'], ['θ', 'ð'], ['ǃ', 'ʕ', 'θ'], ['ʕ', 'θ']];
const VLETTERS = 'aeiouyøœæɐɑɒɔəɘɛɜɞɤɨɪɯɵʉʊʌʏаеёиоуыэюя';
const LIQUID = 'l r j w ɹ ɾ ɻ ɭ ʎ ʁ'.split(' ');
const RANGE = { cons: [[6, 14], [15, 18], [19, 25], [26, 33], [34, 99]], vow: [[2, 4], [5, 6], [7, 14]] };
function inventory(P) {
  const r = RARE[P.rare];
  return { cons: CONS.slice(0, [8, 16, 22, 30, 40][P.cons] - r.length).concat(r), vows: VOW.slice(0, [3, 5, 9][P.vow]) };
}
const splitList = s => [...new Set(String(s).normalize('NFC').split(/[\s,;/]+/).filter(Boolean))];

function segment(word, inv) {
  const all = [...inv.cons, ...inv.vows].sort((a, b) => b.length - a.length);
  const w = String(word).normalize('NFC').toLowerCase().replace(/g/g, inv.cons.includes('g') ? 'g' : 'ɡ').replace(/[^\p{L}\p{M}ʼǀǁǂǃˀ\u0361]/gu, '');
  const out = [];
  let i = 0;
  while (i < w.length) {
    let s = all.find(x => w.startsWith(x, i));
    const known = !!s;
    if (!s) s = String.fromCodePoint(w.codePointAt(i));
    i += s.length;
    // диакритика и надстрочные знаки остаются при своём звуке
    while (i < w.length && /[\p{M}ʰʲʷˠˤʼː\u0361]/u.test(w[i])) { const tie = w[i] === '\u0361'; s += w[i++]; if (tie && i < w.length) s += w[i++]; }
    out.push({ s, v: inv.vows.includes(s) || (!inv.cons.includes(s) && VLETTERS.includes(s.normalize('NFD')[0])), known });
  }
  return out;
}

const cluster = (a, b) => !LIQUID.includes(a.s) && LIQUID.includes(b.s); // «пра», «кла»
// Сколько согласных максимум и где вставлять гласный. Возвращает место вставки внутри цепочки или -1.
function breakAt(run, where, syl) {
  const n = run.length;
  if (syl === 0) return n > 1 || where === 'end' || where === 'only' ? 1 : -1;
  const lim = syl === 1
    ? { start: n >= 2 && cluster(run[0], run[1]) ? 2 : 1, mid: n >= 3 && cluster(run[n - 2], run[n - 1]) ? 3 : 2, end: 1, only: 0 }[where]
    : { start: 3, mid: 5, end: 2, only: 0 }[where];
  if (n <= lim) return -1;
  if (where === 'only') return n;
  const max = where === 'end' ? n - 1 : where === 'mid' ? (syl === 1 ? 2 : 3) : 1;
  const min = where === 'end' ? n - 1 : 1;
  for (let i = max; i >= min; i--) if (i < n && run[i].m !== run[i - 1].m) return i; // охотнее на стыке морфем
  return max;
}
// morphs: [{f, root, ...}] -> цепочка звуков с номером морфемы (m) и пометкой вставки (ins)
function join(morphs, L) {
  let segs = [];
  morphs.forEach((m, i) => segment(m.f, L).forEach(s => segs.push({ ...s, m: i })));
  const ep = L.ep || L.vows[0] || 'a', glide = L.glide || 'j';
  for (let i = 1; i < segs.length; i++) {
    if (segs[i].v && segs[i - 1].v && segs[i].m !== segs[i - 1].m) {
      if (L.hiatus === 'glide') segs.splice(i++, 0, { s: glide, v: false, m: segs[i - 1].m, ins: true, known: true });
      else if (L.hiatus === 'drop') segs.splice(--i, 1);
    }
  }
  for (let guard = 0; guard < 200; guard++) {
    let done = true;
    for (let i = 0; i < segs.length;) {
      if (segs[i].v) { i++; continue; }
      let j = i; while (j < segs.length && !segs[j].v) j++;
      const where = i === 0 && j === segs.length ? 'only' : i === 0 ? 'start' : j === segs.length ? 'end' : 'mid';
      const b = breakAt(segs.slice(i, j), where, L.syl);
      if (b >= 0) { segs.splice(i + b, 0, { s: ep, v: true, m: segs[i + b - 1].m, ins: true, known: true }); done = false; break; }
      i = j;
    }
    if (done) break;
  }
  return segs;
}
function syllables(segs, syl) {
  const nuc = segs.map((s, i) => s.v ? i : -1).filter(i => i >= 0);
  if (!nuc.length) return segs.length ? [segs] : [];
  const cuts = [0];
  for (let k = 1; k < nuc.length; k++) {
    const a = nuc[k - 1] + 1, b = nuc[k], n = b - a;
    let onset = Math.min(n, 1);
    if (syl > 0 && n >= 2 && cluster(segs[b - 2], segs[b - 1])) onset = 2;
    if (syl === 2 && n - onset > 2) onset = Math.min(3, n - 2);
    cuts.push(b - onset);
  }
  return cuts.map((c, i) => segs.slice(c, cuts[i + 1] ?? segs.length));
}
const stressIndex = (n, stress) => n < 1 || stress === 0 ? -1
  : [0, 0, 1, 2, n - 3, n - 2, n - 1].map(i => Math.max(0, Math.min(n - 1, i)))[stress];
function word(morphs, L) {
  const kept = morphs.filter(m => m.f);
  const segs = join(kept, L), syl = syllables(segs, L.syl), st = stressIndex(syl.length, L.stress);
  return {
    morphs: kept, segs, syl, stress: st,
    text: segs.map(s => s.s).join(''),
    ipa: syl.map((x, i) => (i === st && syl.length > 1 ? 'ˈ' : i ? '.' : '') + x.map(s => s.s).join('')).join(''),
    split: kept.map((_, i) => segs.filter(s => s.m === i).map(s => s.s).join('')).join('-'),
    gloss: kept.map(m => m.g).join('-')
  };
}

function budget(nC, nV, nL, syl) {
  const C = nC, l = Math.min(nL, nC);
  const on = [1 + C, 1 + C + (C - l) * l, 1 + C + C * C + C * C * C][syl];
  const cod = [1, 1 + C, 1 + C + C * C][syl];
  return on * nV * cod;
}
const minSyllables = (s, target, load) => { if (s < 2) return Infinity; let n = 1; while (Math.pow(s, n) * load < target && n < 99) n++; return n; };
const countLiquids = cons => cons.filter(c => LIQUID.includes(c)).length;

function randomRoot(nSyl, inv, syl, rnd = Math.random) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  const liq = inv.cons.filter(c => LIQUID.includes(c)), hard = inv.cons.filter(c => !LIQUID.includes(c));
  let out = '';
  for (let i = 0; i < nSyl; i++) {
    if (syl > 0 && liq.length && hard.length && rnd() < .15) out += pick(hard) + pick(liq);
    else if (i || rnd() < .85) out += pick(inv.cons) || '';
    out += pick(inv.vows) || '';
    if (syl > 0 && rnd() < (i === nSyl - 1 ? .45 : .2)) out += pick(inv.cons) || '';
  }
  return out;
}

// ---------- Морфология ----------
// id: [глосса, название, форма-пример]
const AFFIX = {
  SG: ['SG', 'единственное', ''], PL: ['PL', 'множественное', 'ka'],
  P0: ['', 'ничей', ''], P1: ['1POSS', 'мой', 'mi'], P2: ['2POSS', 'твой', 'su'], P3: ['3POSS', 'его, её', 'na'],
  G1: ['I', 'класс I', ''], G2: ['II', 'класс II', 'u'], G3: ['III', 'класс III', 'i'], G4: ['IV', 'класс IV', 'lu'], G5: ['V', 'класс V', 'ra'],
  BASE: ['', 'основа', ''], NOM: ['NOM', 'именительный', ''], NOMM: ['NOM', 'именительный отмеченный', 's'], ABS: ['ABS', 'абсолютив', ''], INTR: ['INTR', 'непереходный', ''],
  ACC: ['ACC', 'винительный', 'n'], ACC0: ['ACC', 'винительный без показателя', ''], ERG: ['ERG', 'эргатив', 'k'], AGT: ['AGT', 'деятель', 'k'], PAT: ['PAT', 'испытывающий', 'n'],
  GEN: ['GEN', 'родительный: чей', 'ru'], DAT: ['DAT', 'дательный: кому', 'lu'], LOC: ['LOC', 'местный: где', 'ti'], INS: ['INS', 'орудный: чем', 'mu'], ABL: ['ABL', 'исходный: откуда', 'pa'],
  ALL: ['ALL', 'направительный: куда', 'si'], COM: ['COM', 'совместный: с кем', 'nu'], PRIV: ['PRIV', 'лишительный: без чего', 'tu'], ESS: ['ESS', 'назначительный: в роли', 'la'], PERL: ['PERL', 'продольный: через', 'ri'],
  V0: ['', 'обычный', ''], PASS: ['PASS', 'пассив', 'ta'], CAUS: ['CAUS', 'каузатив: заставить', 'mu'],
  IPFV: ['', 'без вида', ''], PFV: ['PFV', 'завершённый', 'pi'], HAB: ['HAB', 'обычно, часто', 'lu'],
  AFF: ['', 'утверждение', ''], NEG: ['NEG', 'отрицание', 'pa'],
  PRS: ['PRS', 'настоящее', ''], PST: ['PST', 'прошедшее', 'si'], PST1: ['PST1', 'прошедшее недавнее', 'si'], PST2: ['PST2', 'прошедшее вчера', 'sa'], PST3: ['PST3', 'прошедшее давнее', 'ku'], PST4: ['PST4', 'прошедшее древнее', 'kula'], FUT: ['FUT', 'будущее', 'ra'],
  IND: ['', 'изъявительное', ''], IMP: ['IMP', 'повеление', 'hu'], COND: ['COND', 'условие', 'nu'],
  '1SG': ['1SG', 'я', 'm'], '2SG': ['2SG', 'ты', 's'], '3SG': ['3SG', 'он, она', ''], '1PL': ['1PL', 'мы', 'mun'], '2PL': ['2PL', 'вы', 'sun'], '3PL': ['3PL', 'они', 'n']
};
const FREE = { // отдельные слова
  W1SG: ['1SG', 'я', 'mina'], W2SG: ['2SG', 'ты', 'sina'], W3SG: ['3SG', 'он, она', 'tana'], W1PL: ['1PL', 'мы', 'minaka'], W2PL: ['2PL', 'вы', 'sinaka'], W3PL: ['3PL', 'они', 'tanaka'],
  WNEG: ['NEG', 'не (отдельное слово)', 'ma'], WIN: ['in', 'в, на (предлог или послелог)', 'ti']
};
function caseList(P) {
  if (P.cases === 0) return [];
  if (P.cases === 8) return ['BASE', 'LOC', 'INS', 'ABL', 'ALL'];
  const core = [['BASE'], ['NOM', 'ACC'], ['ACC0', 'NOMM'], ['ABS', 'ERG'], ['INTR', 'ERG', 'ACC'], ['AGT', 'PAT']][P.align];
  const total = [0, 2, 3, 4, 5, 6, 8, 12][P.cases];
  const obl = ['GEN', 'DAT', 'LOC', 'INS', 'ABL', 'ALL', 'COM', 'PRIV', 'ESS', 'PERL'];
  return core.concat(obl.slice(0, Math.max(0, total - core.length)));
}
const PREFIXED = [[], [], ['pers'], ['pers', 'neg', 'poss', 'cls'], ['pers', 'neg', 'tense', 'poss', 'cls', 'num'], ['cls', 'num', 'poss', 'case', 'val', 'asp', 'neg', 'tense', 'mood', 'pers']];
// Ячейки слова от корня наружу. S: {P, forms, off, place, custom}
function slots(S, kind) {
  const P = S.P;
  const base = kind === 'n' ? [
    ['cls', 'Класс', ['G1', 'G2', 'G3', 'G4', 'G5'].slice(0, [0, 2, 3, 4, 5][P.gender])],
    ['num', 'Число', ['SG', 'PL']],
    ['poss', 'Чей', ['P0', 'P1', 'P2', 'P3']],
    ['case', 'Падеж', caseList(P)]
  ] : [
    ['val', 'Залог', ['V0', 'PASS', 'CAUS']],
    ['asp', 'Вид', ['IPFV', 'PFV', 'HAB']],
    ['neg', 'Отрицание', [0, 4, 5].includes(P.neg) ? ['AFF', 'NEG'] : []],
    ['tense', 'Время', ['PRS', ...[['PST'], ['PST1', 'PST2', 'PST3'], ['PST1', 'PST2', 'PST3', 'PST4'], []][P.past], 'FUT']],
    ['mood', 'Наклонение', ['IND', 'IMP', 'COND']],
    ['pers', 'Лицо', [1, 5].includes(P.subj) ? ['3SG', '1SG', '2SG', '1PL', '2PL', '3PL'] : []]
  ];
  const auto = id => P.fuse === 1 || P.fuse === 3 || P.aff === 0 || (P.fuse === 6 && id === 'mood') ? 'sep' : PREFIXED[P.aff].includes(id) ? 'pre' : 'suf';
  const all = base.filter(b => b[2].length).map(([id, name, ids]) => ({
    id, name, auto: auto(id), opts: ids.map(k => ({ id: k, g: AFFIX[k][0], label: AFFIX[k][1], f: S.forms[k] ?? AFFIX[k][2] }))
  }));
  for (const c of S.custom || []) if (c.kind === kind) all.push({ id: c.id, name: c.name, custom: true, auto: auto(c.id), opts: [{ id: c.id + '0', g: '', label: 'нет', f: '' }, { id: c.id + '1', g: c.g, label: c.name, f: S.forms[c.id + '1'] ?? c.f }] });
  return all.map(s => ({ ...s, on: !(S.off || {})[s.id], place: (S.place || {})[s.id] || s.auto }));
}
const formCount = (S, kind) => slots(S, kind).filter(s => s.on).reduce((n, s) => n * s.opts.length, 1);
function build(S, kind, rootForm, rootGloss, picks) {
  const pre = [], suf = [], sep = [];
  for (const s of slots(S, kind)) {
    if (!s.on) continue;
    const o = s.opts.find(o => o.id === picks[s.id]) || s.opts[0];
    if (!o.f) continue;
    const m = { f: o.f, g: o.g, slot: s.id, label: o.label };
    if (s.place === 'pre') pre.unshift(m); else if (s.place === 'suf') suf.push(m); else sep.push([m]);
  }
  return [[...pre, { f: rootForm, g: rootGloss, root: true, slot: 'root', label: rootGloss }, ...suf], ...sep];
}
function clashes(S) {
  const out = [];
  for (const kind of ['n', 'v']) for (const s of slots(S, kind)) {
    if (!s.on) continue;
    const seen = {};
    for (const o of s.opts) { if (seen[o.f] !== undefined) out.push(`${s.name}: «${seen[o.f]}» и «${o.label}» звучат одинаково (${o.f || 'без показателя'})`); else seen[o.f] = o.label; }
  }
  return out;
}

// ---------- Фраза ----------
const free = (S, id) => ({ f: S.forms[id] ?? FREE[id][2], g: FREE[id][0], root: true, slot: 'free', label: FREE[id][1] });
// q: {s, o, v, place, spl, opl, tense, asp, neg}; s и o: 'n:<индекс>' или местоимение '1SG'
function phrase(S, q) {
  const P = S.P, notes = [], L = lang(S);
  const verb = S.lex[q.v]; if (!verb) return { words: [], notes: ['Добавьте в словарь хотя бы один глагол.'] };
  const trans = verb[2] === 'vt';
  const core = ![0, 8].includes(P.cases);
  const role = (r) => {
    if (!core) return null;
    const S_ = r === 'S', A = r === 'A';
    return [() => 'BASE', () => r === 'O' ? 'ACC' : 'NOM', () => r === 'O' ? 'ACC0' : 'NOMM', () => A ? 'ERG' : 'ABS', () => A ? 'ERG' : S_ ? 'INTR' : 'ACC', () => A || (S_ && verb[2] !== 'vp') ? 'AGT' : 'PAT'][P.align]();
  };
  const np = (ref, pl, cs) => {
    if (!String(ref).startsWith('n:')) {
      const w = free(S, 'W' + ref), c = slots(S, 'n').find(s => s.id === 'case'), o = c && c.on && c.opts.find(o => o.id === cs);
      if (!o || !o.f) return [[w]];
      const m = { f: o.f, g: o.g, slot: 'case', label: o.label };
      return c.place === 'sep' ? [[w], [m]] : [c.place === 'pre' ? [m, w] : [w, m]];
    }
    const e = S.lex[+ref.slice(2)]; if (!e) return [];
    return build(S, 'n', e[0], e[1], { num: pl ? 'PL' : 'SG', case: cs });
  };
  const pron = !String(q.s).startsWith('n:');
  const person = pron ? q.s : q.spl ? '3PL' : '3SG';
  let V = build(S, 'v', verb[0], verb[1], { tense: q.tense, asp: q.asp, neg: q.neg ? 'NEG' : 'AFF', pers: person });
  if (q.neg) {
    if ([1, 3, 4, 5].includes(P.neg) && P.neg !== 4) V.unshift([free(S, 'WNEG')]);
    if (P.neg === 2) {
      const i = V.findIndex(w => w.some(m => m.slot === 'root')), aux = V[i].filter(m => m.slot === 'pers');
      V[i] = V[i].filter(m => m.slot !== 'pers');
      const pre = slots(S, 'v').find(s => s.id === 'pers')?.place === 'pre';
      V.unshift(pre ? [...aux, free(S, 'WNEG')] : [free(S, 'WNEG'), ...aux]);
      notes.push('«Не» здесь вспомогательный глагол: личный показатель переходит на него.');
    }
    if (P.neg === 4) notes.push('В этом типе отрицание бывает и словом, и аффиксом; здесь показан вариант с аффиксом.');
  }
  let subj = np(q.s, q.spl, role(trans ? 'A' : 'S')), clitic = null;
  if (pron) {
    if ([1, 5].includes(P.subj)) { subj = []; notes.push('Местоимение не нужно: лицо видно по глаголу.'); }
    else if (P.subj === 2) { subj = []; const a = AFFIX[q.s]; clitic = { f: S.forms[q.s] ?? a[2], g: a[0], slot: 'pers', label: a[1] }; notes.push('Подлежащее – клитика: оно прицепилось к первому слову фразы.'); }
    else if (P.subj === 3) { V = [...subj, ...V]; subj = []; notes.push('Местоимение стоит на особом месте, прямо перед глаголом.'); }
    else if (P.subj === 4) { subj = []; notes.push('Местоимение опущено: в этом языке оно нужно только для ясности.'); }
  }
  const obj = trans ? np(q.o, q.opl, role('O')) : [];
  if (!trans) notes.push('Глагол непереходный, дополнение не используется.');
  let place = [];
  if (q.place !== '' && q.place != null && S.lex[q.place]) {
    const e = S.lex[q.place], cs = slots(S, 'n').find(s => s.id === 'case');
    if (cs && cs.on && cs.opts.some(o => o.id === 'LOC')) place = build(S, 'n', e[0], e[1], { case: 'LOC' });
    else { place = build(S, 'n', e[0], e[1], {}); if (P.adp === 0) place.push([free(S, 'WIN')]); else if (P.adp < 4) place.unshift([free(S, 'WIN')]); else notes.push('Нет ни местного падежа, ни предлогов: место понятно только из смысла.'); }
  }
  const ord = P.order === 6 ? 'SVO' : FEATURES.find(f => f.id === 'order').opts[P.order];
  if (P.order === 6) notes.push('Основного порядка нет; показан один из возможных, SVO.');
  let words = [...ord].flatMap(c => ({ S: subj, O: obj, V })[c]);
  if (place.length) words = ord.endsWith('V') ? (ord[0] === 'S' ? [...subj, ...place, ...obj, ...V] : [...place, ...words]) : [...words, ...place];
  if (clitic && words[0] && clitic.f) words[0] = [...words[0], clitic];
  return { words: words.map(m => word(m, L)), order: ord, notes };
}
const lang = S => ({ cons: splitList(S.cons), vows: splitList(S.vows), syl: S.P.syl, stress: S.P.stress, ep: S.ep, hiatus: S.hiatus, glide: S.glide });

// ---------- Счёт ----------
const BODY = ['мизинец', 'безымянный', 'средний', 'указательный', 'большой палец', 'запястье', 'предплечье', 'локоть', 'плечо', 'плечевой сустав', 'ключица', 'ямка на груди'];
const LAP = BODY.length * 2 - 1;
function bodyNumber(n) {
  const k = (n - 1) % LAP + 1, laps = Math.floor((n - 1) / LAP), far = k > BODY.length;
  return { point: k, laps, far, idx: far ? LAP - k : k - 1 };
}
function toBase(n, b) { const d = []; do { d.unshift(n % b); n = Math.floor(n / b); } while (n); return d; }
// Разложение: [{d: цифра, p: степень, v: вес}] от старших к младшим
function decompose(n, mode, b) {
  if (mode === 'mix') { // двадцатками до сотни, дальше десятками
    const out = [], hi = toBase(Math.floor(n / 100), 10), r = n % 100;
    if (n >= 100) hi.forEach((d, i) => d && out.push({ d, v: 100 * Math.pow(10, hi.length - 1 - i), p: 2 + hi.length - 1 - i }));
    if (Math.floor(r / 20)) out.push({ d: Math.floor(r / 20), v: 20, p: 1 });
    if (r % 20) out.push({ d: r % 20, v: 1, p: 0 });
    return out;
  }
  const d = toBase(n, b); return d.map((x, i) => ({ d: x, p: d.length - 1 - i, v: Math.pow(b, d.length - 1 - i) })).filter(x => x.d);
}
function numeral(n, mode, b, C, L) {
  if (n === 0) return [word([{ f: C.zero, g: '0', root: true }], L)];
  let parts = decompose(n, mode, b);
  if (C.low) parts = parts.reverse();
  const out = [];
  parts.forEach((x, i) => {
    if (i && C.and) out.push(word([{ f: C.and, g: 'и' }], L));
    const m = [];
    if (x.d > 1 || !x.p) m.push({ f: C.digits[x.d - 1] || '', g: String(x.d), root: true, miss: !C.digits[x.d - 1] });
    if (x.p) m.push({ f: C.powers[x.p - 1] || '', g: '×' + x.v, miss: !C.powers[x.p - 1] });
    const w = word(m, L); w.miss = m.some(y => y.miss); w.part = x; out.push(w);
  });
  return out;
}

// ---------- Индекс синтеза (Дж. Гринберг) ----------
function synthesis(text) {
  const words = String(text).split(/\s+/).map(w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}ʼː]+$/gu, '')).filter(Boolean);
  const m = words.map(w => w.split(/[-=–·]+/).filter(Boolean).length);
  const total = m.reduce((a, b) => a + b, 0);
  return { words: words.length, morphs: total, index: words.length ? total / words.length : 0, longest: Math.max(0, ...m) };
}
const synthType = x => !x ? 'нет данных' : x < 2 ? 'аналитический' : x < 3 ? 'синтетический' : 'полисинтетический';

const api = { FEATURES, defaultPassport, parsePassport, RANGE, inventory, splitList, segment, join, syllables, stressIndex, word, budget, minSyllables, countLiquids, randomRoot, AFFIX, FREE, caseList, slots, formCount, build, clashes, phrase, lang, BODY, LAP, bodyNumber, toBase, decompose, numeral, synthesis, synthType };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
