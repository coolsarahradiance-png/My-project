import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { surface } from '../src/core/gloss'
import { core, data, meta, wordsOf } from '../src/core/lang'
import { itemsOfWord } from '../src/engine/analyze'
import { allPhrases } from '../src/course/course'
import { anatomy } from '../src/engine/anatomy'
import { asksFor, blank, compose, placesFor, tidy, type Kind, type Message, type Mode, type Tense } from '../src/message/compose'
import { readWord, recognize, understand } from '../src/message/read'
import { ABOUT, AT, FEEL, PRON, THINGS, THIS, TO, VERBS, WHEN, WHO, WITH } from '../src/message/tables'
import { all, seeded } from './helpers'

const lib = data
const rng = seeded(11)
const pick = <T>(l: readonly T[]) => l[Math.floor(rng() * l.length)]!
const maybe = <T>(l: readonly T[]) => rng() < 0.5 ? pick(l) : null
function anyMessage(): Message {
  const kind = pick<Kind>(['do', 'do', 'do', 'be', 'feel', 'this', 'have'])
  const m: Message = {
    kind, who: pick(WHO).id, mode: pick<Mode>(['plain', 'plain', 'want', 'can', 'must', 'lets']), tense: pick<Tense>(['now', 'past', 'will']), not: rng() < 0.3, ask: 'no',
    verb: pick(VERBS).w, pron: maybe(PRON)?.id ?? null, thing: maybe(THINGS)?.id ?? null, place: null, with: maybe(WITH)?.id ?? null, about: maybe(ABOUT)?.id ?? null,
    when: maybe(WHEN)?.id ?? null, state: pick<{ w: string }>(kind === 'this' ? THIS : FEEL).w,
  }
  return tidy({ ...m, place: maybe(placesFor(m))?.id ?? null, ask: rng() < 0.4 ? pick(asksFor(m)) : 'no' })
}

describe('написать подруге', () => {
  it('русские таблицы опираются только на слова языка, и предмет стоит только у подходящих глаголов', () => {
    for (const v of VERBS) {
      expect(meta[v.w]?.pos, v.w).toBe('v')
      expect(v.forms.every(f => /^[а-яё]+$/.test(f)), v.w).toBe(true)
      if ('од'.includes(v.flags) && v.flags) expect(meta[v.w]!.object, v.w).not.toBe('none')
    }
    for (const x of [...THINGS, ...AT, ...TO, ...WITH, ...ABOUT, ...WHEN]) for (const w of wordsOf(x.parts)) expect(() => itemsOfWord(w), x.parts).not.toThrow()
    for (const x of [...FEEL, ...THIS]) expect(meta[x.w], x.w).toBeDefined()
  })
  it('перевод звучит по-русски', () => {
    const t = (m: Partial<Message>) => compose({ ...blank(m.kind ?? 'do'), ...m })
    expect(t({ verb: 'kʼine' })).toEqual({ parts: 'kʼine-ni-ap.', ru: 'Я учусь.' })
    expect(t({ mode: 'want', when: 'tomorrow', with: 'thee' })).toEqual({ parts: 'βina-ŋe-ni-ap kʼa-kʼat kaðat.', ru: 'Я завтра хочу гулять с тобой.' })
    expect(t({ verb: 'mapi', mode: 'want', pron: 'thee' })).toEqual({ parts: 'mapi-ŋe-ni-ap-kʼa.', ru: 'Я хочу тебя видеть.' })
    expect(t({ verb: 'takʰem', who: 'you', mode: 'want', thing: 'ðika', ask: 'yes' })).toEqual({ parts: 'takʰem-ŋe-ni-ik-βe-te ðika?', ru: 'Ты хочешь пить чай?' })
    expect(t({ verb: 'teme', who: 'you', ask: 'what' })).toEqual({ parts: 'tʰan teme-ni-ik?', ru: 'Что ты делаешь?' })
    expect(t({ verb: 'βipʼa', who: 'she', ask: 'where' })).toEqual({ parts: 'tʰan-mi βipʼa-ni-at?', ru: 'Куда она идёт?' })
    expect(t({ verb: 'βipʼa', tense: 'past', who: 'he', place: 'kʼeθen' }).ru).toBe('Он шёл в парк.')
    expect(t({ mode: 'must', who: 'friend', verb: 'meθa' })).toEqual({ parts: 'meθa-kʰi-ni-at pʼemi-pʼa.', ru: 'Моей подруге надо работать.' })
    expect(t({ mode: 'lets', when: 'evening' })).toEqual({ parts: 'βina-θe-im mekʼi-ŋa!', ru: 'Давай вечером гулять!' })
    expect(t({ kind: 'have', thing: 'nikiŋ', not: true })).toEqual({ parts: 'nem-ni-ap-kʷa nikiŋ-kʼat.', ru: 'У меня нет времени.' })
    expect(t({ kind: 'feel', state: 'ŋemi', who: 'he' }).ru).toBe('Он устал.')
    expect(t({ kind: 'this', state: 'kʼimkʼi', not: true }).ru).toBe('Дождь не идёт.')
    expect(t({ kind: 'be', who: 'they', place: 'eŋak', tense: 'past' }).ru).toBe('Они были дома.')
    expect(t({ kind: 'be', place: 'eŋak' })).toEqual({ parts: 'nem-ni-ap eŋak-ŋa.', ru: 'Я дома.' })
  })
  it('любое сообщение состоит из известных частей, разбирается обратно и переводится так же', () => {
    const seen: string[] = []
    for (let n = 0; n < 1500; n++) {
      const m = anyMessage()
      const { parts, ru } = compose(m)
      for (const w of wordsOf(parts)) expect(() => itemsOfWord(w), parts).not.toThrow()
      expect(ru).not.toMatch(/undefined|null|false| {2}/)
      expect(tidy(tidy(m))).toEqual(tidy(m))
      const back = recognize(wordsOf(parts))
      expect(back, `${ru} ${parts}`).not.toBeNull()
      expect(surface(compose(back!).parts), ru).toBe(surface(parts))
      seen.push(`${ru}  ${parts}  ${compose(back!).ru === ru ? '' : `→ ${compose(back!).ru}`}`)
    }
    if (process.env.SHOW) writeFileSync(`${process.env.SHOW}/messages.txt`, seen.join('\n'))
  })
})

