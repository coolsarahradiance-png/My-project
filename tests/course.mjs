// Общая проверка курса; каждый курс в своём файле, чтобы node запускал их параллельно.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../js/engine.js';

export const testCourse = id => test(`${id}: каждое задание решаемо, верный вариант ровно один`, () => {
  const c = JSON.parse(readFileSync(new URL(`../courses/${id}.json`, import.meta.url)));
  for (let n = 0; n < 40; n++) {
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
