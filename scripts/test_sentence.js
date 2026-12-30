// Проверка схемы предложения: node scripts/test_sentence.js
const assert = require('assert');
const { buildSentence } = require('../site/sentence.js');
const say = (ch, mode = 'pos') => buildSentence(ch, {}, mode).words.map(w => w.m.map(m => m[1]).join('-')).join(' ');

assert.equal(say({}), 'большой собака старик видеть этот два кошка в дом который мой брат строить');
assert.equal(say({ '81A': 1 }), 'большой собака старик в дом который мой брат строить этот два кошка видеть');
assert.equal(say({ '81A': 4, '98A': 4, '85A': 1 }), 'видеть этот два кошка большой собака-ЭРГ старик дом который строить мой брат-ЭРГ в');
assert.equal(say({ '33A': 1, '55A': 3, '88A': 2, '89A': 2 }), 'большой собака старик видеть МН-кошка два КЛФ этот в дом который мой брат строить');
assert.equal(say({ '102A': 5, '26A': 6, '66A': 1, '69A': 1 }), 'большой собака старик он-их-ПРОШ-видеть этот два кошка в дом который мой брат он-его-ПРОШ-строить');
assert.equal(say({ '49A': 1, '98A': 2, '24A': 2 }), say({}), 'без падежей показателей быть не должно');
assert.equal(say({ '143A': 14 }, 'neg'), 'большой собака старик не видеть не этот два кошка в дом который мой брат строить');
assert.equal(say({ '116A': 4 }, 'q'), 'видеть большой собака старик этот два кошка в дом который мой брат строить');
assert.equal(say({ '116A': 1, '92A': 2 }, 'q'), 'большой собака старик видеть этот два кошка в дом который мой брат строить ли');
// придаточное: место и способ связи
const tail = ch => say(ch).split('кошка ')[1];
assert.equal(tail({ '90A': 2, '122A': 4 }), 'в мой брат строить дом');
assert.equal(tail({ '90A': 3 }), 'в мой брат строить дом');
assert.equal(tail({ '122A': 2 }), 'в дом мой брат строить дом');
assert.equal(tail({ '122A': 3 }), 'в дом что мой брат строить он');
assert(say({ '90A': 4 }).startsWith('который мой брат строить дом большой'));
assert.equal(tail({ '57A': 1 }), 'в дом который мой-брат строить');
// любое сочетание ответов собирается без пустых и лишних частей
global.window = globalThis; require('../site/data/features.js');
const ids = '49A 51A 98A 33A 30A 87A 37A 24A 86A 55A 89A 88A 85A 69A 65A 66A 102A 26A 103A 104A 77A 78A 112A 143A 81A 84A 116A 92A 57A 90A 122A'.split(' ').map(id => FEATURES.find(f => f.id === id));
for (let i = 0; i < 20000; i++) {
  const ch = {}; for (const f of ids) if (Math.random() < 0.8) ch[f.id] = f.vals[Math.floor(Math.random() * f.vals.length)].v;
  for (const m of ['pos', 'neg', 'q']) { const w = buildSentence(ch, {}, m).words, g = w.map(x => x.m.map(y => y[1]).join('-')).join(' '); assert(w.every(x => x && x.m.every(y => y[0] && y[1])), g); for (const k of ['собака', 'старик', 'кошка', 'дом', 'брат', 'видеть', 'строить', 'мой']) assert(g.includes(k), k + ': ' + g); assert.equal(new Set(w.map(x => x.key)).size, w.length, 'повтор ключа: ' + w.map(x => x.key)); }
}
console.log('ok');
