// Таблицы форм, звуковые процессы, слог, ударение, тоны на стыках и словообразование: node scripts/test_forms.js
const assert = require('assert'), eq = assert.equal;
const E = require('./env.js')(['sentence', 'phono', 'forms', 'deriv']);
const N = s => s.normalize('NFC'), L = 'p b t d k ɡ m n ŋ s z r l j i u e o a y ø ə'.split(' ');
const T = (f, ch, o = {}) => { const t = f(ch, 'kato', k => k, k => k, { list: L, ...o }), c = {}; t.forEach(x => x.rows.forEach(r => r.cells.forEach(y => { if (y) c[y.id] = y.m.map(z => z[0].trim()).join('-'); }))); return c; };

// склонение
let c = T(E.nounForms, { '49A': 6, '98A': 2, '33A': 2 }); eq(c['n.nom.sg'], 'kato'); eq(c['n.acc.pl'], 'kato-pl-acc'); eq(Object.keys(c).length, 12);
c = T(E.nounForms, { '49A': 4, '98A': 4, '33A': 1, '51A': 2 }); eq(c['n.erg.pl'], 'erg-pl-kato'); assert(c['n.abs.sg']);
eq(Object.keys(T(E.nounForms, { '49A': 1, '33A': 9 })).length, 1);
c = T(E.nounForms, { '49A': 6, '33A': 2, '21A': 2, '28A': 2 }); eq(c['n.gen.pl'], 'kato-gen.pl'); eq(c['n.acc.pl'], c['n.nom.pl'], 'винительный совпал с именительным');
eq(T(E.nounForms, { '33A': 3 })['n.nom.pl'], 'kate'); eq(T(E.nounForms, { '33A': 5 })['n.nom.pl'], 'kato-kato');
eq(Object.keys(T(E.nounForms, { '57A': 1, '39A': 5 })).filter(k => /pos/.test(k)).length, 7);
// спряжение
c = T(E.verbForms, { '66A': 1, '67A': 1, '65A': 1, '102A': 2 }); eq(c['v.pst.1s'], 'kato-pst-s1'); eq(c['v.pstp.3p'], 'kato-pfv-pst-s3p'); assert(c['v.fut.1s']);
c = T(E.verbForms, { '66A': 1, '102A': 5, '26A': 6, '103A': 5 }); eq(c['v.o.1s.2s'], 's1-o2-kato-pst'); assert(!c['v.o.1s.1p']); eq(c['v.o.3s.1s'], 'o1-kato-pst', 'нулевое третье лицо');
eq(T(E.verbForms, { '66A': 1, '79A': 1 }, { alt: 'vento' })['v.pst'], 'vento-pst'); eq(Object.keys(T(E.verbForms, { '69A': 5, '66A': 1 })).length, 1);
// прилагательное
eq(Object.keys(E.adjForms({ '30A': 3, GB184: 1, '33A': 2 }, 'x', k => k)[0].rows).length, 3);

