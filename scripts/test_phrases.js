// node scripts/test_phrases.js – фразы под вопросами: каждый ответ на грамматиках настоящих языков
const assert = require('assert');
global.window = globalThis;
for (const f of ['features', 'languages']) require('../site/data/' + f + '.js');
const { PHRASE, PHRASE_WORDS, PHRASE_AFFIXES, phraseKit, nounForms, verbForms, adjForms, pronForms, numForms, kindOf, LEX, SWADESH, MORE_AFFIXES, STEMS, PRON_AFFIXES, TWIN } = require('./env.js')(['links', 'sentence', 'phono', 'forms', 'phrases']);
const F = window.FEATURES, C = window.COLS, base = Object.fromEntries(Object.values(LEX).flat().map(x => [x[0], x[2]]));
const words = new Set([...Object.keys(base), ...SWADESH.map(x => x[0])]), fw = new Set([...PHRASE_WORDS, ...STEMS, ['alt']].map(x => x[0])), ax = new Set([...LEX.affixes, ...MORE_AFFIXES, ...PRON_AFFIXES, ...PHRASE_AFFIXES].map(x => x[0]));
const W = k => { assert(words.has(k), 'нет слова ' + k); return base[k] || k; }, A = k => { assert(ax.has(k) || /\./.test(k), 'нет показателя ' + k); return 'x' + k; }, N = k => { assert(fw.has(k), 'нет служебного слова ' + k); return 'f' + k; }, AN = k => (fw.has(k) ? N(k) : A(k));
const list = 'ptkmnslraeiou'.split('');
const cellIn = ch => { const memo = {}; return (k, c) => { memo[k] ??= (() => { const d = kindOf(k), t = d === 'p' ? pronForms(ch, AN, x => (x === 'sw101' ? '' : W(x)), AN) : d === 'm' ? numForms(ch, AN, W, AN) : d === 'v' ? verbForms(ch, W(k), A, W, { list }) : d === 'a' ? adjForms(ch, W(k), A) : nounForms(ch, W(k), A, W, { list }); return Object.fromEntries(t.flatMap(x => x.rows.flatMap(r => r.cells.filter(Boolean))).map(x => [x.id, x.m])); })(); return memo[k][c]; }; };
const kit = ch => phraseKit(ch, { W, N, A, name: k => k, with: cellIn, cell: cellIn(ch), shift: w => w + 'E', syl: w => w.slice(0, 2) });
const text = ws => ws.map(w => (w.stop ? w.stop : w.m.map(x => x[0]).join('-'))).join(' ');
const by = Object.fromEntries(F.map(f => [f.id, f]));
for (const id in PHRASE) assert(by[id], id);
// Грамматики самых описанных языков
const rows = window.LANGS.map((_, i) => { const ch = {}; for (const id in C) { const c = C[id][i]; if (c && c !== '.') ch[id] = parseInt(c, 36); } return ch; }).sort((a, b) => Object.keys(b).length - Object.keys(a).length).slice(0, 150);
let n = 0; const quiet = {};
for (const ch0 of [{}, ...rows]) for (const id in PHRASE) for (const v of by[id].vals) {
  const ch = { ...ch0, [id]: v.v }; let r; try { r = PHRASE[id](v.v, kit(ch)); } catch (e) { e.message = `${id}=${v.v}: ${e.message}`; throw e; }
  if (!r || !r.length) { (quiet[id] ||= new Set()).add(v.v); continue; }
  assert(r.length <= 5, id);
  for (const [ru, ws] of r) { n++; assert(ru && ws.length, `${id}=${v.v} пусто`); for (const w of ws) if (!w.stop) { assert(w.m.length, `${id}=${v.v}`); for (const m of w.m) assert(typeof m[0] === 'string' && m[0] && !/undefined|null/.test(m[0] + m[1]), `${id}=${v.v}: ${JSON.stringify(w.m)}`); } }
}
// Разные ответы дают разные фразы
const few = { '81A': 2, '85A': 2, '49A': 5, '51A': 1, '98A': 2, '33A': 2, '102A': 2, '66A': 1, '69A': 2, '70A': 1 }, same = [];
for (const id in PHRASE) { const s = by[id].vals.map(v => JSON.stringify((PHRASE[id](v.v, kit({ ...few, [id]: v.v })) || []).map(x => [x[0], text(x[1]), x[2]]))).filter(x => x !== '[]'); if (new Set(s).size < s.length) same.push(id); }
if (process.argv[2]) { for (const id in PHRASE) if (process.argv[2] === 'all' || process.argv.includes(id)) for (const v of by[id].vals) for (const [ru, ws, no] of PHRASE[id](v.v, kit({ ...few, [id]: v.v })) || []) console.log(`${id}=${v.v} | ${ru} | ${text(ws)}${no ? ' | ' + no : ''}`); }
const asked = F.filter(f => !['fonet', 'fonol', 'pismo'].includes(f.sec) && !TWIN[f.id]);
console.log('ok, фраз проверено', n, '| вопросов с фразой', Object.keys(PHRASE).length, 'из', asked.length, '| ответы с одинаковой фразой:', same.join(' '));
if (process.argv[2]) console.log('без фразы:', asked.filter(f => !PHRASE[f.id]).map(f => f.id).join(' '));
