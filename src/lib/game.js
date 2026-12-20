// Игровая механика: опыт, уровни, серии, ежедневные цели и испытания, достижения.
import { dayKey, DAY, hash } from './util.js';

export const LEVEL_TITLES = [
  'Абитуриент', 'Первокурсник', 'Препаратор', 'Знаток остеологии', 'Миолог', 'Топограф',
  'Ассистент кафедры', 'Прозектор', 'Анатом', 'Доцент', 'Профессор', 'Академик',
];

export function levelFromXp(xp) {
  // Порог уровня L: 60·L·(L−1)
  let L = 1;
  while (60 * (L + 1) * L <= xp) L++;
  const cur = 60 * L * (L - 1), next = 60 * (L + 1) * L;
  return { level: L, title: LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, L - 1)], cur, next, progress: (xp - cur) / (next - cur) };
}

export function defaultProfile() {
  return {
    xp: 0,
    streak: { count: 0, last: null, best: 0 },
    days: {},
    achievements: {},
    lessons: {},
    exams: {},
    counters: { free: 0, latin: 0, complex: 0, longReviews: 0, perfectLessons: 0, sessions: 0, answers: 0, correct: 0, challenges: 0, weakFixed: 0 },
    settings: { dailyGoal: 50, newPerDay: 40, sessionLen: 20, examSize: 30, intensiveTime: 15, sound: false, bricksOver: 4, reduceMotion: false },
    createdAt: Date.now(),
  };
}

export function today(profile, t = Date.now()) {
  const k = dayKey(t);
  if (!profile.days[k]) profile.days[k] = { xp: 0, answers: 0, correct: 0, newFacts: 0, reviews: 0, ms: 0, sessions: 0, ch: {}, mastered: 0, goalHit: false, chDone: false };
  return profile.days[k];
}

// XP за ответ.
export function answerXp({ meta, correct, partial, hint, elapsedDays = 0, mode }) {
  if (!correct && !partial) return { xp: 0, parts: [] };
  const parts = [];
  let base = meta.xp;
  if (partial) base = Math.round(base / 2);
  parts.push({ label: meta.label, xp: base });
  if (correct && !hint && meta.free) parts.push({ label: 'без подсказки', xp: 2 });
  if (correct && meta.free) parts.push({ label: 'свободное воспроизведение', xp: 3 });
  if (correct && meta.complex) parts.push({ label: 'комплексное задание', xp: 5 });
  if (correct && elapsedDays >= 30) parts.push({ label: `вспомнил через ${Math.round(elapsedDays)} дн.`, xp: 10 });
  else if (correct && elapsedDays >= 7) parts.push({ label: `вспомнил через ${Math.round(elapsedDays)} дн.`, xp: 5 });
  if (mode === 'exam' || mode === 'chapter-exam') parts.push({ label: 'экзамен', xp: 2 });
  return { xp: parts.reduce((s, p) => s + p.xp, 0), parts };
}

export function touchStreak(profile, t = Date.now()) {
  const k = dayKey(t);
  const s = profile.streak;
  if (s.last === k) return false;
  const yesterday = dayKey(t - DAY);
  s.count = s.last === yesterday ? s.count + 1 : 1;
  s.last = k;
  s.best = Math.max(s.best, s.count);
  return true;
}

export function currentStreak(profile, t = Date.now()) {
  const s = profile.streak;
  if (s.last === dayKey(t) || s.last === dayKey(t - DAY)) return s.count;
  return 0;
}

// ---------- Ежедневные испытания ----------