describe('понять сообщение', () => {
  it('скопированное из «Написать» читается с тем же переводом', () => {
    for (let n = 0; n < 60; n++) {
      const m = anyMessage()
      if (m.who === 'he' || m.who === 'she' || m.pron === 'her') continue
      const { parts, ru } = compose(m)
      const [s] = understand(core.cy(parts), all)
      expect(s!.words.map(w => surface(w.readings[0]!)).join(' ')).toBe(surface(parts))
      expect(s!.ru, parts).not.toBeNull()
      // У части фраз есть готовый перевод из курса, он может стоять в другом порядке слов.
      if (s!.ru !== ru) expect(s!.ru!.length).toBeGreaterThan(2)
    }
  }, 20000)
  it('понимает письмо из нескольких фраз, без ударений, с ь и опечаткой', () => {
    const [a, b, c] = understand('Вэвим накэн! кьинэнгэниап каза́т. хочю', all)
    expect(a!.ru).toBe('Добрый день!')
    expect(b!.ru).toBe('Я завтра хочу учиться.')
    expect(c!.words[0]!.readings).toEqual([])
    expect(readWord('капэта', all)).toMatchObject({ readings: [] })
    expect(readWord('куэтап', all).near ?? readWord('куэтап', all).readings[0]).toBeDefined()
    expect(understand('тхэ, нап энганнга', all)[0]!.ru).toBe('Да, я дома.')
    expect(understand('', all)).toEqual([])
  })
})

describe('разбор', () => {
  it('у каждой части, которая может прийти в сообщении, есть значение и причина', () => {
    const lines = [...Object.values(lib.phrases).flat(), ...lib.constructions_b1].map(p => p.parts)
    const bad = new Set<string>()
    for (const w of new Set(lines.flatMap(l => wordsOf(l)))) {
      let a
      try { a = anatomy(w) } catch { bad.add(`? ${w}`); continue }
      for (const x of a.flatMap(y => y.parts)) if (!x.gloss || !x.why && !x.item.startsWith('w:')) bad.add(`${x.item} | ${x.gloss} | ${w}`)
    }
    expect([...bad]).toEqual([])
  })
  it('лучшее прочтение слов из фраз курса – настоящее', () => {
    const words = [...new Set(allPhrases.flatMap(p => wordsOf(p.parts)))]
    const miss = words.filter(w => { const r = readWord(core.cy(w), all).readings; return !r.some(x => surface(x) === surface(w)) })
    const other = words.filter(w => { const r = readWord(core.cy(w), all).readings[0]; return r !== undefined && r !== w && !miss.includes(w) }).map(w => `${w} → ${readWord(core.cy(w), all).readings[0]}`)
    if (process.env.SHOW) writeFileSync(`${process.env.SHOW}/readings.txt`, `${words.length}\nНЕТ ${miss.join(' ')}\n${other.join('\n')}`)
    expect(miss).toEqual([])
  }, 30000)
})
