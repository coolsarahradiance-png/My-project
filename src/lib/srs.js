// Интервальное повторение: модель FSRS-4.5 (стабильность S, сложность D, извлекаемость R)
// + короткие шаги заучивания внутри дня + учёт типа упражнения и подсказок.
import { DAY, clamp, endOfDay } from './util.js';

const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5;
const FACTOR = 19 / 81;
export const TARGET_RETENTION = 0.9;
export const MAX_INTERVAL_DAYS = 120; // даже освоенный материал проверяется не реже раза в ~4 месяца
export const MASTERED_S = 21; // стабильность (дней), начиная с которой факт считается освоенным
const MIN = 60000;
const LEARN_STEPS = [1 * MIN, 10 * MIN];
const RELEARN_STEPS = [5 * MIN];

export const RATINGS = [
  { v: 1, label: 'Не вспомнил', key: '1' },
  { v: 2, label: 'С трудом', key: '2' },
  { v: 3, label: 'Неуверенно', key: '3' },
  { v: 4, label: 'Легко', key: '4' },
];

export function newCard() {
  return { state: 'new', s: 0, d: 0, due: 0, last: 0, reps: 0, lapses: 0, step: 0, streak: 0, hist: [] };
}

export function retrievability(card, now = Date.now()) {
  if (!card || card.state === 'new' || !card.s) return 0;
  const t = Math.max(0, (now - card.last) / DAY);
  return Math.pow(1 + (FACTOR * t) / card.s, DECAY);
}

function d0(g) {
  return clamp(W[4] - (g - 3) * W[5], 1, 10);
}

function nextD(d, g) {
  const dn = d - W[6] * (g - 3);
  return clamp(W[7] * d0(4) + (1 - W[7]) * dn, 1, 10);
}

function sSuccess(d, s, r, g) {
  const hard = g === 2 ? W[15] : 1;
  const easy = g === 4 ? W[16] : 1;
  return s * (Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy + 1);
}

function sFail(d, s, r) {
  return Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
}

export function intervalDays(s) {
  const ivl = (s / FACTOR) * (Math.pow(TARGET_RETENTION, 1 / DECAY) - 1);
  return clamp(Math.round(ivl), 1, MAX_INTERVAL_DAYS);
}

/**
 * Применяет ответ к карточке факта.
 * @param card     текущее состояние
 * @param g        итоговая оценка 1..4 (Не вспомнил … Легко)
 * @param opts.strength  вес упражнения (узнавание < воспроизведение), 0.3..1.2
 * @param opts.now
 * @returns новая карточка (исходная не мутируется)
 */
export function review(card, g, { strength = 1, now = Date.now(), ex = '' } = {}) {
  const c = { ...(card || newCard()), hist: [...((card && card.hist) || [])] };
  const elapsedDays = c.last ? (now - c.last) / DAY : 0;
  const r = retrievability(c, now);
  const prevS = c.s;

  if (c.state === 'new') {
    c.s = W[g - 1] * (g === 1 ? 1 : Math.max(0.5, strength));
    c.d = d0(g);
  } else if (elapsedDays >= 0.5 || c.state === 'review') {
    c.d = nextD(c.d, g);
    if (g === 1) c.s = sFail(c.d, c.s, r);
    else {
      const sNew = sSuccess(c.d, c.s, r, g);
      c.s = sNew > c.s ? c.s + (sNew - c.s) * strength : sNew;
    }
  } else {
    // Повтор внутри того же дня (этап заучивания): сложность корректируется, стабильность — мягко.
    c.d = nextD(c.d, g);
    if (g === 1) c.s = Math.min(c.s, W[0]);
    else if (g >= 3) c.s = Math.max(c.s, Math.min(c.s * 1.15, W[2]));
  }
  c.s = Math.max(0.1, c.s);

  if (g === 1) c.streak = 0;
  else c.streak = (c.streak || 0) + 1;

  // Расписание
  if (c.state === 'new' || c.state === 'learning' || c.state === 'relearning') {
    const steps = c.state === 'relearning' ? RELEARN_STEPS : LEARN_STEPS;
    if (c.state === 'new') { c.state = 'learning'; c.step = 0; }
    if (g === 1) {
      c.step = 0;
      c.due = now + steps[0];
    } else if (g === 2) {
      c.due = now + Math.max(steps[c.step] || steps[0], 6 * MIN);
    } else if (g === 3) {
      c.step++;
      if (c.step >= steps.length) graduate(c, now);
      else c.due = now + steps[c.step];
    } else {
      graduate(c, now);
    }
  } else {
    if (g === 1) {
      c.lapses++;
      c.state = 'relearning';
      c.step = 0;
      c.due = now + RELEARN_STEPS[0];
    } else {
      c.due = now + fuzz(intervalDays(c.s)) * DAY;
    }
  }
  c.reps++;
  c.last = now;
  c.hist.push({ t: now, g, ex, r: Math.round(r * 100) / 100, e: Math.round(elapsedDays * 10) / 10, s0: Math.round(prevS * 10) / 10 });
  if (c.hist.length > 40) c.hist = c.hist.slice(-40);
  return c;
}

function graduate(c, now) {
  c.state = 'review';
  c.step = 0;
  c.due = now + fuzz(intervalDays(c.s)) * DAY;
}

function fuzz(days) {
  if (days < 3) return days;
  const f = 1 + (Math.random() * 0.1 - 0.05);
  return Math.max(1, Math.round(days * f));
}

// Стадия освоения факта.
export function stage(card) {
  if (!card || card.state === 'new') return 'new';
  if (card.state === 'learning' || card.state === 'relearning') return 'learning';
  if (card.s >= MASTERED_S && card.reps >= 3) return 'mastered';
  return 'consolidating';
}

export const STAGE_LABEL = {
  new: 'Новый',
  learning: 'Заучивание',
  consolidating: 'Закрепление',
  mastered: 'Освоено',
};

// «К повторению сегодня»: срок наступает до конца текущего дня
// (шаги заучивания в минутах тоже попадают сюда — их можно повторить чуть раньше).
export function isDue(card, now = Date.now()) {
  return !!card && card.state !== 'new' && card.due <= endOfDay(now);
}

// «Слабое место»: забывался недавно, высокая сложность или последние ответы неуверенные.
export function isWeak(card) {
  if (!card || card.state === 'new') return false;
  const last = card.hist.slice(-4);
  const recentFail = last.some((h) => h.g === 1);
  const unsure = last.length && last.slice(-2).every((h) => h.g <= 2);
  return recentFail || unsure || card.d >= 7.5 || (card.lapses >= 2 && card.s < MASTERED_S);
}

// Насколько «освоен» факт, 0..1 — для индикаторов.
export function masteryScore(card, now = Date.now()) {
  if (!card || card.state === 'new') return 0;
  const sPart = Math.min(1, Math.log(1 + card.s) / Math.log(1 + MASTERED_S * 2));
  return Math.round(Math.min(1, sPart * (0.5 + 0.5 * retrievability(card, now))) * 100) / 100;
}

// Итоговая оценка из самооценки и фактической правильности.
// Неполный ответ засчитывается как «С трудом» (не как забытый факт).
export function finalGrade({ correct, partial, self, hint, recognition }) {
  if (!correct && !partial) return 1;
  let g = self || 3;
  if (partial || hint) g = Math.min(g, 2);
  if (recognition) g = Math.min(g, 3);
  return g;
}
