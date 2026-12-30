// Тоны: какие бывают, как хранятся в слове и как пишутся.
// В слове тон – надстрочный знак после первой буквы гласного: má, mǎː, mài. Отдельно от него слово читается как набор звуков.
'use strict';

// id, знак в МФА, высота по пятиступенчатой шкале, название
const TONES = [
  ['x', '\u030b', '˥', 'очень высокий'], ['h', '\u0301', '˦', 'высокий'], ['m', '\u0304', '˧', 'средний'], ['l', '\u0300', '˨', 'низкий'], ['b', '\u030f', '˩', 'очень низкий'],
  ['r', '\u030c', '˩˥', 'восходящий'], ['f', '\u0302', '˥˩', 'нисходящий'], ['R', '\u1dc4', '˧˥', 'высокий восходящий'], ['L', '\u1dc5', '˩˧', 'низкий восходящий'],
  ['F', '\u1dc7', '˥˧', 'высокий нисходящий'], ['q', '\u1dc6', '˧˩', 'низкий нисходящий'], ['v', '\u1dc9', '˨˩˦', 'нисходяще-восходящий'], ['d', '\u1dc8', '˨˥˨', 'восходяще-нисходящий']
].map(([id, mark, pitch, title], i) => ({ id, mark, pitch, title, i }));
const TONE = Object.fromEntries(TONES.map(t => [t.id, t])), TONE_OF = Object.fromEntries(TONES.map(t => [t.mark, t.id]));
const sortTones = l => TONES.map(t => t.id).filter(id => l.includes(id));
// Крайние ровные тоны занимают края шкалы, если ещё более высокого или низкого в языке нет
const pitchOf = (id, set) => (id === 'h' && !set.includes('x') ? '˥' : id === 'l' && !set.includes('b') ? '˩' : TONE[id].pitch);

// Слово -> звуки с тонами: [{ s – звук, x – как он записан, v – гласный ли, t – тон }]
function parseTones(word, list) {
  const at = []; let plain = '';
  for (const c of word.normalize('NFD').replace(/c\u0327/g, 'ç')) if (TONE_OF[c]) at.push([plain.length, TONE_OF[c]]); else plain += c;
  const out = []; let i = 0;
  for (const s of toSounds(plain, list)) { const x = plain.slice(i, i + s.length); i += s.length; out.push({ s, x, v: isV(s), end: i }); }
  for (const [p, t] of at) { const z = out.find(z => z.end >= p); if (z && p) z.t = t; }
  return out;
}
// Знак ставится после первой буквы и её собственных значков
const putMark = (x, m) => (m ? (/^\P{M}\p{M}*/u.test(x) ? x.replace(/^\P{M}\p{M}*/u, a => a + m) : x + m) : x);
const joinTones = z => z.map(p => putMark(p.x, p.t ? TONE[p.t].mark : '')).join('');
const dropTones = w => [...w.normalize('NFD')].filter(c => !TONE_OF[c]).join('').normalize('NFC');
const hasTone = w => [...w.normalize('NFD')].some(c => TONE_OF[c]);
// Есть ли гласный без тона
const lacksTone = (w, list) => { const z = parseTones(w, list).filter(p => p.v); return z.length > 0 && z.some(p => !p.t); };

// Расставить тоны. one – один тон на слово, иначе тон у каждого гласного.
// Тоны, которые уже стоят и есть в наборе, остаются. weight(id) – как часто тон встречается в мире.
function toneWord(word, list, set, one, weight = () => 1, rnd = Math.random) {
  const z = parseTones(word, list), V = z.filter(p => p.v);
  const pick = () => { let r = rnd() * set.reduce((n, t) => n + weight(t), 0); for (const t of set) if ((r -= weight(t)) <= 0) return t; return set[set.length - 1]; };
  for (const p of z) if (p.t && !set.includes(p.t)) delete p.t;
  if (V.length && set.length) {
    if (!one) { for (const p of V) p.t ||= pick(); }
    else { const has = z.filter(p => p.t); if (has.length) has.slice(1).forEach(p => delete p.t); else V[Math.floor(rnd() * V.length)].t = pick(); }
  }
  return joinTones(z);
}
// Поставить или снять тон у гласного рядом с курсором: у последнего, который начался до него. Возвращает [слово, место курсора]
function toneAt(word, caret, list, t) {
  const z = parseTones(word, list), n = parseTones(word.slice(0, caret), list).map(p => p.x).join('').length;
  const V = z.filter(p => p.v), p = V.filter(p => p.end - p.x.length < n).pop() || V[0];
  if (!p) return null;
  if (t) p.t = t; else delete p.t;
  const k = z.filter(q => q.end <= Math.max(n, p.end));
  return [joinTones(z), joinTones(k).length];
}

// Как тоны пишут в настоящих письменностях
const TONE_SIGNS = {
  thai: { l: '\u0e48', b: '\u0e48', q: '\u0e48', f: '\u0e49', F: '\u0e49', d: '\u0e49', h: '\u0e4a', x: '\u0e4a', R: '\u0e4a', r: '\u0e4b', L: '\u0e4b', v: '\u0e4b' },
  laoo: { l: '\u0ec8', b: '\u0ec8', q: '\u0ec8', f: '\u0ec9', F: '\u0ec9', d: '\u0ec9', h: '\u0eca', x: '\u0eca', R: '\u0eca', r: '\u0ecb', L: '\u0ecb', v: '\u0ecb' },
  nkoo: { h: '\u07eb', x: '\u07eb', l: '\u07ec', b: '\u07ec', r: '\u07ed', R: '\u07ed', L: '\u07ed', f: '\u07ee', F: '\u07ee', q: '\u07ee' },
  bopo: { R: 'ˊ', r: 'ˊ', L: 'ˊ', v: 'ˇ', l: 'ˇ', b: 'ˇ', f: 'ˋ', F: 'ˋ', q: 'ˋ' },
  'latn-vi': { l: '\u0300', b: '\u0300', q: '\u0300', h: '\u0301', x: '\u0301', R: '\u0301', v: '\u0309', d: '\u0309', r: '\u0303', L: '\u0303', f: '\u0323', F: '\u0323' }
};
const NUMS = [...'¹²³⁴⁵⁶⁷⁸⁹'], num9 = n => (n > 9 ? '¹' + ['⁰', ...NUMS][n - 10] : NUMS[n - 1]);
// Знаки тонов: mode – '' (как принято в этом письме), 'none' или 'num'. own – знаки, которые человек вписал сам
function toneSigns(sc, set, mode = '', own = {}) {
  const real = sc && TONE_SIGNS[sc.id], out = {};
  for (const t of TONES) {
    const n = set.indexOf(t.id);
    out[t.id] = own[t.id] ?? (mode === 'none' ? '' : mode === 'num' ? (n < 0 ? '' : num9(n + 1)) : real ? real[t.id] || '' : !sc || ['Latn', 'Cyrl', 'Grek'].includes(sc.code) ? t.mark : '');
  }
  return out;
}

if (typeof module !== 'undefined') module.exports = { TONES, TONE, sortTones, pitchOf, parseTones, joinTones, dropTones, hasTone, lacksTone, putMark, toneWord, toneAt, toneSigns };
