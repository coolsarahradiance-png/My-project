import type { ItemId } from '../core/types'
import { wordsOf } from '../core/lang'
import { itemsOfWord, type Knows } from '../engine/analyze'
import { ABOUT, AT, FEEL, pastOf, PRON, THINGS, THIS, TO, VERBS, WHEN, WHO, WITH, type Verb, type Who } from './tables'

export type Kind = 'do' | 'be' | 'feel' | 'this' | 'have'
export type Mode = 'plain' | 'want' | 'can' | 'must' | 'lets'
export type Tense = 'now' | 'past' | 'will'
export type Ask = 'no' | 'yes' | 'who' | 'what' | 'whom' | 'where' | 'why' | 'when' | 'about'
/** Одна фраза сообщения. Лишнее для своего вида просто не используется. */
export interface Message {
  kind: Kind; who: string; mode: Mode; tense: Tense; not: boolean; ask: Ask
  verb: string; pron: string | null; thing: string | null; place: string | null; with: string | null; about: string | null; when: string | null
  state: string
}
export const blank = (kind: Kind = 'do'): Message => ({
  kind, who: 'i', mode: 'plain', tense: 'now', not: false, ask: 'no', verb: 'βina', pron: null, thing: kind === 'have' ? 'ðika' : null,
  place: kind === 'be' ? 'eŋak' : null, with: null, about: null, when: null, state: kind === 'this' ? 'kʰimi' : 'pʼime',
})

const by = <T extends { id: string }>(list: readonly T[], id: string | null) => list.find(x => x.id === id) ?? null
const verbOf = (m: Message): Verb => VERBS.find(v => v.w === m.verb)!
const moves = (m: Message) => m.kind === 'do' && verbOf(m).flags === 'к'
export const placesFor = (m: Message) => moves(m) ? TO : AT

/** Убирает то, что вместе не говорят: «давай» без «мы», предмет у «спать», «вчера» в будущем. */
export function tidy(x: Message): Message {
  const m = { ...x }
  const flags = m.kind === 'do' ? verbOf(m).flags : ''
  if (m.kind !== 'do') m.mode = 'plain'
  if (m.kind !== 'do' && m.kind !== 'be' || m.mode === 'want' && m.tense === 'will') m.tense = 'now'
  if (m.mode === 'lets') { m.who = 'we'; m.not = false; m.ask = 'no'; m.tense = 'now' }
  if (m.kind === 'this') m.who = 'she'
  if (!asksFor(m).includes(m.ask)) m.ask = 'no'
  if (m.ask === 'who') m.who = 'she'
  if (flags !== 'о' && flags !== 'д') m.pron = null
  if (flags !== 'о' && m.kind !== 'have') m.thing = null
  if (m.kind === 'have') m.thing = THINGS.some(t => t.id === m.thing && t.use.includes('е')) ? m.thing : 'ðika'
  if (m.kind === 'do' && m.thing && !THINGS.some(t => t.id === m.thing && t.use.includes('о'))) m.thing = null
  if (m.ask === 'what' || m.ask === 'whom') { m.pron = null; m.thing = null }
  if (m.pron && PRON.find(p => p.id === m.pron)!.not.includes(m.who)) m.pron = null
  if (m.pron) m.thing = null
  if (m.thing && m.thing === m.who) m.thing = null
  if (flags !== 'п' || m.ask === 'about' || m.about === 'me' && m.who === 'i' || m.about === 'thee' && m.who === 'you' || m.about === m.who) m.about = null
  if (m.kind !== 'do' && m.kind !== 'be' || m.ask === 'where') m.place = null
  if (m.kind !== 'do' && m.kind !== 'be' || m.with === m.who || m.with === 'me' && m.who === 'i' || m.with === 'thee' && m.who === 'you' || m.with === 'us' && m.who === 'we') m.with = null
  if (m.kind === 'be' && !m.place && !m.with && m.ask !== 'where') m.place = 'eŋak'
  const when = by(WHEN, m.when)
  if (m.kind === 'this' && m.ask !== 'yes' && m.ask !== 'no' || when && !when.tense.includes(m.tense) || m.ask === 'when' || m.kind === 'have' || m.mode === 'lets' && ['often', 'sometimes', 'always'].includes(m.when ?? '')) m.when = null
  return m
}
/** Какие вопросы можно задать. */
export function asksFor(m: Message): Ask[] {
  if (m.mode === 'lets') return ['no']
  if (m.kind === 'this' || m.kind === 'have') return ['no', 'yes']
  if (m.kind === 'feel') return ['no', 'yes', 'who', 'why']
  if (m.kind === 'be') return ['no', 'yes', 'who', 'where', 'why', 'when']
  const f = verbOf(m).flags
  return ['no', 'yes', 'who', ...(f === 'о' ? ['what', 'whom'] as Ask[] : []), ...(f === 'п' ? ['about'] as Ask[] : []), 'where', 'why', 'when']
}
const ASK: Record<Ask, { parts: string; ru: string }> = {
  no: { parts: '', ru: '' }, yes: { parts: '', ru: '' }, who: { parts: 'pan', ru: 'кто' }, what: { parts: 'tʰan', ru: 'что' }, whom: { parts: 'pan', ru: 'кого' },
  where: { parts: 'tʰan-ŋa', ru: 'где' }, why: { parts: 'tʰan-tip', ru: 'почему' }, when: { parts: 'tʰan naken', ru: 'когда' }, about: { parts: 'tʰan-θip', ru: 'о чём' },
}
export const askLabel = (m: Message, a: Ask) =>
  a === 'no' ? 'не вопрос' : a === 'yes' ? 'да или нет?' : `${a === 'where' && moves(m) ? 'куда' : ASK[a].ru}?`
