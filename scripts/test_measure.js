// node scripts/test_measure.js – фонетическая сложность и уникальность на реальных языках
const assert = require('assert'), D = '../site/';
global.window = globalThis;
for (const f of ['features', 'languages', 'phonemes', 'scripts']) require(D + 'data/' + f + '.js');
Object.assign(globalThis, require(D + 'sounds.js'), require(D + 'tones.js'));
globalThis.PH_NUM = Object.fromEntries(PH_LIST.map((p, i) => [p.s, i]));
Object.assign(globalThis, require(D + 'writing.js'));
const { phonComplexity, phonScale, oddMeter } = require(D + 'measure.js');
const dec = x => x.toFixed(1), show = (l, names) => names.map(n => [n, l.find(x => LANGS[x[0]] === n)?.[1]]).filter(x => x[1] != null).map(([n, x]) => `${n} ${dec(x)}`).join(', ');

const ph = phonScale(), at = n => ph.langs.find(x => LANGS[x[0]] === n)[1];
console.log('звуки', ph.langs.length, show(ph.langs, ['Гавайский', 'Маори', 'Пираха', 'Японский', 'Испанский', 'Финский', 'Турецкий', 'Английский', 'Русский', 'Хинди', 'Вьетнамский', 'Грузинский', 'Аварский', 'Абхазский', 'Навахо', 'Къхонг']));
assert(at('Гавайский') < at('Турецкий') && at('Турецкий') < at('Русский') && at('Русский') < at('Абхазский'));
assert(phonComplexity('p t k m n s l a i u'.split(' '), 1, 1).score < 1.5);

const col = (id, i) => { const c = COLS[id][i]; return c && c !== '.' ? parseInt(c, 36) : null; }, mem = {};
const env = {
  stat: (f, t) => { const c = {}; let n = 0; for (const v of f.vals) c[v.v] = 0; for (let i = 0; i < LANGS.length; i++) { const v = col(f.id, i); if (v != null && (!t || TYPE[i] === t)) { c[v]++; n++; } } return n < 10 ? env.stat(f, '') : { c, n }; },
  pair: (a, va, b, vb) => mem[[a, va, b, vb]] ||= (() => { let na = 0, obs = 0; for (let i = 0; i < LANGS.length; i++) if (col(a, i) === va) { const x = col(b, i); if (x != null) { na++; if (x === vb) obs++; } } return { na, obs }; })(),
};
const m = oddMeter(env), sc = m.scale('');
console.log('уникальность', sc.langs.length, show(sc.langs, ['Английский', 'Русский', 'Турецкий', 'Индонезийский', 'Японский', 'Финский', 'Навахо', 'Баскский', 'Грузинский', 'Пираха', 'Китайский (мандаринский)', 'Немецкий', 'Французский', 'Хинди', 'Арабский (египетский)', 'Абхазский']));
const pick = f => Object.fromEntries(FEATURES.filter(x => x.src === 'W' || x.src === 'G').map(x => [x.id, x.vals.slice().sort((a, b) => f(a, b))[0].v]));
const plain = m.weigh(pick((a, b) => b.n - a.n), ''), wild = m.weigh(pick((a, b) => a.n - b.n), '');
console.log('всё обычное', dec(plain.score), 'всё редкое', dec(wild.score), wild.odd.length);
assert(plain.score < 2 && wild.score === 10);
const mids = sc.langs.map(x => x[1]).sort((a, b) => a - b); console.log('разброс', [0, .1, .25, .5, .75, .9, 1].map(p => dec(mids[Math.round((mids.length - 1) * p)])).join(' '));
// небольшой набор с пятью редкостями выделяется, с одной – нет
const few = Object.fromEntries(Object.entries(pick((a, b) => b.n - a.n)).slice(0, 60)), odd = Object.entries(pick((a, b) => a.n - b.n)).slice(0, 60);
const with_ = n => m.weigh({ ...few, ...Object.fromEntries(odd.filter((x, i) => i % 7 === 0).slice(0, n)) }, '').score;
console.log('редкостей 0–8 на 60 ответов', [0, 1, 2, 3, 5, 8].map(n => dec(with_(n))).join(' '));
console.log('ok');
