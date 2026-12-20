import { describe, it, expect } from 'vitest';
import { checkAnswer, checkBricks, answerTokens, canon } from '../src/lib/check.js';
import { finalGrade } from '../src/lib/srs.js';

describe('Неполные ответы засчитываются частично', () => {
  it('«Челюсть» вместо «Нижняя челюсть» — частично', () => {
    const r = checkAnswer('Челюсть', 'Нижняя челюсть');
    expect(r.correct).toBe(false);
    expect(r.partial).toBe(true);
  });
  it('неверное слово частичным не считается', () => {
    expect(checkAnswer('Лопатка', 'Нижняя челюсть').partial).toBeFalsy();
    expect(checkAnswer('верхняя кость', 'Нижняя челюсть').partial).toBeFalsy();
  });
  it('частичный ответ в повторении = «С трудом», а не «Не вспомнил»', () => {
    expect(finalGrade({ correct: false, partial: true, self: 4 })).toBe(2);
    expect(finalGrade({ correct: false, partial: false, self: 4 })).toBe(1);
  });
});

describe('Римские цифры и уточнения в скобках', () => {
  it('«1 висцеральная дуга» = «I висцеральная (челюстная) дуга»', () => {
    expect(checkAnswer('1 висцеральная дуга', 'I висцеральная (челюстная) дуга').correct).toBe(true);
    expect(checkAnswer('I висцеральная челюстная дуга', 'I висцеральная (челюстная) дуга').correct).toBe(true);
    expect(checkAnswer('1-я висцеральная дуга', 'I висцеральная (челюстная) дуга').correct).toBe(true);
  });
  it('другой номер дуги — неверно', () => {
    expect(checkAnswer('2 висцеральная дуга', 'I висцеральная (челюстная) дуга').correct).toBe(false);
  });
  it('canon не трогает обычные слова и строчную латынь', () => {
    expect(canon('Иннервация: n. trigeminus (V пара)')).toBe('иннервация n trigeminus 5 пара');
  });
});

describe('Кирпичики', () => {
  const ans = 'поднимает нижнюю челюсть, выдвигает её вперёд';
  const t = answerTokens(ans);
  it('разбиение без пунктуации', () => {
    expect(t).toEqual(['поднимает', 'нижнюю', 'челюсть', 'выдвигает', 'её', 'вперёд']);
  });
  it('точная сборка — верно', () => {
    expect(checkBricks(t, ans).correct).toBe(true);
  });
  it('части через запятую в другом порядке — верно', () => {
    expect(checkBricks(['выдвигает', 'её', 'вперёд', 'поднимает', 'нижнюю', 'челюсть'], ans).correct).toBe(true);
  });
  it('неполная сборка — частично, с пропущенными словами', () => {
    const r = checkBricks(['поднимает', 'нижнюю', 'челюсть', 'выдвигает'], ans);
    expect(r.correct).toBe(false);
    expect(r.partial).toBe(true);
    expect(r.missing.length).toBe(2);
  });
  it('лишние слова отмечаются и снижают оценку', () => {
    const r = checkBricks(['опускает', 'нижнюю', 'челюсть'], ans);
    expect(r.status[0]).toBe('extra');
    expect(r.partial).toBe(false);
  });
  it('все слова, но перемешаны внутри части — частично', () => {
    const r = checkBricks(['нижнюю', 'поднимает', 'челюсть', 'выдвигает', 'её', 'вперёд'], ans);
    expect(r.correct).toBe(false);
    expect(r.partial).toBe(true);
    expect(r.status).toContain('order');
  });
});
