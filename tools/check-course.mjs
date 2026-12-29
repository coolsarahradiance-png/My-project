// Проверка файлов курсов: node tools/check-course.mjs [файл…]
import { readFileSync, readdirSync } from 'node:fs';
import { allLessons, norm, tokens, specialKeys } from '../js/engine.js';

const dir = new URL('../courses/', import.meta.url);
const listed = JSON.parse(readFileSync(new URL('index.json', dir)));
const files = process.argv.length > 2 ? process.argv.slice(2)
  : readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'index.json').map(f => new URL(f, dir));
let bad = 0;

for (const f of files) {
  const errors = [], notes = [], c = JSON.parse(readFileSync(f));
  for (const k of ['id', 'title', 'native', 'about', 'units']) if (!c[k]) errors.push(`нет поля ${k}`);
  if (!listed.includes(c.id)) notes.push('курс скрыт: его нет в courses/index.json');
  const ids = new Set(), words = new Map();
  for (const x of [...c.units, ...allLessons(c)]) {
    if (!x.id || !x.title) errors.push(`у раздела или урока нет id или title: ${JSON.stringify(x).slice(0, 60)}`);
    if (ids.has(x.id)) errors.push(`повтор id: ${x.id}`);
    ids.add(x.id);
  }
  for (const l of allLessons(c)) {
    if (!l.words?.length && !l.sentences?.length) errors.push(`${l.id}: урок пуст`);
    for (const w of l.words || []) {
      if (!w.w || !w.t) { errors.push(`${l.id}: слово без w или t`); continue; }
      if (words.has(norm(w.w))) notes.push(`${l.id}: «${w.w}» уже было в ${words.get(norm(w.w))}`);
      words.set(norm(w.w), l.id);
    }
    const parts = new Set([...words.keys()].flatMap(tokens));
    for (const s of l.sentences || []) {
      if (!s.s || !s.t) { errors.push(`${l.id}: предложение без s или t`); continue; }
      for (const t of tokens(norm(s.s))) if (!parts.has(t)) notes.push(`${l.id}: «${t}» в «${s.s}» ещё не введено`);
    }
  }
  console.log(`${errors.length ? '✗' : '✓'} ${c.id}: разделов ${c.units.length}, уроков ${allLessons(c).length}, слов ${words.size}, особые буквы: ${specialKeys(c).flat().join(' ') || 'нет'}`);
  errors.forEach(e => console.log('   ошибка:', e));
  notes.forEach(n => console.log('   заметка:', n));
  bad += errors.length;
}
process.exit(bad ? 1 : 0);
