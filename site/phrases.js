// Короткие фразы под вопросами: что даёт выбранный ответ на словах вашего языка.
// PHRASE[признак](ответ, h) -> [[перевод, слова, замечание], …] или null, если показать нечего.
// h собирает группы и предложения по остальным ответам: порядок слов, падежи, согласование, время.
'use strict';

// Служебные слова и показатели, которых нет в словаре: приложение придумывает их из набора звуков
const PHRASE_WORDS = [['have', 'иметь'], ['exist', 'есть, имеется'], ['cop', 'есть (связка)'], ['can', 'мочь'], ['may', 'возможно'], ['want', 'хотеть'], ['self', 'себя'], ['self2', 'сам'], ['each', 'каждый'], ['more', 'более'], ['than', 'чем'], ['exceed', 'превышать'],
  ['because', 'потому что'], ['when', 'когда'], ['purp', 'чтобы'], ['with', 'с'], ['by', '(орудие)'], ['from', 'от'], ['for', 'для'], ['to', '(кому)'], ['and', 'и'], ['and2', 'и (между глаголами)'], ['very', 'очень'], ['aux', 'вспомогательный глагол'], ['make', 'делать'], ['done', 'уже'],
  ['let', 'пусть'], ['take', 'взять'], ['later', 'потом'], ['part', 'частица'], ['idf', 'некий'], ['some', 'кто-то'], ['nobody', 'никто'], ['not3', 'не (другое)'], ['whatdo', 'что делать'], ['howmany', 'сколько'], ['howmuch', 'сколько (вещества)'], ['mine', 'мой'], ['folk', 'с близкими'], ['clf2', 'счётное слово: питьё'],
  ['duw', 'двое'], ['triw', 'трое'], ['pauw', 'несколько'], ['sgw', 'один'], ['up', 'тот наверху'], ['down', 'тот внизу'], ['unseen', 'тот, невидимый'], ['far3', 'вон тот'], ['far4', 'тот далеко'], ['far5', 'тот очень далеко'], ['it', 'это'], ['log', 'он сам'], ['ideo', 'слово-картинка'], ['alt3', '(другой корень)'], ['alt4', '(другой корень)'], ['subst', '(вместо имени)']];
const PHRASE_AFFIXES = [['caus', 'ЗАСТАВИТЬ'], ['antip', 'АНТИПАСС'], ['appl', 'ДЛЯ'], ['applx', 'ОРУДИЕМ'], ['applm', 'МЕСТО'], ['recp', 'ДРУГ.ДРУГА'], ['refl', 'СЕБЯ'], ['nmz', 'ДЕЙСТВИЕ'], ['agt', 'ДЕЯТЕЛЬ'], ['res', 'ПРЕДМЕТ'], ['dim', 'УМЕНЬШ'], ['aug', 'УВЕЛИЧ'], ['opt', 'ПУСТЬ'], ['abil', 'МОЧЬ'], ['epi', 'ВОЗМОЖНО'], ['des', 'ХОТЕТЬ'],
  ['inv', 'ИНВЕРС'], ['hith', 'СЮДА'], ['thith', 'ТУДА'], ['ss', 'ТОТ.ЖЕ'], ['ds', 'ДРУГОЙ'], ['cnv', 'ЗАТЕМ'], ['cnvs', 'ОДНОВР'], ['sub', 'НЕЛИЧН'], ['subw', 'КОГДА'], ['attr', 'ОПРЕД'], ['anim', 'ОДУШ'], ['indef', 'КТО-ТО'], ['idfa', 'НЕОПР'], ['ass', 'И.БЛИЗКИЕ'], ['sgv', 'ЕД'], ['pau', 'НЕСК'], ['tri', 'ТРОЕ'], ['prf', 'ПЕРФ'], ['prs', 'НАСТ'],
  ['pluv', 'МНОГО.РАЗ'], ['irr', 'БЫ'], ['posx', 'ЧЕЙ-ТО'], ['alp', 'мой'], ['alp2', 'мой'], ['alp3', 'мой'], ['dul', 'ДВАЖДЫ'], ['shr', 'КРУГЛОЕ'], ['shl', 'ДЛИННОЕ'], ['inf', 'ИНФИКС'], ['pl2', 'МН'], ['s32', 'он'], ['p3', 'нём'], ['itx', 'ЭТО'], ['gen2', 'ЧЕЙ'], ['ex', 'без тебя']];

function phraseKit(ch, env) {
  // env: W(слово), N(служебное), A(аффикс), name(слово), cell(слово, ячейка) -> [[форма, пометка, корень ли]], shift(форма)
  const { W, N, A, name, cell, shift } = env, h = { ch, env };
  const t1 = (f, g) => ({ m: [[f, g, true]] }), copy = t => ({ m: t.m.map(x => [...x]) });
  h.w = (k, g) => t1(W(k), g || name(k));                                    // слово из словаря
  h.f = (k, g) => t1(N(k), g || (PHRASE_WORDS.find(x => x[0] === k) || [])[1]);   // служебное слово
  const glossA = k => (PHRASE_AFFIXES.find(x => x[0] === k) || [])[1];
  h.suf = (t, k, g) => { t = copy(t); t.m.push([A(k), g || glossA(k)]); return t; };
  h.pre = (t, k, g) => { t = copy(t); t.m.unshift([A(k), g || glossA(k)]); return t; };
  const pfx = ch['26A'] >= 5;
  h.aff = (t, k, g) => (pfx ? h.pre : h.suf)(t, k, g);                       // приставка или суффикс, как принято в языке
  h.as = over => phraseKit({ ...ch, ...over }, { ...env, cell: env.with({ ...ch, ...over }) });

  const cases = caseList(ch), ROLE = { S: ['abs', 'dir', 'nom'], A: ['erg', 'dir', 'nom', 'abs'], O: ['acc', 'obl', 'abs', 'nom'], X: ['obl', 'nom', 'abs', 'dir'] };
  const side = (l, t, v, first) => (v === 2 || (v !== 1 && !first) ? [...l, ...t] : [...t, ...l]);
  const ADP = { dat: 'to', ins: 'by', com: 'with', abl: 'from', for: 'for' };
  h.adp = (l, w) => (ch['85A'] === 1 ? [...l, w] : ch['85A'] === 5 ? l : [w, ...l]);
  h.dem = (l, w) => (ch['88A'] === 2 ? [...l, w] : [w, ...l]);
  h.num = (l, w) => side(l, w, ch['89A'], true);
  h.gen = (l, w) => side(l, w, ch['86A'], false);
  h.adj = (l, w) => side(l, [w], ch['87A'], true);
  h.big = (k = 'big') => { const w = h.w(k); return ch['30A'] > 1 && ch.GB170 !== 0 ? h.aff(w, 'agr', '1 род') : w; };
  // Имя: c – роль или падеж, n – число, d – нужен ли артикль, put – что поставить рядом
  h.n = (k, c = 'S', { n = 'sg', d = true, put = [] } = {}) => {
    const role = ROLE[c], at = c === 'loc' ? ch['85A'] === 5 && cases.includes('loc') : cases.includes(c);
    const id = role ? role.find(x => cases.includes(x)) : at ? c : cases.includes('obl') ? 'obl' : ROLE.S.find(x => cases.includes(x));
    const m = cell(k, `n.${id}.${n}`) || cell(k, `n.${id}.sg`) || [[W(k), '', true]], head = { m: [], root: true };
    head.m = m.map(x => (x[2] ? [x[0], [name(k), x[1]].filter(Boolean).join('.'), true] : [...x]));
    if (d && ch['37A'] === 3) head.m.push([W('the'), 'ОПР']);
    let l = [head]; for (const f of put) l = f(l);
    if (d && ch['37A'] === 1 && !put.length) l = [h.w('the', 'ОПР'), ...l];
    if (!role && !at && c !== 'gen') l = h.adp(l, c === 'loc' ? h.w('in', 'в') : h.f(ADP[c]));
    return l;
  };
  // Местоимение; null, если отдельного слова нет
  h.p = (p, c = 'S', g) => { for (const x of [...(ROLE[c] || [c]), 'nom', 'abs']) { const m = cell('pron', `p.${p}.${x}`); if (m) return [{ m: m.map(y => (y[2] && g ? [y[0], g, true] : [...y])) }]; } return []; };
  h.my = (k, c, o = {}) => {
    const own = ch['57A'] >= 1 && ch['57A'] <= 3;
    if (own) { const l = h.n(k, c, { ...o, d: false }), t = l.find(x => x.root); (ch['57A'] === 2 ? t.m.push([A('pos1'), 'мой']) : t.m.unshift([A('pos1'), 'мой'])); return l; }
    return h.n(k, c, { ...o, d: false, put: [l => side(l, [{ m: cell('pron', 'p.my.1s') || [[W('sw1'), 'мой', true]] }], ch['86A'], true)] });
  };
  // Глагол: t – время, s и o – лицо, der – показатели при корне, fin – личная ли форма
  const S = { '1s': 's1', '2s': 's2', '3s': 's3', '1i': 's1i', '1p': 's1p', '2p': 's2p', '3p': 's3p' }, O = { '1s': 'o1', '2s': 'o2', '3s': 'o3s', '1i': 'o1i', '1p': 'o1p', '2p': 'o2p', '3p': 'o3' };
  const zero = ch['103A'], noThird = p => p === '3s' && (zero === 4 || zero === 5) || p === '3p' && (zero === 5 || zero === 6);
  h.v = (k, { t = 'prs', s = '3s', o = null, der = [], fin = true, agr = true, root = null, g = null } = {}) => {
    const none = ch['69A'] === 5, past = t === 'pst' && ch['66A'] >= 1 && ch['66A'] < 4, who = ch['102A'], tam = [];
    const tid = t === 'pst' ? (ch['65A'] === 1 && !none ? (past ? 'pstp' : 'prsp') : past ? 'pst' : 'prs') : 'prs', known = cell(k, `v.${tid}.${s}`) || cell(k, `v.${tid}`);
    const m = [[root || known?.find(x => x[2])?.[0] || W(k), g || name(k), true]];
    if (!none && fin) { if (t === 'pst') { if (ch['65A'] === 1) tam.push(['pfv', 'СОВ']); if (past) tam.push(['pst', 'ПРОШ']); } if (t === 'fut' && ch['67A'] === 1) tam.push(['fut', 'БУД']); }
    const tpre = ch['69A'] === 1; let r = { m };
    for (const d of der) r = Array.isArray(d) ? h.aff(r, ...d) : h.aff(r, d);
    for (const [a, gl] of tam) r = (tpre ? h.pre : h.suf)(r, a, gl);
    if (fin && agr) {
      const marks = [], sub = [S[s], WHO[s].slice(1, -1), s], obj = p => [O[p], WHOM[p].slice(1, -1), p];
      if (o) { if (who === 2 || who === 5) marks.push(sub); if (who >= 3 && who <= 5) marks.push(obj(o)); } else if (who === 3) marks.push(obj(s)); else if (who >= 2 && who <= 5) marks.push(sub);
      const l = marks.filter(x => !noThird(x[2])); if (ch['104A'] === 3) l.reverse();
      if (pfx) for (const [a, gl] of l.reverse()) r = h.pre(r, a, gl); else for (const [a, gl] of l) r = h.suf(r, a, gl);
    }
    return r;
  };
  let ord = ch['81A']; if (ord === 7) ord = { 1: 1, 2: 3, 3: 2, 4: 2, 5: 1 }[ch['81B']] || 2; if (!ord) ord = ch['83A'] === 1 ? 1 : 2;
  h.order = ['SOV', 'SVO', 'VSO', 'VOS', 'OVS', 'OSV'][ord - 1];
  const VO = h.order.indexOf('V') < h.order.indexOf('O');
  h.vo = ch['83A'] ? ch['83A'] !== 1 : VO;
  // Собрать предложение; order можно задать явно
  h.cl = ({ S: s = [], O: o = [], V: v = [], X: x = [] }, order) => {
    const part = { S: s, O: o, V: v, X: x }; let q = order || h.order;
    if (!order && !o.length) q = ch['82A'] === 1 ? 'SV' : ch['82A'] === 2 ? 'VS' : q.replace('O', '');
    if (!q.includes('X')) q = VO ? q + 'X' : q.replace('V', 'XV');
    return q.split('').flatMap(k => part[k]);
  };
  // Отрицание при глаголе: vs – слова глагольной группы, first – слово «не», которое взять
  h.neg = (vs, word = h.w('not', 'не')) => {
    const t = ch['112A']; let p = ch['143A']; if (p == null) p = t === 1 ? 4 : t === 6 ? 14 : 1;
    const own = word.m[0][0], first = [...vs], last = first.length - 1;
    if (p === 3 || p === 12) { first[0] = h.pre(first[0], 'neg', 'НЕ'); return first; }
    if (p === 4 || p === 11) { first[last] = h.suf(first[last], 'neg', 'НЕ'); return first; }
    if (p === 2) return [...first, word];
    if (p >= 14) return [word, ...first, h.w('not2', 'не')];
    return own ? [word, ...first] : first;
  };
  h.fv = (k, g, o) => h.v('sw60', { ...o, root: N(k), g });                  // служебное слово, которое спрягается
  h.say = (S, V, sub) => (h.vo ? h.join(h.cl({ S, V: [V] }), sub) : [...S, ...sub, V]);   // «старик сказал, что…»
  h.intr = (k, v, o = {}) => h.cl({ S: h.n(k), V: [h.v(v, o)] });
  h.link = (a, w, b) => [...a, w, ...b];
  h.sleep = (t = 'prs') => h.intr('dog', 'sw60', { t });
  h.sees = (over = {}) => h.cl({ S: h.n('dog', 'A'), V: [h.v('see', { t: 'pst', o: '3s', ...over })], O: h.n('cat', 'O') });
  // Придаточное с союзом: спереди или сзади, как в языке
  h.sub = (l, w) => (ch['94A'] === 2 || ch['94A'] == null && ch['83A'] === 1 && ch['85A'] === 1 ? [...l, w] : [w, ...l]);
  h.join = (main, sub, first = false) => (first ? [...sub, { stop: ',' }, ...main] : [...main, { stop: ',' }, ...sub]);
  // Зависимая часть: личная форма (1), особая (3)
  h.dep = (parts, v, fin, w) => { const l = h.cl({ ...parts, V: [fin ? h.v(...v) : h.suf(h.v(v[0], { ...v[1], fin: false }), 'sub')] }); return w ? h.sub(l, w) : l; };
  return h;
}

