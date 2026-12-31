import { writeFileSync } from 'node:fs'
import { expect } from 'vitest'
import { glossOf } from '../src/core/gloss'
import { core, stripPunct } from '../src/core/lang'
import type { ItemId } from '../src/core/types'
import { allPhrases } from '../src/course/course'
import { rules } from '../src/course/rules'
import { topics } from '../src/course/topics'
import { checkBuilt, checkTyped } from '../src/engine/check'
import { answer, canSay, finish, newState, start, taskNovelty, type State } from '../src/engine/lesson'
import { phrasesFor } from '../src/engine/own'
import { novelty } from '../src/engine/analyze'
import { gapTiles } from '../src/engine/extra'
import { guessable } from '../src/engine/select'
import { areSimilar } from '../src/engine/similar'
import { sameMeaning } from '../src/engine/options'
import { assembled, tilesOf } from '../src/engine/tiles'

export const all = () => true
export const seeded = (n: number) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32 }
export const written = topics.filter(t => t.content)
export const p = (parts: string) => allPhrases.find(x => stripPunct(x.parts) === parts)!

/** Проверяет текущее задание так, как его увидит ученица. */
export function inspect(s: State) {
  const allPhrases = phrasesFor(s.own)
  const byRu = (ru: string) => allPhrases.filter(p => p.ru === ru)
  const t = s.session!.current!
  const fresh = taskNovelty(s, t)
  if (t.kind === 'guess') {
    expect(fresh, t.phrase.ru).toEqual([t.item])
    expect(guessable(t.item, new Map(Object.entries(s.items).map(([k, v]) => [k as ItemId, v.day])))).toBe(true)
    expect(t.options.length).toBeGreaterThanOrEqual(3)
    expect(t.options.filter(o => o === glossOf(t.item))).toHaveLength(1)
    return
  }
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
  if (t.kind === 'gap') {
    const tiles = gapTiles(t.phrase, i => i in s.items)
    const fits = t.options.filter(o => checkBuilt(t.phrase, assembled(tiles.map((x, k) => k === t.hole ? { ...x, parts: o.slice(2) } : x)), allPhrases, false, all).ok)
    expect(fits, t.phrase.ru).toEqual([t.item])
    expect(t.options.length).toBeGreaterThanOrEqual(3)
    for (const o of t.options) expect(o in s.items).toBe(true)
  }
  if (t.kind === 'pair') {
    expect(areSimilar(...t.pair)).toBe(true)
    expect(Math.abs(s.items[t.pair[0]]!.day - s.items[t.pair[1]]!.day)).toBeGreaterThanOrEqual(7)
    expect(glossOf(t.pair[0])).not.toBe(glossOf(t.pair[1]))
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
  const log: { day: number; tasks: number; fresh: number; kinds: string[]; rest: boolean }[] = []
  let day = 100
  for (; s.talks.length < written.length && day < 560; day++) {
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
    log.push({ day, tasks: kinds.length, fresh: s.session!.learned.length, kinds, rest: s.restDay === day })
    s = finish(s)
  }
  return { s, log, day }
}

/** Курс проходится целиком: все разговоры, все правила, всё выучено. */
export function passes(name: string, seed: number, errors: number, minutes: 5 | 10 | 15) {
  const { s, log, day } = live(seed, errors, minutes)
  if (process.env.SHOW) writeFileSync(`${process.env.SHOW}/run-${minutes}-${seed}.txt`, `${name}: ${log.length} занятий\n`
    + log.map(l => `${l.day}${l.rest ? 'R' : ''} ${l.tasks}/${l.fresh} ${[...new Set(l.kinds)].map(k => `${k}${l.kinds.filter(x => x === k).length}`).join(' ')}`).join('\n'))
  expect(s.talks).toEqual(written.map(t => t.id))
  expect([...s.rules].sort()).toEqual(rules.map(r => r.id).sort())
  for (const t of written) for (const i of t.content!.order) expect(s.items[i]!.rung, i).toBeGreaterThanOrEqual(3)
  expect(canSay(s).length).toBeGreaterThan(300)
  // Дальше слова идут из словаря, и правила «новое только одно» держатся.
  const rng = seeded(seed + 50)
  let next = s
  for (let d = day; d < day + 6; d++) {
    next = start(next, d, rng)
    while (next.session!.current) { inspect(next); next = answer(next, true, 12000, d, rng) }
    next = finish(next)
  }
  expect(Object.keys(next.items).length).toBeGreaterThan(Object.keys(s.items).length)
}
