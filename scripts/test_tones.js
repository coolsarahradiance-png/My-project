// node scripts/test_tones.js – тоны в словах и на письме
const assert = require('assert'), D = '../site/';
global.window = globalThis;
for (const f of ['features', 'languages', 'phonemes', 'scripts', 'signs']) require(D + 'data/' + f + '.js');
Object.assign(globalThis, require(D + 'sounds.js'), require(D + 'tones.js'));
globalThis.PH_NUM = Object.fromEntries(PH_LIST.map((p, i) => [p.s, i]));
Object.assign(globalThis, require(D + 'writing.js'));
const N = s => s.normalize('NFD'), S = s => s.split(' '), eq = (a, b, m) => assert.equal(N(a), N(b), m);

// Знаки тонов не должны совпадать со знаками самих звуков
for (const p of PH_LIST) assert(!hasTone(p.s), p.s);
// Разбор и сборка
const L = S('m n k t s l a aː ã i u ai tʰ');
for (const w of ['mákù', 'mǎːn', 'mã̌', 'tʰàili', 'maku']) eq(joinTones(parseTones(w, L)), w);
eq(dropTones('mǎːnù'), 'maːnu');
assert.deepEqual(parseTones('mǎːn', L).map(p => [p.s, p.t]), [['m', undefined], ['aː', 'r'], ['n', undefined]]);
eq(toneWord('maːkutʰai', L, ['h'], false), 'máːkútʰái');
eq(toneWord('mákû', L, ['h'], false), 'mákú');                       // чужой тон заменён, свой остался
assert.equal([...N(toneWord('makusi', L, ['h', 'l'], true))].filter(c => /[\u0300\u0301]/.test(c)).length, 1);
assert(lacksTone('máku', L) && !lacksTone('mákú', L) && !lacksTone('mn', L));
let r = toneAt('maku', 2, L, 'h'); eq(r[0], 'máku'); assert.equal(r[1], 3);
r = toneAt(N('máku'), 3, L, 'f'); eq(r[0], 'mâku'); r = toneAt(N('máku'), 5, L, ''); eq(r[0], 'máku'); r = toneAt(N('máku'), 2, L, ''); eq(r[0], 'maku');
// Повторная расстановка ничего не меняет
for (let i = 0; i < 200; i++) { const w = toneWord('kamitʰaisaːnu', L, ['h', 'm', 'f', 'v'], i % 2); assert.equal(toneWord(w, L, ['h', 'm', 'f', 'v'], i % 2), w); }

// Запись
const all = TONES.map(t => t.id), w = (id, text, list, mode, own) => { const l = S(list), sc = scriptById[id]; return writeWord(text, sc, sc ? fitScript(l, sc, 2).map : {}, l, {}, toneSigns(sc, mode === 'num' ? ['h', 'l', 'f'] : all, mode, own)); };
for (const [id, text, list, want, mode, own] of [
  ['latn-pinyin', 'mǎ', 'm a', 'mǎ'], ['latn-pinyin', 'mákàn', 'm n k a', 'ma¹gan²', 'num'], ['latn-vi', 'mâ', 'm a', 'mạ'], ['cyrl-ru', 'mà', 'm a', 'ма̀'],
  ['thai', 'mâː', 'm aː', 'ม้า'], ['thai', 'mêː', 'm eː', 'เม้'], ['thai', 'mìː', 'm iː', 'มี่'], ['laoo', 'mâː', 'm aː', 'ມ້າ'],
  ['bopo', 'mà', 'm a', 'ㄇㄚˇ'], ['hang', 'hánkùk', 'h n k a u', '한¹국²'.replace('국', '국'), 'num'], ['deva', 'mátà', 'm t a', 'मा¹ता²', 'num'],
  ['hira', 'sákà', 's k a', 'さか'], ['hebr', 'ʃálòm', 'ʃ l m a o', w('hebr', 'ʃalom', 'ʃ l m a o')], ['thai', 'máːnàː', 'm n aː', 'มา!นา', '', { h: '!', l: '' }],
  ['latn-pinyin', 'mákàn', 'm n k a', 'magan', 'none'], ['grek', 'másàs', 'm s a', 'μα¹σας²', 'num'],
]) if (scriptById[id]) eq(w(id, text, list, mode, own), want, `${id} ${text}`); else console.log('нет письма', id);
// Во всех письменностях слово с тонами без знаков пишется так же, как слово без тонов
let n = 0;
for (const sc of [...SCRIPTS, ...SIGNS]) for (const [a, b] of [['mákitùn', 'makitun'], ['àtaːnkí', 'ataːnki'], ['kǎisân', 'kaisan']]) {
  const l = S('m n k t s a aː i u ai'), map = fitScript(l, sc, 2).map, off = toneSigns(sc, ['h', 'l'], 'none'), num = toneSigns(sc, all, 'num');
  eq(writeWord(a, sc, map, l, {}, off), writeWord(b, sc, map, l), sc.id);
  const x = writeWord(a, sc, map, l, {}, num); assert(!/undefined|null/.test(x) && x.match(/[¹²³⁴-⁹⁰]/g).length >= 2, sc.id + x);
  eq(x.replace(/[¹²³⁴-⁹⁰]/g, ''), writeWord(b, sc, map, l), sc.id + ' цифры'); n++;
}
// Тоны из PHOIBLE известны приложению
for (const l of Object.values(TONED)) assert(l && [...l].every(t => TONE[t]) && sortTones([...l]).join('') === l, l);
const words = makeWords(L, 2, false, [['a', 'words'], ['b', 'words']], [], Math.random, x => toneWord(x, L, ['h', 'l'], false));
assert(Object.values(words).every(x => !lacksTone(x, L)));
console.log('ok, записей', n, 'языков с тонами', Object.keys(TONED).length);
