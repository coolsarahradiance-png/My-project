// Проверка ответов пользователя.
// Латынь — строго (допускаются только регистр, пунктуация и стандартные сокращения m./n./a./v./lig. …).
// Русский — с допуском на опечатки. Длинные ответы — по покрытию ключевых слов.
import { norm, levenshtein, words } from './util.js';
import { expandLatin, findLatin, isLatin } from './extract/latin.js';

const STOP = new Set('и в во на по к ко с со от до из у о об при для за под над между через а но или же ли не ни то это как что его ее их её она они он оно все всё так также только более менее его—'.split(/\s+/));

const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };

// Нормализация для сравнения: римские цифры → арабские («I дуга» = «1 дуга»),
// порядковые окончания («1-я» = «1»), регистр, ё, пунктуация.
export function canon(s) {
  return norm(
    String(s ?? '')
      .replace(/(^|[\s(])(XII|XI|IX|X|VIII|VII|VI|IV|V|III|II|I)(?=$|[\s).,;:\-])/g, (m, pre, r) => pre + ROMAN[r])
      .replace(/(\d+)\s*-?\s*(?:ая|ой|ый|ий|ая|го|му|я|й|е)(?=$|[\s.,;:)])/g, '$1'),
  );
}

export function alternatives(answer) {
  const a = String(answer).trim();
  const alts = new Set([a]);
  // Уточнение в скобках внутри ответа необязательно: «I висцеральная (челюстная) дуга» → «I висцеральная дуга»
  const noParen = a.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  if (noParen && noParen !== a) alts.add(noParen);
  // «X (Y)» → X, Y ; «X или Y» → X, Y ; «X, m. lat» → X, m. lat
  const paren = a.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (paren) { alts.add(paren[1]); alts.add(paren[2]); }
  if (/\sили\s/.test(a) && a.split(/\s+/).length <= 8) a.split(/\sили\s/).forEach((x) => alts.add(x));
  const comma = a.match(/^([^,]+),\s*([a-z].+)$/);
  if (comma && isLatin(comma[2])) { alts.add(comma[1]); }
  return [...alts].map((x) => x.trim()).filter(Boolean);
}

export function stem(w) {
  if (/^[a-z]+$/.test(w)) return w; // латынь не стеммим
  if (w.length <= 4) return w;
  return w.slice(0, Math.max(4, Math.min(w.length - 2, 6)));
}

export function keywords(text) {
  return [...new Set(words(canon(text)).filter((w) => (w.length >= 3 || /\d/.test(w)) && !STOP.has(w)).map(stem))];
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
  const a = canon(input);
  if (!a) return { correct: false, score: 0 };
  let best = { correct: false, score: 0 };
  for (const alt of alternatives(expected)) {
    if (isLatin(alt) && isLatin(input)) {
      const r = checkLatin(input, alt);
      if (r.correct) return r;
      if (r.score > best.score) best = r;
      continue;
    }
    const b = canon(alt);
    if (a === b) return { correct: true, score: 1 };
    const d = levenshtein(a, b);
    if (d <= tolerance(b.length) && sameNumbers(a, b)) return { correct: true, score: 1, note: d ? 'Засчитано с небольшой опечаткой.' : '' };
    // Порядок слов не важен для перечисления из 2–3 слов
    const sa = a.split(' ').sort().join(' '), sb = b.split(' ').sort().join(' ');
    if (sa === sb) return { correct: true, score: 1 };
    const sc = 1 - d / Math.max(a.length, b.length);
    if (sc > best.score) best = { correct: false, score: Math.max(0, sc) };
  }
  // Неполный ответ («челюсть» вместо «нижняя челюсть»): названа часть ключевых слов и нет лишнего.
  if (!best.correct) {
    for (const alt of alternatives(expected)) {
      if (isLatin(alt) && !/[А-Яа-яЁё]/.test(alt)) continue;
      const cov = coverage(input, alt);
      if (!sameNumbers(canon(input), canon(alt)) && /\d/.test(canon(input))) continue;
      if (cov.total >= 2 && cov.hit.length >= cov.total / 2 && cov.extra <= 1 && cov.hit.length > cov.extra) {
        const sc = cov.hit.length / cov.total;
        if (!best.partial || sc > best.score) {
          best = { correct: false, partial: true, score: sc, hit: cov.hit, note: `Неполный ответ: названо ${cov.hit.length} из ${cov.total} ключевых слов — засчитано частично.` };
        }
      }
    }
  }
  return best;
}

// Номера (дуг, пар нервов, позвонков) опечаткой не считаются — должны совпадать точно.
function sameNumbers(a, b) {
  return (a.match(/\d+/g) || []).join(',') === (b.match(/\d+/g) || []).join(',');
}

function stemMatch(g, k) {
  return g === k || (g.length >= 4 && (g.startsWith(k) || k.startsWith(g))) || (g.length >= 5 && levenshtein(g, k) <= 1);
}

