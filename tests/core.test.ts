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
  it('в словаре 2507 слов, из них 870 основных', () => {
    expect(Object.keys(meta)).toHaveLength(2507)
    expect(Object.values(meta).filter(m => m.level === 1)).toHaveLength(870)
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
    for (const p of [...allPhrases, ...lines]) for (const w of wordsOf(p.parts)) {
      const found = core.parse(core.join(w)).map(r => r.map(x => x[0]).join('-'))
      expect(found, `${w} – ${p.ru}`).toContain(w.replace('~', ''))
    }
  })
  it('поправки применены: после k и ŋ нет суффикса -na', () => {
    for (const p of library) for (const w of wordsOf(p.parts)) expect(w).not.toMatch(/(k|kʼ|kʰ|ŋ)-na(-|$)/)
  })
})
