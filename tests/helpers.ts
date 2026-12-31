import { expect } from 'vitest'
import { core, stripPunct } from '../src/core/lang'
import { allPhrases } from '../src/course/course'
import { topics } from '../src/course/topics'
import { checkBuilt, checkTyped } from '../src/engine/check'
import { answer, finish, newState, start, taskNovelty, type State } from '../src/engine/lesson'
import { novelty } from '../src/engine/analyze'
import { sameMeaning } from '../src/engine/options'
import { assembled, tilesOf } from '../src/engine/tiles'

export const all = () => true
export const seeded = (n: number) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32 }
const byRu = (ru: string) => allPhrases.filter(p => p.ru === ru)
export const written = topics.filter(t => t.content)
export const p = (parts: string) => allPhrases.find(x => stripPunct(x.parts) === parts)!

/** Проверяет текущее задание так, как его увидит ученица. */
function inspect(s: State) {
  const t = s.session!.current!
  const fresh = taskNovelty(s, t)
  if (t.kind === 'see') {
    if (t.step === 'reveal') expect(fresh, t.phrase.ru).toEqual([])
    else if (t.step === 'phrase') expect(novelty(t.phrase, i => i in s.items || i === t.item)).toEqual([])
    else expect(fresh, t.phrase.ru).toEqual([t.item])
    return
  }
  expect(fresh, JSON.stringify(t)).toEqual([])
  if (t.kind === 'choose') {
    expect(new Set(t.options).size).toBe(t.options.length)
    expect(t.options.length).toBeGreaterThanOrEqual(3)
    expect(t.options.filter(o => o === t.phrase.ru)).toHaveLength(1)
    for (const o of t.options) if (o !== t.phrase.ru)
      for (const q of byRu(o)) expect(sameMeaning(t.phrase, q), `${t.phrase.ru} / ${o}`).toBe(false)
  }
  if (t.kind === 'build') {
    const right = tilesOf(t.phrase.parts, i => i in s.items)
    for (const r of right) expect(t.tiles.some(x => x.text === r.text && x.kind === r.kind)).toBe(true)
    expect(checkBuilt(t.phrase, assembled(right), allPhrases, right[0]!.kind === 'syl', all)).toEqual({ ok: true })
  }
  if (t.kind === 'type') expect(checkTyped(t.phrase, core.cyStress(t.phrase.parts), allPhrases, all)).toEqual({ ok: true })
}
export function live(seed: number, errors: number, minutes: 5 | 10 | 15 = 10) {
  const rng = seeded(seed)
  let s: State = { ...newState(), minutes }
  const log: { day: number; tasks: number; fresh: number; kinds: string[] }[] = []
  let day = 100
  for (; s.talks.length < written.length && day < 160; day++) {
    s = start(s, day, rng)
    const kinds: string[] = []
    while (s.session!.current) {
      inspect(s)
      kinds.push(s.session!.current.kind)
      // Прервали и открыли заново: состояние – обычный JSON.
      s = JSON.parse(JSON.stringify(s)) as State
      s = answer(s, rng() >= errors, 12000, day, rng)
      expect(kinds.length).toBeLessThan(s.session!.size + 12)
    }
    log.push({ day, tasks: kinds.length, fresh: s.session!.learned.length, kinds })
    s = finish(s)
  }
  return { s, log, day }
}

