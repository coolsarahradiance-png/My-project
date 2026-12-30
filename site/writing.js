// Письменность: насколько существующее письмо подходит к набору звуков и как им записать слово.
'use strict';

// Звуки, которые языки обычно пишут одной и той же буквой
const SAME = ['e ɛ', 'o ɔ', 'a ɑ ɐ', 'i ɪ', 'u ʊ', 'y ʏ', 'r ɾ ɹ', 'h ɦ', 'ʃ ʂ ɕ', 'ʒ ʐ ʑ', 'tʃ tɕ ʈʂ', 'dʒ dʑ ɖʐ', 'l ɫ', 'v ʋ', 'x χ', 'ɣ ʁ', 'ə ʌ ɘ ɜ', 'ø œ'].map(l => l.split(' '));
// Цена записи: 1 – своя буква, 0 – записать нечем
// near зависит от непохожести звуков: t буквой tʰ почти бесплатно, ŋ буквой ɣ – дорого
const COST = { exact: 1, same: 0.95, rule: 0.9, seq: 0.6, mark: 0.25, skip: 0.35 };
// Знаки по умолчанию – для латиницы, кириллицы и греческого. У остальных писем свои (marks в content/scripts.txt):
// буква и знак должны быть в одном шрифте, иначе телефон рисует вместо них квадраты.
const MARKS = ['\u0323', '\u0307', '\u0331', '\u0302', '\u0308'];
const scriptById = Object.fromEntries([...window.SCRIPTS, ...(window.SIGNS || [])].map(s => [s.id, s]));
const isV = s => { const n = PH_NUM[s]; return n != null ? PH_LIST[n].k === 'V' : /^[aeiouyɑɒæɐəɛɔɪʊɨʉɯɤøœʌɜɘɵʏ]/.test(s); };

// Насколько непохожи два звука: число различающихся признаков PHOIBLE
function soundDist(a, b) {
  const x = PH_LIST[PH_NUM[a]], y = PH_NUM[b] != null && PH_LIST[PH_NUM[b]];
  if (!y || x.k !== y.k) return 99;
  let d = 0;
  for (let i = 0; i < x.f.length; i++) if (x.f[i] !== y.f[i]) d += x.f[i] === '0' || y.f[i] === '0' ? 0.5 : 1;
  return d;
}

// Разложить звук на более простые: kʷ → k w, aː → a a, mb → m b, ts → t s
function splitSound(s) {
  const out = [];
  if (/ː$/.test(s)) out.push([s.slice(0, -1), s.slice(0, -1)]);
  for (const [m, x] of [['ʷ', 'w'], ['ʲ', 'j'], ['ʰ', 'h'], ['ʱ', 'h'], ['ʼ', 'ʔ']]) if (s.endsWith(m)) out.push([s.slice(0, -m.length), x]);
  if (s === 'ŋ') out.push(['n', 'ɡ']);
  if (s === 'ɲ') out.push(['n', 'j']);
  const base = [...s];
  if (/^[mnɲŋɳɱ].*[bdɡɖɟptkʈcszʒʃvfʑ]/.test(s)) out.push([base[0], base.slice(1).join('')]);
  if (base.length === 2 && !/[\u0300-\u036fʰ-˿]/.test(s)) out.push(base);
  return out;
}

