const test = require('node:test'), assert = require('node:assert'), E = require('./engine.js');
const L = (o = {}) => ({ cons: 'm n p t k s l r j w t͡ʃ θ'.split(' '), vows: 'a i u'.split(' '), syl: 1, stress: 5, ep: 'i', hiatus: 'keep', glide: 'j', ...o });
const w = (s, o) => E.word(s.split('-').map(f => ({ f, g: f })), L(o));
const S = (P = {}) => { const p = { ...E.defaultPassport(), ...P }, i = E.inventory(p); return { P: p, cons: i.cons.join(' '), vows: i.vows.join(' '), ep: 'i', hiatus: 'keep', glide: 'j', forms: {}, off: {}, place: {}, custom: [], lex: [['niru', 'кошка', 'n'], ['sapi', 'рыба', 'n'], ['mak', 'есть', 'vt'], ['tir', 'спать', 'vp']] }; };
const txt = r => r.words.map(x => x.gloss).join(' ');

test('слог (C)V: ни одного скопления и закрытого слога', () => {
  assert.equal(w('mak-n', { syl: 0 }).text, 'makini');
  for (let i = 0; i < 500; i++) assert.match(w([0, 1, 2].map(() => E.randomRoot(2, L(), 2)).join('-').replace(/[^a-zθ͡ʃ-]/g, ''), { syl: 0 }).segs.map(s => s.v ? 'V' : 'C').join(''), /^(C?V)*$/);
});
test('умеренный слог: допустимы CVC и C+плавный', () => {
  assert.equal(w('mak-ta').text, 'makta'); assert.equal(w('mak-n').text, 'makin'); assert.equal(w('mak-s-ta').text, 'maksita'); assert.equal(w('pra').text, 'pra');
  for (let i = 0; i < 500; i++) { const r = w(['pstak', 'nks', 'trimp', 'k', 'ata', 'str'].sort(() => Math.random() - .5).join('-')); assert.ok(r.syl.every(x => /^C{0,2}VC?$/.test(x.map(s => s.v ? 'V' : 'C').join(''))), r.ipa); }
});
test('стык гласных', () => { assert.equal(w('ta-i').text, 'tai'); assert.equal(w('ta-i', { hiatus: 'glide' }).text, 'taji'); assert.equal(w('ta-i-u', { hiatus: 'drop' }).text, 'tu'); });
test('ударение и диграфы', () => {
  assert.equal(w('nirukati').ipa, 'ni.ruˈka.ti'); assert.equal(w('nirukati', { stress: 1 }).ipa, 'ˈni.ru.ka.ti'); assert.equal(w('nirukati', { stress: 4 }).ipa, 'niˈru.ka.ti');
  assert.equal(w('nirukati', { stress: 0 }).ipa, 'ni.ru.ka.ti'); assert.equal(w('t͡ʃa').segs.length, 2);
});
test('бюджет звуков', () => { assert.equal(E.budget(10, 5, 2, 0), 55); assert.equal(E.budget(10, 5, 2, 1), (1 + 10 + 16) * 5 * 11); assert.equal(E.minSyllables(100, 1000, .1), 2); assert.equal(E.minSyllables(1, 10, .1), Infinity); });
test('падежи: число соответствует паспорту', () => { for (let a = 0; a < 6; a++) [2, 3, 4, 5, 6, 8, 12].forEach((n, i) => { const c = E.caseList({ align: a, cases: i + 1 }).length; if (a === 0) assert.ok(c <= n); else assert.equal(c, a === 4 ? Math.max(3, n) : n); }); });
test('фраза: порядок и падеж', () => {
  const q = { s: 'n:0', o: 'n:1', v: 2, tense: 'PST' };
  assert.equal(txt(E.phrase(S(), q)), 'кошка рыба-ACC есть-PST');
  assert.equal(txt(E.phrase(S({ align: 3, order: 3 }), q)), 'есть-PST рыба кошка-ERG');
  assert.equal(txt(E.phrase(S({ align: 3 }), { ...q, v: 3 })), 'кошка спать-PST');
  assert.equal(txt(E.phrase(S({ align: 5 }), { ...q, v: 3 })), 'кошка-PAT спать-PST');
  assert.equal(txt(E.phrase(S({ aff: 1 }), { ...q, s: '1SG' })), 'рыба-ACC есть-PST-1SG');
  assert.equal(txt(E.phrase(S({ neg: 5 }), { ...q, neg: true })), 'кошка рыба-ACC NEG есть-NEG-PST');
  assert.equal(txt(E.phrase(S({ neg: 2, aff: 1 }), { ...q, s: '1SG', neg: true })), 'рыба-ACC NEG-1SG есть-PST');
  assert.equal(txt(E.phrase(S({ cases: 0, subj: 2 }), { ...q, s: '1SG' })), 'рыба-1SG есть-PST');
});
test('все сочетания паспорта собираются без ошибок', () => { for (let i = 0; i < 4000; i++) { const P = {}; E.FEATURES.forEach(f => P[f.id] = Math.floor(Math.random() * f.opts.length)); const s = S(P); E.formCount(s, 'n'); E.clashes(s); const r = E.phrase(s, { s: i % 2 ? 'n:0' : '2PL', o: i % 3 ? 'n:1' : '1SG', v: 2 + i % 2, place: i % 2 ? 1 : '', neg: i % 5 == 0, tense: 'FUT', spl: i % 7 == 0 }); assert.ok(r.words.length && r.words.every(x => x.text)); const v = E.inventory(P); assert.equal(new Set(v.cons).size, v.cons.length); const [a, b] = E.RANGE.cons[P.cons]; assert.ok(v.cons.length >= a && v.cons.length <= b); } });
test('формы по умолчанию не совпадают', () => { for (let i = 0; i < 3000; i++) { const P = {}; E.FEATURES.forEach(f => P[f.id] = Math.floor(Math.random() * f.opts.length)); assert.deepEqual(E.clashes(S(P)), []); } });
test('числа: разложение обратимо', () => { for (const [m, b] of [['b', 6], ['b', 10], ['b', 20], ['mix', 20]]) for (let n = 1; n < 3000; n++) assert.equal(E.decompose(n, m, b).reduce((s, x) => s + x.d * x.v, 0), n); });
test('счёт по телу', () => { assert.equal(E.LAP, 23); assert.equal(E.bodyNumber(12).idx, 11); assert.deepEqual(E.bodyNumber(13), { point: 13, laps: 0, far: true, idx: 10 }); assert.equal(E.bodyNumber(23).idx, 0); assert.equal(E.bodyNumber(24).laps, 1); });
test('индекс синтеза', () => { const r = E.synthesis('niru sapi-n mak-si. — ok'); assert.equal(r.words, 4); assert.equal(r.morphs, 6); assert.equal(r.index, 1.5); });
test('паспорт из конструктора', () => { const r = E.parsePassport('Паспорт языка\nСколько согласных: Средне, 19–25\nСлог: Простой: (C)V\nПорядок слов: VOS\nТон: Нет тона\nСчёт: не выбрано'); assert.deepEqual(r.found, { cons: 2, syl: 0, order: 3 }); assert.deepEqual(r.missed, ['Счёт']); });
