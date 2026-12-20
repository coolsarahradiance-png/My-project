// Предпросмотр интервала для кнопок самооценки.
import { review, newCard, finalGrade, RATINGS } from '../lib/srs.js';
import { fmtInterval } from '../lib/util.js';

export { RATINGS };

export function fmtIntervalCard(card, g, { hintCap, recognition } = {}) {
  const eff = finalGrade({ correct: g > 1, self: g, hint: hintCap, recognition });
  const now = Date.now();
  const next = review(card || newCard(), eff, { now, strength: recognition ? 0.5 : 1 });
  return fmtInterval(next.due - now);
}
