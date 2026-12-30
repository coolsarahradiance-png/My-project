// Звуковые правила: слоги, ударение, живые процессы и исторические изменения.
// Правило пишется так, как принято у лингвистов: цель > замена / окружение ! исключение
//   p > b / V_V       между гласными        s > r / V_V       f > h / #_V       [p t k] > [b d ɡ]
//   V гласный, C согласный, N носовой, P взрывной, F щелевой, L плавный, E передний гласный, A непередний, B звонкий шумный, T глухой шумный
//   # край слова, ∅ ничего, (C) необязательный, ˈV ударный, ~V безударный, Vː долгий, +ː прибавить знак, -ː убрать, +˥˩ дать тон
'use strict';

const FRONT = /^[iyɪʏeøɛœæ]/, NASAL = /^[mɱnɳɲŋ]/, STOP = /^([pbtdʈɖcɟkɡqɢʔ])(?![szʃʒʂʐɕʑçʝfvɬɮ])/, FRIC = /^[ɸβfvθðszʃʒʂʐɕʑçʝxɣχʁħʕhɦɬɮ]/, LIQ = /^[lɫɭʎrɾɽɺɹɻʀ]/;
const VOICE = [['p', 'b'], ['t', 'd'], ['ʈ', 'ɖ'], ['c', 'ɟ'], ['k', 'ɡ'], ['q', 'ɢ'], ['f', 'v'], ['θ', 'ð'], ['s', 'z'], ['ʃ', 'ʒ'], ['ʂ', 'ʐ'], ['ɕ', 'ʑ'], ['ç', 'ʝ'], ['x', 'ɣ'], ['χ', 'ʁ'], ['ɸ', 'β'], ['ts', 'dz'], ['tʃ', 'dʒ'], ['ʈʂ', 'ɖʐ'], ['tɕ', 'dʑ'], ['pf', 'bv'], ['kʷ', 'ɡʷ'], ['tʲ', 'dʲ'], ['pʲ', 'bʲ'], ['kʲ', 'ɡʲ'], ['sʲ', 'zʲ']];
const TO_VOICED = Object.fromEntries(VOICE), TO_VOICELESS = Object.fromEntries(VOICE.map(([a, b]) => [b, a]));
const isVoiced = s => /^[bdɖɟɡɢvðzʒʐʑʝɣʁβ]/.test(s), isObstruent = s => STOP.test(s) && s !== 'ʔ' || FRIC.test(s) && !/^[hɦʕħ]/.test(s) || /^([tdʈɖpbcɟ])[szʃʒʂʐɕʑçʝfv]/.test(s);
const CLASS = {
  V: x => x.v, C: x => !x.v, N: x => NASAL.test(x.s), P: x => STOP.test(x.s), F: x => FRIC.test(x.s), L: x => LIQ.test(x.s), E: x => x.v && FRONT.test(x.s) || x.s === 'j',
  A: x => x.v && !FRONT.test(x.s), B: x => isObstruent(x.s) && isVoiced(x.s), T: x => isObstruent(x.s) && !isVoiced(x.s)
};
// Дифтонг для правил – два гласных подряд
function soundsOf(word, list = []) {
  const out = [];
  for (const p of parseTones(word.replace(/[∅\s]/g, ''), list)) {
    // «nd» – один звук, только если он есть в наборе; иначе это n и d
    if (!p.v && list.length && !list.includes(p.s)) { const k = [...Array(p.s.length).keys()].slice(1).find(i => list.includes(p.s.slice(0, i)) && list.includes(p.s.slice(i))); if (k) { out.push({ s: p.s.slice(0, k), v: false }, { s: p.s.slice(k), v: false }); continue; } }
    const m = p.v && p.x.match(/^([^\u0300-\u036fː]\p{M}*)([aeiouyɑɒæɐəɛɔɪʊɨʉɯɤøœʌ].*)$/u);
    if (m) out.push({ s: m[1], v: true, t: p.t, d: true }, { s: m[2], v: true, u: true }); else out.push({ s: p.s, v: p.v, t: p.t });
  }
  return out;
}
const wordOf = z => z.map(p => putMark(p.s, p.t ? TONE[p.t].mark : '')).join('');