// Покрытие ключевых слов эталона словами ответа + число лишних слов.
function coverage(input, expected) {
  const exp = keywords(expected);
  const got = keywords(input);
  const hit = exp.filter((k) => got.some((g) => stemMatch(g, k)));
  const extra = got.filter((g) => !exp.some((k) => stemMatch(g, k))).length;
  return { hit, total: exp.length, extra };
}

// Покрытие ключевых слов эталона ответом пользователя.
export function checkLong(input, expected) {
  const exp = keywords(expected);
  const got = keywords(input);
  if (!exp.length) return checkShort(input, expected);
  const gotSet = new Set(got);
  const hit = exp.filter((k) => gotSet.has(k) || got.some((g) => stemMatch(g, k)));
  let score = hit.length / exp.length;
  // Латинские термины эталона должны быть написаны точно.
  const latins = findLatin(expected).filter((l) => l.hasAbbr || l.words >= 2);
  const missingLatin = latins.filter((l) => !expandLatin(input).includes(expandLatin(l.text)));
  if (latins.length && missingLatin.length) score = Math.min(score, 0.79);
  const partial = score >= 0.5 && score < 0.8;
  return {
    correct: score >= 0.8,
    partial,
    note: partial ? `Неполный ответ: совпало ${Math.round(score * 100)}% ключевых слов — засчитано частично.` : '',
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
    const w = canon(tok);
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

// ---------- Сборка ответа из «кирпичиков» ----------

// Слова ответа: пунктуация по краям не считается частью кирпичика.
export function answerTokens(answer) {
  return String(answer)
    .split(/\s+/)
    // латинские сокращения (m. n. a. v. lig. …) сохраняют точку
    .map((w) => (/^[a-z]{1,4}\.$/.test(w) ? w : w.replace(/^[,.;:!?«»"]+|[,.;:!?«»"]+$/g, '')))
    .filter((w) => w && /[\p{L}\p{N}]/u.test(w));
}

function lcs(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  // восстановление: какие позиции ответа совпали
  const used = new Set();
  for (let i = a.length, j = b.length; i > 0 && j > 0; ) {
    if (a[i - 1] === b[j - 1]) { used.add(i - 1); i--; j--; }
    else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
    else j--;
  }
  return { n: dp[a.length][b.length], used };
}

// Части ответа, разделённые запятой/точкой с запятой, можно собирать в любом порядке.
function clauses(answer) {
  return String(answer).split(/[,;]/).map((c) => answerTokens(c).map(canon)).filter((c) => c.length);
}

function matchesClausesAnyOrder(chosen, parts) {
  if (parts.length < 2) return false;
  const go = (pos, left) => {
    if (pos === chosen.length) return left.length === 0;
    for (let k = 0; k < left.length; k++) {
      const c = left[k];
      if (c.every((w, i) => chosen[pos + i] === w) && go(pos + c.length, left.filter((_, i) => i !== k))) return true;
    }
    return false;
  };
  return go(0, parts);
}

/**
 * @param chosen  слова, выбранные пользователем (в порядке выбора)
 * @param answer  эталон (строка из материала)
 * @returns { correct, partial, score, status[] — для каждого выбранного слова: 'ok' | 'order' | 'extra', missing[] }
 */
export function checkBricks(chosen, answer) {
  const want = answerTokens(answer).map(canon);
  const got = chosen.map(canon);
  const n = want.length || 1;
  const exact = got.length === want.length && got.every((w, i) => w === want[i]);
  const anyOrder = !exact && matchesClausesAnyOrder(got, clauses(answer));
  // мультимножество: какие выбранные слова вообще есть в ответе
  const pool = new Map();
  want.forEach((w) => pool.set(w, (pool.get(w) || 0) + 1));
  const inAnswer = got.map((w) => { const c = pool.get(w) || 0; if (c > 0) { pool.set(w, c - 1); return true; } return false; });
  const missing = [];
  pool.forEach((c, w) => { for (let i = 0; i < c; i++) missing.push(w); });
  const extra = inAnswer.filter((x) => !x).length;
  const { n: common, used } = lcs(got, want);
  const status = got.map((w, i) => (exact || anyOrder ? 'ok' : !inAnswer[i] ? 'extra' : used.has(i) ? 'ok' : 'order'));
  const hit = got.filter((_, i) => inAnswer[i]).map(stem);
  if (exact || anyOrder) return { correct: true, score: 1, status, missing: [], hit };
  const sameWords = extra === 0 && missing.length === 0;
  const score = Math.max(0, sameWords ? Math.max(common / n, 0.75) : (common - extra) / n);
  const partial = score >= 0.5;
  let note = '';
  if (sameWords) note = 'Все слова верны, но порядок отличается от материала — засчитано частично.';
  else if (partial) note = `Неполный ответ${missing.length ? `: не хватает слов — ${missing.length}` : ''}${extra ? `, лишних — ${extra}` : ''}. Засчитано частично.`;
  return { correct: false, partial, score, status, missing, hit, note };
}
