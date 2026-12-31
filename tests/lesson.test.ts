import { describe, expect, it } from 'vitest'
import { surface } from '../src/core/gloss'
import { core } from '../src/core/lang'
import type { ItemId, Phrase } from '../src/core/types'
import { all, p, seeded, written } from './helpers'
import { allPhrases } from '../src/course/course'
import { checkBuilt, checkTyped } from '../src/engine/check'
import { answer, finish, newState, preview, start, type State } from '../src/engine/lesson'
import { assembled, syllables, tilesOf } from '../src/engine/tiles'


describe('занятия', () => {
  it('в день не больше заданного числа новых вещей, даже за несколько занятий', () => {
    const rng = seeded(5)
    let s: State = { ...newState(), perDay: 3 }
    for (let n = 0; n < 4; n++) {
      s = start(s, 10, rng)
      while (s.session!.current) s = answer(s, true, 12000, 10, rng)
      s = finish(s)
    }
    const seen = Object.keys(s.items) as ItemId[]
    expect(seen.filter(i => !['f:nap', 'f:nik'].includes(i))).toHaveLength(3)
  })
  it('после самой первой фразы – выбор перевода, а не сборка', () => {
    for (let n = 1; n < 20; n++) {
      const s = answer(start(newState(), 1, seeded(n)), true, 9000, 1, seeded(n))
      expect(s.session!.current!.kind).toBe('choose')
    }
  })
  it('ошибка возвращает задание через несколько шагов', () => {
    const rng = seeded(6)
    let s = start(newState(), 1, rng)
    const now = () => s.session!.current!
    while (now().kind !== 'choose') s = answer(s, true, 9000, 1, rng)
    const missed = JSON.stringify(now())
    s = answer(s, false, 9000, 1, rng)
    let gap = 0
    while (JSON.stringify(now()) !== missed) { s = answer(s, true, 9000, 1, rng); gap++; expect(gap).toBeLessThan(12) }
    expect(gap).toBeGreaterThanOrEqual(2)
  })
  it('после недели перерыва – без нового', () => {
    const rng = seeded(7)
    let s = start(newState(), 1, rng)
    while (s.session!.current) s = answer(s, true, 9000, 1, rng)
    s = finish(s)
    expect(preview(s, 9).line).toContain('Давно не виделись')
    s = start(s, 9, rng)
    const kind = () => s.session!.current?.kind
    while (kind()) { expect(kind()).not.toBe('see'); s = answer(s, true, 9000, 9, rng) }
  })
  it('время на кнопке считается по реальному темпу', () => {
    expect(preview(newState(), 1).minutes).toBe(10)
    const rng = seeded(8)
    let s = start(newState(), 1, rng)
    const before = preview(s, 1).minutes
    for (let i = 0; i < 20; i++) s = answer(s, true, 12000, 1, rng)
    expect(preview(s, 1)).toMatchObject({ resume: true })
    expect(preview(s, 1).minutes).toBeLessThan(before)
  })
})