// ---------- слог и ударение ----------
// Начало каждого слога. Между гласными последний согласный (или пара «шумный + плавный») уходит к следующему слогу
function syllables(z) {
  const V = z.map((p, i) => (p.v && !p.u ? i : -1)).filter(i => i >= 0), at = [];
  V.forEach((v, n) => {
    if (!n) return at.push(0);
    const from = V[n - 1] + 1; let b = v;
    if (v > from && !z[v - 1].v) b = v - 1;
    if (b - 1 >= from && !z[b - 1].v && isObstruent(z[b - 1].s) && (LIQ.test(z[b].s) || /^[jw]$/.test(z[b].s))) b--;
    at.push(b);
  });
  return V.map((v, n) => ({ from: at[n], to: n + 1 < V.length ? at[n + 1] : z.length, v }));
}
// Какой слог ударный: ответы 14A (место), 15A и 16A (зависит от веса слога). Нет ответа – ударение неизвестно, null
function stressOf(z, ch) {
  const S = syllables(z), n = S.length, k = ch['14A']; if (!n || !k) return null;
  if (n === 1) return 0;
  const end = x => Math.max(0, n - x);
  if (k > 1) return [null, null, 0, Math.min(1, n - 1), Math.min(2, n - 1), end(3), end(2), n - 1][k];
  const w = ch['16A'], heavy = i => { const p = S[i], long = /ː/.test(z[p.v].s) || z[p.v + 1]?.u, coda = p.to > p.v + (z[p.v + 1]?.u ? 2 : 1); return w === 1 ? false : w === 2 ? long : w === 3 ? coda : long || coda; };
  const first = l => l.find(heavy);
  switch (ch['15A']) {
    case 1: return heavy(1) && !heavy(0) ? 1 : 0;
    case 2: return first([0, 1, 2].filter(i => i < n)) ?? 0;
    case 3: return heavy(n - 1) ? n - 1 : n - 2;
    case 4: return n < 3 ? 0 : heavy(n - 2) ? n - 2 : n - 3;
    case 5: return first(S.map((_, i) => i)) ?? 0;
    case 6: return first(S.map((_, i) => n - 1 - i)) ?? n - 1;
    default: { let h = 5; for (const p of z) h = (h * 31 + p.s.codePointAt(0)) % 9973; return h % n; }   // место надо запоминать: у каждого слова своё
  }
}
function markStress(z, ch) {
  const S = syllables(z), k = stressOf(z, ch);
  z.forEach(p => { delete p.str; });
  if (k != null) z[S[k].v].str = true;
  return k;
}
// Запись произношения со знаком ударения
function sayWord(z, ch) {
  const S = syllables(z), k = z.some(p => p.str) ? S.findIndex(s => z[s.v].str) : stressOf(z, ch);
  if (k == null || k < 0 || S.length < 2) return wordOf(z);
  return wordOf(z.slice(0, S[k].from)) + 'ˈ' + wordOf(z.slice(S[k].from));
}