// процессы: [процесс, части, что должно получиться]
const say = (id, parts, o = {}) => N(E.wordOf(E.pronounce(parts.map((f, i) => [f, '', i === (o.root ?? 0)]), { list: o.list || L, ch: o.ch || {}, procs: [id], sandhi: o.sandhi || [], shape: o.shape }, o.soft, o.before)));
eq(say('harm', ['tek', 'la']), 'tekle'); eq(say('harm', ['tak', 'le']), 'takla'); eq(say('umlaut', ['kot', 'i']), 'køti'); eq(say('reduc', ['kato'], { ch: { '14A': 2 } }), 'katə');
eq(say('devoic', ['rad']), 'rat'); eq(say('devoic', ['rad', 'er']), 'rader'); eq(say('assim', ['pros', 'ba']), 'prozba'); eq(say('assim', ['lod', 'ka']), 'lotka'); eq(say('nasal', ['un', 'beso'], { root: 1 }), 'umbeso'); eq(say('nasal', ['un', 'ɡato'], { root: 1 }), 'uŋɡato');
eq(say('palat', ['ruk', 'i']), 'rutʃi'); eq(say('lenit', ['lobo']), 'loβo'); eq(say('mutat', ['kato'], { soft: true }), 'ɡato'); eq(say('grad', ['katu', 'n']), 'kadun'); eq(say('grad', ['katu']), 'katu');
eq(say('epen', ['straik'], { shape: { s: [], e: [], cl: [] } }), 'sətəraikə'); eq(say('elis', ['le', 'ami'], { root: 1 }), 'lami'); eq(say('liais', ['ami'], { before: { v: true, s: 'e' } }), 'zami');
eq(say('sandhi', ['ní', 'hàu'], { sandhi: ['glide'] }), N('níhâu'));
// ударение
const st = (w, ch) => N(E.sayWord(E.soundsOf(w, L), ch)); eq(st('katolina', { '14A': 6 }), 'katoˈlina'); eq(st('katolina', { '14A': 2 }), 'ˈkatolina'); eq(st('katolina', { '14A': 7 }), 'katoliˈna'); eq(st('kato', {}), 'kato');
eq(st('katolin', { '14A': 1, '15A': 3, '16A': 3 }), 'katoˈlin'); eq(st('katoli', { '14A': 1, '15A': 3, '16A': 3 }), 'kaˈtoli'); eq(st('kastra', { '14A': 7 }), 'kasˈtra');
// слог: придуманные слова не нарушают заданных правил
let seed = 1; const rnd = () => (seed = (seed * 75 + 74) % 65537) / 65537; let bad = 0, all = 0;
for (const p of [{ s: ['ŋ', 'r'], e: ['n'], cl: [], need: true }, { s: [], e: ['s', 't', 'n'], cl: ['pr', 'st', 'nt', 'ks'], need: false }, { s: ['p'], e: [], cl: [], need: false }]) {
  const w = E.makeWords(L, 2, false, Array.from({ length: 150 }, (_, i) => ['k' + i, 'words']), [], rnd, x => x, p);
  for (const x of Object.values(w)) { all++; const b = E.badShape(x, L, p); if (b.length || p.need && /^[aeiouyøə]/.test(x)) { bad++; console.log(x, b); } }
}
eq(bad, 0);
// словообразование
eq(E.DTASKS.length, 40); eq(new Set(E.DTASKS.map(t => t[0])).size, 40);
for (const t of E.DTASKS) { assert(E.DGROUPS.some(g => g.id === t[1]), t[0]); for (const k of [].concat(t[3])) assert(E.SWADESH.some(x => x[0] === k) || k === 'house', k); }
const d = (id, way, first) => { const m = E.deriveWord(E.DTASKS.find(t => t[0] === id), way, 'er', k => 'k' + k, first, L); return m && m.map(x => x[0]).join(''); };
eq(d('d1', 'suf', true), 'ksw62er'); eq(d('d1', 'pre', true), 'erksw62'); eq(d('d1', 'word', true), 'ksw62 er'); eq(d('d38', 'comp', false), 'ksw75ksw40', 'индонезийский порядок: вода + глаз'); eq(d('d1', 'none', true), null);
// местоимения и числительные
{
  const P = (ch, W = k => k) => T2(E.pronForms(ch, k => '-' + k, W, k => k)), N = (ch, own) => T2(E.numForms(ch, k => '-' + k, k => ({ sw11: 'n1', two: 'n2', sw10: 'many' }[k]), k => k, own));
  const T2 = t => Object.fromEntries(t.flatMap(x => x.rows.flatMap(r => r.cells.filter(Boolean).map(c => [c.id, c.m.map(p => p[0]).join('')]))));
  let c = P({ '49A': 1, '99A': 2 }); eq(c['p.1s.nom'], 'sw1'); eq(c['p.1s.acc'], 'sw1-acc'); assert(!c['p.1i.nom']);
  c = P({ '39A': 5, '45A': 2, '35A': 8, '44A': 3 }); eq(c['p.1p.nom'], 'sw1-pl'); eq(c['p.2h.nom'], c['p.2p.nom']); assert(c['p.1i.nom'] && c['p.3f.nom'] === 'he-ag2');
  c = P({ '35A': 2 }); assert(!c['p.1p.nom'] && c['p.3s.nom']); eq(P({ '39A': 2 })['p.1p.nom'], 'sw1');
  assert(P({})['p.my.1s'] && !P({ '57A': 2 })['p.my.1s']);
  c = N({ '131A': 1, '53A': 6 }); eq(c['c.21'], 'n2 n10 n1'); eq(c['c.99'], 'n9 n10 n9'); eq(c['o.1'], 'n1st'); eq(c['o.21'], 'n2 n10 n1-ord');
  eq(N({ '131A': 1, '89A': 2 })['c.30'], 'n10 n3'); eq(N({ '131A': 2 })['c.99'], 'n4 n20 n10 n9'); eq(N({ '131A': 3 })['c.100'], 'n5 n20'); eq(N({ '131A': 4 })['c.100'], 'n8 n12 n4');
  eq(N({ '131A': 6 })['c.4'], 'n2 n2'); eq(N({ '131A': 6 })['c.3'], 'n2 n1'); eq(N({ '131A': 1, '54A': 2 })['d.3'], 'n3 n3');
  eq(N({}, n => (n === 11 ? 'eleven' : ''))['c.11'], 'eleven');
}
console.log('ok:', all, 'слов');
