import { ADDED } from '../src/core/added'
import { describe, expect, it } from 'vitest'
import { core, data, derive, EXTRA_ROOTS, ipa, meta, stripPunct, structureOf } from '../src/core/lang'
import { library } from '../src/course/library'
import { allPhrases } from '../src/course/course'
import { topics } from '../src/course/topics'
import { wordsOf } from '../src/core/lang'

const ready = [...Object.values(data.phrases).flat(), ...Object.values(data.dialogues).flat(), ...data.constructions_b1]

describe('данные языка', () => {
  it('каждая готовая фраза и реплика после join совпадает с form (знаки препинания не считаем)', () => {
    expect(ready).toHaveLength(577)
    for (const p of ready) expect(stripPunct(ipa(p.parts)), p.ru).toBe(stripPunct(p.form))
  })
  it('в словаре 2507 слов, из них 870 основных, и отдельно добавленные', () => {
    const own = new Set<string>(ADDED.map(a => a.word))
    const words = Object.entries(meta).filter(([w]) => !own.has(w))
    expect(words).toHaveLength(2507)
    expect(words.filter(([, m]) => m.level === 1)).toHaveLength(870)
    // добавленные слова сложены только из того, что уже есть в словаре
    for (const a of ADDED) { expect(words.some(([w]) => w === a.root), a.word).toBe(true); expect(derive(a.root, [a.suffix])).toBe(a.word) }
  })
  it('каждое производное слово получается из корня и суффикса', () => {
    for (const w in meta) { const s = structureOf(w); if (s) expect(derive(s.root, s.suffixes)).toBe(w) }
    for (const w in EXTRA_ROOTS) expect(meta[w]).toBeDefined()
  })
  it('русская запись читается обратно без потерь', () => {
    for (const w in meta) if (!w.includes(' ')) expect(core.parseCyrillicOrIpa(core.cyStress(w))?.join('')).toBe(w)
  })
  it('разбор находит нужные части в каждой фразе, в том числе в составленных', () => {
    const lines = topics.flatMap(t => t.content?.talk ?? [])
    for (const w of new Set([...allPhrases, ...lines].flatMap(p => wordsOf(p.parts)))) {
      const found = core.parse(core.join(w)).map(r => r.map(x => x[0]).join('-'))
      expect(found, w).toContain(w.replace('~', ''))
    }
  }, 30000)
  it('поправки применены: после k и ŋ нет суффикса -na', () => {
    for (const p of library) for (const w of wordsOf(p.parts)) expect(w).not.toMatch(/(k|kʼ|kʰ|ŋ)-na(-|$)/)
  })
})
