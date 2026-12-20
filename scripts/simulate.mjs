// Прогон: строит курс и сессии всех режимов на фактах из facts.json, имитирует ответы.
import fs from 'fs';
const { buildCourse } = await import('../src/lib/course.js');
const { buildIndex } = await import('../src/lib/exercises.js');
const { buildSession, grade, applyResult } = await import('../src/lib/session.js');
const { defaultProfile } = await import('../src/lib/game.js');
const facts = JSON.parse(fs.readFileSync(process.argv[2]));
const docs = { d1: { id: 'd1', name: 'x', addedAt: 1 } };
const course = buildCourse(docs, facts);
console.log('chapters', course.length, 'lessons', course.reduce((s, c) => s + c.lessons.length, 0));
console.log(course.slice(0, 3).map((c) => c.title + ': ' + c.lessons.map((l) => l.factIds.length).join(',')).join('\n'));
const idx = buildIndex(facts.filter((f) => f.status === 'active'));
const state = { mem: {}, profile: defaultProfile(), idx };
const ctx = { facts, idx, mem: state.mem, course, profile: state.profile };
const types = {};
for (const lesson of course.flatMap((c) => c.lessons).slice(0, 40)) {
  const s = buildSession('learn', { lessonId: lesson.id }, ctx);
  while (s.pos < s.items.length) {
    const ex = s.items[s.pos];
    types[ex.type] = (types[ex.type] || 0) + 1;
    if (ex.type !== 'intro') {
      let ans = null;
      if (ex.type === 'mcq' || ex.choice) ans = Math.random() < 0.8 ? ex.correct : 0;
      else if (ex.type === 'type' || ex.type === 'cloze') ans = Math.random() < 0.7 ? ex.answer : 'неверно';
      else if (ex.type === 'flash') ans = 3;
      else if (ex.type === 'order') ans = ex.items;
      else if (ex.type === 'enum') ans = ex.items.join('\n');
      else if (ex.type === 'multi') ans = ex.correctSet;
      else if (ex.type === 'match') ans = {};
      else if (ex.type === 'complex') ans = ex.fields.map((f) => f.answer);
      const r = grade(ex, ans);
      applyResult(s, ex, r, { self: 3, state });
    }
    s.pos++;
  }
}
console.log('types in learn', types, 'xp', state.profile.xp, 'cards', Object.keys(state.mem).length);
for (const m of ['review', 'memorize', 'weak', 'exam', 'intensive', 'marathon']) {
  const s = buildSession(m, { chapterId: m === 'marathon' ? course[1].id : null }, { ...ctx, now: Date.now() + 3 * 86400000 });
  const t = {};
  s.items.forEach((e) => (t[e.type] = (t[e.type] || 0) + 1));
  console.log(m, s.items.length, JSON.stringify(t));
}
const ex = buildSession('exam', {}, ctx).items.slice(0, 6);
for (const e of ex) console.log(JSON.stringify(e).slice(0, 300));
