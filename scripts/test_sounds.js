// node scripts/test_sounds.js – вывод признаков из набора звуков и генератор слов
const assert = require('assert'), D = '../site/data/';
global.window = globalThis;
for (const f of ['features', 'languages', 'phonemes']) require(D + f + '.js');
const { deriveSounds, makeWords, PH_LIST } = require('../site/sounds.js');
const S = s => s.split(' ');

let d = deriveSounds(S('p t k ʔ h m n l w i e a o u'));                      // гавайский
assert.deepEqual([d['1A'], d['2A'], d['4A'], d['8A'], d['9A'], d['11A'], d.P16], [1, 2, 1, 2, 3, 1, 2]);
d = deriveSounds(S('p b t d k ɡ s z f v ʃ ʒ m n r l j y ø i e a o u a\u0303'));
assert.deepEqual([d['4A'], d['5A'], d['10A'], d['11A'], d['18A'], d['19A']], [4, 2, 1, 2, 1, 1]);
assert.deepEqual(deriveSounds(['p', 'a']), {});

// Правила должны совпадать с кодировкой: PHOIBLE – всегда, WALS – в большинстве языков.
const own = [], wals = {};
for (const [row, str] of Object.entries(window.INV)) {
  const der = deriveSounds([...str].map(c => PH_LIST[c.codePointAt(0) - 256].s));
  for (const [id, v] of Object.entries(der)) {
    const c = window.COLS[id][row];
    if (!c || c === '.') continue;
    const ok = parseInt(c, 36) === v;
    if (id[0] === 'P') own.push(ok); else { const w = wals[id] ||= [0, 0]; w[0] += ok; w[1]++; }
  }
}
const share = own.filter(Boolean).length / own.length;
console.log('PHOIBLE', (share * 100).toFixed(1) + '%', Object.entries(wals).map(([k, [a, b]]) => `${k} ${Math.round(a / b * 100)}%/${b}`).join(', '));
assert(share > 0.98);
for (const [k, [a, b]] of Object.entries(wals)) assert(a / b > (['1A', '3A'].includes(k) ? 0.4 : 0.65), k);

const w = makeWords(S('p t k m n l a i u'), 1, false, [['x', 'words'], ['y', 'words'], ['z', 'affixes']]);
for (const s of Object.values(w)) assert.match(s, /^[aiu]?([ptkmnl][aiu])*$/);
for (let i = 0; i < 300; i++) assert(!/^ŋ/.test(makeWords(S('ŋ t a'), 2, true, [['x', 'words']]).x));
assert.equal(makeWords(['p'], 1, false, [['x', 'words']]), null);
console.log('ok');
