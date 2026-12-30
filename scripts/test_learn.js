// node scripts/test_learn.js – оценка трудности изучения против сроков FSI для англоговорящих
// FSI: I – 600–750 часов, II – 900, III – 1100, IV – 2200. https://www.state.gov/foreign-language-training
const assert = require('assert'), D = '../site/';
global.window = globalThis;
for (const f of ['features', 'languages', 'phonemes', 'scripts']) require(D + 'data/' + f + '.js');
Object.assign(globalThis, require(D + 'sounds.js'), require(D + 'tones.js'));
globalThis.PH_NUM = Object.fromEntries(PH_LIST.map((p, i) => [p.s, i]));
Object.assign(globalThis, require(D + 'writing.js'));
const { CEFR, learnCost, realLang, newWordsShare, nativeList } = require(D + 'learn.js'), at = n => LANGS.indexOf(n);
const cost = (n, nat = 'Английский') => learnCost(realLang(at(n)), at(nat), newWordsShare(at(n), at(nat)));
const FSI = {
  675: 'Датский|Голландский|Итальянский|Норвежский|Португальский|Румынский|Испанский|Шведский|Французский', 900: 'Немецкий|Индонезийский|Суахили',
  1100: 'Албанский|Амхарский|Армянский|Бенгальский|Болгарский|Бирманский|Чешский|Персидский|Эстонский|Финский|Грузинский|Греческий|Иврит|Хинди|Венгерский|Исландский|Кхмерский|Лаосский|Латышский|Литовский|Монгольский|Непальский|Польский|Русский|Тагальский|Тамильский|Телугу|Тайский|Турецкий|Украинский|Вьетнамский',
  2200: 'Арабский (литературный)|Китайский|Кантонский|Японский|Корейский',
};
let ok = 0, all = 0; const off = [];
for (const h in FSI) for (const n of FSI[h].split('|')) { const x = cost(n).hours, c = x < 780 ? 675 : x < 1000 ? 900 : x < 1600 ? 1100 : 2200; all++; if (c === +h) ok++; else off.push(`${n} ${Math.round(x)} (FSI ${h})`); }
console.log(`в той же категории ${ok} из ${all}; мимо: ${off.join(', ')}`);
assert(ok >= all * 0.7);
for (const [a, b] of [['Испанский', 'Русский'], ['Турецкий', 'Китайский'], ['Французский', 'Хинди']]) assert(cost(a).hours < cost(b).hours);
console.log('для русских:', ['Украинский', 'Английский', 'Турецкий', 'Китайский'].map(n => { const c = cost(n, 'Русский'); return `${n} ${Math.round(c.hours)} ч ${c.score.toFixed(1)}`; }).join(', '), '| родных языков', nativeList().length);
const same = learnCost(realLang(at('Русский')), at('Русский'), 0); assert.equal(same.hours, 540); assert(nativeList().includes(at('Русский')));
const odd = (ph, nat) => learnCost({ get: () => null, ph: ph.split(' ') }, at(nat), 1).sounds.map(x => x.s).sort().join(' ');
assert.equal(odd('p t k m n s i u e o a', 'Русский'), ''); assert.equal(odd('p t k i iː a', 'Английский'), 'i'); assert.equal(odd('p θ q a', 'Русский'), 'q θ');
// Уровни: испанский для англоговорящих близок к таблице Cambridge, каждый следующий уровень дольше, малый словарь короче
const lv = (n, l, size) => learnCost(realLang(at(n)), at('Английский'), newWordsShare(at(n), at('Английский')), l, size), cam = { A1: [90, 100], A2: [180, 200], B1: [350, 400], B2: [500, 600], C1: [700, 800], C2: [1000, 1200] };
console.log('уровни:', ['Испанский', 'Китайский'].map(n => n + ' ' + Object.keys(CEFR).map(l => `${l} ${Math.round(lv(n, l).hours)}/${lv(n, l).score.toFixed(1)}`).join(', ')).join('; '));
for (const l in cam) { const x = lv('Испанский', l).hours; assert(x > cam[l][0] * 0.75 && x < cam[l][1] * 1.25, `${l} ${x}`); }
for (const n of ['Испанский', 'Китайский', 'Турецкий']) { const h = Object.keys(CEFR).map(l => lv(n, l).hours); assert(h.every((x, i) => !i || x > h[i - 1])); assert(lv(n, 'C1', 1000).hours < lv(n, 'C1').hours && lv(n, 'A1', 4000).hours === lv(n, 'A1').hours); }
console.log('ok');
