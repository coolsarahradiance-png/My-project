import { describe, expect, it } from 'vitest'
import { glossOf } from '../src/core/gloss'
import type { ItemId } from '../src/core/types'
import { allPhrases } from '../src/course/course'
import { rules } from '../src/course/rules'
import { topics } from '../src/course/topics'
import { gap, guessOptions, similarPairs } from '../src/engine/extra'
import { answer, finish, newState, preview, reviewTasks, start, upgrade, type ItemState, type State } from '../src/engine/lesson'
import { grade, isDue } from '../src/engine/memory'
import { p, seeded } from './helpers'

const order = topics.flatMap(t => t.content?.order ?? [])
/** Ученица, которая давно прошла первые темы; `due` – когда всё пора повторить. */
function learned(upTo: number, due: number): State {
  const items: Record<string, ItemState> = {}
  const memo = { due, last: 1, stability: 5, difficulty: 5, reps: 2, lapses: 0 }
  for (const t of topics.slice(0, upTo)) for (const i of t.content!.order) items[i] = { day: 1, session: 1, rung: 4, ok: 0, last: 1, u: memo, s: memo }
  return { ...newState(), items, talks: topics.slice(0, upTo).map(t => t.id), rules: rules.filter(r => r.topic <= upTo).map(r => r.id), count: 500, sessions: 9, lastDay: due - 1 }
}
const run = (s: State, day: number, ok: () => boolean) => {
  const rng = seeded(3)
  const kinds: string[] = []
  s = start(s, day, rng)
  while (s.session!.current) { kinds.push(s.session!.current.kind); s = answer(s, ok(), 12000, day, rng) }
  return { s: finish(s), kinds }
}