// Расстояния от буквы до звуков считаем один раз
const near = new WeakMap();
// Раздать звукам буквы. Возвращает { map: {звук: {q, l | seq, mark}}, score, unused, total }
function fitScript(list, sc, syl, root, own = {}) {
  const opt = sc.opt, map = {};
  const cols = (opt.v || opt.orders || '').split(',').filter(Boolean);
  const L = sc.map.filter(([k]) => k[0][0] !== '^' && k[0] !== '0').map(([k, v]) => ({ k, v, used: false }));
  if (cols.length) (sc.cols ??= cols.map(v => [v])).forEach((k, i) => L.push({ k, col: i, used: false }));
  const todo = new Set(list);
  const give = (s, l, q, mark, d) => { map[s] = { q, l, mark, d }; l.used = true; todo.delete(s); };
  for (const s of list) { const l = L.find(l => !l.used && l.k[0] === s); if (l) give(s, l, 'exact'); }
  for (const s of [...todo]) { const l = L.find(l => !l.used && l.k.includes(s)); if (l) give(s, l, 'exact'); }
  for (const s of [...todo]) { const c = SAME.find(c => c.includes(s)); const l = c && L.find(l => !l.used && l.k.some(k => c.includes(k))); if (l) give(s, l, 'same'); }
  if (sc.signs) { freeSigns([...todo], sc, own, give, new Set(L.filter(l => l.used).map(l => l.v))); return { map, score: 0, unused: [], total: sc.signs.length }; }
  for (const s of [...todo]) for (const m in opt) if (m[0] === '~' && s.endsWith(m.slice(1))) {
    const b = map[s.slice(0, -(m.length - 1))]; if (b?.l) { map[s] = { q: 'rule', l: b.l, mark: opt[m] }; todo.delete(s); break; }
  }
  // Письмо без огласовок: гласный просто не пишется
  if (opt.mute) for (const s of [...todo]) if (isV(s)) { map[s] = { q: 'skip' }; todo.delete(s); }
  const pairs = [];
  const dist = (s, l) => { const m = near.get(l.k) || near.set(l.k, {}).get(l.k); return m[s] ??= Math.min(...l.k.map(k => soundDist(s, k))); };
  // Совсем близкий звук (t – tʰ, z – s) можно писать свободной буквой, это лучше сочетания
  for (const s of [...todo]) { const l = L.find(l => !l.used && dist(s, l) <= 1); if (l) give(s, l, 'near', '', 1); }
  for (const s of [...todo]) { const p = splitSound(s).find(p => p.every(x => map[x]?.l)); if (p) { map[s] = { q: 'seq', seq: p }; todo.delete(s); } }
  for (const s of todo) {
    const same = Math.min(...L.filter(l => l.used).map(l => dist(s, l)));
    for (const l of L) if (!l.used) { const d = dist(s, l); if (d <= 4 && d <= same + 1.5) pairs.push([d, s, l]); }
  }
  for (const [d, s, l] of pairs.sort((a, b) => a[0] - b[0])) if (todo.has(s) && !l.used) give(s, l, 'near', '', d);
  const taken = new Map();
  for (const s of [...todo]) {
    let best = null, bd = 98;
    for (const l of L) { const d = dist(s, l); if (d < bd) { bd = d; best = l; } }
    // полугласные привычнее писать через и, в, у, даже если по признакам ближе другой звук
    const kin = { w: ['v', 'u'], j: ['i'] }[s] || [], alt = kin.map(k => (sc.kind === 'a' || !isV(k)) && map[k]?.l).find(Boolean);
    if (alt) best = alt;
    if (!best) continue;
    const n = taken.get(best) || 0; taken.set(best, n + 1);
    give(s, best, 'mark', sc.kind === 'h' ? '' : pickMark(best, opt.marks || MARKS, n, sc));
  }
  let sum = 0;
  for (const s of list) {
    const m = map[s];
    let w = !m ? 0 : m.q === 'near' ? 0.9 - 0.12 * m.d : COST[m.q];
    if (m?.q === 'skip' && root) w = 0.85;
    if (sc.kind === 'c' && map[s]?.l && isV(s) && !/ː$/.test(s)) w *= root ? 0.95 : 0.6;    // краткие гласные – необязательные значки
    sum += w;
  }
  const total = L.length, unused = L.filter(l => !l.used);
  let score = list.length ? sum / list.length : 0;
  score *= 1 - 0.15 * unused.length / total;
  if (sc.kind === 's') {
    // Каких слогов в письме нет, те придётся писать двумя знаками
    const cells = L.filter(l => l.used && l.col == null).flatMap(l => l.v.split(','));
    score *= [1.05, 0.92, 0.65][(syl || 2) - 1] * (1 - 0.4 * cells.filter(c => !c).length / (cells.length || 1));
  }
  if (sc.kind === 'h' && syl === 3) score *= 0.85;
  return { map, score: Math.min(1, score), unused, total };
}

