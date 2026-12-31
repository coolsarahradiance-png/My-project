import { describe, expect, it } from 'vitest'
import { rules } from '../src/course/rules'
import { canSay } from '../src/engine/lesson'
import { live, written } from './helpers'

describe('прохождение курса', () => {
  for (const [name, seed, errors, minutes] of [
    ['без ошибок', 1, 0, 10], ['с ошибками в каждом пятом ответе', 2, 0.2, 10],
  ] as const) it(`темы 1–3 проходятся до конца: ${name}`, () => {
    const { s, log } = live(seed, errors, minutes)
    expect(s.talks).toEqual([1, 2, 3])
    expect([...s.rules].sort()).toEqual(rules.map(r => r.id).sort())
    for (const t of written) for (const i of t.content!.order) expect(s.items[i]!.rung).toBeGreaterThanOrEqual(3)
    if (process.env.SHOW) console.log(name, log.length, 'занятий:', log.map(l => `${l.tasks}/${l.fresh}`).join(' '))
    expect(canSay(s).length).toBeGreaterThan(80)
  })
})
