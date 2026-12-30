// node scripts/test_writing.js – подбор письменности и запись слов
const assert = require('assert'), D = '../site/';
global.window = globalThis;
for (const f of ['features', 'languages', 'phonemes', 'scripts', 'signs']) require(D + 'data/' + f + '.js');
Object.assign(globalThis, require(D + 'sounds.js'), require(D + 'tones.js'));
globalThis.PH_NUM = Object.fromEntries(PH_LIST.map((p, i) => [p.s, i]));
const { scriptSounds, fitScript, rankScripts, writeWord, scriptById, toSounds, vowelSigns } = Object.assign(globalThis, require(D + 'writing.js'));

// Запись известных слов
const S = s => s.split(' ');
const w = (id, text, list) => { const l = S(list), sc = scriptById[id]; return writeWord(text, sc, fitScript(l, sc, 2).map, l); };
for (const [id, text, list, want] of [
  ['deva', 'nəməste', 'n m s t ə e a', 'नमस्ते'], ['taml', 'tamiɻ', 't m ɻ a i u', 'தமிழ்'], ['hang', 'hankuk', 'h n k a u', '한국'.replace('국', '국')],
  ['hira', 'sakura', 's k r a u', 'さくら'], ['hira', 'nihon', 'n h i o', 'にほん'], ['ethi', 'sɨlam', 's l m a ɨ', 'ስላም'], ['cher', 'tsalaki', 'ts l k a i', 'ᏣᎳᎩ'],
  ['geor', 'dʒvari', 'dʒ v r a i', 'ჯვარი'], ['cyrl-sr', 'ʎubav', 'ʎ b v u a', 'љубав'], ['hebr', 'ʃalom', 'ʃ l m a o', 'שַׁלֹם'.normalize('NFD')], ['thaa', 'divehi', 'd v h i e', 'ދިވެހި'],
  ['thai', 'meːkʰoːŋ', 'm kʰ ŋ eː oː', 'เมโขง'], ['mymr', 'mama', 'm a', 'မာမာ'], ['tibt', 'lama', 'l m a', 'ལ་མ'], ['cans', 'inuk', 'n k i u a', 'ᐃᓄᒃ'], ['phnx', 'malk', 'm l k a', '𐤌𐤋𐤊'], ['java', 'dʒawa', 'dʒ w a', 'ꦗꦮ'], ['laoo', 'laːw', 'l w aː', 'ລາວ'], ['khmr', 'kʰmaːe', 'kʰ m aː e', 'ខមាឯ'.replace('ឯ', 'អេ')], ['kana', 'kamera', 'k m r a e', 'カメラ'], ['linb', 'konoso', 'k n s o', '𐀒𐀜𐀰'], ['tglg', 'baha', 'b h a', 'ᜊᜑ'], ['lepc', 'ran', 'r n a', 'ᰛᰰ'], ['geok', 'mama', 'm a', 'ⴋⴀⴋⴀ'], ['vaii', 'vai', 'v a i', 'ꕙꔤ'], ['egyp', 'nfr', 'n f r a', '𓈖𓆑𓂋'], ['hani', 'lama', 'l m a', '拉马'],
  ['armn', 'hajk', 'h j k a', 'հայկ'],
]) assert.equal(w(id, text, list).normalize('NFD'), want.normalize('NFD'), `${id} ${text}`);
assert.deepEqual(toSounds('tʰaga', ['tʰ', 'a']), ['tʰ', 'a', 'ɡ', 'a']);

