// node scripts/test_logic.js – закрытие вопросов и шкала сложности
const assert = require('assert'), D = '../site/';
global.window = globalThis;
for (const f of ['features', 'languages']) require(D + 'data/' + f + '.js');
const { solver, complexity, hardScale, NA } = require(D + 'logic.js');
const by = Object.fromEntries(window.FEATURES.map(f => [f.id, f]));
const run = (ch, open) => { const s = solver(open); for (const [k, v] of Object.entries(ch)) s.accept(k, v); return s; };

// нет падежей – закрыты все вопросы о падежах
let c = run({ '49A': 1 }).closed();
for (const [k, v] of Object.entries({ '50A': 1, '28A': 1, '21A': 5, '51A': 9, '98A': 1, GB070: 0, GB072: 0 })) assert.equal(c[k]?.v, v, k);
assert.deepEqual(c['50A'].why, ['49A']);
// у местоимений падежи бывают и без падежей у имён (he – him): это решает один вопрос 99A
for (const k of ['99A', 'GB071', 'GB073']) assert.equal(c[k], undefined, k);
c = run({ '49A': 1, '99A': 1 }).closed(); for (const k of ['GB071', 'GB073', 'GB408']) assert.equal(c[k].v, 0, k);
// нет приставок
c = run({ GB079: 0 }).closed(); assert.equal(c.GB090.v, 0); assert(!run({ GB079: 0 }).allows('69A').includes(1));
c = run({ '26A': 2 }).closed(); assert.equal(c.GB430.v, 0); assert.equal(c.GB079, undefined);
// цепочка, бессмысленный вопрос, запрет обратного
c = run({ '30A': 1 }).closed(); assert.equal(c.GB170.v, 0); assert.equal(c.GB030.v, 0);
assert.equal(run({ '81A': 1 }).closed()['81B'].v, NA);
assert.equal(run({ '83A': 1 }).closed()['81A'], undefined); assert(!run({ '83A': 1 }).allows('81A').includes(2));
assert.equal(run({ '81A': 1 }).accept('83A', 2), false);
// мягкое правило не спорит с ответом человека; открытый вопрос не закрывается
let s = run({ GB071: 1, '49A': 1 }); assert.equal(s.closed().GB071, undefined); assert.equal(s.closed().GB070.v, 0);
assert.equal(run({ '49A': 1 }, ['GB071']).closed().GB071, undefined);

// Реальные языки: сколько ответов закрывается и как часто это верно
let ok = 0, all = 0, most = 0;
for (let i = 0; i < window.LANGS.length; i += 9) {
  const own = {}; for (const f of window.FEATURES) { const x = window.COLS[f.id][i]; if (f.src === 'W' && x && x !== '.') own[f.id] = parseInt(x, 36); }
  const q = run(own).closed(); most = Math.max(most, Object.keys(q).length);
  for (const id in q) { const x = window.COLS[id][i]; if (by[id].src === 'G' && x && x !== '.') { all++; if (parseInt(x, 36) === q[id].v) ok++; } }
}
console.log(`закрытые ответы совпали с Grambank: ${ok} из ${all} (${Math.round(ok / all * 100)}%), больше всего закрыто у одного языка: ${most}`);
assert(ok / all > 0.8);

const h = hardScale(), at = n => h.langs.find(x => x[0] === window.LANGS.indexOf(n))?.[1].toFixed(1);
console.log('на шкале', h.langs.length, ['Индонезийский', 'Вьетнамский', 'Китайский', 'Маори', 'Йоруба', 'Английский', 'Французский', 'Турецкий', 'Финский', 'Японский', 'Немецкий', 'Русский', 'Грузинский', 'Навахо', 'Абхазский', 'Баскский', 'Хинди', 'Гренландский', 'Лезгинский'].map(n => n + ' ' + at(n)).join(', '));
assert(+at('Индонезийский') < +at('Английский') && +at('Английский') < +at('Русский'));
const x = complexity({ '49A': 1, '30A': 1, '102A': 1, '22A': 1 }), y = complexity({ '49A': 8, '30A': 5, '102A': 5, '22A': 7 });
assert(x.score < 5 && y.score > 5 && x.parts.every(p => p[1] < 0));
const m = Object.fromEntries(Object.entries(window.HARD).map(([k, [, v]]) => [k, +Object.keys(v).sort((a, b) => v[b] - v[a])[0]]));
assert.equal(complexity(m).score, 10);
console.log('ok');
