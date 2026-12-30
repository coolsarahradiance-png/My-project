// Звуки: какие признаки следуют из набора и как из него складываются слова.
'use strict';

const PH_LIST = window.PHONES.flatMap(g => g.ph.map(p => ({ ...p, k: g.k })));
const PH_NUM = Object.fromEntries(PH_LIST.map((p, i) => [p.s, i]));

// Признаки WALS и PHOIBLE, которые однозначно определяются набором звуков.
// Границы – как в главах WALS 1–11, 18, 19. Возвращает {признак: значение}.
function deriveSounds(list) {
  const C = [], V = [];
  for (const s of list) if (PH_NUM[s] != null) (PH_LIST[PH_NUM[s]].k === 'C' ? C : V).push(s);
  if (C.length < 5 || V.length < 2) return {};
  const c = re => C.some(s => re.test(s)), out = {};
  const nC = C.length;
  const q = new Set(V.map(s => s.replace(/[ː\u0303\u0324\u0330\u032a]/g, '')).filter(s => s.length === 1)).size;
  const step = (x, l) => { const i = l.findIndex(b => x < b); return (i < 0 ? l.length : i) + 1; };
  out['1A'] = step(nC, [15, 19, 26, 34]);
  if (q) { out['2A'] = step(q, [5, 7]); out['3A'] = step(nC / q, [2, 2.75, 4.5, 6.5]); }
  const stopV = c(/^[bdɖɟɡɢ]($|ː|\u032a)/), stopU = c(/^[ptʈckq](?!ɕ|s|ʃ|ʂ|ç|f|ɬ)/);
  const fricV = c(/^[βvðzʒʐʑʝɣʁʕɮ]/), fricU = c(/^[ɸfθsʃʂɕçxχħɬ]/);
  out['4A'] = 1 + (stopV && stopU ? 1 : 0) + (fricV && fricU ? 2 : 0);
  const p = c(/^p/), g = c(/^ɡ($|ː)/);
  out['5A'] = !(stopV && stopU) || !c(/^t/) || !c(/^k/) || !c(/^b/) || !c(/^d/) ? 1 : p && g ? 2 : g ? 3 : p ? 4 : 5;
  out['6A'] = 1 + (c(/^[qɢ]/) ? 1 : 0) + (c(/^[χʁ]/) ? 2 : 0);
  const ej = c(/ʼ/), im = c(/^[ɓɗʄɠ]/), gl = c(/^[mnɲŋlrjw].*\u0330/);
  out['7A'] = ej ? (im ? (gl ? 8 : 5) : gl ? 6 : 2) : im ? (gl ? 7 : 3) : gl ? 4 : 1;
  const l = c(/^[lɫ]/), lo = c(/[ɬɮ]/);
  out['8A'] = l ? (lo ? 4 : 2) : lo ? 5 : c(/^[ɭʎɺ]/) ? 3 : 1;
  if (!c(/^ŋ($|ʷ|ː)/)) out['9A'] = 3;
  out['10A'] = V.some(s => /\u0303/.test(s)) ? 1 : 2;
  const hi = V.some(s => /^[yʏ]/.test(s)), mid = V.some(s => /^[øœ]/.test(s));
  out['11A'] = hi ? (mid ? 2 : 3) : mid ? 4 : 1;
  const lab = c(/^[pbmɓɸβ]/), fric = c(/^[ɸβfvθðszʃʒʂʐɕʑçʝxɣχʁħʕhɦɬɮ]/), nas = c(/^[mnɲŋɳɱ]($|[^bdɡɖɟptkʈcszʒʃ])/);
  out['18A'] = !lab ? (nas ? 2 : 5) : !fric ? (nas ? 3 : 6) : nas ? 1 : 4;
  const cl = c(/[ǀǃǁǂ]/), lv = c(/kp|ɡb/), phar = c(/^[ħʕ]/), th = c(/^[θð]/);
  out['19A'] = cl ? (phar && th ? 6 : 2) : phar ? (th ? 7 : 4) : lv ? 3 : th ? 5 : 1;
  const holds = r => (r[0] === 'C' ? C : V).some(s => new RegExp(r.slice(2)).test(s));
  for (const f of window.FEATURES) if (f.src === 'P') out[f.id] = f.vals.find(v => v.rule.every(holds)).v;
  return out;
}

