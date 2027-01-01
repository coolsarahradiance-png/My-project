import { expect, it } from 'vitest'
import { answer, finish, newState, start, type State } from '../src/engine/lesson'
import { inspect, seeded } from './helpers'

it('каждое занятие с новым или с ошибками заканчивается шагом «Повторить»', () => {
  for (const errors of [0, 0.25]) for (const minutes of [5, 10] as const) {
    const rng = seeded(11)
    let s: State = { ...newState(), minutes }
    for (let day = 100; day < 112; day++) {
      s = start(s, day, rng)
      const planned = s.session!.size
      let recap = 0
      while (s.session!.current) {
        inspect(s)
        const x = s.session!, t = x.current!
        if (x.recap) {
          recap++
          expect(['see', 'guess', 'rule']).not.toContain(t.kind)
          // новое сегодня руками ещё не вводим
          if (t.kind === 'type' && t.item) expect(x.learned).not.toContain(t.item)
        }
        s = answer(s, rng() >= errors, 9000, day, rng)
      }
      const x = s.session!
      if (x.learned.length || x.missed?.length) expect(recap).toBeGreaterThan(0)
      if (!errors) { expect(recap).toBeLessThanOrEqual(5); expect(x.done).toBeLessThanOrEqual(planned + 6) }
      s = finish(s)
    }
  }
}, 30000)
