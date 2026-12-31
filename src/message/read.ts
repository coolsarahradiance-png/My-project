import { glossOf, surface } from '../core/gloss'
import { core, data, meta, stripPunct, wordsOf } from '../core/lang'
import type { ItemId, Phrase } from '../core/types'
import { allPhrases } from '../course/course'
import { itemsOfWord, type Knows } from '../engine/analyze'
import { anatomy, literal } from '../engine/anatomy'
import { bareWords, distance } from '../engine/check'
import { blank, compose, type Ask, type Kind, type Message, type Mode, type Tense } from './compose'
import { ABOUT, AT, FEEL, PRON, THINGS, THIS, TO, VERBS, WHEN, WHO, WITH } from './tables'

export interface ReadWord { text: string; readings: string[]; near?: string }
export interface Sentence { text: string; words: ReadWord[]; ru: string | null; exact: boolean; sexless: boolean }

/** Все прочтения одного слова: части через дефис, самое вероятное первым. */
export function readWord(text: string, knows: Knows): ReadWord {
  const sounds = core.parseCyrillicOrIpa(text)
  if (!sounds?.length) return { text, readings: [] }
  const whole = sounds.join('')
  const found = new Set<string>()
  for (const r of core.parse(sounds)) {
    const parts = (r[0]![1].startsWith('часто: ') ? '~' : '') + r.map(x => x[0]).join('-')
    try { if (core.join(parts).join('') === whole) { itemsOfWord(parts); found.add(parts) } } catch { /* такого разбора у нас нет */ }
  }
  const rank = (p: string) => {
    const items = itemsOfWord(p)
    return items.filter(i => !knows(i) && i !== 'g:pred').length * 3 + (common.has(p) ? 0 : 2) + p.split('-').length + (meta[p.replace('~', '').split('-')[0]!]?.level === 2 ? 2 : 0)
  }
  const readings = [...found].sort((a, b) => rank(a) - rank(b))
  return readings.length ? { text, readings } : { text, readings, ...closest(sounds) }
}
const common = new Set(allPhrases.flatMap(p => wordsOf(p.parts)))
const forms = [...new Set([...common, ...Object.keys(core.D).filter(w => !w.includes(' '))])].map(p => ({ p, s: core.join(p) }))
/** Для слова с опиской – самое похожее из известных. */
function closest(sounds: string[]): { near?: string } {
  if (sounds.length < 3) return {}
  const hit = forms.find(f => Math.abs(f.s.length - sounds.length) <= 1 && distance(sounds, f.s) === 1)
  return hit ? { near: hit.p } : {}
}

const said = new Map<string, Phrase>()
for (const p of allPhrases) if (!said.has(surface(p.parts))) said.set(surface(p.parts), p)
const sameSurface = (a: string, b: string) => surface(a) === surface(b)

/** Обратный ход: из частей – сообщение, которое их даёт. Ответ верен, только если фраза собирается точно такой же. */
export function recognize(words: readonly string[]): Message | null {
  const target = words.join(' ')
  const hit = (m: Message) => sameSurface(compose(m).parts, target)
  let rest = [...words]
  let asks: Ask[] = ['no']
  const front = rest[0]
  if (rest.slice(0, 2).join(' ') === 'tʰan naken' && rest.length > 2) { asks = ['when']; rest = rest.slice(2) }
  else if (front === 'pan') { asks = ['who', 'whom']; rest = rest.slice(1) }
  else if (front === 'tʰan') { asks = ['what']; rest = rest.slice(1) }
  else if (front === 'tʰan-ŋa' || front === 'tʰan-mi' || front === 'tʰaŋŋa' || front === 'tʰammi') { asks = ['where']; rest = rest.slice(1) }
  else if (front === 'tʰan-tip' || front === 'tʰantip') { asks = ['why']; rest = rest.slice(1) }
  else if (front === 'tʰan-θip') { asks = ['about']; rest = rest.slice(1) }
  if (!rest.length) return null
  const [root, ...tail] = rest[0]!.split('-') as [string, ...string[]]
  if (tail.includes('te') && asks[0] === 'no') asks = ['yes']
  const has = (s: string) => tail.includes(s)
  const mode: Mode = has('θe') ? 'lets' : has('ŋe') ? 'want' : has('tʼa') ? 'can' : has('kʰi') ? 'must' : 'plain'
  const tense: Tense = has('a') ? 'past' : has('βi') ? 'will' : 'now'
  const at = tail.findIndex(s => WHO.some(w => w.suffix === s))
  if (at < 0) return null
  const pron = PRON.find(p => p.suffix === tail[at + 1])?.id ?? null
  const kinds: Kind[] = root === 'nem' ? ['be', 'have'] : [
    ...(VERBS.some(v => v.w === root) ? ['do'] as Kind[] : []), ...(THIS.some(x => x.w === root) ? ['this'] as Kind[] : []), ...(FEEL.some(x => x.w === root) ? ['feel'] as Kind[] : []),
  ]
  const others = rest.slice(1)
  for (const kind of kinds) {
    const base: Message = { ...blank(kind), mode, tense, not: has('kʷa'), pron, thing: null, place: null, when: null, ...(kind === 'do' ? { verb: root } : { state: root }) }
    for (const ask of asks) for (const who of WHO.filter(w => w.suffix === tail[at])) {
      const m: Message = { ...base, ask, who: who.id }
      const left = [...others]
      if (who.parts) { if (left[0] !== who.parts) continue; left.shift() }
      let ok = true
      for (const w of left) {
        const thing = THINGS.find(x => x.parts === w || kind === 'have' && `${x.parts}-kʼat` === w)
        const place = [...TO, ...AT].find(x => x.parts === w), withWhom = WITH.find(x => x.parts === w)
        const about = ABOUT.find(x => x.parts === w), when = WHEN.find(x => x.parts === w)
        if (thing && !m.thing && (kind === 'do' || kind === 'have')) { m.thing = thing.id; if (kind === 'do') m.pron = null }
        else if (when && !m.when) m.when = when.id
        else if (withWhom && !m.with) m.with = withWhom.id
        else if (about && !m.about) m.about = about.id
        else if (place && !m.place) m.place = place.id
        else ok = false
      }
      if (ok && hit(m)) return m
    }
  }
  return null
}