export const CHALLENGES = [
  { id: 'free10', title: '10 правильных ответов свободным вводом', target: 10, counter: 'free', mode: 'memorize' },
  { id: 'review20', title: 'Повторите 20 фактов из плана на сегодня', target: 20, counter: 'review', mode: 'review' },
  { id: 'latin12', title: 'Напишите без ошибок 12 латинских терминов', target: 12, counter: 'latin', mode: 'memorize' },
  { id: 'complex3', title: 'Решите 3 комплексных вопроса', target: 3, counter: 'complex', mode: 'marathon' },
  { id: 'weak10', title: '10 верных ответов в режиме «Слабые места»', target: 10, counter: 'weak', mode: 'weak' },
  { id: 'perfect', title: 'Пройдите урок без единой ошибки', target: 1, counter: 'perfect', mode: 'learn' },
  { id: 'long5', title: 'Вспомните 5 фактов, не встречавшихся больше недели', target: 5, counter: 'long', mode: 'review' },
];

export function dailyChallenge(t = Date.now()) {
  const k = dayKey(t);
  return CHALLENGES[parseInt(hash(k), 36) % CHALLENGES.length];
}

// ---------- Достижения ----------

export const ACHIEVEMENTS = [
  { id: 'upload', title: 'Свой материал', desc: 'Загрузить первый учебный файл', test: (p, s) => s.docs >= 1 },
  { id: 'first', title: 'Первый разрез', desc: 'Завершить первый урок', test: (p) => Object.keys(p.lessons).length >= 1 },
  { id: 'streak3', title: 'Три дня подряд', desc: 'Серия занятий 3 дня', test: (p) => p.streak.best >= 3 },
  { id: 'streak7', title: 'Неделя анатомии', desc: 'Серия занятий 7 дней', test: (p) => p.streak.best >= 7 },
  { id: 'streak30', title: 'Железная дисциплина', desc: 'Серия занятий 30 дней', test: (p) => p.streak.best >= 30 },
  { id: 'master25', title: 'Крепкая память', desc: '25 фактов в статусе «освоено»', test: (p, s) => s.mastered >= 25 },
  { id: 'master100', title: 'Сотня в долговременной памяти', desc: '100 освоенных фактов', test: (p, s) => s.mastered >= 100 },
  { id: 'master500', title: 'Ходячий атлас', desc: '500 освоенных фактов', test: (p, s) => s.mastered >= 500 },
  { id: 'free50', title: 'Без подсказок', desc: '50 верных ответов свободным вводом', test: (p) => p.counters.free >= 50 },
  { id: 'latin100', title: 'Латинист', desc: '100 латинских терминов без ошибок', test: (p) => p.counters.latin >= 100 },
  { id: 'complex10', title: 'Системное мышление', desc: '10 комплексных вопросов', test: (p) => p.counters.complex >= 10 },
  { id: 'long10', title: 'Отложенное воспроизведение', desc: '10 фактов вспомнено через ≥7 дней', test: (p) => p.counters.longReviews >= 10 },
  { id: 'perfect5', title: 'Чистая работа', desc: '5 уроков без ошибок', test: (p) => p.counters.perfectLessons >= 5 },
  { id: 'exam', title: 'Зачёт', desc: 'Сдать экзамен главы (≥ 80%)', test: (p) => Object.values(p.exams).some((e) => e.best >= 0.8) },
  { id: 'exam100', title: 'Отлично', desc: 'Экзамен главы на 100%', test: (p) => Object.values(p.exams).some((e) => e.best >= 1) },
  { id: 'goal7', title: 'Цель — привычка', desc: 'Дневная цель выполнена 7 раз', test: (p) => Object.values(p.days).filter((d) => d.goalHit).length >= 7 },
  { id: 'challenge5', title: 'Испытатель', desc: 'Выполнить 5 ежедневных испытаний', test: (p) => p.counters.challenges >= 5 },
  { id: 'weak20', title: 'Работа над ошибками', desc: '20 верных ответов в режиме «Слабые места»', test: (p) => p.counters.weakFixed >= 20 },
];

export function checkAchievements(profile, stats) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (profile.achievements[a.id]) continue;
    try {
      if (a.test(profile, stats)) {
        profile.achievements[a.id] = Date.now();
        fresh.push(a);
      }
    } catch { /* нет данных */ }
  }
  return fresh;
}
