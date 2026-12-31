import { describe, expect, it } from 'vitest'
import { core, meta } from '../src/core/lang'
import type { ItemId, Phrase } from '../src/core/types'
import { allPhrases, walkTopic } from '../src/course/course'
import { examplePhrases, rules, ruleText } from '../src/course/rules'
import { topics } from '../src/course/topics'
import { itemsOf, itemsOfWord, novelty } from '../src/engine/analyze'
import { guessable, introduce, nextStep, practicePhrases } from '../src/engine/select'
import { areSimilar, similarAllows } from '../src/engine/similar'

const ph = (parts: string, ru = ''): Phrase => ({ parts, ru, source: 'тест' })
const knowing = (...ids: ItemId[]) => new Map(ids.map(i => [i, 0] as const))
const written = topics.filter(t => t.content)

describe('разбор на вещи', () => {
  it('одинаковые суффиксы имени и глагола – разные вещи', () => {
    expect(itemsOfWord('ipap-pʼa')).toEqual(['w:ipap', 'n:pʼa'])
    expect(itemsOfWord('mapi-ni-ik-pʼa')).toEqual(['w:mapi', 'v:ni', 'v:ik', 'v:pʼa'])
  })
  it('неправильные формы учатся целиком', () => {
    expect(itemsOfWord('nem-ni-ap-kʷa')).toEqual(['f:nap', 'v:kʷa'])
    expect(itemsOfWord('βipʼa-ki-a-at')).toEqual(['i:βipʼa:ŋe', 'v:ki', 'v:a', 'v:at'])
    expect(itemsOfWord('βipʼa-ða')).toEqual(['i:βipʼa:βi'])
  })
  it('имя-сказуемое – отдельный приём', () => expect(itemsOfWord('epiŋ-ni-ap')).toContain('g:pred'))
  it('выдуманные слова и части не проходят', () => {
    expect(() => itemsOfWord('blabla-ni-ap')).toThrow()
    expect(() => itemsOfWord('mapi-xx-ap')).toThrow()
    expect(() => itemsOfWord('mapi-ap-ni')).toThrow()
  })
  it('все фразы разбираются, и каждая их часть есть в плане тем', () => {
    const planned = new Set(topics.flatMap(t => t.grammar))
    for (const p of allPhrases) for (const i of itemsOf(p)) {
      if (i.startsWith('w:')) expect(meta[i.slice(2)]).toBeDefined()
      else expect(planned.has(i), `${i} – ${p.parts}`).toBe(true)
    }
  })
})

describe('план 20 тем', () => {
  it('каждый суффикс языка стоит ровно в одной теме', () => {
    const plan = topics.flatMap(t => t.grammar)
    expect(new Set(plan).size).toBe(plan.length)
    const all = new Set<string>()
    for (const s of core.verbSlots) for (const k in s) all.add(`v:${k}`)
    for (const s of core.nounSlots) for (const k in s) all.add(k === 'ðaŋ' || k === 'tʼak' ? `d:${k}` : `n:${k}`)
    for (const k in core.derivation) if (k !== 'em') all.add(`d:${k}`)
    expect([...all].filter(x => !plan.includes(x as ItemId))).toEqual([])
  })
  it('похожие суффиксы («мой» и «его», «его» и «их») не стоят в одной теме', () => {
    for (const t of topics) for (const a of t.grammar) for (const b of t.grammar)
      expect(areSimilar(a, b), `тема ${t.id}: ${a} и ${b}`).toBe(false)
  })
})

describe('одна новая вещь за раз', () => {
  it('считает незнакомое', () => {
    const k = knowing('w:kʼine', 'v:ni', 'v:ap')
    expect(novelty(ph('kʼine-ni-ap'), i => k.has(i))).toEqual([])
    expect(novelty(ph('kʼine-ŋe-ni-ap'), i => k.has(i))).toEqual(['v:ŋe'])
    expect(novelty(ph('meθa-ŋe-ni-ap'), i => k.has(i))).toHaveLength(2)
  })
  it('не показывает фразу, где нового больше одного', () => {
    expect(introduce('w:meθa', knowing('v:ni'), [ph('meθa-ŋe-ni-ap')])).toBeNull()
    expect(introduce('w:meθa', knowing('v:ni', 'v:ap', 'v:ŋe'), [ph('meθa-ŋe-ni-ap')])?.kind).toBe('new')
  })
  it('все 20 тем проходятся целиком, и в каждом шаге ново ровно одно', () => {
    const known = new Map<ItemId, number>()
    let day = 0
    for (const t of written) {
      const before = new Map(known)
      const { steps, day: last } = walkTopic(t.id, known, day)
      expect(steps.map(s => s.item).sort()).toEqual([...t.content!.order].sort())
      for (const s of steps) {
        const knows = (i: ItemId) => before.has(i)
        if (s.kind === 'reveal') expect(novelty(s.phrase, knows), s.phrase.ru).toEqual([])
        else if (s.kind === 'phrase') expect(before.has(s.item)).toBe(false)
        else expect(novelty(s.phrase, knows), s.phrase.ru).toEqual([s.item])
        before.set(s.item, s.day)
        // каждую вещь сразу есть на чём потренировать
        expect(practicePhrases(before, allPhrases, s.item).length, s.item).toBeGreaterThan(0)
      }
      for (const line of t.content!.talk)
        expect(novelty({ ...line, source: '' }, i => known.has(i)), `разговор ${t.id}: ${line.ru}`).toEqual([])
      for (const [parts, ru] of t.content!.phrases)
        expect(novelty(ph(parts, ru), i => known.has(i)), `фраза темы ${t.id}: ${ru}`).toEqual([])
      expect(t.grammar.filter(i => !known.has(i)), `грамматика темы ${t.id}`).toEqual([])
      day = last + 1
    }
  })
  it('слово не вводится через выражение с переносным смыслом', () => {
    const known = knowing('v:ni', 'v:ap', 'g:pred', 'f:nap', 'n:kʼat', 'w:nakenna')
    const list = [ph('ŋi-ni-ap nakenna', 'Ничего не делаю. (сегодня я кошка)'), ph('nem-ni-ap ŋi-kʼat', 'У меня есть кошка.')]
    expect(introduce('w:ŋi', known, list)?.phrase.parts).toBe('nem-ni-ap ŋi-kʼat')
  })
  it('часть объясняется на самой понятной из знакомых фраз', () => {
    const known = knowing('c:pan-ni-at kʰape-kʼa', 'c:kʼine-ni-ap', 'v:ap', 'w:kʼine')
    const step = introduce('v:ni', known, allPhrases)
    expect(step?.kind).toBe('reveal')
    expect(step?.phrase.parts).toBe('kʼine-ni-ap')
  })
  it('в день не больше заданного числа новых вещей', () => {
    for (const perDay of [3, 7, 15]) {
      const known = new Map<ItemId, number>()
      let day = 0
      for (const t of written) {
        const r = walkTopic(t.id, known, day, perDay)
        const count: Record<number, number> = {}
        for (const s of r.steps) if (s.kind === 'new' || s.kind === 'phrase') count[s.day] = (count[s.day] ?? 0) + 1
        expect(Math.max(...Object.values(count))).toBeLessThanOrEqual(perDay)
        day = r.day + 1
      }
    }
  })
})

