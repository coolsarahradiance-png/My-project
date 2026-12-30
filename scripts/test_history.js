// Проверка звуковых правил на настоящих словах: node scripts/test_history.js
const assert = require('assert');
const E = require('./env.js')(['phono', 'history']);
let n = 0;
for (const c of E.CHANGES) for (const [from, to, note, st] of c.real) {
  const r = E.evolve(from, c.rules, E.PLAIN, { '14A': st || c.st || 2 });
  if (r.w.normalize('NFC') !== to.normalize('NFC')) { console.log(c.id, from, '→', r.w, 'ожидалось', to, r.steps.map(s => c.rules[s[0]] + ' ' + s[1]).join(' | ')); process.exitCode = 1; } n++;
}
for (const [r] of E.SINGLE) E.parseRule(r);
const one = (w, r, ch = {}) => E.evolve(w, [r], [], ch).w;
assert.equal(one('apapa', 'p > b / V_V'), 'ababa');
assert.equal(one('sapa', 'p > ∅ / V_V'), 'saa');
assert.equal(one('asta', 's > h / _C'), 'ahta');
assert.equal(one('pan', 'V > +\u0303 / _N#').normalize('NFC'), 'pãn');
assert.equal(one('tapas', 'a > e / _s#'), 'tapes');
assert.equal(one('kapa', "'a > o", { '14A': 2 }), 'kopa');
assert.equal(one('kapa', '~a > ə', { '14A': 2 }), 'kapə');
assert.equal(one('paːti', '-ː'), 'paːti');
assert.equal(one('paːti', 'Vː > -ː'), 'pati');
assert.equal(one('ganga', 'n > ŋ / _k'), 'ɡanɡa');
for (const bad of ['p b', 'p > V', 'X > a', '[p t] > [b d ɡ]', 'p > b / VV', 'p > b / V_[t']) assert.throws(() => E.parseRule(bad), undefined, bad);
if (!process.exitCode) console.log('ok:', n, 'настоящих слов');
