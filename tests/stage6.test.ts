import { describe, expect, it } from 'vitest'
import { core, data, meta, mongolian } from '../src/core/lang'
import { topics } from '../src/course/topics'
import { newState, preview, start } from '../src/engine/lesson'
import { nextWords } from '../src/engine/own'
import { closeLesson, GROUPS, lettersIn, nextLetters, readable, readsScript, scriptLesson, type Letters } from '../src/engine/script'
import { understand } from '../src/message/read'
import { seeded as lcg } from './helpers'

describe('монгольское письмо', () => {
  it('каждая буква встречается в дорожке один раз, по 2–3 за шаг', () => {
    expect(GROUPS.flat().sort()).toEqual(Object.keys(data.script.letters).sort())
    for (const g of GROUPS) { expect(g.length).toBeGreaterThanOrEqual(2); expect(g.length).toBeLessThanOrEqual(3) }
  })
  it('дорожка проходится до конца: в заданиях только знакомые буквы, у каждой новой есть слово', () => {
    let known: Letters = {}, day = 100
    const rng = lcg(5)
    while (nextLetters(known).length) {
      const { fresh, tasks } = scriptLesson(known, day, true, rng)
      const all = [...Object.keys(known), ...fresh]
      for (const t of tasks) {
        for (const x of lettersIn(t)) expect(all).toContain(x)
        if (t.kind === 'see') { expect(t.word).toBeTruthy(); expect(core.seg(t.word)).toContain(t.sound) }
        else {
          expect(t.options).toContain(t.kind === 'read' ? t.word : t.sound)
          expect(new Set(t.options).size).toBe(t.options.length)
          expect(t.options.length).toBeGreaterThan(1)
        }
      }
      known = closeLesson(known, fresh, tasks, new Set(), day++)
      expect(day).toBeLessThan(120)
    }
    expect(Object.keys(known)).toHaveLength(19)
  })
  it('ошибка возвращает букву завтра, без новых букв остаётся повторение', () => {
    const { fresh, tasks } = scriptLesson({}, 100, true, lcg(1))
    const l = closeLesson({}, fresh, tasks, new Set(['a']), 100)
    expect(l['a']!.due).toBe(101)
    expect(scriptLesson(l, 100, false, lcg(1)).fresh).toEqual([])
    expect(readable(['a', 'n']).every(w => /^[an]+$/.test(w))).toBe(true)
  })
  it('во фразе письмо видно, только если все буквы знакомы', () => {
    expect(readsScript('nem-ni-ap', [])).toBe(false)
    expect(readsScript('nem-ni-ap', ['n', 'a'])).toBe(false)
    expect(readsScript('nem-ni-ap', ['n', 'a', 'p'])).toBe(true)
  })
  it('сообщение монгольскими буквами читается так же, как транскрипция', () => {
    const said = 'nem-ni-ap eŋak-ŋa. kʼaðe nem-ni-at θeteθa?'
    const all = () => true
    expect(understand(mongolian(said), all).map(s => s.ru)).toEqual(understand('nap eŋaŋŋa. kʼaðe nat θeteθa?', all).map(s => s.ru))
  })
})

describe('после всех тем', () => {
  const done = { ...newState(), talks: topics.map(t => t.id) }
  it('слова берутся из словаря: сначала основные, потом остальные', () => {
    const s = start(done, 100, lcg(2))
    expect(s.own).toHaveLength(7)
    expect(s.own.every(i => meta[i.slice(2)]!.level === 1)).toBe(true)
    expect(preview(done, 100).line).toContain('Все темы пройдены')
    const main = new Set(Object.keys(meta).filter(w => meta[w]!.level === 1).map(w => `w:${w}`))
    const later = nextWords(i => main.has(i), 5)
    expect(later).toHaveLength(5)
    expect(later.every(i => meta[i.slice(2)]!.level === 2)).toBe(true)
  })
  it('пока темы не пройдены, словарь сам ничего не добавляет', () => {
    expect(start(newState(), 100, lcg(2)).own).toEqual([])
  })
})
