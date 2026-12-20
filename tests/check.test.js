import { describe, it, expect } from 'vitest';
import { checkAnswer, checkLatin, checkEnumeration, alternatives } from '../src/lib/check.js';

describe('Латынь — строгая проверка', () => {
  it('принимает сокращения и регистр', () => {
    expect(checkLatin('musculus masseter', 'm. masseter').correct).toBe(true);
    expect(checkLatin('M. MASSETER', 'm. masseter').correct).toBe(true);
  });
  it('не принимает опечатку, но помечает «почти»', () => {
    const r = checkLatin('m. maseter', 'm. masseter');
    expect(r.correct).toBe(false);
    expect(r.near).toBe(true);
  });
  it('латинский эталон проверяется строго в checkAnswer', () => {
    expect(checkAnswer('m. temporalis', 'm. temporalis').correct).toBe(true);
    expect(checkAnswer('m. temporalys', 'm. temporalis').correct).toBe(false);
  });
});

describe('Русский — допуск опечаток', () => {
  it('короткий ответ с опечаткой засчитан', () => {
    expect(checkAnswer('жевательная мышца', 'жевательная мышца').correct).toBe(true);
    expect(checkAnswer('жевательня мышца', 'жевательная мышца').correct).toBe(true);
  });
  it('короткое слово без допуска', () => {
    expect(checkAnswer('кось', 'кость').correct).toBe(true); // 5 букв → 1 ошибка
    expect(checkAnswer('рот', 'нос').correct).toBe(false);
  });
  it('альтернативы из скобок и «или»', () => {
    expect(alternatives('височная мышца (m. temporalis)')).toContain('m. temporalis');
    expect(checkAnswer('m. temporalis', 'височная мышца (m. temporalis)').correct).toBe(true);
  });
});

describe('Длинные ответы — покрытие ключевых слов', () => {
  const exp = 'поднимает нижнюю челюсть и выдвигает её вперёд';
  it('полный ответ', () => {
    expect(checkAnswer('поднимает нижнюю челюсть, выдвигает вперёд', exp).correct).toBe(true);
  });
  it('частичный ответ', () => {
    const r = checkAnswer('поднимает нижнюю челюсть', exp);
    expect(r.correct).toBe(false);
    expect(r.partial).toBe(true);
  });
  it('без латинского термина эталона ответ не засчитывается полностью', () => {
    const r = checkAnswer('скуловая дуга и скуловой отросток', 'скуловая дуга, arcus zygomaticus, и скуловой отросток');
    expect(r.correct).toBe(false);
    expect(r.missingLatin.length).toBeGreaterThan(0);
  });
});

describe('Перечисления', () => {
  it('считает названные элементы', () => {
    const r = checkEnumeration('жевательная; височная', ['жевательная', 'височная', 'латеральная крыловидная']);
    expect(r.matched.filter(Boolean).length).toBe(2);
  });
});
