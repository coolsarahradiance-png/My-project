// Две шкалы итога: фонетическая сложность и уникальность. Обе выставлены по реальным языкам.
'use strict';

const quant = l => { const s = [...l].sort((a, b) => a - b); return p => s[Math.round((s.length - 1) * p)]; };

// ---------- фонетическая сложность ----------
// Группы звуков, для которых нужны особые движения или тонкая настройка голоса
const HARD_ART = [
  ['абруптивные (со смычкой в гортани)', /ʼ/], ['имплозивные (воздух внутрь)', /^[ɓɗʄɠʛ]/], ['щёлкающие', /[ǀǃǁǂʘ]/], ['увулярные', /^[qɢχʁɴʀ]/], ['глоточные', /^[ħʕ]|ˤ/],
  ['ретрофлексные', /^[ʈɖɳɭɽɻʂʐ]/], ['боковые щелевые', /^[ɬɮ]|ɬ|ɮ/], ['двойные kp, ɡb', /kp|ɡb/], ['огублённые', /ʷ/], ['мягкие (палатализованные)', /ʲ/],
  ['звонкие придыхательные', /ʱ|\u0324/], ['со скрипучим голосом', /\u0330/], ['глухие сонорные', /^[mnɲŋlrjwʍ].*[\u0325\u030a]|ʍ/], ['преназализованные', /^[mnɲŋɳɱ].*[bdɡɖɟptkʈcszʒʃvfʑ]/],
  ['долгие согласные', /^[^aeiouyɑɒæɐəɛɔɪʊɨʉɯɤøœʌɜɘɵʏ].*ː/], ['носовые гласные', /^[aeiouyɑɒæɐəɛɔɪʊɨʉɯɤøœʌɜɘɵʏ].*\u0303/], ['передние огублённые гласные', /^[yʏøœ]/],
];
let closePairs = null;
function closeTo() {
  if (closePairs) return closePairs;
  closePairs = PH_LIST.map(() => new Set());
  for (let i = 0; i < PH_LIST.length; i++) for (let j = 0; j < i; j++) if (PH_LIST[i].k === PH_LIST[j].k && soundDist(PH_LIST[i].s, PH_LIST[j].s) <= 1) { closePairs[i].add(j); closePairs[j].add(i); }
  return closePairs;
}
const clamp = x => Math.min(1, Math.max(0, x));
let phLangs = 0;
for (const r in window.INV) phLangs = Math.max(phLangs, ...[...window.INV[r]].map(c => PH_LIST[c.codePointAt(0) - 256].n));
const isRare = p => p.n < phLangs * 0.05;
// Составляющие от 0 до 1 с весами; syl и tone – ответы 12A и 13A, их может не быть
function phonParts(nums, syl, tone) {
  const ps = nums.map(n => PH_LIST[n]), C = ps.filter(p => p.k === 'C').length, V = ps.length - C, near = closeTo();
  let pairs = 0; for (const a of nums) for (const b of nums) if (a < b && near[a].has(b)) pairs++;
  const art = HARD_ART.filter(([, re]) => ps.some(p => re.test(p.s))), rare = ps.filter(isRare);
  return [
    ['c', 2, clamp(Math.log(Math.max(C, 1) / 7) / Math.log(8)), C], ['v', 1.5, clamp(Math.log(Math.max(V, 1) / 3) / Math.log(8)), V],
    ['art', 2, clamp(art.length / 6), art.map(a => a[0])], ['near', 1.5, clamp(pairs / Math.max(ps.length, 1) / 1.6), pairs], ['rare', 1.5, 1 - Math.exp(-rare.length / 6), rare.map(p => p.s)],
    ...(syl ? [['syl', 2, [0, 0.4, 1][syl - 1], syl]] : []), ...(tone ? [['tone', 1.5, [0, 0.6, 1][tone - 1], tone]] : []),
  ];
}
let phScale = null;
function phonScale() {
  if (phScale) return phScale;
  const rows = [], sum = {}, cnt = {}, val = (id, i) => { const c = window.COLS[id][i]; return c && c !== '.' ? parseInt(c, 36) : 0; };
  for (const i in window.INV) rows.push([+i, phonParts([...window.INV[i]].map(c => c.codePointAt(0) - 256), val('12A', i), val('13A', i))]);
  for (const [, ps] of rows) for (const [k, , x] of ps) { sum[k] = (sum[k] || 0) + x; cnt[k] = (cnt[k] || 0) + 1; }
  const raw = ps => { let w = 0, s = 0; for (const [k, m, x] of ps) { w += m; s += m * (x - sum[k] / cnt[k]); } return s / w; };
  const all = rows.map(([i, ps]) => [i, raw(ps)]), q = quant(all.map(x => x[1])), mid = q(0.5), lo = mid - q(0.02), hi = q(0.98) - mid;
  const to = r => clamp(0.5 + (r - mid) / (r < mid ? lo : hi) / 2) * 10;
  return phScale = { to, raw, mean: k => sum[k] / cnt[k], langs: all.map(([i, r]) => [i, to(r)]), unit: 5 / Math.max(lo, hi) };
}
function phonComplexity(list, syl, tone) {
  const sc = phonScale(), ps = phonParts(list.map(s => PH_NUM[s]), syl, tone), w = ps.reduce((s, p) => s + p[1], 0);
  return { score: sc.to(sc.raw(ps)), parts: ps.map(([k, m, x, info]) => ({ k, info, d: m * (x - sc.mean(k)) / w * sc.unit })).sort((a, b) => b.d - a.d) };
}