const variants = (words: ReadWord[]): string[][] => words.reduce<string[][]>((all, w) => all.flatMap(a => w.readings.map(r => [...a, r])).slice(0, 24), [[]])

/** Перевод части предложения; null – целиком перевести не умеем. */
function translate(words: ReadWord[]): { ru: string; sexless: boolean } | null {
  if (!words.length || words.some(w => !w.readings.length)) return null
  const known = said.get(words.map(w => core.join(w.readings[0]!).join('')).join(' '))
  if (known) return { ru: known.ru, sexless: words.some(w => /-(at|βe)(-|$)/.test(w.readings[0]!)) }
  for (const v of variants(words)) {
    const m = recognize(v)
    if (m) return { ru: compose(m).ru, sexless: m.who === 'she' && m.kind !== 'this' && m.ask !== 'who' || m.pron === 'her' }
  }
  const only = words.length === 1 && wordsOf(words[0]!.readings[0]!)[0]!
  return only && !only.includes('-') ? { ru: glossOf(`w:${only}`), sexless: false } : null
}

const SOUND = new Map(Object.entries(data.script.letters).map(([sound, letter]) => [letter, sound]))
/** Монгольские буквы – в транскрипцию: один знак – один звук. Остальное не трогаем. */
export const fromMongolian = (t: string) =>
  [...t].map(c => SOUND.get(c) ?? c).join('').replace(/᠂/g, ',').replace(/᠃/g, '.').replace(/[\u180b-\u180e\u200c\u200d]/g, '')

/** Разбирает сообщение: фразы, слова, части. */
export function understand(raw: string, knows: Knows): Sentence[] {
  const text = fromMongolian(raw)
  return (text.match(/[^.!?…\n]+[.!?…]*/g) ?? []).map(s => s.trim()).filter(s => bareWords(s).length).map(s => {
    const end = s.match(/[.!?…]+$/)?.[0] ?? ''
    const clauses = s.split(/[,;:]/).map(c => bareWords(c).map(w => readWord(w, knows))).filter(c => c.length)
    const words = clauses.flat()
    const whole = translate(words)
    const pieces = whole ? [whole] : clauses.map(translate)
    const exact = pieces.every(Boolean)
    // Лучшее прочтение – то, из которого сложился перевод.
    for (const c of whole ? [words] : clauses) {
      const best = c.every(w => w.readings.length) ? variants(c).find(v => recognize(v)) : undefined
      const known = c.every(w => w.readings.length) && said.get(c.map(w => core.join(w.readings[0]!).join('')).join(' '))
      const pick = known ? wordsOf(known.parts) : best
      if (pick) c.forEach((w, i) => { w.readings = [pick[i]!, ...w.readings.filter(r => r !== pick[i])] })
    }
    const join = pieces.map((p, i) => p && (i ? lower(p.ru) : p.ru.charAt(0).toUpperCase() + p.ru.slice(1)).replace(/[.!?]+$/, '')).join(', ')
    return { text: s, words, exact, ru: exact ? (whole?.ru ?? join + (end || '.')) : null, sexless: pieces.some(p => p?.sexless) }
  })
}
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
/** «учиться + сейчас + я» для каждого слова. */
export const literally = (parts: string) => anatomy(parts).map(literal).join(' ')
export const itemsToLearn = (parts: string): ItemId[] => itemsOfWord(stripPunct(parts)).filter(i => i.startsWith('w:'))
