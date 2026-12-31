import type { ItemId, Phrase } from '../core/types'
import { stripPunct } from '../core/lang'
import { countsAsNew, nextStep, type Step } from '../engine/select'
import { library } from './library'
import { dueRule, type Rule } from './rules'
import { topics } from './topics'

/** Фразы курса идут первыми: они составлены под порядок тем. */
const seen = new Set<string>()
export const allPhrases: Phrase[] = [
  ...topics.flatMap(t => (t.content?.phrases ?? []).map(([parts, ru]) => ({ parts, ru, source: `Тема ${t.id}` }))),
  ...library,
].filter(p => {
  const key = stripPunct(p.parts)
  return !seen.has(key) && !!seen.add(key)
})

/** Шаг занятия; `rule` – карточка правила сразу после него. */
export type CourseStep = Step & { day: number; rule?: Rule }

/** Проходит тему от начала до конца; `perDay` – сколько новых вещей в день. */
export function walkTopic(topicId: number, known: Map<ItemId, number>, startDay: number, perDay = 7): { steps: CourseStep[]; day: number } {
  const order = topics.find(t => t.id === topicId)?.content?.order ?? []
  const steps: CourseStep[] = []
  const shown = new Set<string>()
  let day = startDay
  let today = 0
  while (order.some(i => !known.has(i))) {
    const step = nextStep(order, known, allPhrases, day)
    if (!step) {
      if (day - startDay > 60) throw new Error(`Тема ${topicId} застряла: ${order.filter(i => !known.has(i)).join(', ')}`)
      day++; today = 0; continue
    }
    const cost = countsAsNew(step) ? 1 : 0
    if (today + cost > perDay) { day++; today = 0; continue }
    today += cost
    known.set(step.item, day)
    const rule = dueRule(topicId, known, shown)
    if (rule) shown.add(rule.id)
    steps.push(rule ? { ...step, day, rule } : { ...step, day })
  }
  return { steps, day }
}
