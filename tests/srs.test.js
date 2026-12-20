import { describe, it, expect } from 'vitest';
import { review, newCard, stage, isDue, finalGrade, retrievability, MAX_INTERVAL_DAYS } from '../src/lib/srs.js';
import { DAY } from '../src/lib/util.js';

const T0 = new Date('2026-03-01T10:00:00').getTime();

describe('FSRS-планировщик', () => {
  it('забытый факт возвращается через минуту', () => {
    const c = review(newCard(), 1, { now: T0 });
    expect(c.state).toBe('learning');
    expect(c.due - T0).toBe(60000);
  });
  it('одного верного ответа недостаточно для «освоено»', () => {
    const c = review(newCard(), 4, { now: T0 });
    expect(stage(c)).not.toBe('mastered');
  });
  it('серия успешных повторений растит интервал, но не выше максимума', () => {
    let c = review(newCard(), 4, { now: T0 });
    let t = T0;
    const intervals = [];
    for (let i = 0; i < 10; i++) {
      t = c.due;
      const before = t;
      c = review(c, 3, { now: t });
      intervals.push((c.due - before) / DAY);
    }
    for (let i = 1; i < intervals.length; i++) expect(intervals[i]).toBeGreaterThanOrEqual(intervals[i - 1] * 0.9);
    expect(Math.max(...intervals)).toBeLessThanOrEqual(MAX_INTERVAL_DAYS * 1.06);
    expect(stage(c)).toBe('mastered');
  });
  it('провал освоенного факта отправляет на переучивание', () => {
    let c = review(newCard(), 4, { now: T0 });
    for (let i = 0; i < 6; i++) c = review(c, 4, { now: c.due });
    const t = c.due;
    const f = review(c, 1, { now: t });
    expect(f.state).toBe('relearning');
    expect(f.lapses).toBe(1);
    expect(f.s).toBeLessThan(c.s);
    expect(f.due - t).toBe(5 * 60000);
  });
  it('узнавание (MCQ) даёт меньший прирост, чем воспроизведение', () => {
    let a = review(newCard(), 4, { now: T0 });
    let b = { ...a, hist: [...a.hist] };
    const t = a.due;
    a = review(a, 3, { now: t, strength: 1 });
    b = review(b, 3, { now: t, strength: 0.4 });
    expect(a.s).toBeGreaterThan(b.s);
  });
  it('итоговая оценка: ошибка = 1 независимо от самооценки; подсказка ограничивает', () => {
    expect(finalGrade({ correct: false, self: 4 })).toBe(1);
    expect(finalGrade({ correct: true, self: 4, hint: true })).toBe(2);
    expect(finalGrade({ correct: true, self: 4, recognition: true })).toBe(3);
    expect(finalGrade({ correct: true, self: 4 })).toBe(4);
  });
  it('isDue и извлекаемость', () => {
    const c = review(newCard(), 4, { now: T0 });
    expect(isDue(c, c.due + 1)).toBe(true);
    expect(retrievability(c, c.last + c.s * DAY)).toBeCloseTo(0.9, 2);
  });
});
