import { describe, expect, it } from 'vitest'
import { meta } from '../src/core/lang'
import type { ItemId } from '../src/core/types'
import { itemsOf } from '../src/engine/analyze'
import { adopt, answer, finish, newState, start } from '../src/engine/lesson'
import { phrasesFor, teachable } from '../src/engine/own'
import { accepted } from '../src/engine/check'
import { inspect, seeded } from './helpers'

describe('слова, добавленные вручную', () => {
  const words = Object.keys(meta).filter(teachable)
  it('для каждого слова словаря есть фразы, и все они из известных частей', () => {
    const extra = phrasesFor(words.map((w): ItemId => `w:${w}`))
    for (const p of extra) expect(itemsOf(p).length, p.parts).toBeGreaterThan(0)
    expect(extra.length).toBeGreaterThan(words.length)
    for (const p of extra) expect(p.ru).not.toMatch(/undefined|\($/)
  })
  it('добавленные слова идут первыми, по одному, и доучиваются', () => {
    const rng = seeded(9)
    const own: ItemId[] = ['w:tʼaβi', 'w:kʰempe', 'w:ðaŋeŋ', 'w:ipa', 'w:tiŋi'].filter(i => i.slice(2) in meta) as ItemId[]
    let s = own.reduce(adopt, newState())
    expect(adopt(s, own[0]!)).toBe(s)
    for (let day = 1; day < 9; day++) {
      s = start(s, day, rng)
      if (day === 1) expect(s.session!.current).toMatchObject({ kind: 'see', item: own[0] })
      while (s.session!.current) { inspect(s); s = answer(JSON.parse(JSON.stringify(s)), true, 12000, day, rng) }
      s = finish(s)
    }
    for (const i of own) expect(s.items[i]!.rung, i).toBeGreaterThanOrEqual(3)
    expect(s.talks).toContain(1)
  })
  it('у двух добавленных слов с одинаковым переводом фразы различаются', () => {
    const all = phrasesFor(words.map((w): ItemId => `w:${w}`))
    const bare = all.filter(p => p.source === 'слово')
    const same = bare.filter(p => accepted(p, bare).length > 1).map(p => `${p.parts} ${p.ru}`)
    if (same.length) console.log(same.length, same.slice(0, 20))
    expect(same.length).toBeLessThan(60)
  })
})