describe('повторение', () => {
  it('после верных ответов промежуток растёт, после ошибки – сокращается', () => {
    let m = grade(undefined, 0, 'good')
    const gaps: number[] = []
    for (let i = 0; i < 4; i++) { gaps.push(m.due - m.last); m = grade(m, m.due, 'good') }
    expect([...gaps].sort((a, b) => a - b)).toEqual(gaps)
    expect(gaps[3]).toBeGreaterThan(gaps[0]! * 5)
    const day = m.due
    expect(grade(m, day, 'again').due - day).toBeLessThan(m.due - m.last)
    expect(grade(m, day, 'again').lapses).toBe(1)
    expect(grade(m, day, 'hard').due).toBeLessThan(grade(m, day, 'good').due)
  })
  it('в один день карточка не возвращается дважды', () => {
    const m = grade(undefined, 5, 'good')
    expect(isDue(m, 5)).toBe(false)
    expect(grade(m, 5, 'good')).toEqual(m)
    expect(grade(m, 5, 'again').due).toBe(6)
  })
  it('«понимаю» и «могу сказать» – разные карточки', () => {
    const rng = seeded(4)
    let s = newState()
    for (let day = 1; day < 4; day++) {
      s = start(s, day, rng)
      while (s.session!.current) s = answer(s, true, 12000, day, rng)
      s = finish(s)
    }
    const all = Object.values(s.items)
    expect(all.some(v => v.u && !v.s)).toBe(true)
    expect(all.some(v => v.u && v.s)).toBe(true)
    for (const v of all) { expect(!!v.u).toBe(v.rung >= 2); expect(!!v.s).toBe(v.rung >= 4) }
  })
  it('если повторений больше, чем на занятие, нового в этот день нет – даже во втором занятии', () => {
    let s: State = { ...learned(5, 20), minutes: 5 }
    expect(reviewTasks(s, 20)).toBeGreaterThan(23)
    expect(preview(s, 20).line).toContain('только повторение')
    for (let n = 0; n < 4; n++) {
      const r = run(s, 20, () => true)
      expect(r.kinds).not.toContain('see')
      expect(r.kinds).not.toContain('guess')
      s = r.s
    }
    expect(reviewTasks(s, 20)).toBe(0)
    expect(run(s, 21, () => true).kinds).toContain('see')
  })
  it('если повторений немного, новое есть', () => {
    const s = learned(5, 20)
    for (const i of order.slice(0, 80)) if (s.items[i]) s.items[i] = { ...s.items[i]!, u: { ...s.items[i]!.u!, due: 90 }, s: { ...s.items[i]!.s!, due: 90 } }
    expect(run(s, 20, () => true).kinds).toContain('see')
  })
  it('после недели перерыва – лёгкое занятие: без нового и без ввода руками', () => {
    const { kinds } = run({ ...learned(5, 20), lastDay: 10 }, 20, () => true)
    for (const k of ['see', 'guess', 'type', 'rule', 'pair']) expect(kinds).not.toContain(k)
    expect(kinds.length).toBeGreaterThan(20)
  })
  it('забытой считается только та часть, которая подвела', () => {
    const s0 = start(learned(5, 20), 20, seeded(3))
    const phrase = p('βina-ŋe-ni-ap-kʷa')
    const s: State = { ...s0, session: { ...s0.session!, current: { kind: 'type', item: 'w:βina', phrase } } }
    const after = answer(s, { ok: false, item: 'v:kʷa' }, 9000, 20, seeded(3))
    expect(after.items['v:kʷa']!.s!.lapses).toBe(1)
    expect(after.items['w:βina']!.s).toEqual(s.items['w:βina']!.s)
    const right = answer(s, true, 9000, 20, seeded(3))
    for (const i of ['w:βina', 'v:ŋe', 'v:ni', 'v:ap', 'v:kʷa']) expect(right.items[i]!.s!.due, i).toBeGreaterThan(20)
  })
  it('прежний прогресс переносится: ничего не теряется', () => {
    const { pairs: _p, restDay: _r, own: _o, ...rest } = newState()
    const old = { ...rest, version: 1 as const, talks: [1], count: 90, items: {
      'v:ap': { day: 5, session: 1, rung: 4 as const, ok: 0, last: 3 }, 'v:ik': { day: 5, session: 1, rung: 1 as const, ok: 1, last: 4 },
    } }
    const s = upgrade(old)
    expect(s).toMatchObject({ version: 2, talks: [1], count: 90, pairs: {}, own: [], items: { 'v:ap': { rung: 4, day: 5 }, 'v:ik': { rung: 1, ok: 1 } } })
    expect(s.items['v:ap']!.u!.due).toBeGreaterThan(5)
    expect(s.items['v:ap']!.s).toBeDefined()
    expect(s.items['v:ik']!.u).toBeUndefined()
    expect(upgrade(s)).toBe(s)
  })
})

describe('новые задания', () => {
  it('в пропуск подходит ровно одна часть', () => {
    const g = gap(p('meθa-ni-ap-kʷa'), 'v:ap', ['w:meθa', 'v:ni', 'v:ap', 'v:ik', 'v:im', 'v:kʷa'], allPhrases, seeded(1))!
    expect(g.hole).toBe(2)
    expect(g.options).toContain('v:ap')
    expect(new Set(g.options).size).toBe(g.options.length)
    // «в парке» и «на столе»: по-русски предлог зависит от слова, поэтому вместе их не даём
    for (let n = 0; n < 20; n++)
      expect(gap(p('neβa-ni-ap mikʷe-na-ŋa'), 'n:ŋa', order, allPhrases, seeded(n))!.options).not.toContain('n:nam')
  })
  it('у догадки ровно одно верное значение', () => {
    for (const i of ['w:mapim', 'w:meθakam', 'w:θapapiŋ', 'w:mimam'] as ItemId[]) for (let n = 0; n < 10; n++) {
      const o = guessOptions(i, seeded(n))
      expect(o).toHaveLength(4)
      expect(o.filter(x => x === glossOf(i))).toHaveLength(1)
    }
  })
  it('похожие слова тем 1–10 попадают в упражнение на различение', () => {
    const names = similarPairs(order).map(x => x.join(' '))
    expect(names).toEqual(expect.arrayContaining(['w:kʼa w:kʰa', 'n:pʼa n:pa', 'w:kʰape w:kape']))
  })
})
