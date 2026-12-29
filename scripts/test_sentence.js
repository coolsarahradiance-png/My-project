// Проверка схемы предложения: node scripts/test_sentence.js
const assert = require('assert');
const { buildSentence } = require('../site/sentence.js');
const say = (ch, mode = 'pos') => buildSentence(ch, {}, mode).words.map(w => w.m.map(m => m[1]).join('-')).join(' ');

assert.equal(say({}), 'большой собака старик видеть этот два кошка в дом');
assert.equal(say({ '81A': 1 }), 'большой собака старик в дом этот два кошка видеть');
assert.equal(say({ '81A': 4, '98A': 4, '85A': 1 }), 'видеть этот два кошка большой собака-ЭРГ старик дом в');
assert.equal(say({ '33A': 1, '55A': 3, '88A': 2, '89A': 2 }), 'большой собака старик видеть МН-кошка два КЛФ этот в дом');
assert.equal(say({ '102A': 5, '26A': 6, '66A': 1, '69A': 1 }), 'большой собака старик он-их-ПРОШ-видеть этот два кошка в дом');
assert.equal(say({ '49A': 1, '98A': 2, '24A': 2 }), say({}), 'без падежей показателей быть не должно');
assert.equal(say({ '143A': 14 }, 'neg'), 'большой собака старик не видеть не этот два кошка в дом');
assert.equal(say({ '116A': 4 }, 'q'), 'видеть большой собака старик этот два кошка в дом');
assert.equal(say({ '116A': 1, '92A': 2 }, 'q'), 'большой собака старик видеть этот два кошка в дом ли');
console.log('ok');
