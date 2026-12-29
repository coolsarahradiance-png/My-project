import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../js/engine.js';

const read = f => JSON.parse(readFileSync(new URL(`../courses/${f}.json`, import.meta.url)));
const courses = read('index').map(read);

test('каждое задание решаемо, верный вариант ровно один', () => {
  for (const c of courses) for (let n = 0; n < 40; n++) {
    const stats = Object.fromEntries(E.allWords(c).map(w => [w.w, { box: 0, due: 0 }]));
    const steps = [...E.allLessons(c).flatMap(l => E.lessonSession(c, l.id)),
      ...c.units.flatMap(u => E.checkSession(c, u.id)), ...E.reviewSession(c, stats)];
    for (const s of steps) {
      if (s.type === 'pick' || s.type === 'gap') {
        assert.equal(s.options.filter(o => E.isRight(s, o)).length, 1, JSON.stringify(s));
        assert.ok(s.options.length >= 3, JSON.stringify(s));
      }
      if (s.type === 'type') assert.ok(E.isRight(s, s.answers[0]));
      if (s.type === 'build') {
        const left = s.tiles.map(E.norm);
        for (const t of E.tokens(E.norm(s.answers[0]))) {
          assert.ok(left.includes(t), JSON.stringify(s));
          left.splice(left.indexOf(t), 1);
        }
      }
    }
  }
});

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