const MODE: Record<Mode, string> = { plain: '', want: 'ŋe', can: 'tʼa', must: 'kʰi', lets: '' }
const TENSE: Record<Tense, string> = { now: 'ni', past: 'a', will: 'βi' }
const WANT = ['хочу', 'хочешь', 'хочет', 'хотим', 'хотите', 'хотят']
const CAN = ['могу', 'можешь', 'может', 'можем', 'можете', 'могут']
const ABLE = ['смогу', 'сможешь', 'сможет', 'сможем', 'сможете', 'смогут']
const WILL = ['буду', 'будешь', 'будет', 'будем', 'будете', 'будут']
const glue = (...x: (string | false | null | undefined)[]) => x.filter(Boolean).join('-')
const say = (...x: (string | false | null | undefined)[]) => x.filter(Boolean).join(' ')
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Строит фразу: части для join и перевод. */
export function compose(raw: Message): { parts: string; ru: string } {
  const m = tidy(raw)
  const who: Who = by(WHO, m.who)!
  const thing = by(THINGS, m.thing), pron = by(PRON, m.pron)
  const place = by(placesFor(m), m.place), withWhom = by(WITH, m.with), about = by(ABOUT, m.about), when = by(WHEN, m.when)
  const isQuestion = m.ask !== 'no'
  const end = m.mode === 'lets' ? '!' : isQuestion ? '?' : '.'
  const no = m.not && 'kʷa'
  const te = m.ask === 'yes' && 'te'
  const q = { ...ASK[m.ask] }
  if (m.ask === 'where' && moves(m)) { q.parts = 'tʰan-mi'; q.ru = 'куда' }
  const done = (parts: string, ru: string) => ({ parts: parts + end, ru: cap(ru) + end })
  const subject = m.ask === 'who' ? '' : who.nom
  const not = m.not && 'не'

  if (m.kind === 'this') {
    const s = THIS.find(x => x.w === m.state) ?? THIS[0]!
    return done(say(glue(s.w, 'ni-at', no, te), when?.parts), say(when?.ru, m.not ? s.neg : s.ru))
  }
  if (m.kind === 'feel') {
    const s = FEEL.find(x => x.w === m.state) ?? FEEL[0]!
    return done(say(q.parts, glue(s.w, 'ni', who.suffix, no, te), who.parts, when?.parts), say(q.ru, subject, when?.ru, not, m.ask === 'who' ? s.m : s[who.sex]))
  }
  if (m.kind === 'have')
    return done(say(glue('nem-ni', who.suffix, no, te), who.parts, `${thing!.parts}-kʼat`), say('у', who.gen, m.not ? 'нет' : 'есть', m.not ? thing!.gen : thing!.ru))
  if (m.kind === 'be') {
    const verb = m.tense === 'past' ? pastOf('была', m.ask === 'who' ? 'm' : who.sex) : m.tense === 'will' ? WILL[who.person] : ''
    return done(say(q.parts, glue('nem', TENSE[m.tense], who.suffix, no, te), who.parts, withWhom?.parts, place?.parts, when?.parts),
      say(q.ru, subject, when?.ru, not, verb, place?.ru, withWhom?.ru))
  }

  const v = verbOf(m)
  const object = pron ? pron.suffix : thing ? 'βe' : ''
  const parts = say(q.parts, glue(v.w, MODE[m.mode], m.mode === 'lets' ? 'θe' : TENSE[m.tense], who.suffix, object, no, te),
    who.parts, thing?.parts, withWhom?.parts, about?.parts, place?.parts, when?.parts)
  const it = pron && (v.flags === 'д' ? pron.dat : pron.ru)
  const tail = [thing?.acc, about?.ru, place?.ru, withWhom?.ru]
  const sex = m.ask === 'who' ? 'm' : who.sex
  if (m.mode === 'lets') return done(parts, say('давай', when?.ru, it, v.inf, ...tail))
  if (m.mode === 'must')
    return done(parts, say(m.ask === 'who' ? 'кому' : say(q.ru, who.dat), when?.ru, not, 'надо', m.tense === 'past' ? 'было' : m.tense === 'will' && 'будет', it, v.inf, ...tail))
  const p = who.person
  const main = m.mode === 'want' ? say(m.tense === 'past' ? pastOf('хотела', sex) : WANT[p], it, v.inf)
    : m.mode === 'can' ? say(m.tense === 'past' ? { f: 'могла', m: 'мог', p: 'могли' }[sex] : m.tense === 'will' ? ABLE[p] : CAN[p], it, v.inf)
    : m.tense === 'past' ? pastOf(v.past, sex) : m.tense === 'will' ? say(WILL[p], it, v.inf) : v.forms[p]
  const early = m.mode === 'plain' && m.tense !== 'will' && it
  return done(parts, say(q.ru, subject, early, when?.ru, not, main, ...tail))
}

export const itemsOfMessage = (m: Message): ItemId[] => [...new Set(wordsOf(compose(m).parts).flatMap(w => itemsOfWord(w)))]
/** Знакомо ли то, что добавит выбор: остальное во фразе уже выбрано. */
export function familiar(now: Message, next: Message, knows: Knows): boolean {
  const have = new Set(itemsOfMessage(now))
  return itemsOfMessage(next).every(i => have.has(i) || knows(i) || i === 'g:pred')
}
