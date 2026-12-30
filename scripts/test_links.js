// node scripts/test_links.js – связи признаков: темы и двойники существуют, правила связывают только близкие по смыслу вопросы
const assert = require('assert'), D = '../site/';
global.window = globalThis;
for (const f of ['features', 'languages']) require(D + 'data/' + f + '.js');
const { TOPICS, kin, TWIN } = require(D + 'links.js'), by = Object.fromEntries(FEATURES.map(f => [f.id, f])), quiet = f => ['fonet', 'fonol', 'pismo'].includes(f.sec);
for (const [t, l] of Object.entries(TOPICS)) for (const id of l.split(' ')) assert(by[id] && !quiet(by[id]), `${t}: ${id}`);
const lone = FEATURES.filter(f => !quiet(f) && !Object.values(TOPICS).some(l => l.split(' ').includes(f.id)));
assert.deepEqual(lone.map(f => f.id), []);
for (const [a, b] of Object.entries(TWIN)) assert(by[a]?.src === 'G' && by[b]?.src === 'W', a);
// правило связывает вопросы об одном и том же, а звуки с грамматикой не связывает никогда
const far = RULES.filter(([c, [to]]) => c.some(([k]) => quiet(by[k]) !== quiet(by[to]) || !quiet(by[k]) && !kin(k, to)));
for (const [c, [to]] of far) console.log('далёкое правило', c.map(x => x[0]).join('+'), to);
assert(!far.length);
const dig = c => (c && c !== '.' ? parseInt(c, 36) : null), bad = [];
for (const [c, [to, ok]] of RULES) { if (ok[0] < 0) continue; let n = 0, k = 0; for (let i = 0; i < LANGS.length; i++) { const v = dig(COLS[to][i]); if (v == null || !c.every(([id, s]) => s.includes(dig(COLS[id][i])))) continue; n++; if (!ok.includes(v)) k++; } if (n >= 20 && k / n > 0.3 && !(TWIN[to] || TWIN[c[0][0]])) bad.push(`${c.map(x => x + '').join(' & ')} -> ${to}: ${k}/${n}`); }
if (bad.length) console.log('часто нарушаются:', bad);
console.log(`ok: правил ${RULES.length}, двойников ${Object.keys(TWIN).length}, вопросов без них ${FEATURES.length - Object.keys(TWIN).length}`);
