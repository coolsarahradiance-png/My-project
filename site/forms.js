// Таблицы форм: склонение, спряжение и согласование слова по выбранным признакам.
// Ячейка: { id, m: [[форма, пометка, корень ли], …] } или null, если такой формы нет.
'use strict';

const CASES = { nom: ['именительный', 'ИМ', 'кто?'], abs: ['абсолютив', 'АБС', 'кто пришёл? кого увидели?'], dir: ['прямой', 'ПРЯМ', 'кто?'], obl: ['косвенный', 'КОСВ', 'кого? кому? чей?'], acc: ['винительный', 'ВИН', 'кого?'], erg: ['эргатив', 'ЭРГ', 'кто сделал?'],
  gen: ['родительный', 'РОД', 'чей?'], dat: ['дательный', 'ДАТ', 'кому?'], loc: ['местный', 'МЕСТ', 'где?'], abl: ['исходный', 'ИСХ', 'откуда?'], ins: ['творительный', 'ТВОР', 'чем?'], com: ['совместный', 'СОВМ', 'с кем?'], all: ['направительный', 'НАПР', 'куда?'], ess: ['превратительный', 'ПРЕВР', 'в качестве кого?'] };
const NCASE = [0, 1, 2, 3, 4, 5, 6, 8, 10, 1];
// Падежи по порядку, в каком они обычно появляются в языках: сначала роли в предложении, потом принадлежность, место и орудие
function caseList(ch) {
  const n = ch['51A'] === 9 ? 1 : NCASE[ch['49A']] || 0; if (n < 2) return ['nom'];
  const al = ch['98A'], core = al === 4 || al === 6 ? ['abs', 'erg'] : al === 5 ? ['nom', 'erg', 'acc'] : al === 1 ? ['nom'] : ['nom', 'acc'];
  if (n === 2) return al === 4 || al === 6 ? core : ['dir', 'obl'];
  return [...core, 'gen', 'dat', 'loc', 'abl', 'ins', 'com', 'all', 'ess'].slice(0, n);
}
const NUMBERS = ch => (ch['33A'] === 9 || ch['34A'] === 1 ? [['sg', 'без различия числа']] : [['sg', 'единственное'], ...(ch.GB043 === 1 ? [['du', 'двойственное']] : []), ...(ch['33A'] ? [['pl', 'множественное']] : [])]);
const PERSONS = ch => [['1s', 'я'], ['2s', 'ты'], ['3s', 'он, она'], ...(ch['39A'] >= 4 ? [['1i', 'мы с тобой']] : []), ['1p', ch['39A'] === 5 ? 'мы без тебя' : 'мы'], ['2p', 'вы'], ['3p', 'они']];
const WHO = { '1s': '«я»', '2s': '«ты»', '3s': '«он»', '1i': '«мы с тобой»', '1p': '«мы»', '2p': '«вы»', '3p': '«они»' }, WHOM = { '1s': '«меня»', '2s': '«тебя»', '3s': '«его»', '1i': '«нас с тобой»', '1p': '«нас»', '2p': '«вас»', '3p': '«их»' };
// Аффиксы, которых нет в разборе предложения: приложение придумывает их из набора звуков
const MORE_AFFIXES = [['du', 'двойственное число'], ['dat', 'дательный'], ['abl', 'исходный'], ['ins', 'творительный'], ['com', 'совместный'], ['all', 'направительный'], ['ess', 'превратительный'], ['obl', 'косвенный'], ['dir1', 'прямой падеж'], ['abs', 'абсолютив'],
  ['s1', 'глагол: «я»'], ['s2', 'глагол: «ты»'], ['s1i', 'глагол: «мы с тобой»'], ['s1p', 'глагол: «мы»'], ['s2p', 'глагол: «вы»'], ['s3p', 'глагол: «они»'], ['o1', 'глагол: «меня»'], ['o2', 'глагол: «тебя»'], ['o3s', 'глагол: «его»'], ['o1i', 'глагол: «нас с тобой»'], ['o1p', 'глагол: «нас»'], ['o2p', 'глагол: «вас»'],
  ['pst2', 'давнее прошедшее'], ['pst3', 'очень давнее прошедшее'], ['fut', 'будущее время'], ['imp', 'повеление одному'], ['impl', 'повеление многим'], ['pas', 'страдательный залог'], ['pos1', '«мой» при имени'], ['pos2', '«твой» при имени'], ['pos1i', '«наш с тобой» при имени'], ['pos1p', '«наш» при имени'], ['pos2p', '«ваш» при имени'], ['pos3p', '«их» при имени'],
  ['ag2', 'согласование: второй род'], ['ag3', 'согласование: третий род'], ['ag4', 'согласование: четвёртый род'], ['ag5', 'согласование: пятый род'], ['cmp', 'сравнительная степень']];
