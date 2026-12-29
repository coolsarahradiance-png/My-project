// Сколько примерно часов нужно, чтобы выучить язык. Зависит от родного языка: считается только то, чего в нём нет.
// Веса подобраны вручную и сверены со сроками FSI для англоговорящих (scripts/test_learn.js).
'use strict';

const HOURS = { base: 540, words: 420, load: 450, dist: 180, sounds: 100, tone: 90, script: 250, signs: 1000 };
const cell = (id, i) => { const c = window.COLS[id][i]; return c && c !== '.' ? parseInt(c, 36) : null; };
const codeOf = i => (window.SCR[i] === '.' ? null : window.SCODES[window.SCR.codePointAt(i) - 256]);
const LEARN_F = window.FEATURES.filter(f => !['fonet', 'fonol', 'pismo'].includes(f.sec)), LEARN_H = LEARN_F.filter(f => window.HARD[f.id]);
const isLatn = c => c === 'Latn';
// Язык из базы в том же виде, что и язык пользователя
const realLang = i => ({ get: id => cell(id, i), ph: window.INV[i] ? [...window.INV[i]].map(c => PH_LIST[c.codePointAt(0) - 256].s) : [], code: codeOf(i) });
// Самые близкие по словарю группы: их слова для англоговорящих во многом знакомы
const NEAR_EN = ['Немецкий', 'Французский', 'Испанский', 'Итальянский', 'Португальский', 'Румынский', 'Каталанский', 'Голландский', 'Шведский', 'Датский', 'Норвежский', 'Исландский'];
// Внутри этих групп слова похожи сильнее, чем просто в одной семье
const NEAR = ['Русский Украинский Белорусский Польский Чешский Словацкий Словенский Болгарский Сербохорватский Македонский', 'Французский Испанский Итальянский Португальский Румынский Каталанский', 'Немецкий Голландский Шведский Датский Норвежский Исландский'].map(s => s.split(' '));
function newWordsShare(a, b) {
  const [x, y] = [window.LANGS[a], window.LANGS[b]];
  if (a === b || (x === 'Английский' && NEAR_EN.includes(y)) || (y === 'Английский' && NEAR_EN.includes(x))) return 0;
  if (NEAR.some(g => g.includes(x) && g.includes(y))) return 0.2;
  return window.FAMILIES[a] === window.FAMILIES[b] ? 0.7 : 1;
}
// Близкие варианты одного звука: e и ɛ, o и ɔ, a и ɑ, придыхание, долгота, уточняющие значки
const NEAR_SOUND = { ɛ: 'e', ɔ: 'o', ɑ: 'a' }, plainSound = s => s.normalize('NFD').replace(/[\u031d-\u0320\u032a\u033a\u033bʰː]/g, '').replace(/[ɛɔɑ]/g, c => NEAR_SOUND[c]);
// Насколько звук далёк от ближайшего звука родного языка: 0 – такой же, 1 – совсем чужой.
// Близкий вариант знаком, если сам изучаемый язык (all) эти варианты не различает
function farSound(s, own, all) {
  const me = plainSound(s), p = PH_LIST[PH_NUM[s]], alone = all.every(x => x === s || plainSound(x) !== me); let d = 3;
  for (const o of own) { if (o === s || (alone && plainSound(o) === me)) return 0; if (PH_LIST[PH_NUM[o]].k === p.k) d = Math.min(d, Math.max(0.5, soundDist(s, o))); }
  return d / 3;
}
// lang: { get(id), ph, code, skip(id) }, nat – номер родного языка, words – доля незнакомых слов
function learnCost(lang, nat, words) {
  const own = realLang(nat), hard = [], skip = lang.skip || (() => false);
  let w = 0, load = 0, dw = 0, diff = 0;
  for (const { id } of LEARN_H) {
    const a = lang.get(id), b = own.get(id); if (a == null || b == null) continue;
    const [k, v] = window.HARD[id], d = k * (v[a] - v[b]); w += k; load += Math.max(0, d); hard.push({ id, d, was: b });
  }
  for (const f of LEARN_F) { if (skip(f.id)) continue; const a = lang.get(f.id), b = own.get(f.id); if (a == null || b == null) continue; const k = f.imp ? 2 : 1; dw += k; if (a !== b) diff += k; }
  const sounds = lang.ph.map(s => ({ s, d: farSound(s, own.ph, lang.ph) })).filter(x => x.d > 0).sort((a, b) => b.d - a.d);
  const step = (id, t) => Math.max(0, t[(lang.get(id) || 1) - 1] - t[(own.get(id) || 1) - 1]);
  const kind = lang.get('S1'), known = kind == null || (lang.code && (lang.code === own.code || isLatn(lang.code)));
  const h = {
    words: HOURS.words * words, gram: (w ? HOURS.load * load / w : 0) + (dw ? HOURS.dist * Math.max(0, diff / dw - 0.2) : 0),
    sounds: HOURS.sounds * Math.min(1, sounds.reduce((s, x) => s + x.d, 0) / 20) + HOURS.tone * (step('13A', [0, 0.6, 1]) + step('12A', [0, 0.2, 0.6])),
    script: known ? 0 : kind >= 5 ? HOURS.signs : HOURS.script * [0.25, 0.6, 0.5, 0.6][kind - 1],
  };
  const hours = HOURS.base + h.words + h.gram + h.sounds + h.script;
  // 0 – около 500 часов, 10 – около 2200, как китайский для англоговорящих
  return { hours, h, n: dw, w, hard: hard.sort((a, b) => b.d - a.d), sounds, tone: step('13A', [0, 0.6, 1]) > 0, score: Math.min(10, Math.max(0, 10 * Math.log(hours / 500) / Math.log(4.4))) };
}
// Родным можно выбрать известный язык, у которого описаны и звуки, и грамматика
const nativeList = () => window.KNOWN.filter(i => window.INV[i] && codeOf(i) && LEARN_H.filter(f => cell(f.id, i) != null).length >= LEARN_H.length * 0.45);

if (typeof module !== 'undefined') module.exports = { learnCost, realLang, newWordsShare, nativeList };