// ---------- уникальность ----------
// Изюминка – ответ, который есть меньше чем у десятой части языков и заметно реже обычного для этого вопроса.
// env: stat(f, тип) – сколько языков с каждым ответом; pair(a, va, b, vb) – { na, obs }: у скольких языков с первым ответом описан второй вопрос и сколько из них дали второй ответ
const ODD = 0.1;
function oddMeter(env) {
  // Письмо не в счёт, и набор звуков тоже: его можно взять из письма, а для звуков есть своя шкала
  const F = window.FEATURES.filter(f => !['pismo', 'fonet'].includes(f.sec)), by = Object.fromEntries(F.map(f => [f.id, f])), memo = {};
  const info = (id, t) => memo[t + id] ||= (() => {
    const s = env.stat(by[id], t), top = Math.max(...Object.values(s.c)) / s.n, w = {}; let mean = 0;
    for (const v in s.c) { const p = s.c[v] / s.n; w[v] = p < ODD && p < top * 0.35 ? Math.min(4, 1 + Math.log2(ODD / Math.max(p, 0.004))) : 0; mean += p * w[v]; }
    return { s, w, mean };
  })();
  function weigh(ch, t) {
    const ids = Object.keys(ch).filter(id => by[id]), odd = [];
    let mean = 0;
    for (const id of ids) { const x = info(id, t); mean += x.mean; if (x.w[ch[id]]) odd.push({ id, v: ch[id], w: x.w[ch[id]], p: x.s.c[ch[id]] / x.s.n, own: x.w[ch[id]] }); }
    odd.sort((a, b) => b.w - a.w);
    // Если одна редкость обычно влечёт другую, это одна изюминка, а не две
    odd.forEach((b, i) => { for (const a of odd.slice(0, i)) if (!a.from) { const x = env.pair(a.id, a.v, b.id, b.v); if (x.na >= 10 && x.obs / x.na >= 0.4) { b.from = a.id; b.w *= 0.2; break; } } });
    return { odd, n: ids.length, ratio: (odd.reduce((s, o) => s + o.w, 0) + 2) / (mean + 2) };
  }
  const scales = {};
  // Шкала: 5 – обычный язык, 8 – самые своеобразные из настоящих, выше бывает только у выдуманных
  function scale(t) {
    return scales[t] ||= (() => {
      const all = [];
      for (let i = 0; i < window.LANGS.length; i++) {
        if (t && window.TYPE[i] !== t) continue;
        const ch = {}; for (const f of F) { const c = window.COLS[f.id][i]; if (c && c !== '.') ch[f.id] = parseInt(c, 36); }
        if (Object.keys(ch).length >= 120) all.push([i, ch]);
      }
      const step = Math.max(1, Math.floor(all.length / 350)), known = new Set(window.KNOWN);
      const got = all.filter(([i], k) => k % step === 0 || known.has(i)).map(([i, ch]) => [i, weigh(ch, t).ratio]);
      const q = quant(got.map(x => x[1])), lo = q(0), mid = q(0.5), hi = q(0.98);
      const to = r => (r <= mid ? 5 * clamp((r - lo * 0.8) / (mid - lo * 0.8)) : r <= hi ? 5 + 3 * (r - mid) / (hi - mid) : Math.min(10, 8 + 2 * (r - hi) / (hi - mid) / 1.5));
      return { to, langs: got.map(([i, r]) => [i, to(r)]) };
    })();
  }
  return { weigh: (ch, t) => { const x = weigh(ch, t); return { ...x, score: scale(t).to(x.ratio) }; }, scale };
}

if (typeof module !== 'undefined') module.exports = { phonComplexity, phonScale, oddMeter, HARD_ART, isRare };