// Любой реальный набор должен записываться полностью, без undefined, во всех письменностях
let miss = 0, tries = 0;
const top = [], rows = Object.keys(window.INV);
const inv = i => [...window.INV[i]].map(c => PH_LIST[c.codePointAt(0) - 256].s);
for (let i = 0; i < rows.length; i += 40) {
  const l = inv(rows[i]), C = l.filter(s => PH_LIST[PH_NUM[s]].k === 'C'), V = l.filter(s => PH_LIST[PH_NUM[s]].k === 'V');
  if (!V.length) continue;
  for (const sc of window.SCRIPTS) {
    const { map, score } = fitScript(l, sc, 2);
    assert(score >= 0 && score <= 1);
    for (const s of l) if (!map[s]) miss++;
    const t = writeWord(C.map((c, k) => c + V[k % V.length]).join('') + V[0] + V[V.length - 1] + C[0] + C[C.length - 1], sc, map, l);
    assert(t && !/undefined|NaN|◌|\//.test(t), `${sc.id}: ${t}`); tries++;
  }
}
assert.equal(miss, 0);

// Звуки, взятые из письменности, должны записываться ею же почти без остатка
for (const sc of window.SCRIPTS) {
  const { list, bare } = scriptSounds(sc), V = list.filter(s => PH_LIST[PH_NUM[s]].k === 'V');
  assert(V.length >= 2 && list.length - V.length >= 7, `${sc.id}: ${list}`);
  assert.equal(bare, !!sc.opt.mute, sc.id);
  const { map } = fitScript(list, sc, 2);
  for (const s of list) assert(['exact', 'same', 'rule', 'skip'].includes(map[s].q), `${sc.id} ${s} ${map[s].q}`);
}

// Родное письмо языка должно оказываться среди лучших 7,5 % списка
const pairs = [['Русский', 'cyrl-ru'], ['Грузинский', 'geor'], ['Хинди', 'deva'], ['Тайский', 'thai'], ['Турецкий', 'latn-tr'], ['Амхарский', 'ethi'], ['Арабский (египетский)', 'arab'], ['Чешский', 'latn-cs'], ['Навахо', 'latn-nv'],
  ['Бирманский', 'mymr'], ['Армянский', 'armn'], ['Иврит', 'hebr'], ['Греческий', 'grek'], ['Хауса', 'latn-ha'], ['Зулу', 'latn-zu'], ['Тамильский', 'taml'], ['Малаялам', 'mlym'], ['Тибетский', 'tibt'], ['Корейский', 'hang'], ['Японский', 'hira'], ['Чероки', 'cher'], ['Эве', 'latn-ee']];
for (const [name, id] of pairs) {
  const i = window.LANGS.indexOf(name); if (!window.INV[i]) continue;
  const r = rankScripts(inv(i), parseInt(window.COLS['12A'][i], 36) || 2, window.TYPE[i] === 'r');
  top.push([name, r.findIndex(x => x.sc.id === id) + 1]);
}
console.log(top.map(t => t.join(' ')).join(', '));
assert(top.filter(t => t[1] <= window.SCRIPTS.length * 0.075).length / top.length >= 0.7);

// Письма без чтения: у каждого звука свой знак этого письма, пока знаков хватает, и знаки из шрифта, который лежит рядом
const fs = require('fs'), many = S('p b t d k ɡ m n ŋ f v s ʃ h l r j w a e i o u ə aː iː');
for (const sc of window.SIGNS) {
  assert(sc.signs.length >= 7 && new Set(sc.signs.map(x => x[0])).size === sc.signs.length, sc.id);
  assert(fs.existsSync(`${__dirname}/../site/fonts/${sc.font.replace(/ /g, '-')}.css`), sc.font);
  const { map } = fitScript(many, sc), all = new Set([...sc.signs, ...sc.map.map(m => [m[1]])].map(x => x[0]));
  for (const s of many) assert(all.has(map[s].l.v), sc.id + ' ' + s);
  const got = many.map(s => map[s].l.v + (map[s].mark || ''));
  assert(new Set(got).size === many.length, sc.id);
  if (sc.signs.length > many.length) assert(many.every(s => !map[s].mark), sc.id);
  tries++;
}
for (const sc of window.SCRIPTS) if (/^Z /.test(sc.font)) assert(fs.existsSync(`${__dirname}/../site/fonts/${sc.font.replace(/ /g, '-')}.css`), sc.font);
// Свои гласные у письма без огласовок и один знак на два звука
{
  const l = S('m l k b t w j a i u'), sc = scriptById.phnx, { map } = fitScript(l, sc), wr = o => writeWord('maliku', sc, map, l, o);
  assert.equal([...wr({})].length, 3);
  for (const h of ['mat', 'own']) { const v = vowelSigns(l, sc, map, h); assert.deepEqual(Object.keys(v), ['a', 'i', 'u']); assert.equal([...wr(v)].length, 6, h); if (h === 'own') assert(new Set(Object.values(v)).size === 3); }
  const dv = scriptById.deva, m2 = fitScript(l, dv).map;
  assert.equal(writeWord('ba', dv, m2, l, { b: 'म' }), writeWord('ma', dv, m2, l));
  assert.equal(writeWord('mi', dv, m2, l, { i: 'उ' }), writeWord('mu', dv, m2, l));
}
// Выбор по звукам: у каждого звука своя буква, одна буква на два звука не годится
{
  const { hasLetters } = require(D + 'writing.js'), all = window.SCRIPTS.concat(window.SIGNS), n = l => all.filter(sc => hasLetters(sc, l)).length;
  assert(hasLetters(scriptById['latn-sq'], S('θ ð ɲ ʒ')) && !hasLetters(scriptById['latn-sq'], S('ʕ'))); assert.equal(n([]), all.length);
  assert(n(S('q')) >= n(S('q ʕ')) && n(S('q ʕ')) > 0);
  const own = { opt: {}, map: [[S('t d'), 'x'], [S('t'), 'y']] }; assert(hasLetters(own, S('t d'))); assert(!hasLetters({ opt: {}, map: [[S('t d'), 'x']] }, S('t d')));
  for (const sc of all) for (const s of scriptSounds(sc).bare ? [] : scriptSounds(sc).list) assert(hasLetters(sc, [s]), sc.id + ' ' + s);
}
console.log('ok, записей проверено', tries);