describe('правила', () => {
  it('не больше двух предложений и двух примеров', () => {
    for (const r of rules) {
      expect(ruleText(r).split(/[.!?](?:\s|$)/).filter(Boolean).length, r.id).toBeLessThanOrEqual(2)
      expect(r.examples.length).toBeLessThanOrEqual(2)
      expect(ruleText(r)).not.toMatch(/[[\]{}]/)
    }
    expect(new Set(rules.map(r => r.id)).size).toBe(rules.length)
  })
  it('каждое правило появляется в своей теме, и всё в нём уже знакомо', () => {
    const known = new Map<ItemId, number>()
    let day = 0
    for (const t of written) {
      const sofar = new Map(known)
      const r = walkTopic(t.id, known, day)
      for (const s of r.steps) {
        sofar.set(s.item, s.day)
        if (!s.rule) continue
        for (const i of s.rule.after) expect(sofar.has(i)).toBe(true)
        for (const p of examplePhrases(s.rule)) expect(novelty(p, i => sofar.has(i)), `${s.rule.id}: ${p.ru}`).toEqual([])
      }
      expect([...r.steps.flatMap(s => s.rule?.id ?? []), ...r.later.map(x => x.id)].sort()).toEqual(rules.filter(x => x.topic === t.id).map(x => x.id).sort())
      day = r.day + 1
    }
  })
  it('у каждого суффикса готовых тем есть правило', () => {
    const covered = new Set(rules.flatMap(r => r.after))
    for (const t of written) expect(t.grammar.filter(i => !covered.has(i)), `тема ${t.id}`).toEqual([])
  })
})

describe('похожие и производные слова', () => {
  it('kʰa и kʼa разведены на неделю', () => {
    expect(areSimilar('w:kʰa', 'w:kʼa')).toBe(true)
    expect(areSimilar('w:kʰa', 'w:kʷa')).toBe(false)
    const known = new Map<ItemId, number>([['w:kʼa', 10]])
    expect(similarAllows('w:kʰa', known, 16)).toBe(false)
    expect(similarAllows('w:kʰa', known, 17)).toBe(true)
  })
  it('если похожее слово ещё рано давать, берёт следующее по порядку', () => {
    const known = new Map<ItemId, number>([['w:kʼa', 0], ['f:nap', 0], ['n:kʼat', 0]])
    const list = [ph('nem-ni-ap kʰa-kʼat'), ph('nem-ni-ap ŋi-kʼat')]
    expect(nextStep(['w:kʰa', 'w:ŋi'], known, list, 3)?.item).toBe('w:ŋi')
    expect(nextStep(['w:kʰa', 'w:ŋi'], known, list, 7)?.item).toBe('w:kʰa')
  })
  it('производное слово – догадка, когда корень и суффикс выучены', () => {
    expect(guessable('w:nikʼipiŋ', knowing('w:nikʼi'))).toBe(false)
    expect(guessable('w:nikʼipiŋ', knowing('w:nikʼi', 'd:piŋ'))).toBe(true)
    expect(guessable('w:kʼinem', knowing('w:kʼine', 'd:m'))).toBe(true)
    // аптека: лечить → лекарство → место
    expect(guessable('w:nikʼiŋkam', knowing('w:nikʼi', 'd:m', 'd:kam'))).toBe(true)
    const known = knowing('w:kʼine', 'd:piŋ', 'v:ni', 'v:ap', 'g:pred')
    expect(introduce('w:kʼinepiŋ', known, [ph('kʼinepiŋ-ni-ap')])?.kind).toBe('guess')
  })
})