// Письмо без известного чтения: каждому звуку – свободный знак, сначала тот, чьё название начинается на этот звук
const LATIN = { ʃ: 's', ʂ: 's', ɕ: 's', ʒ: 'z', ʐ: 'z', ɡ: 'g', ɣ: 'g', ŋ: 'n', ɲ: 'n', ɳ: 'n', ɓ: 'b', ɗ: 'd', ɖ: 'd', ʈ: 't', θ: 't', ð: 'd', ɾ: 'r', ɹ: 'r', ʁ: 'r', ɭ: 'l', ɬ: 'l', ʎ: 'l', ʋ: 'v', β: 'b', ɸ: 'f', ɑ: 'a', ɐ: 'a', æ: 'a', ə: 'e', ɛ: 'e', ɪ: 'i', ɨ: 'i', ɔ: 'o', ɒ: 'o', ʊ: 'u', ɯ: 'u', ʌ: 'u' };
// Знаки, которые стоят рядом с буквой: надстрочный из чужого шрифта превратил бы её в квадрат
const APART = ['ʼ', 'ˇ', 'ˆ', '˜', 'ʻ'];
function freeSigns(list, sc, own, give, used) {
  // Знаки с известным чтением, которое языку не понадобилось, берём последними
  const busy = new Set([...used, ...Object.values(own)]), known = new Set(sc.map.map(m => m[1])), pool = sc.signs.filter(([c]) => !busy.has(c));
  const free = [...pool.filter(x => !known.has(x[0])), ...pool.filter(x => known.has(x[0]))].map(([v, h]) => ({ k: [''], v, h, used: false }));
  const rest = list.filter(s => { const a = LATIN[s[0]] || s[0], l = free.find(l => !l.used && l.h?.[0] === a); if (l) give(s, l, 'free'); return !l; });
  let n = 0;
  for (const s of rest) { const l = free.find(l => !l.used); if (l) give(s, l, 'free'); else { const all = sc.signs; give(s, { k: [''], v: all[n % all.length][0] }, 'mark', APART[Math.floor(n / all.length) % APART.length]); n++; } }
}
// Письмо без гласных: дать им знаки. mat – буквы согласных, как в иврите (י = j, i, e), own – незанятые буквы, а если их не хватает, буквы согласных со значком
function vowelSigns(list, sc, map, how) {
  const out = {}, find = (...k) => sc.map.find(([x]) => x.some(y => k.includes(y)))?.[1];
  const mater = s => (/^[iɪyʏeɛøœɨ]/.test(s) ? find('j', 'ʔ') : /^[uʊoɔʉɯɤ]/.test(s) ? find('w', 'v', 'ʕ') : find('ʔ', 'h')) || sc.map[0][1];
  const busy = new Set(Object.values(map).map(m => m.l?.v).filter(Boolean)), free = sc.map.filter(([k, v]) => k[0][0] !== '^' && !busy.has(v)).map(m => m[1]), marked = {};
  for (const s of list.filter(isV)) {
    const m = mater(s);
    if (how === 'mat') out[s] = m;
    else if (free.length) { const i = Math.max(0, free.indexOf(m)); out[s] = free.splice(i, 1)[0]; }
    else { const marks = sc.opt.marks || MARKS, n = marked[m] = (marked[m] ?? -1) + 1; out[s] = m + marks[n % marks.length]; }
  }
  return out;
}

// Знак не должен превращать букву в другую букву того же письма (か + ゙ = が)
function pickMark(l, marks, n, sc) {
  const forms = l.col != null ? [] : l.v.split(/[\/,]/), all = sc.map.map(([, v]) => v).join();
  const ok = marks.filter(m => !forms.some(f => { const c = (f + m).normalize('NFC'); return c !== (f + m) && all.includes(c); }));
  return ok[n % ok.length];
}
const spacing = m => m && !/\p{M}/u.test(m);

// Обратная задача: какие звуки обозначает само письмо. На букву – один звук, её основное чтение.
function scriptSounds(sc) {
  const out = new Set((sc.opt.v || sc.opt.orders || '').split(',').filter(v => PH_NUM[v] != null));
  for (const [k] of sc.map) if (k[0] !== '0' && k[0][0] !== '^') { const s = k.find(x => PH_NUM[x] != null); if (s) out.add(s); }
  // Письмо не показывает гласных, но в языке они есть: берём три самых частых в мире
  const bare = ![...out].some(isV);
  if (bare) for (const s of ['a', 'i', 'u']) out.add(s);
  return { list: [...out], bare };
}

