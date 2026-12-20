// Проверка ответов пользователя.
// Латынь — строго (допускаются только регистр, пунктуация и стандартные сокращения m./n./a./v./lig. …).
// Русский — с допуском на опечатки. Длинные ответы — по покрытию ключевых слов.
import { norm, levenshtein, words } from './util.js';
import { expandLatin, findLatin, isLatin } from './extract/latin.js';

const STOP = new Set('и в во на по к ко с со от до из у о об при для за под над между через а но или же ли не ни то это как что его ее их её она они он оно все всё так также только более менее его—'.split(/\s+/));

export function alternatives(answer) {
  const a = String(answer).trim();
  const alts = new Set([a]);
  // «X (Y)» → X, Y ; «X или Y» → X, Y ; «X, m. lat» → X, m. lat
  const paren = a.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (paren) { alts.add(paren[1]); alts.add(paren[2]); }
  if (/\sили\s/.test(a) && a.split(/\s+/).length <= 8) a.split(/\sили\s/).forEach((x) => alts.add(x));
  const comma = a.match(/^([^,]+),\s*([a-z].+)$/);
  if (comma && isLatin(comma[2])) { alts.add(comma[1]); }
  return [...alts].map((x) => x.trim()).filter(Boolean);
}

function stem(w) {
  if (/^[a-z]+$/.test(w)) return w; // латынь не стеммим
  if (w.length <= 4) return w;
  return w.slice(0, Math.max(4, Math.min(w.length - 2, 6)));
}

export function keywords(text) {
  return [...new Set(words(text).filter((w) => (w.length >= 3 || /\d/.test(w)) && !STOP.has(w)).map(stem))];
}

function tolerance(len) {
  if (len <= 4) return 0;
  if (len <= 8) return 1;
  return Math.floor(len * 0.13);
}

export function checkLatin(input, expected) {
  const a = expandLatin(input);
  const b = expandLatin(expected);
  if (!a) return { correct: false, score: 0, note: '' };
  if (a === b) return { correct: true, score: 1 };
  const d = levenshtein(a, b);
  if (d <= 2) return { correct: false, score: 0.5, near: true, note: 'Почти: проверьте написание латинского термина — в номенклатуре важна каждая буква.' };
  return { correct: false, score: 0 };
}

export function checkShort(input, expected) {
  const a = norm(input);
  if (!a) return { correct: false, score: 0 };
  let best = { correct: false, score: 0 };
  for (const alt of alternatives(expected)) {
    if (isLatin(alt) && isLatin(input)) {
      const r = checkLatin(input, alt);
      if (r.correct) return r;
      if (r.score > best.score) best = r;
      continue;
    }
    const b = norm(alt);
    if (a === b) return { correct: true, score: 1 };
    const d = levenshtein(a, b);
    if (d <= tolerance(b.length)) return { correct: true, score: 1, note: d ? 'Засчитано с небольшой опечаткой.' : '' };
    // Порядок слов не важен для перечисления из 2–3 слов
    const sa = a.split(' ').sort().join(' '), sb = b.split(' ').sort().join(' ');
    if (sa === sb) return { correct: true, score: 1 };
    const sc = 1 - d / Math.max(a.length, b.length);
    if (sc > best.score) best = { correct: false, score: Math.max(0, sc) };
  }
  return best;
}

// Покрытие ключевых слов эталона ответом пользователя.
export function checkLong(input, expected) {
  const exp = keywords(expected);
  const got = keywords(input);
  if (!exp.length) return checkShort(input, expected);
  const gotSet = new Set(got);
  const hit = exp.filter((k) => gotSet.has(k) || got.some((g) => g.length >= 4 && (g.startsWith(k) || k.startsWith(g)) || (g.length >= 5 && levenshtein(g, k) <= 1)));
  let score = hit.length / exp.length;
  // Латинские термины эталона должны быть написаны точно.
  const latins = findLatin(expected).filter((l) => l.hasAbbr || l.words >= 2);
  const missingLatin = latins.filter((l) => !expandLatin(input).includes(expandLatin(l.text)));
  if (latins.length && missingLatin.length) score = Math.min(score, 0.79);
  return {
    correct: score >= 0.8,
    partial: score >= 0.5 && score < 0.8,
    score,
    hit,
    keywords: exp,
    missingLatin: missingLatin.map((l) => l.text),
  };
}

export function isLongAnswer(expected) {
  return words(expected).length > 5;
}

export function checkAnswer(input, expected, { strictLatin = false } = {}) {
  if (strictLatin || (isLatin(expected) && !/[А-Яа-яЁё]/.test(expected))) {
    let best = { correct: false, score: 0 };
    for (const alt of alternatives(expected).filter(isLatin)) {
      const r = checkLatin(input, alt);
      if (r.correct) return { ...r, latin: true };
      if (r.score > best.score) best = r;
    }
    return { ...best, latin: true };
  }
  if (isLongAnswer(expected)) return checkLong(input, expected);
  return checkShort(input, expected);
}

// Выделение совпавших ключевых слов в эталоне (для обратной связи).
export function highlightExpected(expected, hitStems = []) {
  const set = new Set(hitStems);
  return expected.split(/(\s+)/).map((tok) => {
    const w = norm(tok);
    const k = stem(w);
    return { t: tok, hit: !!w && set.has(k) };
  });
}

// Перечисления: сколько элементов списка названо.
export function checkEnumeration(input, items) {
  const lines = String(input).split(/[\n;,]+/).map((x) => x.trim()).filter(Boolean);
  const matched = items.map((it) => {
    const exp = it;
    return lines.some((l) => {
      const r = isLongAnswer(exp) ? checkLong(l, exp) : checkShort(l, exp);
      return r.correct || (r.score >= 0.6 && isLongAnswer(exp));
    });
  });
  const n = matched.filter(Boolean).length;
  const score = items.length ? n / items.length : 0;
  return { correct: score === 1, partial: score >= 0.5 && score < 1, score, matched };
}
