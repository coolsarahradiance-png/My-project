import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';

test('проверка ответа прощает регистр, пунктуацию и ё, но не буквы', () => {
  const s = { type: 'type', answers: ['Saluton, amiko!'] };
  assert.ok(E.isRight(s, ' saluton  AMIKO'));
  assert.ok(!E.isRight(s, 'saluton amika'));
  assert.equal(E.norm('Он даёт'), E.norm('он дает'));
  assert.notEqual(E.norm('θafa'), E.norm('ðafa'));
});

test('особые буквы собираются сами, вместе с диакритикой', () => {
  const c = { units: [{ id: 'u', lessons: [{ id: 'l', words: [{ w: 'θaŋ\u030aʃi', t: 'x' }] }] }] };
  assert.deepEqual(new Set(E.specialKeys(c)), new Set(['θ', 'ŋ\u030a', 'ʃ']));
});

test('серия дней', () => {
  const t = new Date(2026, 2, 1);
  assert.equal(E.streak({}, t), 0);
  assert.equal(E.streak({ '2026-02-28': 10, '2026-02-27': 5 }, t), 2);
  assert.equal(E.streak({ '2026-03-01': 10, '2026-02-28': 10, '2026-02-26': 5 }, t), 2);
});

test('слово крепнет только когда пришёл срок', () => {
  const a = E.updateWord(undefined, true, 0);
  assert.equal(a.box, 1);
  assert.equal(E.updateWord(a, true, 1000), a);
  assert.equal(E.updateWord(a, true, a.due).box, 2);
  assert.equal(E.updateWord(a, false, 1000).box, 0);
});

test('слияние устройств не теряет пройденное, а сброс побеждает', () => {
  const a = { updated: 1, days: { d: 10 }, courses: { x: { done: { l1: 1 }, words: {} } } };
  const b = { updated: 2, days: { d: 5 }, courses: { x: { done: { l2: 1 }, words: {} } } };
  const m = E.mergeState(a, b);
  assert.deepEqual(m.courses.x.done, { l1: 1, l2: 1 });
  assert.equal(m.days.d, 10);
  assert.deepEqual(E.mergeState(a, { updated: 0, resetAt: 5, days: {}, courses: {} }).courses, {});
});