// Есть ли в письме своя буква для каждого из звуков, причём у разных звуков – разные буквы
function hasLetters(sc, want) {
  const L = sc.soundKeys ??= [...sc.map.map(([k]) => k).filter(k => k[0] !== '0' && k[0][0] !== '^'), ...(sc.opt.v || sc.opt.orders || '').split(',').filter(Boolean).map(v => [v])];
  const by = new Map(), put = (s, seen) => L.some((k, i) => k.includes(s) && !seen.has(i) && (seen.add(i), !by.has(i) || put(by.get(i), seen)) && (by.set(i, s), true));
  return want.every(s => put(s, new Set()));
}

// Последний расчёт храним: список перерисовывается чаще, чем меняются звуки
let ranked = { key: null };
function rankScripts(list, syl, root) {
  const key = [list.join(' '), syl, !!root].join('|');
  if (ranked.key !== key) ranked = { key, r: window.SCRIPTS.map(sc => ({ sc, ...fitScript(list, sc, syl, root) })).sort((a, b) => b.score - a.score) };
  return ranked.r;
}

const SYMS = PH_LIST.map(p => p.s).sort((a, b) => b.length - a.length);
function toSounds(text, list) {
  const own = [...list].sort((a, b) => b.length - a.length), out = [];
  let t = text.toLowerCase().normalize('NFD').replace(/c\u0327/g, 'ç').replace(/g/g, 'ɡ');
  while (t) {
    // берём самый длинный звук, но не отрываем от следующего его знак: a + iː, а не ai + ː
    const fit = x => t.startsWith(x) && !/^[ː\p{M}]/u.test(t.slice(x.length));
    const a = own.find(fit) || '', b = SYMS.find(fit) || '', s = (b.length > a.length ? b : a) || own.concat(SYMS).find(x => t.startsWith(x)) || [...t][0];
    out.push(s); t = t.slice(s.length);
  }
  return out;
}

const HANG_L = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], HANG_V = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const HANG_T = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const HANG_J = { ㅏ: 'ㅑ', ㅐ: 'ㅒ', ㅓ: 'ㅕ', ㅔ: 'ㅖ', ㅗ: 'ㅛ', ㅜ: 'ㅠ' }, HANG_W = { ㅏ: 'ㅘ', ㅐ: 'ㅙ', ㅓ: 'ㅝ', ㅔ: 'ㅞ', ㅣ: 'ㅟ' };

