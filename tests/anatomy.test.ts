import { expect, it, describe } from 'vitest'
import { core, russian, wordsOf } from '../src/core/lang'
import { REASONS } from '../src/course/reasons'
import { rules } from '../src/course/rules'
import { topics } from '../src/course/topics'
import { allPhrases } from '../src/course/course'
import { anatomy, literal } from '../src/engine/anatomy'

const lines = topics.flatMap(t => t.content ? [
  ...t.content.phrases.map(([parts]) => parts), ...t.content.talk.map(l => l.parts),
  ...allPhrases.filter(p => t.content!.order.includes(`c:${wordsOf(p.parts).join(' ')}`)).map(p => p.parts)] : [])

describe('обоснование каждой части', () => {
  it('у каждой части каждой фразы тем 1–3 есть значение, а у суффиксов и глаголов – причина', () => {
    for (const l of [...lines, ...rules.flatMap(r => r.examples.map(e => e[0]))]) {
      const a = anatomy(l)
      expect(a).toHaveLength(wordsOf(l).length)
      for (const w of a) for (const p of w.parts) {
        expect(p.gloss, `${p.item} – ${l}`).not.toBe('')
        if (!p.item.startsWith('w:')) expect(p.why, `${p.item} – ${l}`).not.toBe('')
      }
    }
  })
  it('разбор не теряет частей: вместе они дают то же слово', () => {
    for (const p of allPhrases) for (const w of wordsOf(p.parts)) expect(anatomy(w)[0]!.word).toBe(russian(w))
  })
  it('русские формы и значения в объяснениях совпадают с данными', () => {
    expect(core.join('naken-na').join('')).toBe('nakenna')
    for (const [who, form] of [['ap', 'nap'], ['ik', 'nik'], ['at', 'nat']]) {
      expect(core.join(`nem-ni-${who}`).join('')).toBe(form)
      expect(REASONS[`f:${form}`]).toContain(`-${core.cy(who!)}`)
    }
    expect(core.number(5)).toBe('tekʷe'); expect(core.number(20)).toBe('epiŋ')
  })
  it('объясняет слияние звуков', () => {
    expect(anatomy('βeβim-ni-ik')[0]!.sounds).toEqual(['На стыке м перед н звучит как н: так легче произнести.'])
    expect(anatomy('eŋak-ŋa')[0]!.sounds[0]).toContain('к перед нг звучит как н')
    expect(anatomy('kʼine-ni-ap')[0]!.sounds).toEqual([])
    expect(literal(anatomy('mapi-tʼi-βi-im')[0]!)).toBe('видеть + друг друга + будет + мы')
  })
})
