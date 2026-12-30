// Изменения грамматики: ответы существуют, условия и результат согласованы, цепочки проходимы, итог сходится с данными о настоящих языках.
// node scripts/test_gramhist.js
const assert = require('assert');
const E = require('./env.js')(['sentence', 'phono', 'history', 'forms', 'gramhist']);
const fs = require('fs'), vm = require('vm'), path = require('path');
const D = vm.runInNewContext(['features', 'languages'].map(f => fs.readFileSync(path.join(__dirname, '../site/data', f + '.js'), 'utf8')).join('\n') + ';({FEATURES:window.FEATURES,LANGS:window.LANGS,COLS:window.COLS})', (() => { const c = {}; c.window = c; return c; })());
const by = Object.fromEntries(D.FEATURES.map(f => [f.id, f])), dig = c => (c === '.' || !c ? null : parseInt(c, 36));
const X = (o, log) => ({ get: k => k, aff: k => '-' + k, short: k => k, setLex: (k, w) => log.push(k), setAff: (k, w) => log.push(k), tell: (id, t, w) => log.push(t), settle: (s, to) => Object.assign(s.ch, to) });
const ids = E.GCHANGES.map(c => c.id); assert.equal(new Set(ids).size, ids.length);
const known = new Set([...Object.values(E.LEX).flat(), ...E.MORE_AFFIXES].map(x => x[0]));
let n = 0, real = 0;
for (const c of E.GCHANGES) {
  assert(c.real.length && c.real.every(r => r.length === 3) && E.GGROUPS.some(g => g[0] === c.g), c.id); real += c.real.length;
  let hit = 0;
  for (let i = 0; i < D.LANGS.length; i++) {
    const ch = {}; for (const f of D.FEATURES) { const v = dig(D.COLS[f.id][i]); if (v != null) ch[f.id] = v; }
    if (Object.keys(ch).length < 60 || c.need(ch)) continue; hit++; n++;
    const r = E.gramStep({ ch }, c.id, X), to = r.to;
    for (const id in to) assert(by[id] && by[id].vals.some(v => v.v === to[id]), `${c.id} ${id}=${to[id]}`);
    assert(Object.keys(to).some(id => r.was[id] !== to[id]), c.id + ' ничего не меняет: ' + D.LANGS[i]);
    for (const k of r.log) if (/^[\w]+$/.test(k)) assert(known.has(k), k);
  }
  if (!hit) { console.log('нет подходящих языков', c.id); process.exitCode = 1; }
}
// Итог изменения есть у языка, где оно произошло
const R = { caseobl: [], artdem: [['Французский', '37A'], ['Испанский', '37A'], ['Английский', '37A']], artsuf: [['Шведский', '37A'], ['Румынский', '37A']], artone: [['Французский', '38A'], ['Испанский', '38A']], casefall: [['Французский', '49A'], ['Болгарский', '49A']], clf: [['Китайский', '55A']], neuter: [['Французский', '30A']], cmpfall: [['Французский', 'GB275']], vous: [['Французский', '45A'], ['Русский', '45A'], ['Китайский', '45A']], agrfall: [['Шведский', '101A']], futborn: [['Французский', '67A'], ['Испанский', '67A'], ['Зулу', '67A']], pastdo: [['Немецкий', '66A']], aspprep: [['Русский', '65A']], perfhave: [['Французский', '68A'], ['Немецкий', '68A']], passrefl: [['Русский', '107A'], ['Русский', 'GB147'], ['Шведский', 'GB147']], evid: [['Болгарский', '77A'], ['Болгарский', '78A'], ['Турецкий', '78A']], infin: [['Болгарский', '124A'], ['Греческий', '124A']], svo: [['Французский', '81A'], ['Английский', '81A']], vsosvo: [['Арабский (египетский)', '81A']], sov: [['Амхарский', '81A']], negaff: [['Чешский', '112A'], ['Чешский', '143A']], qneg: [['Китайский', '116A'], ['Китайский', '92A']], plall: [], dual: [['Русский', 'GB043']], jesp2: [['Немецкий', '112A']] };
let ok = 0;
for (const id in R) for (const [l, f] of R[id]) { const ch = { '49A': 4, '30A': 3, '102A': 2, '112A': 2, '143A': id === 'jesp2' ? 14 : 1, GB043: 1, GB275: 1, '81A': id === 'vsosvo' || id === 'sov' ? 3 : 1, '67A': 2, '66A': 4, '33A': 9 }, c = E.gChange(id); assert.equal(c.need(ch), '', id); assert.equal(c.to(ch)[f], dig(D.COLS[f][D.LANGS.indexOf(l)]), `${id}: ${l} ${f}`); ok++; }
// Цепочки проходят целиком от языка, похожего на исходный
const START = { fr: { '49A': 6, '51A': 1, '98A': 2, '30A': 3, '81A': 1, '26A': 2, '102A': 2, GB275: 1, '67A': 2, '112A': 2, '143A': 1, '37A': 5, '38A': 5 }, en: { '49A': 4, '30A': 3, '81A': 7, '37A': 5, '38A': 5 }, bg: { GB043: 1, '49A': 6, '37A': 5 }, sv: { '49A': 4, '30A': 3, '102A': 2, '37A': 5, '38A': 5 }, zh: { '55A': 1, '116A': 6 }, hu: { '85A': 1, '49A': 1, '102A': 1, '67A': 2, '37A': 5 } };
for (const p of E.GPATHS) { const o = { ch: { ...START[p.id] } }; for (const id of p.steps) { const r = E.gramStep(o, id, X); assert(r && !r.why, `${p.id}: ${id} ${r?.why}`); } for (const id of p.snd) assert(E.CHANGES.some(c => c.id === id), id); }
if (!process.exitCode) console.log(`ok: ${ids.length} изменений, ${real} примеров, ${n} проверок на языках, ${ok} сверок с WALS и Grambank`);