// Записать слово: text – строка в МФА, own – буквы, которые человек вписал сам, signs – знаки тонов (toneSigns)
function writeWord(text, sc, map, list, own = {}, signs = null) {
  const ph = [], sounds = parseTones(text, list);
  let from = 0;
  for (const { s, t } of sounds) {
    from = ph.length;
    // Буква этого же письма, отданная другому звуку, ведёт себя как обычно: гласный после согласного пишется значком
    const lit = own[s] && sc && 'bc'.includes(sc.kind) && sc.map.find(([, v]) => v.split('/')[0] === own[s] && v.includes('/') === isV(s));
    if (lit) ph.push({ s, m: { q: 'exact', l: { k: lit[0], v: lit[1] } }, v: isV(s) });
    else if (own[s]) ph.push({ s, raw: own[s], v: isV(s) });
    else if (!sc) ph.push({ s, raw: s, v: isV(s) });
    else {
      let m = map[s];
      if (!m && PH_NUM[s] != null) m = lettersFor(sc, s, list);                // звук вне набора, например в слове, вписанном вручную
      if (!m) ph.push({ s, raw: s, v: isV(s) });
      else for (const x of m.seq || [s]) ph.push(own[x] ? { s: x, raw: own[x], v: isV(x) } : { s: x, m: m.seq ? map[x] : m, v: isV(x) });
    }
    const g = t && (signs ? signs[t] : TONE[t].mark), p = g && (ph.slice(from).find(x => x.v) || ph[from]);
    if (p) p.t = g;
  }
  // Значок тона ставится над гласным, а цифра или отдельная буква – после всего слога
  ph.forEach((p, i) => {
    if (!p.t || /^\p{M}/u.test(p.t)) return;
    let n = i + 1; while (n < ph.length && !ph[n].v) n++;
    const c = n - i - 1, duo = c > 1 && /^[lrɾɹjw]$/.test(ph[n - 1].s);
    const last = i + (n === ph.length ? c : Math.max(0, c - (duo ? 2 : 1)));
    ph[last].e = (ph[last].e || '') + p.t; delete p.t;
  });
  const end = p => (p.t || '') + (p.e || '');
  const mk = p => p.m?.mark || '';
  // Знак внутри слога допустим только там, где так устроено письмо. Иначе он идёт после гласного, чтобы не появлялся пустой кружок.
  const late = p => spacing(mk(p)) || (sc.kind === 'b' && !sc.opt.orders && sc.id !== 'thai' && !'\u093c\u09bc\u0f39'.includes(mk(p)));
  const inner = p => (late(p) ? '' : mk(p)), after = p => (late(p) ? mk(p) : '');
  if (!sc || 'ax'.includes(sc.kind)) {
    let out = ph.map((p, i) => (p.v && sc?.opt.carrier && !ph[i - 1]?.m ? sc.opt.carrier : '') + putMark(p.raw ?? p.m.l.v + mk(p), p.t) + (p.e || '')).join('');
    return finals(out, sc);
  }
  const next = i => ph[i + 1], coda = i => ph[i] && !ph[i].v && !next(i)?.v;
  let out = '';
  if (sc.kind === 'c') {
    ph.forEach((p, i) => {
      if (p.raw != null) out += p.raw;
      else if (p.m.q === 'skip') { if (!i) out += sc.opt.carrier; }
      else if (!p.v) out += p.m.l.v + mk(p);
      else {
        const sign = p.m.l.v.split('/')[1] ?? p.m.l.v, plain = sign.replace(/[\u05b0-\u05bb\u064b-\u0652\u0730-\u074a]/g, '');
        out += (ph[i - 1] && !ph[i - 1].v ? sign : plain === sc.opt.carrier ? plain : sc.opt.carrier + sign) + mk(p);
      }
      out += end(p);
    });
    return finals(out, sc);
  }
  if (sc.kind === 'h') {
    for (let i = 0; i < ph.length; i++) {
      const start = i;
      if (ph[i].raw != null) { out += ph[i].raw + end(ph[i]); continue; }
      const jamo = p => (p?.m ? p.m.l.v : '');
      let l = 'ㅇ', v = 'ㅡ', t = '', p = ph[i];
      const glide = x => /\+$/.test(jamo(x));
      if (!p.v && !glide(p) && jamo(p) !== 'ㅇ') { l = jamo(p); i++; }
      else if (!p.v && jamo(p) === 'ㅇ') { out += '응' + end(p); continue; }
      if (glide(ph[i]) && next(i)?.m && next(i).v) { const g = (jamo(ph[i])[0] === 'ㅣ' ? HANG_J : HANG_W)[jamo(ph[i + 1])]; if (g) { v = g; i += 2; } else { v = jamo(ph[i])[0]; i++; } }
      else if (glide(ph[i])) { v = jamo(ph[i])[0]; i++; }
      else if (ph[i]?.m && ph[i].v) { v = jamo(ph[i]); i++; }
      if (ph[i]?.m && coda(i) && !glide(ph[i]) && HANG_T.includes(jamo(ph[i]))) { t = jamo(ph[i]); i++; }
      i--;
      out += String.fromCharCode(0xac00 + (HANG_L.indexOf(l) * 21 + HANG_V.indexOf(v)) * 28 + HANG_T.indexOf(t)) + ph.slice(start, i + 1).map(end).join('');
    }
    return out;
  }
  const row = k => sc.map.find(([x]) => x[0] === k)?.[1].split(',');
  if (sc.kind === 's') {
    const cols = sc.opt.v.split(','), dflt = Math.max(0, cols.indexOf({ Cher: 'i', Cprt: 'e' }[sc.code] || 'u'));
    // Нет знака для слога – пишем согласный с другим гласным и нужный гласный следом
    const cell = (r, c) => r[c] || (r[dflt] || r.find(Boolean)) + (row('0')[c] || '');
    ph.forEach((p, i) => {
      if (p.raw != null) out += p.raw;
      else if (p.v) { if (!(ph[i - 1] && !ph[i - 1].v && ph[i - 1].m)) out += (row('0')[p.m.l.col] || row('0').find(Boolean)) + mk(p); }
      else {
        const r = p.m.l.v.split(','), n = next(i), fin = p.m.l.k.map(k => sc.map.find(([x]) => x[0] === '^' + k)).find(Boolean);
        out += n?.v && n.m ? cell(r, n.m.l.col) + inner(p) + mk(n) + after(p) : (fin ? fin[1] : r[dflt] || r.find(Boolean)) + mk(p);
      }
      out += end(p);
    });
    return out;
  }
  // слогоалфавит
  if (sc.opt.orders) {
    const at = (b, i) => String.fromCodePoint(b.codePointAt(0) + i);
    ph.forEach((p, i) => {
      if (p.raw != null) out += p.raw;
      else if (p.v) { if (!(ph[i - 1] && !ph[i - 1].v && ph[i - 1].m)) out += at('አ', p.m.l.col) + mk(p); }
      else { const n = next(i); out += at(p.m.l.v, n?.v && n.m ? n.m.l.col : 5) + inner(p) + (n?.v && n.m ? mk(n) : '') + after(p); }
      out += end(p);
    });
    return out;
  }
  const ends = p => p.m.l.k.map(k => sc.map.find(([x]) => x[0] === '^' + k)).find(Boolean);
  // В тайском и лаосском знак тона стоит сразу над согласным, под ним только гласные вроде ี
  const over = ['thai', 'laoo'].includes(sc.id);
  let spot = 0;
  ph.forEach((p, i) => {
    const n = next(i), sep = sc.opt.sep && n && (p.v ? n.v || !coda(i + 1) : coda(i) && ph.slice(0, i).some(x => x.v) && ph.slice(i + 1).some(x => x.v) && !(coda(i + 1))) ? sc.opt.sep : '';
    if (p.raw != null) { spot = out.length + 1; out += p.raw; }
    else if (p.v) { if (!(ph[i - 1] && !ph[i - 1].v && ph[i - 1].m)) { const l = p.m.l.v.split('/')[0]; spot = out.length + Math.max(0, l.indexOf(sc.opt.carrier)) + 1; out += l + mk(p); } }
    else {
      const c = p.m.l.v + inner(p);
      if (n?.v && n.m) {
        let sign = n.m.l.v.split('/')[1];
        if (ph[i + 2] && coda(i + 2)) sign = { ะ: 'ั', ະ: 'ັ' }[sign] || sign;
        spot = out.length + Math.max(0, sign.indexOf('◌')) + c.length;
        out += (sign.includes('◌') ? sign.replace('◌', c) : c + sign) + mk(n) + after(p);
      } else if (coda(i) && ph.slice(0, i).some(x => x.v) && ends(p)) out += ends(p)[1] + mk(p);
      else out += c + (sc.opt.virama && !(n?.v) ? sc.opt.virama : '') + after(p);
    }
    if (p.t && over) { while (/\p{M}/u.test(out[spot] || '')) spot++; out = out.slice(0, spot) + p.t + out.slice(spot) + (p.e || ''); }
    else out += end(p);
    out += sep;
  });
  return out;
}
function finals(w, sc) {
  const tail = w.match(/[⁰¹²³⁴-⁹]*$/)[0]; if (tail) return finals(w.slice(0, -tail.length), sc) + tail;
  for (const p of (sc?.opt.final || '').split(',').filter(Boolean)) { const [a, b] = p.split('>'); if (w.length > 1 && w.endsWith(a)) return w.slice(0, -a.length) + b; }
  return w;
}
const lettersFor = (sc, s, list) => fitScript([...list.filter(x => x !== s), s], sc).map[s];
const capital = (w, sc) => { if (!sc?.cased) return w; const [a, ...r] = [...w]; return (sc.id === 'latn-tr' ? a.toLocaleUpperCase('tr') : a.toUpperCase()) + r.join(''); };

if (typeof module !== 'undefined') module.exports = { hasLetters, isV, vowelSigns, scriptSounds, fitScript, rankScripts, writeWord, toSounds, capital, scriptById, soundDist, MARKS };