// ---------- правила ----------
const ruleCache = {};
function parseRule(text) {
  if (ruleCache[text]) return ruleCache[text];
  const fail = m => { throw new Error(m); };
  const t = text.normalize('NFD').replace(/c\u0327/g, 'ç').replace(/→/g, '>').replace(/g/g, 'ɡ').replace(/:/g, 'ː').replace(/'/g, 'ˈ').trim();
  const [main, ...bangs] = t.split('!'), [change, env = ''] = main.split('/'), parts = change.split('>');
  if (parts.length !== 2) fail('Нужен один знак «>»: слева что меняется, справа во что.');
  // Последовательность звуков, классов и наборов
  const read = (s, side) => {
    const out = []; let i = 0;
    s = s.trim();
    while (i < s.length) {
      const c = s[i], it = {};
      if (/\s/.test(c)) { i++; continue; }
      if (c === '∅' || c === '0') { i++; continue; }
      if (c === '#') { if (side !== 'env') fail('Знак # ставится только в окружении.'); out.push({ edge: true }); i++; continue; }
      if (c === '(') { const e = s.indexOf(')', i); if (e < 0) fail('Скобка не закрыта.'); const inner = read(s.slice(i + 1, e), side); inner.forEach(x => { x.opt = true; }); out.push(...inner); i = e + 1; continue; }
      if (side === 'to' && (c === '+' || c === '-')) { const m = s.slice(i + 1).match(/^\S+/); if (!m) fail('После + или - нужен знак.'); out.push({ [c === '+' ? 'add' : 'cut']: m[0] }); i += 1 + m[0].length; continue; }
      if (c === 'ˈ' || c === '~') { it.str = c === 'ˈ'; i++; }
      const d = s[i];
      if (d === '[') { const e = s.indexOf(']', i); if (e < 0) fail('Набор не закрыт: нужна скобка ].'); it.set = s.slice(i + 1, e).trim().split(/\s+/).map(x => (x === '∅' ? '' : x)); i = e + 1; }
      else if (CLASS[d]) { if (side === 'to') fail(`Справа от «>» нельзя написать ${d}: программа не знает, какой именно звук поставить.`); it.cls = d; i++; if (s[i] === 'ː') { it.long = true; i++; } }
      else if (/[A-Z]/.test(d || '')) fail(`Неизвестная буква ${d}. Можно V, C, N, P, F, L, E, A, B, T.`);
      else { const m = d && s.slice(i).match(/^[^\s[\]()#_~ˈ+A-Z∅]+/); if (!m) fail(`Непонятный знак: ${d || c}`); for (const p of soundsOf(m[0])) out.push({ ...it, set: [p.s] }); i += m[0].length; continue; }
      out.push(it);
    }
    return out;
  };
  const envOf = s => { const p = s.split('_'); if (p.length !== 2) fail('В окружении нужен один знак _ на месте звука.'); return [read(p[0], 'env'), read(p[1], 'env')]; };
  const from = read(parts[0], 'from'), to = read(parts[1], 'to');
  if (!from.length) fail('Слева от «>» нужен звук.');
  const a = from.filter(x => x.set?.length > 1), b = to.filter(x => x.set?.length > 1);
  if (b.length && (!a.length || a[0].set.length !== b[0].set.length)) fail('Слева и справа в скобках должно быть поровну звуков.');
  return ruleCache[text] = { from, to, env: env.trim() ? envOf(env) : null, not: bangs.map(x => envOf(x)) };
}
const fits = (it, p) => p && (it.str == null || (p.v ? !!p.str === it.str : false)) && (it.cls ? CLASS[it.cls](p) && (!it.long || /ː/.test(p.s)) : it.set.includes(p.s));
// Совпадает ли окружение. dir = 1 вправо от i, -1 влево
function around(seq, z, i, dir) {
  const l = dir > 0 ? seq : [...seq].reverse();
  const go = (n, i) => {
    if (n === l.length) return true;
    const it = l[n];
    if (it.edge) return (i < 0 || i >= z.length) && go(n + 1, i);
    return fits(it, z[i]) && go(n + 1, i + dir) || !!it.opt && go(n + 1, i);
  };
  return go(0, i);
}
const PITCH = /^[˥˦˧˨˩]+$/;
function applyRule(z, rule) {
  const r = typeof rule === 'string' ? parseRule(rule) : rule, n = r.from.length, out = [];
  let hit = false;
  for (let i = 0; i < z.length;) {
    const ok = r.from.every((it, k) => fits(it, z[i + k])) && (!r.env || around(r.env[0], z, i - 1, -1) && around(r.env[1], z, i + n, 1)) && !r.not.some(e => around(e[0], z, i - 1, -1) && around(e[1], z, i + n, 1));
    if (!ok) { out.push(z[i++]); continue; }
    const old = z.slice(i, i + n), k = r.from.findIndex(x => x.set?.length > 1), idx = k < 0 ? 0 : r.from[k].set.indexOf(old[k].s);
    const tone = old.find(p => p.t)?.t, str = old.some(p => p.str), made = [];
    const mods = r.to.filter(x => x.add || x.cut);
    if (mods.length) for (const p of old) {
      let q = { ...p };
      for (const m of mods) {
        if (m.add && PITCH.test(m.add)) { if (q.v) q.t = (m.add === '˥' ? TONE.h : m.add === '˩' ? TONE.l : TONES.find(t => t.pitch === m.add) || {}).id || q.t; }
        else if (m.add) { if (!q.s.includes(m.add)) q.s = /^\p{M}/u.test(m.add) ? putMark(q.s, m.add) : q.s + m.add; }
        else q.s = q.s.replace(m.cut, '');
      }
      made.push(q);
    } else for (const x of r.to) { const s = x.set.length > 1 ? x.set[idx] : x.set[0]; if (s) for (const p of soundsOf(s)) made.push(p); }
    const v = made.find(p => p.v); if (v) { if (tone && !v.t) v.t = tone; if (str) v.str = true; }
    if (made.length !== old.length || made.some((p, j) => p.s !== old[j].s || p.t !== old[j].t)) hit = true;
    made.forEach((p, j) => { const o = old[j] || old[n - 1]; p.m = o.m; p.r = o.r; });      // к какой части слова относится звук
    out.push(...made); i += n;
  }
  // второй гласный дифтонга, оставшийся один, становится обычным
  out.forEach((p, i) => { if (p.u && !(out[i - 1]?.v && !out[i - 1].u)) delete p.u; });
  return { z: out, hit };
}

// ---------- живые процессы языка ----------
const SANDHI = [
  { id: 'third', title: 'Два одинаковых сложных тона подряд не стоят', about: 'Первый из двух нисходяще-восходящих тонов становится восходящим.', ex: ['Китайский', 'nǐ + hǎo → ní hǎo «здравствуй»'],
    run: (a, b) => (a === b && a === 'v' ? ['R', b] : null) },
  { id: 'meeus', title: 'Правило Меэссена', about: 'Из двух высоких тонов подряд второй становится низким.', ex: ['Языки банту', 'в руанда, луганда и многих других так меняются тоны на стыке глагола и приставки'],
    run: (a, b) => (a === 'h' && b === 'h' ? ['h', 'l'] : null) },
  { id: 'glide', title: 'Скольжение к соседнему тону', about: 'Низкий тон после высокого становится нисходящим, высокий после низкого – восходящим.', ex: ['Йоруба', 'rárà [rárâ] «поэма», àlá [àlǎ] «сон»'],
    run: (a, b) => (a === 'h' && b === 'l' ? ['h', 'f'] : a === 'l' && b === 'h' ? ['l', 'r'] : null) },
  { id: 'level', title: 'Сложный тон в середине слова упрощается', about: 'Перед другим слогом нисходящий тон звучит как высокий, восходящий – как низкий.', ex: [null, 'полный рисунок тона слышен только в конце слова или фразы'],
    run: (a, b) => (a === 'f' || a === 'F' ? ['h', b] : a === 'r' || a === 'L' ? ['l', b] : null) }
];
const HARM = { front: { a: ['æ', 'e', 'ɛ'], ɑ: ['æ', 'e', 'ɛ'], o: ['ø', 'œ', 'e'], ɔ: ['œ', 'ɛ', 'e'], u: ['y', 'i'], ɯ: ['i'] }, back: { e: ['a', 'ɑ'], ɛ: ['a', 'ɑ'], æ: ['a', 'ɑ'], ø: ['o'], œ: ['ɔ', 'o'], y: ['u'], i: ['ɯ', 'ɨ', 'u'] } };
const NASAL_AT = [[/^[pbm]/, 'm'], [/^[fv]/, 'ɱ'], [/^(tʃ|dʒ|tɕ|dʑ|j|ɲ|c|ɟ|ʃ|ʒ|ɕ|ʑ)/, 'ɲ'], [/^[tdnszlθð]/, 'n'], [/^[kɡŋxɣ]/, 'ŋ']];
const swapS = (p, s) => { if (s != null && p.s !== s) p.s = s; };

// Произнести слово. m – части слова [[форма, пометка, корень ли], …], procs – отмеченные процессы.
// before – последний звук предыдущего слова (для связывания), soft – слово стоит после артикля, предлога или «его»
function pronounce(m, { list, ch, procs, sandhi = [], shape }, soft = false, before = null) {
  const on = id => procs.includes(id), inv = s => list.includes(s);
  let z = [], base = null;
  m.forEach(([f, , root], i) => { const w = soundsOf(f, list); w.forEach(p => { p.m = i; p.r = !!root || m.length === 1; }); z.push(...w); });
  const rootV = () => z.filter(p => p.r && p.v);
  if (on('harm') && m.length > 1) { const v = rootV().pop(); if (v) { const map = HARM[FRONT.test(v.s) ? 'front' : 'back']; for (const p of z) if (p.v && !p.r) swapS(p, (map[p.s] || []).find(inv)); } }
  if (on('umlaut')) { const v = rootV().pop(), i = z.indexOf(v); if (v && z.slice(i + 1).find(p => p.v || p.s === 'j' && !p.r)?.s.match(/^[ij]/) && z.slice(i + 1).some(p => !p.r)) swapS(v, { a: 'ɛ', ɑ: 'ɛ', o: 'ø', ɔ: 'œ', u: 'y' }[v.s]); }
  if (on('elis')) z = z.filter((p, i) => { const n = z[i + 1]; return !(p.v && n?.v && p.m !== n.m); });
  if (on('epen')) {
    const e = ['ə', 'ɨ', 'i', 'u', 'e', 'a'].find(inv) || 'ə', out = [], maxOn = shape?.cl?.length ? 2 : 1, coda = !shape || shape.e?.length;
    z.forEach((p, i) => {
      out.push(p); if (p.v) return;
      const n = z[i + 1], start = !z.slice(0, i).some(x => x.v);
      const good = n && isObstruent(p.s) && (LIQ.test(n.s) || /^[jw]$/.test(n.s)) && maxOn > 1;
      if (n && !n.v && (start || !z[i - 1]?.v || !coda) && !good) out.push({ s: e, v: true, m: p.m });
      if (!n && !coda) out.push({ s: e, v: true, m: p.m });
    });
    z = out;
  }
  if (on('mutat') && (soft || !z[0]?.r)) { const i = z.findIndex(p => p.r); if (i >= 0 && !z[i].v && (i > 0 || soft) && !z[i + 1]?.s.match(/^[szʃʒ]/)) { const w = { p: 'b', t: 'd', k: 'ɡ', b: 'v', d: 'ð', m: 'v', ɡ: '' }[z[i].s]; if (w === '') z.splice(i, 1); else swapS(z[i], w); } }
  if (on('grad')) for (const s of syllables(z)) { const p = z[s.from]; if (s.from > 0 && !p.v && z[s.from - 1]?.v && s.to > s.v + 1) swapS(p, { p: 'v', t: 'd', k: 'ɡ', pː: 'p', tː: 't', kː: 'k' }[p.s]); }
  if (on('palat')) z.forEach((p, i) => { const n = z[i + 1]; if (n && !p.v && (n.v && /^[iɪeɛyj]/.test(n.s) || n.s === 'j') && !/ʲ/.test(p.s)) swapS(p, { k: 'tʃ', ɡ: 'dʒ', x: 'ʃ', t: 'tʲ', d: 'dʲ', s: 'sʲ', z: 'zʲ', n: 'nʲ', l: 'lʲ' }[p.s]); });
  if (on('lenit')) { const hard = !['b', 'd', 'ɡ'].some(inv); z.forEach((p, i) => { if (z[i - 1]?.v && z[i + 1]?.v) swapS(p, (hard ? { p: 'b', t: 'd', k: 'ɡ' } : { b: 'β', d: 'ð', ɡ: 'ɣ' })[p.s]); }); }
  if (on('nasal')) z.forEach((p, i) => { const n = z[i + 1]; if (n && !n.v && /^[mnɲŋ]$/.test(p.s) && !NASAL.test(n.s)) swapS(p, (NASAL_AT.find(x => x[0].test(n.s)) || [])[1]); });
  if (on('assim')) for (let i = z.length - 2; i >= 0; i--) { const p = z[i], n = z[i + 1]; if (!p.v && !n.v && isObstruent(p.s) && isObstruent(n.s)) swapS(p, (isVoiced(n.s) ? TO_VOICED : TO_VOICELESS)[p.s]); }
  if (on('devoic') && z.length) { for (let i = z.length - 1; i >= 0 && !z[i].v && isObstruent(z[i].s); i--) swapS(z[i], TO_VOICELESS[z[i].s]); }
  if (on('sandhi') && sandhi.length) toneFlow([z], sandhi);
  if (on('liais') && before && z[0]?.v && before.v) z.unshift({ s: ['z', 't', 'n', 'j', 'l', 's'].find(inv) || 'n', v: false, m: 0 });
  markStress(z, ch);
  if (on('reduc') && z.some(p => p.str)) z.forEach(p => { if (p.v && !p.str && !p.u) swapS(p, { a: 'ə', o: 'ə', ɔ: 'ə', ɑ: 'ə', e: 'ɪ', ɛ: 'ɪ' }[p.s]); });
  return z;
}
// Тоны влияют друг на друга и через границу слов: идём по всем слогам подряд
function toneFlow(words, ids) {
  const V = words.flat().filter(p => p.v && p.t);
  for (const id of ids) { const r = SANDHI.find(x => x.id === id); for (let i = 0; i + 1 < V.length; i++) { const x = r.run(V[i].t, V[i + 1].t); if (x) { V[i].t = x[0]; V[i + 1].t = x[1]; } } }
}

// ---------- строение слога ----------
// s – с чего слог не начинается, e – чем может заканчиваться, cl – разрешённые группы, need – нужен ли согласный в начале
const CLUSTERS = [['pr', 'взрывной или щелевой + плавный: pr, kl, fr', 'on'], ['st', 's + взрывной: st, sp, sk', 'on'], ['nt', 'в конце плавный или носовой + взрывной: nt, lk', 'co'], ['ks', 'в конце взрывной + s: ks, ts', 'co']];
const CODA = /^[mnŋlrɾɹsptkʃxf]$/;
const consonants = list => list.filter(s => !isV(s));
const shapeFor = (syl, list) => { const C = consonants(list); return { s: [], e: syl === 1 ? [] : C.filter(s => CODA.test(s)), cl: syl === 3 ? ['pr', 'nt'] : [], need: false }; };
const shapeLevel = p => (p.cl.some(x => x !== 'pr') ? 3 : p.cl.length || p.e.length ? 2 : 1);
// Нарушает ли слово строение слога: список нарушений или пусто
function badShape(word, list, p) {
  const z = soundsOf(word, list), S = syllables(z), bad = []; if (!S.length) return ['нет гласного'];
  const has = (id, a, b) => p.cl.includes(id) && ({ pr: isObstruent(a) && (LIQ.test(b) || /^[jw]$/.test(b)), st: /^s$/.test(a) && STOP.test(b), nt: (NASAL.test(a) || LIQ.test(a)) && STOP.test(b), ks: STOP.test(a) && b === 's' })[id];
  const onset = on => (on.length && p.s.includes(on[0]) ? `слог начинается с ${on[0]}` : on.length > 2 || on.length === 2 && !['pr', 'st'].some(id => has(id, ...on)) ? `группа ${on.join('')} в начале слога` : '');
  const coda = co => (co.length === 1 && !p.e.includes(co[0]) ? `слог кончается на ${co[0]}` : co.length > 2 || co.length === 2 && !['nt', 'ks'].some(id => has(id, ...co)) ? `группа ${co.join('')} в конце слога` : '');
  // Согласные между гласными можно поделить по-разному: слово годится, если подходит хотя бы одно деление
  S.forEach((x, n) => {
    const after = x.v + (z[x.v + 1]?.u ? 2 : 1), next = S[n + 1], C = z.slice(after, next ? next.v : z.length).map(q => q.s);
    if (!n) bad.push(onset(z.slice(0, x.v).map(q => q.s)));
    if (!next) bad.push(coda(C));
    else { const all = C.map((_, k) => k).concat(C.length).map(k => coda(C.slice(0, k)) || onset(C.slice(k))); if (!all.includes('')) bad.push(coda(C.slice(0, next.from - after)) || onset(C.slice(next.from - after)) || all[0]); }
  });
  return [...new Set(bad.filter(Boolean))];
}

if (typeof module !== 'undefined') module.exports = { soundsOf, wordOf, syllables, stressOf, markStress, sayWord, parseRule, applyRule, pronounce, toneFlow, SANDHI, CLUSTERS, shapeFor, shapeLevel, badShape, consonants, isObstruent, isVoiced };