describe('проверка ответа', () => {
  const learn = p('kʼine-ni-ap')
  it('принимает русские буквы, транскрипцию, без ударений, ь и апостроф, знаки и слитное написание', () => {
    for (const t of ['къинэниап', 'Кьинэниап!', "к'инениап", 'къинэ́ниап', 'kʼineniap', "k'ineniap", 'къинэ ниап', ' къинэниап. '])
      expect(checkTyped(learn, t, allPhrases, all), t).toEqual({ ok: true })
  })
  it('каждую фразу тем можно ввести и по-русски, и транскрипцией', () => {
    for (const t of written) for (const [parts, ru] of t.content!.phrases) {
      expect(checkTyped({ parts, ru }, core.cy(parts), allPhrases, all).ok, ru).toBe(true)
      expect(checkTyped({ parts, ru }, surface(parts), allPhrases, all).ok, ru).toBe(true)
    }
  })
  it('описку прощает, а другое слово – нет', () => {
    expect(checkTyped(learn, 'кинэниап', allPhrases, all)).toEqual({ ok: true, note: 'typo' })
    expect(checkTyped(learn, 'къинэниик', allPhrases, all)).toMatchObject({ ok: false, item: 'v:ap' })
  })
  it('объясняет, какая часть не та', () => {
    const bad = checkTyped(learn, 'къинэниим', allPhrases, all)
    expect(bad.ok ? '' : bad.hint).toBe('Здесь нужно -ап «я», а у тебя -им «мы».')
    const no = checkTyped(p('meθa-ni-ap-kʷa'), 'мэсаниап', allPhrases, all)
    expect(no.ok ? '' : no.hint).toBe('Не хватает части -куа «не».')
    expect(checkTyped(learn, 'qwerty', allPhrases, all).ok).toBe(false)
    expect(checkTyped(learn, '', allPhrases, all).ok).toBe(false)
  })
  it('в подсказке не называет часть, которую ещё не объясняли', () => {
    const bad = checkBuilt(p('tipan-ni-at kʰape-pʼa'), { parts: 'tipan-ni-at', surface: 'tipanniat', text: '' }, allPhrases, false, () => false)
    expect(bad.ok ? '' : bad.hint).toBe('Посмотри на слово кхапэ́пъа.')
    const typed = checkTyped(p('βeβim naken'), 'вэвим меки', allPhrases, () => false)
    expect(typed.ok ? '' : typed.hint).not.toContain('«солнце')
  })
  it('в сборке из слогов отличает нехватку от порядка', () => {
    const t = tilesOf('βeβim-ni-ik', () => false)
    const say = (list: typeof t) => { const v = checkBuilt(p('βeβim-ni-ik'), assembled(list), allPhrases, true, all); return v.ok ? '' : v.hint }
    expect(say(t)).toBe('')
    expect(say(t.slice(0, -1))).toBe('Не хватает слога.')
    expect(say([...t].reverse())).toBe('Слоги стоят в другом порядке.')
  })
  it('верное по смыслу, но другое – засчитывает', () => {
    const list: Phrase[] = [{ parts: 'kʼine-ni-ap', ru: 'Я учусь.', source: '' }, { parts: 'kʼine-ni-ap nana', ru: 'Я учусь', source: '' }]
    expect(checkTyped(list[0]!, 'къинэниап нана', list, all)).toEqual({ ok: true, note: 'other' })
  })
  it('собранное не по порядку получает понятную подсказку', () => {
    const tiles = tilesOf('kʼine-ni-ap', () => true)
    expect(tiles.map(t => t.text)).toEqual(['къинэ́', '-ни', '-ап'])
    const bad = checkBuilt(learn, assembled([tiles[0]!, tiles[2]!, tiles[1]!]), allPhrases, false, all)
    expect(bad.ok).toBe(false)
    expect(checkBuilt(learn, assembled([tiles[1]!, tiles[0]!, tiles[2]!]), allPhrases, false, all).ok).toBe(false)
  })
})

describe('плитки', () => {
  it('слоги складываются обратно в слово, и русская запись не меняется', () => {
    for (const x of ['βeβim-ni-ik', 'kʼine-ni-ap', 'tʼika-ni-ap-kʼa-kʷa', 'epiŋ-ni-ap', 'anam-ða'])
      expect(syllables(x).join('')).toBe(surface(x))
    expect(syllables('βeβim-ni-ik').map(s => core.cy(s))).toEqual(['вэ', 'вин', 'ни', 'ик'])
  })
  it('незнакомые части не показываются: слово остаётся целым', () => {
    const know = new Set<ItemId>(['c:pʼaβi-ni-ap-kʼa', 'v:ni', 'v:ap'])
    expect(tilesOf('nem-ni-ap pʼaβi-ni-ap-kʼa', i => know.has(i)).map(t => t.kind)).toEqual(['word', 'word'])
  })
})
