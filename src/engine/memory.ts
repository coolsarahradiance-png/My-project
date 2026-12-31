import { createEmptyCard, fsrs, Rating, State as Phase, type Card } from 'ts-fsrs'

/** Карточка повторения. Дни – номера местных дней, поэтому часовой пояс ни на что не влияет. */
export interface Memo { due: number; last: number; stability: number; difficulty: number; reps: number; lapses: number }
export type Grade = 'again' | 'hard' | 'good'

const DAY = 86400000
const engine = fsrs({ enable_fuzz: false, enable_short_term: false })
const RATING = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good } as const
const at = (day: number) => new Date(day * DAY)

function toCard(m: Memo): Card {
  return {
    ...createEmptyCard(at(m.last)), due: at(m.due), last_review: at(m.last), state: Phase.Review,
    stability: m.stability, difficulty: m.difficulty, reps: m.reps, lapses: m.lapses, scheduled_days: m.due - m.last,
  }
}
/** Оценивает ответ; без карточки – заводит новую. Раньше завтрашнего дня карточка не вернётся. */
export function grade(m: Memo | undefined, day: number, g: Grade): Memo {
  // Второй раз за день интервал не считаем: ошибка просто переносит повторение на завтра.
  if (m && m.last >= day) return g === 'again' ? { ...m, due: Math.min(m.due, day + 1) } : m
  const { card } = engine.next(m ? toCard(m) : createEmptyCard(at(day)), at(day), RATING[g])
  return {
    due: Math.max(day + 1, Math.round(card.due.getTime() / DAY)), last: day,
    stability: card.stability, difficulty: card.difficulty, reps: card.reps, lapses: card.lapses,
  }
}
export const isDue = (m: Memo | undefined, day: number) => !!m && m.due <= day
