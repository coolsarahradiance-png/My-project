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

test('подсказка находит корни, а ответ с ней слово не укрепляет', () => {
  const w = (w, t, root) => ({ w, t, root });
  const c = { units: [{ id: 'u', lessons: [{ id: 'l', words: [w('sawala', 'вода', 's-w-l'), w('suwulu', 'пить, течь', 's-w-l'), w('fuwusu', 'давать', 'f-w-s'), w('fuzuʒu', 'брать', 'f-z-ʒ'), w('sa', 'я')] }] }] };
  const roots = (text, dir) => E.rootHint(c, { type: 'build', dir, text }).map(r => `${r.of} ${r.root}`);
  assert.deepEqual(roots('sawala ɭ˔ufuzuʒu sa', 'r'), ['брать f-z-ʒ', 'вода s-w-l']);
  assert.deepEqual(roots('θafufawus sa', 'f'), ['θafufawus f-w-s']);
  assert.deepEqual(roots('sa', 'r'), []);
  assert.deepEqual(E.rootHint(c, { type: 'type', root: 's-w-l' }), [{ root: 's-w-l' }]);
  assert.equal(E.updateWord({ box: 2, due: 0 }, true, 10, true).box, 2);
  assert.equal(E.updateWord({ box: 2, due: 0 }, false, 10, true).box, 1);
});

test('корень учится целиком: его строят, собирают и повторяют одной карточкой', () => {
  const fam = (root, a, i, u) => [['a', a, 'существительное'], ['i', i, 'прилагательное'], ['u', u, 'глагол']]
    .map(([v, t, cls]) => ({ w: root.split('-').map(c => c + v).join(''), t, cls, root }));
  const c = { units: [{ id: 'u', lessons: [
    { id: 'l1', words: [...fam('s-w-l', 'вода', 'жидкий', 'пить'), ...fam('h-ʒ-l', 'огонь', 'горячий', 'гореть')] },
    { id: 'l2', words: [...fam('f-l-z', 'еда', 'съедобный', 'есть'), ...fam('ʃ-w-r', 'камень', 'твёрдый', 'каменеть'), { w: 'sa', t: 'я' }] },
  ] }] };
  const all = c.units[0].lessons.flatMap(l => l.words.map(E.keyOf));
  for (let n = 0; n < 50; n++) {
    const steps = E.lessonSession(c, 'l2');
    const asked = new Set(steps.flatMap(s => s.words));
    for (const w of c.units[0].lessons[1].words) assert.ok(asked.has(w.w), w.w);
    for (const root of ['f-l-z', 'ʃ-w-r', 's-w-l', 'h-ʒ-l']) assert.ok(steps.some(s => s.dir === 'root' && s.full === root), root); // новые и прежние
    const built = steps.find(s => s.full === 'f-l-z');
    assert.ok(E.isRight(built, 'f l z') && !E.isRight(built, 'l f z'));
    assert.ok(steps.filter(s => s.dir === 'form').every(s => s.options.length === 3 && s.base));
  }
  const stats = Object.fromEntries(all.map(k => [k, { box: 1, due: 5 }]));
  assert.equal(E.dueCount(c, stats, 10), 5); // четыре корня и одно слово, а не тринадцать слов
  stats.suwulu = { box: 0, due: 0 };
  const review = E.reviewSession(c, stats, 10);
  assert.ok(review.some(s => s.words.length === 1 && s.words[0] === 'suwulu')); // спрашивают самую слабую форму
});

test('12 клавиш: нажатия листают буквы, свайп добавляет гласную', () => {
  const type = (...keys) => {
    let prev = null, value = '', at = 0;
    for (const [set, vowel = ''] of keys) { prev = E.press(set, vowel, { value, start: at, end: at }, prev); ({ value, at } = prev); }
    return value;
  };
  assert.equal(type(['s z'], ['a'], ['f w'], ['f w'], ['a'], ['ɹ r l j'], ['ɹ r l j'], ['ɹ r l j'], ['a']), 'sawala');
  assert.equal(type(['s z', 'a'], ['f w'], ['f w', 'a'], ['h ɭ˔'], ['h ɭ˔', 'u']), 'sawaɭ˔u');
  assert.equal(type(['s z'], ['s z'], ['s z']), 's'); // по кругу
  assert.equal(type(['s z', 'a'], ['s z', 'a']), 'sasa');
  assert.equal(type(['a'], ['a'], [' '], ['s z']), 'aa s');
});

test('в переводе на русский порядок слов свободный, кроме strict, «не» и предлогов', () => {
  const s = { type: 'build', dir: 'f', free: true, answers: ['Я не пью горячую воду в доме'] };
  assert.ok(E.isRight(s, 'в доме горячую воду я не пью'));
  assert.ok(!E.isRight(s, 'не я пью горячую воду в доме'));
  assert.ok(!E.isRight(s, 'я не пью в воду горячую доме'));
  assert.ok(!E.isRight({ ...s, free: false }, 'в доме горячую воду я не пью'));
});
