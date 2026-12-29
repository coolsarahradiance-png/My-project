// Логика ответов: какие вопросы закрываются сами и насколько сложен язык.
'use strict';

// Для каждого признака храним, какие значения ещё возможны. Ответ сужает их у связанных признаков.
// accept(id, v) возвращает false, если ответ противоречит уже принятым. open – признаки, которые человек решил вести сам.
const NA = -1;                                       // «вопрос не имеет смысла»
const RULES_BY = {};
window.RULES.forEach(r => { for (const [id] of [...r[0], r[1]]) (RULES_BY[id] ||= []).push(r); });
const ALL_VALS = Object.fromEntries(window.FEATURES.map(f => [f.id, f.vals.map(v => v.v)]));

function solver(open = []) {
  let hard = { d: {}, w: {} }, seen = null;          // seen – кэш с учётом мягких правил
  const free = new Set(open), given = {};
  const get = (d, id) => d[id] || ALL_VALS[id];
  // Разнести сужения по связанным признакам. Строгие правила при противоречии возвращают false,
  // мягкие уступают ответам человека и просто пропускаются.
  function spread({ d, w }, queue, soft) {
    const narrow = (id, ok, causes) => {
      const old = get(d, id), na = ok[0] === NA;
      if (soft && given[id] != null) return true;
      if (old[0] === NA) return true;
      if (na && given[id] != null) return true;      // ответ на лишний вопрос не вредит
      const now = na ? [NA] : old.filter(x => ok.includes(x));
      if (!now.length) return soft;
      if (na || now.length < old.length) { d[id] = now; w[id] = causes; queue.push(id); }
      return true;
    };
    while (queue.length) for (const [cond, [to, ok], strict] of RULES_BY[queue.shift()] || []) {
      if (!strict && !soft || free.has(to) || cond.some(([c]) => free.has(c) && given[c] == null)) continue;
      const left = cond.filter(([c, s]) => !get(d, c).every(x => s.includes(x)));
      if (!left.length) { if (!narrow(to, ok, cond.map(c => c[0]))) return false; }
      else if (strict && left.length === 1 && ok[0] !== NA && !get(d, to).some(x => ok.includes(x))) {
        const [c, s] = left[0];
        if (!free.has(c) && !narrow(c, ALL_VALS[c].filter(x => !s.includes(x)), [to])) return false;
      }
    }
    return true;
  }
  function accept(id, v) {
    if (!get(hard.d, id).includes(v)) return false;
    const next = { d: { ...hard.d, [id]: [v] }, w: { ...hard.w } };
    given[id] = v;
    if (!spread(next, [id], false)) { delete given[id]; return false; }
    hard = next; seen = null;
    return true;
  }
  const view = () => {
    if (!seen) { seen = { d: { ...hard.d }, w: { ...hard.w } }; spread(seen, Object.keys(seen.d), true); }
    return seen;
  };
  // признаки, на которые человек не отвечал, но ответ уже ясен: id -> { v, why }
  const closed = () => {
    const { d, w } = view(), o = {};
    for (const id in d) if (given[id] == null && d[id].length === 1) o[id] = { v: d[id][0], why: w[id] };
    return o;
  };
  return { accept, closed, allows: id => get(view().d, id), why: id => view().w[id] || [] };
}

// ---------- сложность ----------
// Для каждого признака берётся отличие от среднего по миру, поэтому неотвеченные вопросы не занижают и не завышают итог.
const HARD_IDS = Object.keys(window.HARD);
const MEAN = {};
for (const f of window.FEATURES) if (window.HARD[f.id]) MEAN[f.id] = f.vals.reduce((s, v) => s + v.n * window.HARD[f.id][1][v.v], 0) / f.n;
const PULL = 6;                                      // при малом числе ответов итог тянется к середине
function rawHard(value) {
  let w = 0, sum = 0; const parts = [];
  for (const id of HARD_IDS) {
    const v = value(id); if (v == null) continue;
    const [k, val] = window.HARD[id], d = k * (val[v] - MEAN[id]);
    w += k; sum += d; parts.push([id, d]);
  }
  return { w, raw: sum / (w + PULL), parts: parts.map(([id, d]) => [id, d / (w + PULL)]) };
}
const FULL = HARD_IDS.reduce((s, id) => s + window.HARD[id][0], 0);
let scale = null;
function hardScale() {
  if (scale) return scale;
  const all = [];
  for (let i = 0; i < window.LANGS.length; i++) {
    const r = rawHard(id => { const c = window.COLS[id][i]; return c && c !== '.' ? parseInt(c, 36) : null; });
    if (r.w >= FULL * 0.5) all.push([i, r.raw]);
  }
  const s = all.map(x => x[1]).sort((a, b) => a - b), q = p => s[Math.round((s.length - 1) * p)];
  // 5 – средний язык выборки, 0 и 10 – края: 2% самых простых и самых сложных
  const half = Math.max(q(0.98) - q(0.5), q(0.5) - q(0.02));
  const to = raw => Math.min(10, Math.max(0, 5 + (raw - q(0.5)) / half * 5));
  return scale = { to, unit: 5 / half, base: 5 - q(0.5) / half * 5, langs: all.map(([i, r]) => [i, to(r)]) };
}
function complexity(ch) {
  const r = rawHard(id => ch[id]), s = hardScale();
  return { score: s.to(r.raw), share: r.w / FULL, n: r.parts.length, parts: r.parts.map(([id, d]) => [id, d * s.unit]).sort((a, b) => b[1] - a[1]) };
}

if (typeof module !== 'undefined') module.exports = { solver, complexity, hardScale, NA, FULL };