// Слова из набора. syl – сложность слога (12A): 1 только CV, 2 ещё CVC, 3 группы согласных.
// tone – как расставить в слове тоны. taken – занятые слова, чтобы не было омонимов. noNg – ŋ не может начинать слово (9A = 2). Частые в мире звуки попадаются чаще.
function makeWords(list, syl, noNg, keys, taken = [], rnd = Math.random, tone = w => w, shape = null) {
  const ps = list.filter(s => PH_NUM[s] != null).map(s => PH_LIST[PH_NUM[s]]);
  const C = ps.filter(p => p.k === 'C'), V = ps.filter(p => p.k === 'V');
  if (!C.length || !V.length) return null;
  const pick = l => { let r = rnd() * l.reduce((n, p) => n + Math.sqrt(p.n), 0); for (const p of l) if ((r -= Math.sqrt(p.n)) <= 0) return p.s; return l[l.length - 1].s; };
  const only = re => C.filter(p => re.test(p.s));
  const liquid = only(/^[lrɾɹjw]$/), stop = only(/^[ptkbdɡfs]$/), coda = only(/^[mnŋlrɾɹsptkʃxf]$/);
  const first = noNg && C.some(p => !/^ŋ/.test(p.s)) ? C.filter(p => !/^ŋ/.test(p.s)) : C;
  // shape – строение слога, заданное человеком: s – не в начале, e – что может стоять в конце, cl – группы, need – согласный в начале обязателен
  const begin = shape ? C.filter(p => !shape.s.includes(p.s)) : [], finish = shape ? C.filter(p => shape.e.includes(p.s)) : [];
  const has = id => shape.cl.includes(id) && rnd() < 0.22, inBegin = l => l.filter(p => !shape.s.includes(p.s));
  const shaped = (start, end) => {
    const on = start && first.length < C.length ? begin.filter(p => first.includes(p)) : begin, S1 = C.filter(p => p.s === 's'), P1 = only(/^[ptkbdɡ]$/), N1 = only(/^[mnŋlrɾ]$/);
    let s = '';
    if (inBegin(stop).length && liquid.length && has('pr')) s = pick(inBegin(stop)) + pick(liquid);
    else if (inBegin(S1).length && P1.length && has('st')) s = 's' + pick(P1);
    else if (on.length && (shape.need || !start || rnd() > 0.15)) s = pick(on);
    s += pick(V);
    if (end && N1.length && P1.length && has('nt')) { const n = pick(N1), l = P1.filter(p => n === 'm' ? /[pb]/.test(p.s) : n === 'n' ? /[td]/.test(p.s) : n === 'ŋ' ? /[kɡ]/.test(p.s) : true); if (l.length) return s + n + pick(l); }
    if (end && S1.length && P1.length && has('ks')) return s + pick(P1) + 's';
    if (finish.length && rnd() < (end ? 0.4 : 0.25)) s += pick(finish);
    return s;
  };
  const one = (start, end) => {
    if (shape) return shaped(start, end);
    let s = '';
    if (syl === 3 && stop.length && liquid.length && rnd() < 0.3) s = pick(stop) + pick(liquid);
    else if (!start || rnd() > 0.15) s = pick(start ? first : C);
    s += pick(V);
    if (syl !== 1 && coda.length && rnd() < (end ? 0.4 : 0.25)) s += pick(coda);
    return s;
  };
  const seen = new Set(taken), out = {};
  for (const [k, kind] of keys) {
    let w;
    for (let t = 0; t < 40; t++) {
      if (kind === 'words') w = rnd() < 0.25 ? one(true, true) : one(true, false) + one(false, true);
      else if (kind === 'small') w = one(true, true);
      else if (shape) w = rnd() < 0.35 && !shape.need ? pick(V) : finish.length && rnd() < 0.4 ? pick(V) + pick(finish) : pick(C) + pick(V);
      else w = rnd() < 0.35 ? pick(V) : syl !== 1 && coda.length && rnd() < 0.4 ? pick(V) + pick(coda) : pick(C) + pick(V);
      w = tone(w);
      if (!seen.has(w)) break;
    }
    seen.add(w); out[k] = w;
  }
  return out;
}

if (typeof module !== 'undefined') module.exports = { deriveSounds, makeWords, PH_LIST };