const both2 = (v, f, one, two, all) => (v === all ? [...f(one), ...f(two)] : f(v));
const PHRASE = {
  // ---------- строение слова ----------
  '27A': (v, h) => { if (v === 3) return null; const r = h.env.W('dog'), g = 'собака', cut = h.env.syl(r); return [['много собак', [{ m: [[r, g, true], [r, 'ПОВТОР', true]] }]], ...(v === 1 && cut && cut !== r ? [['собачка за собачкой', [{ m: [[cut, 'ПОВТОР'], [r, g, true]] }], 'повторяется только начало']] : [])]; },
  '23A': (v, h) => { if (v === 5) return null; const x = h.as({ '102A': v === 1 || v === 3 ? 3 : 1, '103A': 2, '98A': 1 }), O = x.n('cat', 'O', { d: false }); if (v === 2 || v === 3) O[0] = x.suf(O[0], 'acc', 'ВИН'); return [['собака увидела кошку', x.cl({ S: x.n('dog', 'S', { d: false }), V: [x.v('see', { t: 'pst', o: '3s' })], O })]]; },
  GB296: (v, h) => v ? [['собака спит: хррр-хррр', [...h.sleep(), { m: [[h.env.N('ideo'), 'хррр', true], [h.env.N('ideo'), 'хррр', true]] }]]] : null,
  GB081: (v, h) => { if (!v) return null; const r = h.env.W('sw60'), i = [...r].findIndex(c => /[aeiouyɑɒæɐəɛɔɪʊɨʉɯɤøœ]/.test(c)), n = Math.max(i, 1), c = [...r]; return [['спать, а со вставкой внутри корня – «спал»', [{ m: [[c.slice(0, n).join(''), 'спать', true], [h.env.A('inf'), 'ИНФИКС'], [c.slice(n).join(''), '', true]] }]]]; },
  GB129: (v, h) => v ? [['слышать: «ухом делать»', [h.w('sw39', 'ухо'), h.f('make', 'делать')]]] : null,
  // ---------- порядок слов ----------
  '82A': (v, h) => both2(v, x => [['собака спит', h.as({ '82A': x }).sleep()]], 1, 2, 3),
  '93A': (v, h) => both2(v, x => { const p = { S: h.n('dog', 'A'), V: [h.v('see', { t: 'pst', o: '3s' })], O: [h.w('sw6', 'кто')] }; return [['кого увидела собака?', x === 1 ? [...p.O, ...h.cl({ S: p.S, V: p.V, O: [] }, h.order.replace('O', ''))] : h.cl(p)]]; }, 1, 2, 3),
  '94A': (v, h) => {
    const main = h.intr('man', 'sw66', { t: 'pst' }), d = h.n('dog'), z = h.v('sw60', { t: 'pst' }), w = h.f('when', 'когда'), one = x => [['когда собака уснула, пришёл старик', h.join(main, x === 4 ? h.cl({ S: d, V: [h.suf(z, 'subw')] }) : x === 1 ? [w, ...h.cl({ S: d, V: [z] })] : x === 2 ? [...h.cl({ S: d, V: [z] }), w] : h.cl({ S: [...d, w], V: [z] }), true)]];
    return v === 5 ? [...one(1), ...one(4)] : one(v);
  },
  GB136: (v, h) => { const p = { S: h.n('dog', 'A'), V: [h.v('see', { t: 'pst', o: '3s' })], O: h.n('cat', 'O') }, o = h.order, other = o === 'SOV' ? 'OSV' : o === 'SVO' ? 'OVS' : 'SVO'; return [['собака увидела кошку', h.cl(p), v ? 'другого порядка для этого смысла нет' : ''], ...(v ? [] : [['собака увидела кошку (тоже можно)', h.cl(p, other)]])]; },
  GB135: (v, h) => { const S = h.n('man', 'A'), V = [h.v('sw59', { o: '3s' })], c = h.sub(h.sleep(), h.w('rel', 'что')); return [['старик знает дом', h.cl({ S, V, O: h.n('house', 'O') })], ['старик знает, что собака спит', v ? h.cl({ S, V, O: c }) : h.vo ? [...c, ...h.cl({ S, V })] : [...h.cl({ S, V }), ...c]]]; },
  GB134: (v, h) => { const m = h.order, o = v ? m : m === 'SOV' ? 'SVO' : 'SOV', c = h.cl({ S: h.n('dog', 'A'), V: [h.v('see', { t: 'pst', o: '3s' })], O: h.n('cat', 'O') }, o); return [['собака увидела кошку', h.sees()], ['старик знает, что собака увидела кошку', h.say(h.n('man'), h.v('sw59'), h.sub(c, h.w('rel', 'что')))]]; },
  // ---------- роли ----------
  '101A': (v, h) => {
    const see = agr => (h.ch['102A'] === 2 || h.ch['102A'] === 5 || !agr ? h.v('see', { s: '1s', o: '3s', agr: agr || h.ch['102A'] !== 1 }) : h.aff(h.v('see', { s: '1s', o: '3s', agr: false }), 's1', 'я')), I = h.p('1s', 'A', 'я'), O = h.n('cat', 'O'), t = 'я вижу кошку';
    if (v === 2) return [[t, h.cl({ V: [see(true)], O }), '«я» видно по глаголу']];
    if (v === 3) return [[t, h.cl({ V: [h.v('see', { s: '1s', o: '3s', agr: false })], O: [...O.slice(0, -1), h.suf(O[O.length - 1], 's1', 'я')] }, h.vo ? 'VO' : 'OV'), '«я» прикрепилось к соседнему слову']];
    if (v === 4) return [[t, h.cl({ V: [...I, see(false)], O }, h.vo ? 'VO' : 'OV'), 'местоимение стоит прямо перед глаголом']];
    const full = [t, h.cl({ S: I, V: [see(false)], O })]; return v === 1 ? [full] : [full, [t + ' (без местоимения)', h.cl({ V: [see(v === 6)], O })]];
  },
  '99A': (v, h) => v === 7 ? null : v === 6 ? [['я иду (сам)', h.cl({ S: h.p('1s', 'A', 'я'), V: [h.v('sw65', { s: '1s' })] })], ['я умираю (не по своей воле)', h.cl({ S: h.p('1s', 'S', 'я'), V: [h.v('sw61', { s: '1s' })] })]] : [['я сплю', h.cl({ S: h.p('1s', 'S', 'я'), V: [h.v('sw60', { s: '1s' })] })], ['я вижу его', h.cl({ S: h.p('1s', 'A', 'я'), V: [h.v('see', { s: '1s', o: '3s' })], O: h.p('3s', 'O', 'он') })]],
  '105A': (v, h) => both2(v, x => { const R = h.n('bro', x === 1 ? 'dat' : 'O'), T = h.n('sw19', x === 3 ? 'ins' : 'O'), S = h.n('man', 'A'), V = [h.v('sw70', { t: 'pst', o: '3s' })]; return [['старик дал брату рыбу', x === 1 ? h.cl({ S, V, O: T, X: R }) : x === 2 ? h.cl({ S, V, O: [...R, ...T] }) : h.cl({ S, V, O: R, X: T })]]; }, 1, 2, 4),
  '100A': (v, h) => {
    if (v === 1) { const x = h.as({ '102A': 1 }); return [['я сплю', x.cl({ S: x.p('1s', 'S', 'я'), V: [x.v('sw60', { s: '1s' })] })], ['старик видит меня', x.cl({ S: x.n('man', 'A'), V: [x.v('see', { o: '1s' })], O: x.p('1s', 'O', 'я') })]]; }
    const s = (k, a, g, t) => h.aff(h.v(k, { agr: false, t }), a, g), me = h.p('1s', 'S', 'я'), hit = (a, g, t) => h.cl({ S: h.n('man', 'A'), V: [s('see', a, g, t)], O: h.p('1s', 'O', 'я') });
    if (v === 4) return [['я иду (сам)', h.cl({ S: me, V: [s('sw65', 's1', 'я')] })], ['я умираю (не по своей воле)', h.cl({ S: me, V: [s('sw61', 'o1', 'меня')] })]];
    if (v === 5) return [['старик видит меня', hit('o1', 'меня'), 'глагол выбирает «я»: первое лицо важнее третьего'], ['я вижу старика', h.cl({ S: h.p('1s', 'A', 'я'), V: [s('see', 's1', 'я')], O: h.n('man', 'O') })]];
    if (v === 6) return [['старик видит меня', hit('s3', 'он')], ['старик увидел меня', hit('o1', 'меня', 'pst'), 'в прошедшем глагол согласуется иначе']];
    return [['я сплю', h.cl({ S: me, V: [s('sw60', v === 3 ? 'o1' : 's1', v === 3 ? 'меня' : 'я')] })], ['старик видит меня', v === 3 ? hit('o1', 'меня') : hit('s3', 'он')]];
  },
  GB095: (v, h) => { if (!v) return null; const one = (al, t) => { const x = h.as({ '98A': al, '49A': Math.max(3, h.ch['49A'] || 3), '51A': h.ch['51A'] === 9 ? 1 : h.ch['51A'] }); return x.cl({ S: x.n('man', 'A'), V: [x.v('see', { t, o: '3s' })], O: x.n('cat', 'O') }); }; return [['старик видит кошку', one(2, 'prs')], ['старик увидел кошку', one(4, 'pst')]]; },
  GB105: (v, h) => PHRASE['105A'](v ? 2 : 1, h),
  GB177: (v, h) => v ? ['dog собаку', 'sw77 камень'].map((x, i) => { const [k, t] = x.split(' '); return ['старик видит ' + t, h.cl({ S: h.n('man', 'A'), V: [h.v('see', { o: '3s', der: i ? [] : ['anim'] })], O: h.n(k, 'O') })]; }) : null,
  GB098: (v, h) => { if (!v) return null; const S = h.n('man', 'X'); S[S.length - 1] = h.suf(S[S.length - 1], 'erg', 'ЭРГ'); return [['я вижу кошку', h.cl({ S: h.p('1s', 'S', 'я'), V: [h.v('see', { s: '1s', o: '3s' })], O: h.n('cat', 'S') })], ['старик видит кошку', h.cl({ S, V: [h.v('see', { o: '3s' })], O: h.n('cat', 'S') }), 'имя отмечено, а «я» нет']]; },
  GB146: (v, h) => { if (!v) return null; const S = h.n('man', 'X'); S[S.length - 1] = h.suf(S[S.length - 1], 'erg', 'НАРОЧНО'); return [['старик пошёл (по своей воле)', h.cl({ S, V: [h.v('sw65', { t: 'pst' })] })], ['старик умер', h.cl({ S: h.n('man'), V: [h.v('sw61', { t: 'pst' })] })]]; },
  GB096: (v, h) => v ? [['старик убил рыбу', h.cl({ S: h.n('man', 'A'), V: [h.v('sw62', { t: 'pst', o: '3s' })], O: h.n('sw19', 'O') })], ['старик знает дом (ему известно)', h.cl({ S: h.n('man', 'dat'), V: [h.v('sw59', { o: '3s' })], O: h.n('house', 'S') })]] : null,
  GB149: (v, h) => v ? [['собака видит меня', h.cl({ S: h.n('dog', 'A'), V: [h.v('see', { o: '1s', der: ['inv'] })], O: h.p('1s', 'O', 'я') })]] : null,
  // ---------- падежи ----------
  '52A': (v, h) => { const x = v === 1 ? 'ins' : 'com', a = [['старик пришёл с братом', h.cl({ S: h.n('man'), V: [h.v('sw66', { t: 'pst' })], X: h.n('bro', x) })]], b = [['старик убил рыбу камнем', h.cl({ S: h.n('man', 'A'), V: [h.v('sw62', { t: 'pst', o: '3s' })], O: h.n('sw19', 'O'), X: h.n('sw77', 'ins') }), v === 3 ? 'в других случаях оба значения передаёт один показатель' : v === 1 ? 'показатель тот же' : 'показатель другой']]; return [...a, ...b]; },
  // ---------- имя ----------
  '34A': (v, h) => { const own = (k, on) => (on ? h.n(k, 'S', { n: 'pl', d: false }) : [h.w(k)]); const p = [0, 0, 1, 2, 1, 2, 2][v], t = [0, 0, 0, 0, 1, 1, 2][v], n = x => ['показателя нет', 'показатель можно опустить', ''][x]; return [['люди', own('sw18', p), n(p)], ['камни', own('sw77', t), n(t)]]; },
  '38A': (v, h) => { const d = h.n('dog', 'S', { d: false }), l = v === 1 ? [h.f('idf', 'НЕОПР'), ...d] : v === 2 ? [h.w('sw11', 'один'), ...d] : v === 3 ? [h.suf(d[0], 'idfa')] : d; return [['какая-то собака спит', h.cl({ S: l, V: [h.v('sw60')] })]]; },
  '59A': (v, h) => { const mk = (k, a, g) => { const l = h.my(k, 'S'); if (a) return [h.suf({ m: [[h.env.W(k), h.env.name(k), true]] }, a, 'мой')]; return l; }; return [['мой дом', mk('house')], ['моя рука', v === 1 ? mk('sw48') : mk('sw48', 'alp'), v === 1 ? '' : 'части тела и родня оформляются иначе'], ...(v > 2 ? [['моя рыба', mk('sw19', 'alp2'), 'еда – ещё один класс'], ...(v > 3 ? [['моя вода', mk('sw75', 'alp3'), 'питьё – ещё один']] : [])] : [])]; },
  '58A': (v, h) => [['рука', v === 1 ? [h.suf(h.w('sw48'), 'posx')] : [h.w('sw48')], v === 1 ? 'просто «рука» сказать нельзя, нужен обладатель' : '']],
  '36A': (v, h) => v === 4 ? null : [['старик и его близкие', v === 1 ? h.n('man', 'S', { n: 'pl', d: false }) : v === 2 ? [h.suf(h.w('man'), 'ass')] : [h.w('man'), h.f('folk')]]],
  GB042: (v, h) => v ? [['одна собака', [h.aff(h.w('dog'), 'sgv')]]] : null,
  GB053: (v, h) => v ? [['большая собака', h.adj([h.w('dog')], h.aff(h.w('big'), 'agr', 'ЖИВОЕ'))], ['большой камень', h.adj([h.w('sw77')], h.aff(h.w('big'), 'ag2', 'НЕЖИВОЕ'))]] : null,
  GB054: (v, h) => v ? [['большое дерево', h.adj([h.w('sw23')], h.aff(h.w('big'), 'ag3', 'РАСТЕНИЯ'))]] : null,
  GB052: (v, h) => v ? [['новое дерево', h.adj([h.w('sw23')], h.aff(h.w('sw96'), 'ag2', 'ДЛИННОЕ'))], ['новый камень', h.adj([h.w('sw77')], h.aff(h.w('sw96'), 'ag3', 'КРУГЛОЕ'))]] : null,
  GB315: (v, h) => v ? [['домик', [h.aff(h.w('house'), 'ag2', 'другой класс')]]] : null,
  GB314: (v, h) => v ? [['домище', [h.aff(h.w('house'), 'ag3', 'другой класс')]]] : null,
  GB039: (v, h) => v ? [['собаки', h.n('dog', 'S', { n: 'pl', d: false })], ['птицы', [h.aff(h.w('sw20'), 'pl2')], 'показатель другой, его надо запомнить']] : null,
  GB048: (v, h) => v ? [['строитель', [h.aff(h.w('build'), 'agt')]]] : null,
  GB047: (v, h) => v ? [['строительство', [h.aff(h.w('build'), 'nmz')]]] : null,
  GB049: (v, h) => v ? [['постройка', [h.aff(h.w('build'), 'res')]]] : null,
  GB187: (v, h) => v ? [['домик', [h.aff(h.w('house'), 'dim')]]] : null,
  GB188: (v, h) => v ? [['домище', [h.aff(h.w('house'), 'aug')]]] : null,
  GB041: (v, h) => v ? [['человек', [h.w('sw18')]], ['люди', [h.f('alt4', 'человек.МН')], 'другой корень']] : null,
  GB316: (v, h) => v ? [['собака (одна)', h.num([h.w('dog')], [h.f('sgw', 'ЕД')])]] : null,
  GB317: (v, h) => v ? [['две собаки', h.num([h.w('dog')], [h.f('duw', 'ДВ')])]] : null,
  GB319: (v, h) => v ? [['три собаки', h.num([h.w('dog')], [h.f('triw', 'ТРОЕ')])]] : null,
  GB320: (v, h) => v ? [['несколько собак', h.num([h.w('dog')], [h.f('pauw', 'НЕСК')])]] : null,
  GB043: (v, h) => v ? [['две собаки', h.n('dog', 'S', { n: 'du', d: false })]] : null,
  GB165: (v, h) => v ? [['три собаки', [h.aff(h.w('dog'), 'tri')]]] : null,
  GB166: (v, h) => v ? [['несколько собак', [h.aff(h.w('dog'), 'pau')]]] : null,
  // ---------- глагол ----------
  '67A': (v, h) => [['собака уснёт', v === 1 ? h.cl({ S: h.n('dog'), V: [h.v('sw60', { t: 'fut' })] }) : h.cl({ S: h.n('dog'), V: [h.v('sw60')], X: [h.f('later')] }), v === 1 ? '' : 'особой формы нет, время понятно по слову «потом»']],
  '68A': (v, h) => { const S = h.n('man', 'A'), O = h.n('house', 'O'), b = h.v('build', { t: 'pst', o: '3s' }), aux = (w, m) => (h.vo ? [w, m] : [m, w]); return [['старик уже построил дом', h.cl({ S, O, V: v === 1 ? aux(h.fv('have', 'иметь', { o: '3s' }), h.v('build', { fin: false })) : v === 2 ? aux(h.f('done'), b) : v === 3 ? [h.v('build', { o: '3s', der: ['prf'] })] : [b] }), v === 4 ? 'то же, что «построил»' : '']]; },
  '80A': (v, h) => { const one = h.v('sw62', { t: 'pst', o: '3s' }), S = h.n('man', 'A'), many = v === 1 ? h.v('sw62', { t: 'pst', o: '3p' }) : v === 2 || v === 4 ? h.v('sw62', { t: 'pst', o: '3p', der: ['pluv'] }) : h.v('sw62', { t: 'pst', o: '3p', root: h.env.N('alt3') }); const two = v > 3 && [['старик убил двух птиц', h.cl({ S, V: [h.v('sw62', { t: 'pst', o: '3p', ...(v === 4 ? { der: ['dul'] } : { root: h.env.N('alt4') }) })], O: h.num(h.n('sw20', 'O', { d: false }), [h.w('two')]) })]]; return [['старик убил птицу', h.cl({ S, V: [one], O: h.n('sw20', 'O') })], ...(two || []), ['старик убил птиц', h.cl({ S, V: [many], O: h.n('sw20', 'O', { n: 'pl' }) }), v === 3 || v === 5 ? 'глагол другой' : '']]; },
  '79A': (v, h) => [['старик идёт', h.intr('man', 'sw65')], ['старик ушёл', h.intr('man', 'sw65', { t: 'pst', root: v === 4 ? null : h.env.N('alt') }), v === 4 ? '' : 'корень сменился']],
  '79B': (v, h) => { const imp = (r, k, g) => [h.aff({ m: [[r, 'прийти', true]] }, k, g)], w = h.env.W('sw66'), n = h.env.N('alt4'); return [['он пришёл', h.cl({ S: h.p('3s', 'S', 'он'), V: [h.v('sw66', { t: 'pst' })] })], ...(v === 3 ? [['пойдём!', imp(n, 's1i', 'мы с тобой'), 'другой корень']] : [['приходи!', v === 5 || v === 1 ? imp(w, 'imp', 'ПОВ') : [{ m: [[n, 'приди', true]] }], v === 5 ? '' : v === 1 ? '' : 'другой корень']]), ...(v === 1 ? [['приходи! (тоже можно)', [{ m: [[n, 'приди', true]] }], 'другой корень']] : v === 4 ? [['пойдём!', imp(n, 's1i', 'мы с тобой')]] : [])]; },
  GB118: (v, h) => v ? [['старик принёс рыбу: «взял рыбу пришёл»', h.vo ? [...h.n('man', 'A'), h.f('take', 'взять'), ...h.n('sw19', 'O'), h.v('sw66', { t: 'pst' })] : [...h.n('man', 'A'), ...h.n('sw19', 'O'), h.f('take', 'взять'), h.v('sw66', { t: 'pst' })]]] : null,
  GB111: (v, h) => v ? [['он спит', [h.aff(h.v('sw60', { agr: false }), 's3', 'он')]], ['он сидит', [h.aff(h.v('sw68', { agr: false }), 's32')], 'другое спряжение, другой показатель']] : null,
  GB520: (v, h) => v ? [['собака поспала', h.cl({ S: h.n('dog'), V: h.vo ? [h.f('part', 'СОВ'), h.v('sw60')] : [h.v('sw60'), h.f('part', 'СОВ')] })]] : null,
  GB521: (v, h) => v ? [['собака спала', h.cl({ S: h.n('dog'), V: h.vo ? [h.f('part', 'ПРОШ'), h.v('sw60')] : [h.v('sw60'), h.f('part', 'ПРОШ')] })]] : null,
  GB519: (v, h) => v ? [['собака спала бы', h.cl({ S: h.n('dog'), V: h.vo ? [h.f('part', 'бы'), h.v('sw60')] : [h.v('sw60'), h.f('part', 'бы')] })]] : null,
  GB121: (v, h) => v ? [['собака будет спать', h.cl({ S: h.n('dog'), V: h.vo ? [h.f('aux', 'БУД'), h.v('sw60', { fin: false })] : [h.v('sw60', { fin: false }), h.f('aux', 'БУД')] })]] : null,
  GB120: (v, h) => v ? [['собака сейчас спит', h.cl({ S: h.n('dog'), V: h.vo ? [h.f('aux', 'ДЛИТ'), h.v('sw60', { fin: false })] : [h.v('sw60', { fin: false }), h.f('aux', 'ДЛИТ')] })]] : null,
  GB119: (v, h) => v ? [['собака, пожалуй, спит', h.cl({ S: h.n('dog'), V: h.vo ? [h.f('aux', 'может быть'), h.v('sw60', { fin: false })] : [h.v('sw60', { fin: false }), h.f('aux', 'может быть')] })]] : null,
  GB312: (v, h) => v ? [['собака спала бы', h.intr('dog', 'sw60', { der: ['irr'] })]] : null,
  GB082: (v, h) => v ? [['собака спит', h.intr('dog', 'sw60', { der: ['prs'] })]] : null,
  GB110: (v, h) => { if (!v) return null; const l = h.v('see', { t: 'pst', o: '3s', root: h.env.shift(h.env.W('see')) }); return [['он видит', [h.v('see')]], ['он увидел', [l], 'внутри корня сменился гласный']]; },
  GB108: (v, h) => v ? [['старик идёт сюда', h.intr('man', 'sw65', { der: ['hith'] })], ['старик идёт туда', h.intr('man', 'sw65', { der: ['thith'] })]] : null,
  GB123: (v, h) => v ? [['старик назвал собаку: «имя дал»', h.cl({ S: h.n('man', 'A'), O: h.n('dog', 'O'), V: h.vo ? [h.v('sw70', { t: 'pst', o: '3s' }), h.w('sw100', 'имя')] : [h.w('sw100', 'имя'), h.v('sw70', { t: 'pst', o: '3s' })] })]] : null,
  GB300: (v, h) => v ? [['он даёт', [h.v('sw70')]], ['он дал', [h.v('sw70', { t: 'pst', root: h.env.N('alt3') })], 'другой корень']] : null,
  GB403: (v, h) => v ? [['он приходит', [h.v('sw66')]], ['он пришёл', [h.v('sw66', { t: 'pst', root: h.env.N('alt3') })], 'другой корень']] : null,
  GB402: (v, h) => v ? [['он видит', [h.v('see')]], ['он увидел', [h.v('see', { t: 'pst', root: h.env.N('alt3') })], 'другой корень']] : null,
  GB122: (v, h) => { if (!v) return null; const x = h.v('sw62', { t: 'pst', o: '3s' }), i = x.m.findIndex(y => y[2]); x.m.splice(i, 0, [h.env.W('sw56'), 'кусать', true]); return [['собака загрызла птицу: «кусать-убить»', h.cl({ S: h.n('dog', 'A'), O: h.n('sw20', 'O'), V: [x] })]]; },
  GB099: (v, h) => v ? [['я вижу', [...h.p('1s', 'S', 'я'), h.v('see', { s: '1s' })]], ['мы видим', [...h.p('1p', 'S', 'мы'), h.v('see', { s: '1p', root: h.env.shift(h.env.W('see')) })], 'основа другая']] : null,
  GB127: (v, h) => { const l = (k, w) => h.cl({ S: h.n(k), V: [w], X: h.n('house', 'loc') }); return [['камень в доме', l('sw77', v ? h.v('sw67') : h.f('exist', 'находиться'))], ['дерево в доме', l('sw23', v ? h.v('sw69') : h.f('exist', 'находиться'))]]; },
  GB116: (v, h) => v ? [['старик дал камень', 'sw77', 'shr'], ['старик дал дерево', 'sw23', 'shl']].map(([t, k, a]) => [t, h.cl({ S: h.n('man', 'A'), V: [h.v('sw70', { t: 'pst', o: '3s', der: [a] })], O: h.n(k, 'O') })]) : null,
  GB400: (v, h) => v ? ['1s я я не сплю', '2s ты ты не спишь'].map(x => { const [p, g, ...t] = x.split(' '); return [t.join(' '), h.cl({ S: h.p(p, 'S', g), V: h.neg([h.v('sw60', { agr: false })]) })]; }) : null,
  // ---------- именная группа ----------
  '61A': (v, h) => { if (v === 7) return null; const b = h.w('big'), l = v === 1 ? h.adj([h.w('sw18', 'человек')], b) : v === 2 ? [b] : v === 3 ? [h.pre(b, 'attr', 'ИМЯ')] : v === 4 ? [h.suf(b, 'attr', 'ИМЯ')] : v === 5 ? [h.f('subst'), b] : [b, h.f('subst')]; return [['большой спит', h.cl({ S: l, V: [h.v('sw60')] }), v === 1 ? 'без слова «человек» нельзя' : '']]; },
  '63A': (v, h) => [['старик и собака', h.link([h.w('man')], h.f('and', 'и'), [h.w('dog')])], ['старик с собакой', [h.w('man'), ...(h.ch['85A'] === 1 ? [h.w('dog'), h.f(v === 2 ? 'and' : 'with', 'с')] : [h.f(v === 2 ? 'and' : 'with', 'с'), h.w('dog')])]]],
  '64A': (v, h) => { const a = [h.w('man')], b = [h.w('bro')], x = h.v('sw66', { t: 'pst' }), y = h.v('sw68', { t: 'pst' }); return [['старик и брат', v === 3 ? [...a, ...b] : h.link(a, h.f('and', 'и'), b)], ['пришёл и сел', v === 3 ? [x, y] : h.link([x], h.f(v === 1 ? 'and' : 'and2', 'и'), [y])]]; },
  '62A': (v, h) => { if (v === 8 || v === 5) return null; const n = [h.aff(h.w('build'), 'nmz')], one = x => { const A = h.n('man', x === 1 ? 'A' : x === 3 ? 'ins' : 'gen', { d: false }), O = h.n('house', x === 1 || x === 2 ? 'O' : 'gen', { d: false }); return [['постройка дома стариком', x === 1 ? h.cl({ S: A, O, V: n }) : x === 3 ? [...h.gen(n, O), ...A] : x === 2 ? (h.vo ? [...h.gen(n, A), ...O] : [...A, ...O, ...n]) : [...A, ...h.gen(n, O)]]]; }; return v === 7 ? [['постройка дома', h.gen(n, h.n('house', 'gen', { d: false })), 'назвать и строителя, и дом сразу нельзя']] : v === 6 ? [...one(3), ...one(4)] : one(v); },
  GB170: (v, h) => [['большая собака', h.adj([h.w('dog')], v ? h.aff(h.w('big'), 'agr', '1 род') : h.w('big'))], ['большой камень', h.adj([h.w('sw77')], v ? h.aff(h.w('big'), 'ag2', '2 род') : h.w('big'))]],
  GB171: (v, h) => [['эта собака', h.dem([h.w('dog')], v ? h.aff(h.w('this'), 'agr', '1 род') : h.w('this'))], ['этот камень', h.dem([h.w('sw77')], v ? h.aff(h.w('this'), 'ag2', '2 род') : h.w('this'))]],
  GB172: (v, h) => v ? [['собака (та самая)', [h.aff(h.w('the', 'ОПР'), 'agr', '1 род'), h.w('dog')]], ['камень (тот самый)', [h.aff(h.w('the', 'ОПР'), 'ag2', '2 род'), h.w('sw77')]]] : null,
  GB184: (v, h) => [['большие дома', h.adj(h.n('house', 'S', { n: 'pl', d: false }), v ? h.aff(h.w('big'), 'pl', 'МН') : h.w('big'))]],
  GB185: (v, h) => [['эти дома', h.dem(h.n('house', 'S', { n: 'pl', d: false }), v ? h.aff(h.w('this'), 'pl', 'МН') : h.w('this'))]],
  GB186: (v, h) => v ? [['дома (те самые)', [h.aff(h.w('the', 'ОПР'), 'pl', 'МН'), ...h.n('house', 'S', { n: 'pl', d: false })]]] : null,
  GB198: (v, h) => [['две собаки', h.num([h.w('dog')], [v ? h.aff(h.w('two'), 'agr', '1 род') : h.w('two')])], ...(v ? [['два камня', h.num([h.w('sw77')], [h.aff(h.w('two'), 'ag2', '2 род')])]] : [])],
  '91A': (v, h) => both2(v, x => [['очень большой дом', side2(h, x === 1 ? [h.f('very'), h.big()] : [h.big(), h.f('very')])]], 1, 2, 3),
  GB432: (v, h) => v ? [['дом старика', h.gen([h.w('house')], [h.suf(h.w('man'), 'gen', 'РОД')])]] : null,
  GB430: (v, h) => v ? [['дом старика', h.gen([h.w('house')], [h.pre(h.w('man'), 'gen', 'РОД')])]] : null,
  GB203: (v, h) => { const d = h.n('dog', 'S', { n: 'pl', d: false }), a = h.w('sw9', 'все'), V = [h.v('sw60', { s: '3p' })]; return v === 0 ? [['все собаки спят', h.cl({ S: d, V: [a, ...V] }), '«все» стоит при глаголе']] : both2(v, x => [['все собаки спят', h.cl({ S: x === 1 ? [a, ...d] : [...d, a], V })]], 1, 2, 3); },
  GB026: (v, h) => v ? [['большой я вижу дом', [h.big(), ...h.cl({ S: h.p('1s', 'A', 'я'), V: [h.v('see', { s: '1s', o: '3s' })], O: h.n('house', 'O', { d: false }) }, h.order === 'SOV' || h.order === 'OSV' ? 'SOV' : 'SVO')]]] : null,
  GB058: (v, h) => v ? [['моя рыба (чтобы есть)', [h.w('clf', 'ЕДА'), ...h.my('sw19', 'S')]], ['моя вода (чтобы пить)', [h.f('clf2', 'ПИТЬЁ'), ...h.my('sw75', 'S')]]] : null,
  GB069: (v, h) => v ? [['большой дом', [h.suf(h.w('big'), 'attr'), h.w('house')]], ['построенный дом', [h.suf(h.w('build'), 'attr'), h.w('house')]]] : null,
  GB331: (v, h) => v ? [['старик пришёл, которого я знаю', [...h.intr('man', 'sw66', { t: 'pst' }), { stop: ',' }, h.w('rel', 'который'), ...h.cl({ S: h.p('1s', 'A', 'я'), V: [h.v('sw59', { s: '1s', o: '3s' })] })]]] : null,
  GB313: (v, h) => [['мой дом', v ? [h.f('mine'), h.w('house')] : h.my('house', 'S')]],
  // ---------- местоимения ----------
  '39A': (v, h) => { const s = (p, g, a = p) => h.cl({ S: h.p(p, 'S', g), V: [h.v('sw60', { s: a })] }); return v === 1 ? [['мы спим', [h.v('sw60', { s: '1p' })], 'отдельного слова «мы» нет']] : v === 2 ? [['мы спим (или «я сплю»)', s('1s', 'я, мы')]] : v === 3 ? [['мы спим', s('1p', 'мы')]] : [['мы с тобой спим', s('1i', 'мы с тобой')], [v === 5 ? 'мы без тебя спим' : 'мы спим', s('1p', v === 5 ? 'мы без тебя' : 'мы')]]; },
  '40A': (v, h) => { const s = (k, g) => h.aff(h.v('sw60', { agr: false }), k, g); return v === 1 ? null : v === 2 ? [['сплю, спим', [s('s1', 'я, мы')]]] : v === 3 ? [['спим', [s('s1p', 'мы')]]] : [['спим (мы с тобой)', [s('s1i', 'мы с тобой')]], [v === 5 ? 'спим (без тебя)' : 'спим', [s('s1p', v === 5 ? 'мы без тебя' : 'мы')]]]; },
  '41A': (v, h) => ['этот дом', 'тот дом', 'вон тот дом', 'тот далёкий дом', 'тот очень далёкий дом'].slice(0, v).map((t, i) => [v === 1 ? 'этот или тот дом' : t, h.dem([h.w('house')], i === 0 ? h.w('this', v === 1 ? 'этот, тот' : 'этот') : i === 1 ? h.w('sw5', 'тот') : h.f('far' + (i + 1)))]),
  '42A': (v, h) => [['это спит', h.cl({ S: [v === 1 ? h.w('this', 'это') : v === 2 ? h.f('it') : h.suf(h.w('this'), 'itx')], V: [h.v('sw60')] })], ['эта собака спит', h.cl({ S: h.dem([h.w('dog')], h.w('this')), V: [h.v('sw60')] })]],
  '43A': (v, h) => { if (v === 6) return [['оно (о камне) лежит', h.cl({ S: [h.w('sw5', 'оно, тот')], V: [h.v('sw67')] })], ['он спит', h.cl({ S: h.p('3s', 'S', 'он'), V: [h.v('sw60')] })]]; const w = v === 1 ? h.p('3s', 'S', 'он') : [v === 3 ? h.w('sw5', 'он, тот') : v === 5 ? h.suf(h.w('sw5', 'тот'), 'agr', '1 род') : h.w('this', 'он, этот')]; return [['он спит', h.cl({ S: w, V: [h.v('sw60')] })], [v === 1 || v === 3 || v === 5 ? 'тот дом' : 'этот дом', h.dem([h.w('house')], v === 1 || v === 3 || v === 5 ? h.w('sw5', 'тот') : h.w('this'))]]; },
  '44A': (v, h) => {
    if (v === 6) return [['он спит, она спит', h.cl({ S: h.p('3s', 'S', 'он, она'), V: [h.v('sw60')] })]];
    const l = (p, g, a, b) => { const S = h.p(p, 'S', g), f = p === '3s' && h.p('3f', 'S', 'она'), V = [h.v('sw60', { s: p })]; return [[a, h.cl({ S, V })], [b, h.cl({ S: f && f.length ? f : S.map(x => h.suf(x, 'ag2', 'Ж')), V })]]; };
    const he = l('3s', 'он', 'он спит', 'она спит'), you = l('2s', 'ты', 'ты спишь (мужчине)', 'ты спишь (женщине)'), they = l('3p', 'они', 'они спят (мужчины)', 'они спят (женщины)');
    return { 1: [...he, ...you], 2: [...he, ...they], 3: he, 4: you, 5: they }[v];
  },
  '45A': (v, h) => { const s = (p, g, a) => h.cl({ S: h.p(p, 'S', g), V: [h.v('sw60', { s: a })] }); return v === 4 ? [['вы спите (старику)', h.intr('man', 'sw60'), 'вместо «вы» называют самого человека']] : [[v === 1 ? 'ты спишь, вы спите (одному)' : 'ты спишь', s('2s', 'ты', '2s')], ...(v > 1 ? [['вы спите (одному, вежливо)', s('2h', 'вы', '2p')]] : []), ...(v === 3 ? [['вы изволите спать', s('2hh', 'они', '3p')]] : [])]; },
  '46A': (v, h) => { if (v === 4) return null; const V = [h.v('sw66', { t: 'pst' })]; return [['кто-то пришёл', v === 5 ? [h.f('exist'), ...h.sub([...V], h.w('rel', 'кто'))] : h.cl({ S: [v === 1 ? h.suf(h.w('sw6'), 'indef') : v === 2 ? h.w('sw18') : h.f('some')], V }), v === 1 ? 'от вопросительного «кто»' : v === 2 ? 'буквально «человек пришёл»' : v === 5 ? 'буквально «есть, кто пришёл»' : '']]; },
  '47A': (v, h) => [['старик видит себя', h.cl({ S: h.n('man', 'A'), V: [h.v('see', { o: '3s' })], O: [h.f('self')] })], ['старик сам пришёл', h.cl({ S: [...h.n('man'), h.f(v === 1 ? 'self' : 'self2', 'сам')], V: [h.v('sw66', { t: 'pst' })] })]],
  '48A': (v, h) => { if (v === 1) return null; const p = h.w('in', 'в'), x = v === 2 ? p : h.suf(p, 'pos3', 'нём'); return [['в нём', v === 2 ? h.adp(h.p('3s', 'O', 'он'), p) : [x]], ['в доме', h.adp([h.w('house')], v === 4 ? x : p)]]; },
  GB305: (v, h) => { const a = h.ch.GB114 === 1; return [['старик видит себя', v || !a ? h.cl({ S: h.n('man', 'A'), V: [h.v('see', { o: '3s' })], O: v ? [h.f('self')] : h.p('3s', 'O', 'он') }) : h.cl({ S: h.n('man'), V: [h.v('see', { der: ['refl'] })] }), v ? '' : a ? '«себя» спрятано в глаголе' : 'буквально «видит его»']]; },
  GB031: (v, h) => v ? [['мы двое спим', h.cl({ S: h.p('1d', 'S', 'мы'), V: [h.v('sw60', { s: '1p' })] })]] : null,
  GB301: (v, h) => v ? [['я и брат пришли: «мы брат»', h.cl({ S: [...h.p('1p', 'S', 'мы'), ...h.n('bro', 'S', { d: false })], V: [h.v('sw66', { t: 'pst', s: '1p' })] })]] : null,
  GB036: (v, h) => v ? [['дом там наверху', h.dem([h.w('house')], h.f('up'))], ['дом там внизу', h.dem([h.w('house')], h.f('down'))]] : null,
  GB037: (v, h) => v ? [['этот дом (я его вижу)', h.dem([h.w('house')], h.w('this'))], ['тот дом (его не видно)', h.dem([h.w('house')], h.f('unseen'))]] : null,
  GB167: (v, h) => { const c = w => h.say(h.n('man'), h.v('sw71', { t: 'pst' }), h.sub(h.cl({ S: w, V: [h.v('sw60')] }), h.w('rel', 'что'))); return v ? [['старик сказал, что он сам спит', c([h.f('log')])], ['старик сказал, что он (другой) спит', c(h.p('3s', 'S', 'он'))]] : null; },
  GB038: (v, h) => v ? [['эта собака', h.dem([h.w('dog')], { m: [[h.env.W('this'), 'этот', true]] }).flatMap(t => (t.m[0][1] === 'этот' ? [t, h.w('clf', 'КЛФ')] : [t]))]] : null,
  // ---------- залог ----------
  '107A': (v, h) => v === 1 ? [['кошка была увидена', h.intr('cat', 'see', { t: 'pst', der: [['pas', 'СТРАД']] })]] : [['кошку увидели', h.cl({ V: [h.v('see', { t: 'pst', s: '3p', o: '3s' })], O: h.n('cat', 'O') }, h.vo ? 'VO' : 'OV'), 'пассива нет, деятеля просто не называют']],
  GB304: (v, h) => [['кошка увидена собакой', h.cl({ S: h.n('cat'), V: [h.v('see', { t: 'pst', der: [['pas', 'СТРАД']] })], X: v ? h.n('dog', 'ins') : [] }), v ? '' : 'добавить «собакой» нельзя']],
  '111A': (v, h) => { const c = (V, o = {}) => ['старик усыпил собаку', h.cl({ S: h.n('man', 'A'), O: h.n('dog', 'O'), V, ...o })], a = c([h.v('sw60', { t: 'pst', o: '3s', der: ['caus'] })]), z = h.v('sw60', { t: 'pst', o: '3s' }); z.m.splice(z.m.findIndex(x => x[2]) + (h.vo ? 0 : 1), 0, [h.env.N('make'), 'делать', true]); return v === 1 ? [c(h.vo ? [h.fv('make', 'заставить', { t: 'pst', o: '3s' }), h.v('sw60', { fin: false })] : [h.v('sw60', { fin: false }), h.fv('make', 'заставить', { t: 'pst', o: '3s' })])] : v === 2 ? [a] : v === 3 ? [c([z])] : [a, c([z])]; },
  '110A': (v, h) => both2(v, x => { const S = h.n('man', 'A'), O = h.n('dog', 'O'); return [['старик заставил собаку уснуть', x === 1 ? [...h.cl({ S, V: [h.fv('make', 'сделать', { t: 'pst' })] }), { stop: ',' }, ...h.sleep('pst')] : [...h.cl({ S, O, V: [h.fv('make', 'велеть', { t: 'pst', o: '3s' })] }), ...h.sub([h.v('sw60', { fin: h.ch['125A'] === 1 })], h.f('purp'))]]]; }, 1, 2, 3),
  '108A': (v, h) => v === 3 ? [['собака ест рыбу', h.cl({ S: h.n('dog', 'A'), V: [h.v('sw55', { o: '3s' })], O: h.n('sw19', 'O') }), 'убрать «рыбу» из-под глагола нечем']] : [[v === 1 ? 'собака ест (что-то)' : 'собака ест рыбу (понемногу)', h.cl({ S: h.n('dog'), V: [h.v('sw55', { der: ['antip'] })], X: v === 1 ? [] : h.n('sw19', 'dat') })]],
  '109A': (v, h) => { const S = h.n('man', 'A'), O = h.n('house', 'O'); return v === 8 ? [['старик построил дом для брата', h.cl({ S, O, V: [h.v('build', { t: 'pst', o: '3s' })], X: h.n('bro', 'for') })]] : v < 5 ? [['старик построил брату дом', h.cl({ S, O: [...h.n('bro', 'O'), ...O], V: [h.v('build', { t: 'pst', o: '3s', der: ['appl'] })] })]] : v === 7 ? [['старик спит в доме', h.cl({ S, O, V: [h.v('sw60', { o: '3s', der: ['applm'] })] }), 'дом стал дополнением глагола']] : [['старик построил дом камнем', h.cl({ S, O: [...h.n('sw77', 'O'), ...O], V: [h.v('build', { t: 'pst', o: '3s', der: ['applx'] })] })]]; },
  '109B': (v, h) => { if (v === 5) return null; const S = h.n('man', 'A'), i = ['старик убил рыбу камнем', h.cl({ S, O: [...h.n('sw77', 'O'), ...h.n('sw19', 'O')], V: [h.v('sw62', { t: 'pst', o: '3s', der: ['applx'] })] })], p = ['старик спит в доме', h.cl({ S, O: h.n('house', 'O'), V: [h.v('sw60', { o: '3s', der: ['applm'] })] })]; return v === 1 ? [i] : v === 2 ? [p] : v === 3 ? [i, p] : PHRASE['109A'](1, h); },
  GB124: (v, h) => { if (!v) return null; const x = h.v('sw55'), i = x.m.findIndex(y => y[2]); x.m.splice(i, 0, [h.env.W('sw19'), 'рыба', true]); return [['собака ест рыбу: «рыбоест»', h.cl({ S: h.n('dog'), V: [x] })]]; },
  '106A': (v, h) => { const S = h.n('dog', 'S', { n: 'pl' }), aff = k => ['собаки видят друг друга', h.cl({ S, V: [h.v('see', { s: '3p', der: [k] })] })]; return v === 1 ? [['собака видит собаку (и та её)', h.cl({ S: h.n('dog', 'A'), V: [h.v('see', { o: '3s' })], O: h.n('dog', 'O') })]] : v === 4 ? [['собаки видят друг друга (или себя)', h.cl({ S, V: [h.v('see', { s: '3p', der: ['refl'] })] })]] : v === 3 ? [aff('recp'), ['собаки видят друг друга (или себя)', h.cl({ S, V: [h.v('see', { s: '3p', der: ['refl'] })] })]] : [aff('recp')]; },
  GB114: (v, h) => v ? [['старик видит себя', h.intr('man', 'see', { der: ['refl'] })]] : null,
  GB113: (v, h) => v ? [['рыба умерла', h.intr('sw19', 'sw61', { t: 'pst' })], ['старик умертвил рыбу', h.cl({ S: h.n('man', 'A'), O: h.n('sw19', 'O'), V: [h.v('sw61', { t: 'pst', o: '3s', der: ['caus'] })] })]] : null,
  GB401: (v, h) => [['дерево горит', h.intr('sw23', 'sw84')], ['старик жжёт дерево', h.cl({ S: h.n('man', 'A'), O: h.n('sw23', 'O'), V: [h.v('sw84', { o: '3s', der: v ? [] : ['caus'] })] }), v ? 'глагол тот же' : 'без показателя нельзя']],
  // ---------- наклонение ----------
  '70A': (v, h) => { const a = (k, g) => [h.aff(h.w('sw65', 'идти'), k, g)], b = [h.w('sw65', 'идти')]; return v === 4 ? [['иди! идите!', a('imp', 'ПОВ')]] : v === 5 ? [['иди! идите!', h.cl({ S: h.p('2s', 'S', 'ты'), V: [h.v('sw65', { s: '2s' })] }), 'то же, что «ты идёшь»']] : [['иди!', v === 3 ? b : a('imp', 'ПОВ')], ['идите!', v === 2 ? [h.v('sw65', { s: '2p' })] : a('impl', 'ПОВ.МН')]]; },
  '71A': (v, h) => { const imp = v < 3, V = imp ? (h.ch['70A'] === 5 ? h.v('sw60', { s: '2s' }) : h.aff(h.w('sw60', 'спать'), 'imp', 'ПОВ')) : h.v('sw60', { s: '2s' }); return [['не спи!', v % 2 ? h.neg([V]) : [h.f('not3', 'не (в запрете)'), V]]]; },
  '72A': (v, h) => { const imp = h.aff(h.w('sw60', 'спать'), 'imp', 'ПОВ'), a = ['спи!', [imp]], b = ['поспим!', v === 4 ? [h.f('let', 'давай'), h.v('sw60', { s: '1i' })] : [h.aff(imp, 's1i', 'мы с тобой')]], c = ['пусть он спит!', v === 1 ? [h.aff(imp, 's3', 'он')] : [h.f('let'), h.v('sw60')]]; return [a, b, c]; },
  '73A': (v, h) => [['пусть собака спит!', v === 1 ? h.intr('dog', 'sw60', { der: ['opt'] }) : [h.f('let'), ...h.sleep()]]],
  '74A': (v, h) => [['собака умеет плавать', v === 1 ? h.intr('dog', 'sw63', { der: ['abil'] }) : h.cl({ S: h.n('dog'), V: (l => (h.vo ? l : l.reverse()))([v === 2 ? h.fv('can', 'мочь') : h.f('can', 'можно'), h.v('sw63', { fin: false })]) })]],
  '75A': (v, h) => [['возможно, собака спит', v === 2 ? h.intr('dog', 'sw60', { der: ['epi'] }) : v === 3 ? [h.f('may'), ...h.sleep()] : h.cl({ S: h.n('dog'), V: (l => (h.vo ? l : l.reverse()))([h.fv('may', 'может'), h.v('sw60', { fin: false })]) })]],
  '76A': (v, h) => { const l = k => h.cl({ S: h.n('dog'), V: (x => (h.vo ? x : x.reverse()))([h.fv(k, k === 'can' ? 'может' : 'может.быть'), h.v('sw63', { fin: false })]) }); return [['собака может плавать (умеет)', l('can')], ['собака, может быть, плавает', l(v === 3 ? 'may' : 'can'), v === 3 ? 'слово другое' : v === 1 ? 'слово то же; и «должна» с «должно быть» тоже одно слово' : 'слово то же']]; },
  // ---------- отрицание ----------
  '144B': (v, h) => {
    const p = { S: h.n('dog', 'A'), O: h.n('cat', 'O'), V: [h.v('see', { t: 'pst', o: '3s' })] }, n = [h.w('not', 'не')], X = h.n('house', 'loc'), i = h.order.indexOf('V'), pre = h.order.slice(0, i).split('').flatMap(k => p[k] || []), post = h.order.slice(i + 1).split('').flatMap(k => p[k] || []);
    return [['собака не увидела кошку в доме', { 1: [...n, ...pre, ...(pre.length ? [] : X), ...p.V, ...post, ...(pre.length ? X : [])], 2: [...pre, ...n, ...X, ...p.V, ...post], 3: [...pre, ...X, ...n, ...p.V, ...post], 4: [...pre, ...p.V, ...n, ...post, ...X], 5: [...pre, ...p.V, ...(post.length ? [...post, ...n, ...X] : [...X, ...n])], 6: [...pre, ...p.V, ...post, ...X, ...n] }[v]]];
  },
  '113A': (v, h) => { const no = d => h.cl({ S: h.n('dog'), V: h.neg([d ? h.suf(h.v('sw60', { fin: false }), 'sub') : h.v('sw60', { t: 'pst' })]) }); return [['собака спала', h.sleep('pst')], ['собака не спала', no(v === 2), v === 1 ? 'добавилось только «не»' : v === 2 ? 'изменился и сам глагол' : ''], ...(v === 3 ? [['собака не спала (другой случай)', no(true)]] : [])]; },
  '114A': (v, h) => { if (v === 7) return PHRASE['113A'](1, h); const fin = ![1, 4, 5].includes(v), der = [2, 4, 6].includes(v) ? ['irr'] : [], x = [3, 5, 6].includes(v) ? h.v('sw60', { fin, der }) : h.v('sw60', { t: 'pst', fin, der }); return [['собака спала', h.sleep('pst')], ['собака не спала', h.cl({ S: h.n('dog'), V: h.neg([fin ? x : h.suf(x, 'sub')]) }), [fin ? '' : 'глагол потерял личную форму', der.length ? 'появился показатель нереального' : '', [3, 5, 6].includes(v) ? 'время больше не выражено' : ''].filter(Boolean).join(', ')]]; },
  '115A': (v, h) => { const V = h.v('sw66', { t: 'pst' }), n = [h.f('nobody')], a = ['никто не пришёл', h.cl({ S: n, V: h.neg([V]) })], b = ['никто пришёл', h.cl({ S: n, V: [V] })]; return v === 4 ? [['нет человека, который пришёл', [...h.neg([h.f('exist')]), h.w('sw18'), h.w('rel', 'который'), V]]] : v === 1 ? [a] : v === 2 ? [b] : [a, b]; },
  GB138: (v, h) => v ? [['не спит собака', [h.w('not', 'не'), ...h.sleep()]]] : null,
  GB137: (v, h) => v ? [['собака не спит', [...h.sleep(), h.w('not', 'не')]]] : null,
  GB140: (v, h) => { const n = v ? h.w('not', 'не') : h.f('not3', 'не (другое)'); return [['собака не спит', h.cl({ S: h.n('dog'), V: h.neg([h.v('sw60')]) })], ['собаки нет', h.cl({ S: h.n('dog'), V: v ? h.neg([h.f('exist', 'есть')]) : [n] })], ['это не собака', [h.f('it'), ...(v ? h.neg([h.w('dog')]) : [n, h.w('dog')])]]]; },
  GB139: (v, h) => [['собака не спит', h.cl({ S: h.n('dog'), V: h.neg([h.v('sw60')]) })], ['не спи!', v ? [h.f('not3', 'не (в запрете)'), h.w('sw60')] : h.neg([h.w('sw60')])]],
  // ---------- вопрос ----------
  GB297: (v, h) => v ? [['собака спит? («спит – не спит»)', h.cl({ S: h.n('dog'), V: [h.v('sw60'), ...h.neg([h.v('sw60')])] })]] : null,
  GB324: (v, h) => [['что делает собака?', h.cl({ S: h.n('dog'), V: v ? [h.fv('whatdo', 'что.делать')] : h.vo ? [h.fv('make', 'делать', { o: '3s' }), h.w('sw7')] : [h.w('sw7'), h.fv('make', 'делать', { o: '3s' })] })]],
  // ---------- числа ----------
  '53A': (v, h) => v === 1 ? null : [['первый дом', 'o.1', 'c.1'], ['второй дом', 'o.2', 'c.2'], ['третий дом', 'o.3', 'c.3']].map(([t, a, b]) => { const m = h.env.cell('num', a) || h.env.cell('num', b); return m && [t, h.num([h.w('house')], split3(m))]; }).filter(Boolean).flatMap((x, i) => (v === 5 && !i ? [x, ['первый дом (тоже можно)', h.num([h.w('house')], [h.f('n1st', 'первый')])]] : [x])),
  '54A': (v, h) => { const m = h.env.cell('num', 'd.2'), S = h.n('man', 'A', { n: 'pl' }), V = [h.v('build', { t: 'pst', s: '3p', o: '3p' })]; return v === 1 || !m ? [['каждый старик построил два дома', h.cl({ S: [h.f('each'), h.w('man')], V, O: h.num([h.w('house')], [h.w('two')]) })]] : [['старики построили по два дома', h.cl({ S, V, O: h.num([h.w('house')], split3(m)) })]]; },
  '56A': (v, h) => { return [['старик и брат', h.link([h.w('man')], h.f('and', 'и'), [h.w('bro')])], ['все дома', [v === 3 ? { m: [[h.env.W('sw7'), 'что', true], [h.env.N('and'), 'и', true]] } : v === 2 ? { m: [[h.env.N('and'), 'все', true]] } : h.w('sw9', 'все'), h.w('house')]]]; },
  '131A': (v, h) => { const [t, id] = { 1: ['тридцать домов', 'c.30'], 2: ['тридцать домов', 'c.30'], 3: ['тридцать домов', 'c.30'], 4: ['тридцать домов', 'c.30'], 5: ['семь домов', 'c.7'], 6: ['три дома', 'c.3'] }[v], m = h.env.cell('num', id); return m && [[t, h.num([h.w('house')], split3(m)), { 2: 'двадцать и десять', 3: 'двадцать и десять', 4: 'две дюжины и шесть', 5: 'это слово значит «предплечье»: оно седьмое по счёту', 6: 'два и один' }[v] || 'три десятка']]; },
  GB334: (v, h) => v ? [['шесть: «пять-один»', [{ m: [[h.env.N('n5'), '5', true], [h.env.W('sw11'), '1', true]] }]]] : null,
  GB204: (v, h) => [['все собаки', [h.w('sw9', 'все'), ...h.n('dog', 'S', { n: 'pl', d: false })]], ['каждая собака', [v ? h.f('each') : h.w('sw9', 'все'), h.w('dog')]]],
  GB325: (v, h) => [['сколько собак?', [h.f('howmany'), ...h.n('dog', 'S', { n: 'pl', d: false })]], ['сколько воды?', [v ? h.f('howmuch', 'сколько (вещества)') : h.f('howmany'), h.w('sw75')]]],
  // ---------- сказуемое ----------
  '117A': (v, h) => {
    const e = h.f('exist', 'есть'), H = h.n('house', 'S', { d: false }), me = c => h.p('1s', c, 'я'), t = 'у меня есть дом';
    if (v === 1) return [[t, h.ch['82A'] === 2 || h.vo && h.ch['82A'] !== 1 ? [...h.adp(me('X'), h.f('to', 'у')), e, ...H] : [...h.adp(me('X'), h.f('to', 'у')), ...H, e], 'буквально «у меня дом есть»']];
    if (v === 2) return [[t, h.cl({ S: h.my('house', 'S'), V: [e] }), 'буквально «мой дом есть»']];
    if (v === 3) return [[t, [...me('S'), { stop: ',' }, ...h.cl({ S: H, V: [e] })], 'буквально «я – дом есть»']];
    if (v === 4) return [[t, h.cl({ S: me('S'), V: [e], X: h.n('house', 'com', { d: false }) }), 'буквально «я есть с домом»']];
    return [[t, h.cl({ S: me('A'), V: [h.fv('have', 'иметь', { s: '1s', o: '3s' })], O: h.n('house', 'O', { d: false }) })]];
  },
  '120A': (v, h) => [['он старик', cop(h, h.p('3s', 'S', 'он'), [h.w('man')], v === 1)]],
  '118A': (v, h) => both2(v, x => [['дом большой', x === 1 ? h.cl({ S: h.n('house'), V: [h.aff(h.w('big'), 's3', 'он')] }) : cop(h, h.n('house'), [h.big()], h.ch['120A'] !== 2), x === 1 ? 'признак оформлен как глагол' : '']], 1, 2, 3),
  '119A': (v, h) => { const zero = h.ch['120A'] === 2; return [['он старик', cop(h, h.p('3s', 'S', 'он'), [h.w('man')], !zero)], ['он в доме', v === 2 ? cop(h, h.p('3s', 'S', 'он'), h.n('house', 'loc'), !zero) : cop(h, h.p('3s', 'S', 'он'), h.n('house', 'loc'), true, h.f('exist', 'находиться'))]]; },
  '121A': (v, h) => {
    const b = h.ch.GB275 === 1 ? h.suf(h.w('big'), 'cmp', 'СРАВН') : h.w('big'), B = h.ch.GB276 === 1 && h.ch.GB275 !== 1 ? [h.f('more'), b] : [b], S = h.n('dog'), c = h.ch['120A'] === 1 && h.ch['118A'] !== 1, t = 'собака больше кошки';
    if (v === 1) return [[t, cop(h, S, h.vo ? [...B, ...h.n('cat', 'abl')] : [...h.n('cat', 'abl'), ...B], c), 'буквально «от кошки большая»']];
    if (v === 2) return [[t, h.vo ? [...S, h.w('big'), h.f('exceed'), ...h.n('cat', 'O')] : [...S, ...h.n('cat', 'O'), h.w('big'), h.f('exceed')], 'буквально «большая, превышает кошку»']];
    if (v === 3) return [[t, [...cop(h, S, [h.w('big')], c), { stop: ',' }, ...cop(h, h.n('cat'), [h.w('sw15')], c)], 'буквально «собака большая, кошка маленькая»']];
    return [[t, cop(h, S, [...B, h.f('than'), ...h.n('cat')], c)]];
  },
  GB275: (v, h) => v ? [['большой', [h.w('big')]], ['больше', [h.suf(h.w('big'), 'cmp', 'СРАВН')]]] : null,
  GB276: (v, h) => v ? [['более большая собака', h.adj([h.w('dog')], h.big()).flatMap(t => (t.m[0][0] === h.env.W('big') || t.m.some(m => m[2] && m[1] === h.env.name('big')) ? [h.f('more'), t] : [t]))]] : null,
  GB126: (v, h) => [['в доме есть вода', h.vo ? [...h.n('house', 'loc'), h.f(v ? 'exist' : 'cop', 'есть'), h.w('sw75')] : [...h.n('house', 'loc'), h.w('sw75'), h.f(v ? 'exist' : 'cop', 'есть')], v ? '' : 'той же связкой, что «он старик»']],
  // ---------- сложное предложение ----------
  '124A': (v, h) => { const I = h.p('1s', 'S', 'я'), z = h.v('sw60', { s: '1s' }), w = h.fv('want', 'хотеть', { s: '1s' }), t = 'я хочу спать', o = x => (x === 1 ? [t, h.cl({ S: I, V: h.vo ? [w, h.v('sw60', { fin: false })] : [h.v('sw60', { fin: false }), w] })] : [t, h.vo ? [...h.cl({ S: I, V: [w] }, 'SV'), ...h.cl({ S: I, V: [z] })] : [...I, ...h.cl({ S: I, V: [z] }), w], 'буквально «я хочу, чтобы я спал»']); return v === 3 ? [o(1), o(2)] : v < 3 ? [o(v)] : v === 4 ? [[t, h.cl({ S: I, V: [h.v('sw60', { s: '1s', der: ['des'] })] })]] : [[t, h.cl({ S: I, V: h.vo ? [h.f('want', 'охота'), z] : [z, h.f('want', 'охота')] })]]; },
  '128A': (v, h) => dep(v, x => ['старик сказал, что собака спит', h.say(h.n('man'), h.v('sw71', { t: 'pst' }), h.dep({ S: h.n('dog', x ? 'S' : 'gen') }, ['sw60', {}], x, x ? h.w('rel', 'что') : null))]),
  '125A': (v, h) => dep(v, x => ['старик пришёл, чтобы увидеть брата', h.join(h.intr('man', 'sw66', { t: 'pst' }), h.dep({ O: h.n('bro', 'O') }, ['see', { o: '3s' }], x, h.f('purp')))]),
  '126A': (v, h) => dep(v, x => ['когда собака уснула, пришёл старик', h.join(h.intr('man', 'sw66', { t: 'pst' }), h.dep({ S: h.n('dog', x ? 'S' : 'gen') }, ['sw60', { t: 'pst' }], x, x ? h.f('when') : null), true)]),
  '127A': (v, h) => dep(v, x => ['собака спит, потому что пришла ночь', h.join(h.sleep(), h.dep({ S: h.n('sw92') }, ['sw66', { t: 'pst' }], x, h.f('because')))]),
  '123A': (v, h) => { if (v === 5) return null; const S = h.p('3s', 'A', 'он'), V = [h.v('sw62', { t: 'pst', o: '3s' })], O = h.n('sw19', 'O'), c = X => h.cl({ S, V, O, X }), l = v === 1 ? [...h.adp([h.w('rel', 'который')], h.f('by')), ...c([])] : v === 2 ? c(h.n('sw77', 'ins')) : v === 3 ? [h.w('rel', 'что'), ...c(h.adp(h.p('3s', 'O', 'он'), h.f('by')))] : c([]), k = [h.w('sw77')]; return [['камень, которым он убил рыбу', h.ch['90A'] === 2 ? [...l, ...k] : [...k, ...l]]]; },
  GB421: (v, h) => v ? [['старик знает, что собака спит', h.say(h.n('man'), h.v('sw59'), [h.w('rel', 'что'), ...h.sleep()])]] : null,
  GB422: (v, h) => v ? [['старик знает, что собака спит', h.say(h.n('man'), h.v('sw59'), [...h.sleep(), h.w('rel', 'что')])]] : null,
  GB152: (v, h) => v ? [['старик, придя, сел', h.cl({ S: h.n('man'), V: [h.suf(h.w('sw66'), 'cnv'), h.v('sw68', { t: 'pst' })] }, 'SV')], ['старик, идя, говорил', h.cl({ S: h.n('man'), V: [h.suf(h.w('sw65'), 'cnvs'), h.v('sw71', { t: 'pst' })] }, 'SV')]] : null,
  GB151: (v, h) => v ? [['старик пришёл и сел', h.join([h.v('sw68', { t: 'pst' })], [...h.n('man'), h.suf(h.w('sw66'), 'ss')], true)], ['старик пришёл, и собака села', h.join(h.intr('dog', 'sw68', { t: 'pst' }), [...h.n('man'), h.suf(h.w('sw66'), 'ds')], true)]] : null,
  GB150: (v, h) => v ? [['старик пришёл, увидел дом и сел', [...h.n('man'), h.suf(h.w('sw66'), 'cnv'), { stop: ',' }, ...h.cl({ V: [h.suf(h.w('see'), 'cnv')], O: h.n('house', 'O') }, h.vo ? 'VO' : 'OV'), { stop: ',' }, h.v('sw68', { t: 'pst' })]]] : null,
};
// Числительное из таблицы: слова внутри ячейки разделены пробелом
function split3(m) { const out = []; for (const x of m) { if (/^ /.test(x[0]) || !out.length) out.push({ m: [] }); out[out.length - 1].m.push([x[0].trim(), x[1], x[2]]); } return out; }
const side2 = (h, l) => (h.ch['87A'] === 2 ? [h.w('house'), ...l] : [...l, h.w('house')]);
// Личная форма зависимого глагола, особая или обе
const dep = (v, f) => (v === 2 ? [f(true), f(false)] : [f(v === 1)]);
function cop(h, S, P, on, w = h.f('cop', 'есть')) { const V = on ? [w] : []; return h.order[0] === 'V' && (on || h.ch['82A'] === 2) ? (on ? [...V, ...S, ...P] : [...P, ...S]) : h.vo ? [...S, ...V, ...P] : [...S, ...P, ...V]; }

if (typeof module !== 'undefined') module.exports = { PHRASE, PHRASE_WORDS, PHRASE_AFFIXES, phraseKit };
