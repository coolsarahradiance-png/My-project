const test = require('node:test'), assert = require('node:assert'), E = require('./engine.js');
const S = { aff: {}, lex: E.LEX, digits: E.DIGITS };
const splits = w => E.parse(S, w, 99).map(W => E.show(S, W).split);
// Все примеры из грамматики с разбором
const EX = `tiða-θu lufa-su tiða-li tiða-ka tiða-ða tiða-wi tiða-ma miwu-ja miwu-ra miwu-ra-θu tiða-ta tiða-ki tiða-nu wira-θu tiða-ga tiða-bi laŋa-ni laŋa
kušu-pi-ki kušu-ru-ta θaku-du-ša-ta θaku-ša-du-ta tiða-gu-ta tiða-pa-du-ta tiða-ga-pa-du-ša-ŋu-ta naθi-ji-du-ta kušu-zi-ri-tu jalu-xu-zu-ŋu-la
lufa-θaku-ta fata-θaku-ta tiða-suna-ta sima-kušu-ci-ta naθi-mula-ka-ta naθi-mula-ða-ta suna-tipu-li-ta suna-mula-li-lu mula-nu-li mula-nu-ka mula-nu-ða mula-nu-wi sima-ta-li
tiða-pa-fa-ŋu-mi tiða-pa tiða-pa-ni tiða-pa-ni-ŋi-du tiða-pa-ni-ŋi-du-ni naθi-mula-ka-wa-bu kušu-wa-lu-ta θiga-ŋi-ki-ŋa θaku-da-fi-ci-ta θiga-ŋi-ta-fu θaku-du-ta kušu-ci-ta-θa naθi-wa-ta θiga-ŋi-ta-xa θaku-wa-ta-ju suna-wa-ta
tiða-ga-pa-gi-fa-du-ša-ŋu-la-pi-ra-fu θaku-lu θaku-da-lu batu-ga-gu-ta xiŋa-ga-gu-ta šaxa-gu-ša-ta θiga-ŋi-ta cuwa-gu-ša-ki giku-pa-ta suna-ša-ta
tiða-suna-ŋu naθi-mula-ka-ŋu-bu kušu-ŋu-lu θiga-ŋi-di-ki ðamu-ŋu lufa-θaku-du-ta lufa-θaku-da-ŋu-lu-ju suna-ji-ŋu-ra kina-ðu`.split(/\s+/);

test('разбираются все примеры грамматики', () => { for (const x of EX) assert.ok(splits(x.replace(/-/g, '')).includes(x), `${x}: ${splits(x.replace(/-/g, ''))}`); });
test('маленький текст разбирается целиком', () => {
  const r = E.analyse(S, 'Tiðasunaŋu wira. Naθimulakaŋubu miwu, kušuŋulu. – Θigaŋidiki? – ðamuŋu. – Θigaŋitafu lufaθakuduta. Lufaθakudaŋuluju sunajiŋura.');
  assert.equal(r.known, r.words.length); assert.equal(r.words.length, 11); assert.ok(r.index > 3);
});
test('сборка и разбор обратимы', () => {
  const pick = a => a[Math.floor(Math.random() * a.length)], vs = E.LEX.filter(r => r[2] !== 'n').map(r => r[0]), ns = E.LEX.filter(r => r[2] === 'n').map(r => r[0]);
  for (let i = 0; i < 400; i++) {
    const W = { root: pick(i % 2 ? vs : ns), chain: [] }; if (i % 4 === 1) W.inc = pick(ns);
    for (let k = 0; k < 4; k++) { const id = pick(Object.keys(E.AFF)); if (E.category([...W.chain, id], E.isN(S, W.root))) W.chain.push(id); }
    for (const g of E.category(W.chain, E.isN(S, W.root)) === 'N' ? E.END_N : E.END_V) if (Math.random() < .5) W[g] = pick(E.ids(g));
    const b = E.build(S, W); assert.ok(splits(b.text).includes(b.split), b.split); assert.equal(E.badForm(b.text, true), '');
  }
});
const q = { s: 'miwu', v: 'θaku', o: 'lufa' };
test('фразы грамматики', () => {
  const t = (o) => E.sentence(S, { ...q, ...o }).text;
  assert.equal(t({ how: 'su' }), 'Θaku lufasu miwu.'); assert.equal(t({ how: 'lu' }), 'Θakulu lufa miwuθu.'); assert.equal(t({ how: 'inc', s: 'p1' }), 'Lufaθakuta.');
  assert.equal(t({ v: 'suna', o: '' }), 'Suna miwu.'); assert.equal(t({ s: 'wira', o: 'miwu', piece: 'cause', how: 'lu' }), 'Θakudalu miwu wiraθu.');
  assert.equal(t({ v: 'suna', o: '', place: 'mula', dir: 'loc', ground: 'tiða' }), 'Sunamulalilu tiða miwuθu.');
  assert.equal(t({ v: 'kušu', s: 'p2', o: 'p1p' }), 'Kušupiki.'); assert.equal(t({ o: '', s: 'p1', piece: 'want', neg: true }), 'Θakudušata.');
  assert.equal(t({ how: 'lu', place: 'mula', dir: 'loc', ground: 'tiða' }), 'Θakulu lufa miwuθu mulanuli tiðaθu.');
  assert.equal(t({ v: 'naθi', s: 'p3', o: '', place: 'mula', dir: 'all', tense: 'today', link: 'when' }), 'Naθimulakawabu,');
});
test('ударение на предпоследнем слоге', () => { assert.equal(E.accent('miwu'), 'míwu'); assert.equal(E.accent('miwuθu'), 'miwúθu'); });
test('счёт', () => {
  const w = n => E.numeral(S, n).map(x => x.w).join(' ');
  assert.equal(w(30), 'wira dama'); assert.equal(w(100), 'cupa wira kinaðu'); assert.equal(w(21), 'wira'); assert.equal(w(12), 'liðaðu'); assert.equal(w(20), 'ruduðu'); assert.equal(E.readNumber(S, 'nibiðu'), 21);
  const seen = new Set(); for (let n = 1; n <= E.MAXN; n++) { assert.equal(E.readNumber(S, w(n)), n, w(n)); assert.ok(!seen.has(w(n))); seen.add(w(n)); }
});
test('звуковые законы', () => { for (const [a, b] of Object.entries({ 'tʰigal': 'θiga', 'kʰeŋas': 'xiŋa', kekat: 'čika', tjowan: 'cuwa', senim: 'šini', molan: 'mula', 'pʰatam': 'fata', 'dʰokan': 'ðuka', sonat: 'suna', 'sjakʰa': 'šaxa', tap: 'ta', '*tʰigalo': 'θigalu' })) assert.equal(E.evolve(a).w, b, a); });
test('все 66 слогов заняты, как сказано в грамматике', () => { const g = E.grid(S), free = E.CONS.flatMap(c => E.VOW.map(v => c + v)).filter(x => !g[x]); assert.deepEqual(free, []); });
test('словарь соблюдает звуковые правила', () => { for (const r of E.LEX) assert.equal(E.badForm(r[0]), '', r[0]); for (const d of E.DIGITS) assert.equal(E.badForm(d), '', d); for (const id in E.AFF) assert.equal(E.badForm(E.AFF[id][0], true), ''); assert.equal(new Set(E.LEX.map(r => r[0])).size, E.LEX.length); });