// Гласный корня в формах с чередованием: англ. sing – sang, араб. kitāb – kutub
const ABLAUT = { a: ['e', 'i', 'o'], e: ['i', 'o', 'a'], i: ['a', 'e', 'u'], o: ['e', 'u', 'a'], u: ['i', 'o', 'a'], ə: ['a', 'i', 'e'] };
function shiftVowel(word, list, step = 0) {
  const z = soundsOf(word, list), v = z.filter(p => p.v && !p.u).pop(); if (!v) return word;
  const long = /ː/.test(v.s) ? 'ː' : '', opt = (ABLAUT[v.s.replace(/[\p{M}ː]/gu, '')[0]] || ['a', 'i']).map(x => x + long).filter(x => x !== v.s && list.includes(x));
  if (opt.length) v.s = opt[step % opt.length];
  return wordOf(z);
}
function toneEnd(word, list, t) { const z = soundsOf(word, list), v = z.filter(p => p.v).pop(); if (v) v.t = t; return wordOf(z); }

// root – корень, A(key) – аффикс нужного типа, W(key) – отдельное слово, alt – особый корень (супплетивизм)
function nounForms(ch, root, A, W, { list = [], tones = [] } = {}) {
  const cases = caseList(ch), nums = NUMBERS(ch), pre = ch['51A'] === 2 || ch['51A'] === 7, fused = ch['21A'] === 2 && nums.length > 1 && cases.length > 1, syn = ch['28A'];
  const base = n => {
    const m = [[root, '', true]], p = ch['33A'];
    if (n === 'sg') return m;
    if (n === 'du') return [...m, [A('du'), 'ДВ']];
    if (p === 1) return [[A('pl'), 'МН'], ...m];
    if (p === 3) return [[shiftVowel(root, list), 'МН', true]];
    if (p === 4 && tones.length) return [[toneEnd(root, list, tones[0]), 'МН', true]];
    if (p === 5) return [...m, [root, 'МН', true]];
    if (p === 7) return [...m, [' ' + W('pls'), 'МН']];
    return [...m, [A('pl'), 'МН']];
  };
  // Совпадение падежей: винительный равен именительному во множественном, а при большем совпадении ещё сливаются косвенные
  const same = (c, n) => (c === 'acc' && n === 'pl' && (syn === 2 || syn === 3) ? 'nom' : c === 'abl' && syn === 3 ? 'gen' : c);
  const key = c => ({ dir: 'dir1' }[c] || c);
  const marks = c => !(c === 'nom' && ch['98A'] !== 3 || c === 'abs' || c === 'dir');
  const cell = (c0, n) => {
    const c = same(c0, n), g = CASES[c0][1];
    if (fused && marks(c) && n !== 'sg') { const m = [[root, '', true]], a = [A(`${key(c)}.${n}`), `${g}.${n === 'pl' ? 'МН' : 'ДВ'}`]; return pre ? [a, ...m] : [...m, a]; }
    const m = base(n); if (!marks(c)) return m;
    if (ch['51A'] === 3 && tones.length) { const r = m.findIndex(x => x[2]); m[r] = [toneEnd(m[r][0], list, tones[cases.indexOf(c) % tones.length]), (m[r][1] ? m[r][1] + '.' : '') + g, true]; return m; }
    if (ch['51A'] === 4) { const r = m.findIndex(x => x[2]); m[r] = [shiftVowel(m[r][0], list, cases.indexOf(c)), (m[r][1] ? m[r][1] + '.' : '') + g, true]; return m; }
    return pre ? [[A(key(c)), g], ...m] : [...m, [A(key(c)), g]];
  };
  const out = [{ id: 'decl', title: cases.length > 1 ? 'Склонение' : 'Число', cols: nums.map(x => x[1]), rows: cases.map(c => ({ name: cases.length > 1 ? CASES[c][0] : 'форма', hint: cases.length > 1 ? CASES[c][2] : '', cells: nums.map(([n]) => ({ id: `n.${c}.${n}`, m: cell(c, n) })) })) }];
  const p57 = ch['57A'];
  if (p57 >= 1 && p57 <= 3) out.push({ id: 'poss', title: 'Чей: показатель при имени', cols: ['форма'], rows: PERSONS(ch).map(([p, t]) => { const k = 'pos' + p.replace('s', ''), a = [A(k), t]; return { name: { '1s': 'мой', '2s': 'твой', '3s': 'его, её', '1i': 'наш с тобой', '1p': 'наш', '2p': 'ваш', '3p': 'их' }[p], hint: '', cells: [{ id: `n.pos.${p}`, m: p57 === 1 || p57 === 3 && /^[12]/.test(p) ? [a, [root, '', true]] : [[root, '', true], a] }] }; }) });
  return out;
}
function verbForms(ch, root, A, W, { list = [], alt = null } = {}) {
  const none = ch['69A'] === 5, tpre = ch['69A'] === 1, apre = ch['26A'] >= 5, who = ch['102A'], asp = ch['65A'] === 1 && !none;
  const tense = [['prs', 'настоящее', []]];
  if (!none) {
    const n = { 1: 1, 2: 2, 3: 3 }[ch['66A']] || 0;
    if (n) tense.push(['pst', n > 1 ? 'недавнее прошедшее' : 'прошедшее', [['pst', 'ПРОШ']]]);
    if (n > 1) tense.push(['pst2', 'давнее прошедшее', [['pst2', 'ПРОШ2']]]);
    if (n > 2) tense.push(['pst3', 'очень давнее', [['pst3', 'ПРОШ3']]]);
    if (ch['67A'] === 1) tense.push(['fut', 'будущее', [['fut', 'БУД']]]);
    if (tense.length === 1) tense[0][1] = 'время не различается';
  }
  const tam = asp ? tense.flatMap(([id, t, l]) => (id === 'prs' && tense.length > 1 ? [[id, t, l]] : [[id, tense.length > 1 ? t + ', несовершенный' : 'несовершенный', l], [id + 'p', tense.length > 1 ? t + ', совершенный' : 'совершенный', [['pfv', 'СОВ'], ...l]]])) : tense;
  const S = { '1s': 's1', '2s': 's2', '3s': 's3', '1i': 's1i', '1p': 's1p', '2p': 's2p', '3p': 's3p' }, O = { '1s': 'o1', '2s': 'o2', '3s': 'o3s', '1i': 'o1i', '1p': 'o1p', '2p': 'o2p', '3p': 'o3' };
  const zero = ch['103A'], noThird = p => p === '3s' && (zero === 4 || zero === 5) || p === '3p' && (zero === 5 || zero === 6);
  const change = ch.GB110 === 1, sup = ch['79A'];
  const cell = (l, s, o, id) => {
    const past = l.some(x => /^pst/.test(x[0])), pfv = l.some(x => x[0] === 'pfv');
    const r = alt && (past && (sup === 1 || sup === 3) || pfv && (sup === 2 || sup === 3)) ? alt : change && (past || pfv) ? shiftVowel(root, list) : root;
    const m = [[r, r === alt ? 'другой корень' : '', true]];
    for (const [k, g] of l) if (tpre) m.unshift([A(k), g]); else m.push([A(k), g]);
    const marks = []; if (s && !noThird(s)) marks.push([A(S[s]), WHO[s]]); if (o && !noThird(o)) marks.push([A(O[o]), WHOM[o]]);
    if (ch['104A'] === 3) marks.reverse();
    if (apre) m.unshift(...marks); else m.push(...marks);
    return { id, m };
  };
  const P = PERSONS(ch), agr = who >= 2 && who <= 5, obj = who === 3;
  const out = [{ id: 'conj', title: 'Спряжение' + (obj ? ' по лицу объекта' : ''), cols: tam.map(t => t[1]), rows: (agr ? P : [['x', 'все лица']]).map(([p, t]) => ({ name: obj ? { '1s': 'меня', '2s': 'тебя', '3s': 'его, её', '1i': 'нас с тобой', '1p': 'нас', '2p': 'вас', '3p': 'их' }[p] : t, hint: '', cells: tam.map(([id, , l]) => (agr ? cell(l, obj ? null : p, obj ? p : null, `v.${id}.${p}`) : cell(l, null, null, `v.${id}`))) })) }];
  if (who === 5) out.push({ id: 'poly', title: `Кто кого: ${tam[tam.length > 1 ? 1 : 0][1]}`, cols: P.map(([p]) => ({ '1s': 'меня', '2s': 'тебя', '3s': 'его, её', '1i': 'нас с тобой', '1p': 'нас', '2p': 'вас', '3p': 'их' }[p])), rows: P.map(([s, t]) => ({ name: t, hint: '', cells: P.map(([o]) => (s[0] === o[0] && s[0] !== '3' ? null : cell(tam[tam.length > 1 ? 1 : 0][2], s, o, `v.o.${s}.${o}`))) })) });
  const extra = [], side = (k, g, p) => (p ? [[A(k), g], [root, '', true]] : [[root, '', true], [A(k), g]]);
  const imp = ch['70A']; if (imp >= 1 && imp <= 4) { if (imp !== 3) extra.push([imp === 4 ? 'повеление' : 'повеление одному', 'v.imp', side('imp', 'ПОВ', apre)]); if (imp === 1 || imp === 3) extra.push(['повеление многим', 'v.impl', side('impl', 'ПОВ.МН', apre)]); }
  if (ch['112A'] === 1) extra.push(['отрицание', 'v.neg', side('neg', 'НЕ', apre)]);
  if (ch['116A'] === 2) extra.push(['вопрос', 'v.q', side('qa', 'ВОПР', false)]);
  if (ch['107A'] === 1) extra.push(['страдательный залог', 'v.pas', side('pas', 'СТРАД', apre)]);
  if (extra.length) out.push({ id: 'other', title: 'Другие формы', cols: ['форма'], rows: extra.map(([name, id, m]) => ({ name, hint: '', cells: [{ id, m }] })) });
  return out;
}
function adjForms(ch, root, A) {
  const G = [0, 1, 2, 3, 4, 5][ch['30A']] || 1, byG = G > 1 && ch.GB170 !== 0, byN = ch.GB184 === 1 && NUMBERS(ch).length > 1, out = [];
  const names = ['первый род', 'второй род', 'третий род', 'четвёртый род', 'пятый род'], k = ['agr', 'ag2', 'ag3', 'ag4', 'ag5'], pre = ch['26A'] >= 5;
  const rows = byG ? names.slice(0, G).map((n, i) => [n, i]) : [['все слова', -1]], cols = byN ? [['sg', 'единственное'], ['pl', 'множественное']] : [['sg', 'форма']];
  out.push({ id: 'agr', title: byG || byN ? 'Согласование' : 'Прилагательное не изменяется', cols: cols.map(c => c[1]), rows: rows.map(([name, i]) => ({ name, hint: '', cells: cols.map(([n]) => { const m = [[root, '', true]], add = (key, g) => (pre ? m.unshift([A(key), g]) : m.push([A(key), g])); if (i >= 0) add(k[i], `${i + 1} род`); if (n === 'pl') add('pl', 'МН'); return { id: `a.${i}.${n}`, m }; }) })) });
  if (ch.GB275 === 1) out.push({ id: 'cmp', title: 'Сравнение', cols: ['форма'], rows: [{ name: 'сравнительная степень', hint: '', cells: [{ id: 'a.cmp', m: [[root, '', true], [A('cmp'), 'СРАВН']] }] }] });
  return out;
}
// ---------- местоимения и числительные ----------
// Основы, которых нет в словаре: приложение придумывает их само, человек может вписать свои
const STEMS = [['ye', 'вы'], ['they', 'они'], ['yumi', 'мы с тобой'], ...[3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 20, 100, 144].map(n => ['n' + n, String(n)]), ['n1st', 'первый'], ['n2nd', 'второй'], ['npo', 'слово «по»']];
const PRON_AFFIXES = [['ppl', 'множественное у местоимений'], ['ord', 'порядковое числительное'], ['dstr', '«по столько-то»']];
// W(key) – слово из словаря, N(key) – основа из STEMS
function pronForms(ch, A, W, N) {
  const cs = caseList(ch), a = ch['99A'], num = ch['35A'], CORE = ['nom', 'abs', 'dir', 'obl', 'acc', 'erg'], rest = cs.filter(c => !CORE.includes(c));
  const cases = a == null ? cs : [...(a === 2 || a === 3 ? ['nom', 'acc'] : a === 4 || a === 6 ? ['abs', 'erg'] : a === 5 ? ['nom', 'erg', 'acc'] : ['nom']), ...rest];
  const bare = c => c === 'abs' || c === 'dir' || (c === 'nom' && (a == null ? ch['98A'] !== 3 : a !== 3)) || (c === 'acc' && a === 3), key = c => ({ dir: 'dir1' }[c] || c), pre = ch['51A'] === 2 || ch['51A'] === 7;
  const many = (one, own) => { const base = num === 7 || num === 8 ? one : own, k = num === 6 || num === 8 ? 'pl' : 'ppl'; return num >= 5 ? (k === 'pl' && ch['33A'] === 1 ? [[A(k), 'МН'], ...base] : [...base, [A(k), 'МН']]) : own; };
  const w = (f, g) => [[f, g, true]], me = w(W('sw1'), 'я'), you = w(W('sw2'), 'ты'), he = w(W('he'), 'он'), we = many(me, w(W('sw3'), 'мы')), ye = many(you, w(N('ye'), 'вы')), they = many(he, w(N('they'), 'они'));
  const rows = [['1s', 'я', me], ['2s', 'ты', you]];
  if (ch['45A'] === 2 || ch['45A'] === 3) rows.push(['2h', 'ты (вежливо)', ye, 'то же, что «вы»']);
  if (ch['45A'] === 3) rows.push(['2hh', 'ты (почтительно)', they, 'то же, что «они»']);
  if (ch['45A'] === 4) rows.push(['2h', 'ты (вежливо)', null, 'имя, родство или звание вместо местоимения']);
  const she = ch['44A'] >= 1 && ch['44A'] <= 3 || ch['44A'] == null && ch.GB030 === 1;
  if (she) rows.push(['3s', 'он', he], ['3f', 'она', [...he, [A('ag2'), 'Ж']]]); else rows.push(['3s', 'он, она', he]);
  if (ch['39A'] >= 4) rows.push(['1i', 'мы с тобой', w(W('sw101') || N('yumi'), 'мы с тобой')]);
  if (num !== 2) {
    if (ch.GB031 === 1) rows.push(['1d', 'мы двое', [...we, [A('du'), 'ДВ']]], ['2d', 'вы двое', [...ye, [A('du'), 'ДВ']]], ['3d', 'они двое', [...they, [A('du'), 'ДВ']]]);
    if (ch['39A'] !== 1) rows.push(ch['39A'] === 2 ? ['1p', 'мы', me, 'то же, что «я»'] : ['1p', ch['39A'] === 5 ? 'мы без тебя' : 'мы', we]);
    rows.push(['2p', 'вы', ye], ['3p', 'они', they]);
  }
  const put = (m, c) => (bare(c) ? m : pre ? [[A(key(c)), CASES[c][1]], ...m] : [...m, [A(key(c)), CASES[c][1]]]);
  const out = [{ id: 'pron', title: num === 1 ? 'Местоимения (как подлежащее почти не нужны)' : 'Личные местоимения', cols: cases.map(c => (cases.length > 1 ? CASES[c][0] : 'форма')), rows: rows.map(([p, name, m, hint]) => ({ name, hint: hint || '', cells: cases.map(c => m && { id: `p.${p}.${c}`, m: put(m, c) }) })) }];
  if (!(ch['57A'] >= 1 && ch['57A'] <= 3)) {
    const gen = (ch['24A'] === 2 || ch['24A'] === 3) && cs.length > 1, his = { '1s': 'мой', '2s': 'твой', '3s': she ? 'его' : 'его, её', '3f': 'её', '1i': 'наш с тобой', '1p': 'наш', '2p': 'ваш', '3p': 'их' };
    out.push({ id: 'my', title: 'Чей: отдельное слово', cols: ['форма'], rows: rows.filter(r => his[r[0]]).map(([p, , m]) => ({ name: his[p], hint: '', cells: [{ id: `p.my.${p}`, m: gen ? put(m, 'gen') : m }] })) });
  }
  return out;
}
const PARTS = ['мизинец', 'безымянный палец', 'средний палец', 'указательный палец', 'большой палец', 'запястье', 'предплечье', 'локоть', 'плечо', 'плечевой сустав', 'ключица', 'ямка на шее'];
// own(n) – числительное, вписанное человеком: составные числа строятся уже с ним
function numForms(ch, A, W, N, own = () => '') {
  const base = ch['131A'], w = (f, g) => [[f, String(g), true]], stem = n => w(own(n) || (n === 1 ? W('sw11') : n === 2 ? W('two') : N('n' + n)), n), gap = l => l.flatMap((x, i) => (i ? [[' ' + x[0][0], ...x[0].slice(1)], ...x.slice(1)] : x));
  const UNITS = { 2: [100, 20, 10], 3: [20, 10], 4: [144, 12] }[base] || [100, 10], last = base === 4 ? 12 : base === 5 ? 12 : 10;
  const words = n => {
    if (own(n)) return [w(own(n), n)];
    if (base === 6) return n < 3 ? [stem(n)] : [...words(2), ...words(n - 2)];
    if (n <= last) return [stem(n)];
    const u = UNITS.find(x => n >= x), q = Math.floor(n / u), one = [stem(u)];
    return [...(q === 1 ? one : ch['89A'] === 2 ? [...one, ...words(q)] : [...words(q), ...one]), ...(n % u ? words(n % u) : [])];
  };
  const list = base === 6 ? [1, 2, 3, 4] : base === 5 ? PARTS.map((_, i) => i + 1) : base === 4 ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 24, 30, 100, 144] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 15, 20, 21, 30, ...(base === 2 || base === 3 ? [40, 50, 99] : [50, 99]), 100];
  const o = ch['53A'], d = ch['54A'], pre = ch['26A'] >= 5;
  const add = (l, k, g, before) => { const m = l.map(x => [...x]); if (before) m[0] = [[A(k), g], ...m[0]]; else m[m.length - 1].push([A(k), g]); return m; };
  const nth = n => (n === 1 && (o === 3 || o >= 6) ? [w(N('n1st'), 'первый')] : n === 2 && o === 7 ? [w(N('n2nd'), 'второй')] : o === 3 ? words(n) : add(words(n), 'ord', 'ПОР', pre));
  const by = n => (d === 2 ? [...words(n), ...words(n)] : d === 3 ? add(words(n), 'dstr', 'по', true) : d === 5 ? [w(N('npo'), 'по'), ...words(n)] : d === 6 ? [...words(n), w(N('npo'), 'по')] : add(words(n), 'dstr', 'по', false));
  const cols = [['c', 'сколько', words], ...(o >= 3 ? [['o', 'который по счёту', nth]] : []), ...(d >= 2 ? [['d', 'по сколько', by]] : [])];
  const rows = list.map(n => ({ name: String(n), hint: base === 5 ? PARTS[n - 1] : '', cells: cols.map(([k, , f]) => ({ id: `${k}.${n}`, m: gap(f(n)) })) }));
  if (base === 6) rows.push({ name: 'больше', hint: 'слово «много»', cells: cols.map((_, i) => (i ? null : { id: 'c.many', m: w(W('sw10'), 'много') })) });
  return [{ id: 'num', title: { 2: 'Счёт двадцатками и десятками', 3: 'Счёт двадцатками', 4: 'Счёт дюжинами', 5: 'Счёт по частям тела', 6: 'Счёт до нескольких' }[base] || 'Счёт десятками', cols: cols.map(c => c[1]), rows }];
}
// Какая часть речи у слова из списка
const VERBS = ['see', 'build', ...Array.from({ length: 18 }, (_, i) => 'sw' + (54 + i)).filter(k => k !== 'sw57'), 'sw84'];
const ADJS = ['big', 'sw14', 'sw15', ...Array.from({ length: 5 }, (_, i) => 'sw' + (87 + i)), ...Array.from({ length: 7 }, (_, i) => 'sw' + (93 + i))];
const kindOf = k => (k === 'pron' ? 'p' : k === 'num' ? 'm' : VERBS.includes(k) ? 'v' : ADJS.includes(k) ? 'a' : 'n');

if (typeof module !== 'undefined') module.exports = { nounForms, verbForms, adjForms, pronForms, numForms, caseList, MORE_AFFIXES, STEMS, PRON_AFFIXES, CASES, VERBS, ADJS, kindOf, shiftVowel };
