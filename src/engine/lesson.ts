import type { ItemId, Phrase } from '../core/types'
import { allPhrases } from '../course/course'
import { dueRule, examplePhrases, rules, type Rule } from '../course/rules'
import { topics } from '../course/topics'
import { chunkId, itemsOf, novelty } from './analyze'
import { choose, shuffle } from './options'
import { countsAsNew, nextStep, practicePhrases, type StepKind } from './select'
import { tilesOf, type Tile } from './tiles'

/** Ступени: выбрать перевод → собрать → ввести самой → готово (дальше разговор). */
export type Rung = 1 | 2 | 3 | 4
export interface ItemState { day: number; session: number; rung: Rung; ok: number; last: number }

export type Task =
  | { kind: 'see'; step: StepKind; item: ItemId; phrase: Phrase }
  | { kind: 'rule'; rule: string }
  | { kind: 'choose'; item: ItemId | null; phrase: Phrase; options: string[] }
  | { kind: 'build'; item: ItemId | null; phrase: Phrase; tiles: Tile[] }
  | { kind: 'type'; item: ItemId | null; phrase: Phrase }
  | { kind: 'talk'; topic: number; line: number; tiles: Tile[] }

export interface Session {
  id: number
  minutes: number
  /** Сколько заданий помещается в выбранное время при моём темпе. */
  size: number
  done: number
  current: Task | null
  queue: Task[]
  retry: { task: Task; at: number }[]
  lastNew: number
  learned: ItemId[]
  talked: number[]
  /** После долгого перерыва – без нового. */
  easy: boolean
}
export interface State {
  version: 1
  minutes: 5 | 10 | 15
  perDay: number
  items: Record<string, ItemState>
  rules: string[]
  talks: number[]
  /** Когда фраза встречалась последний раз: номер задания. */
  used: Record<string, number>
  count: number
  sessions: number
  lastDay: number | null
  /** Средняя длительность задания, мс. */
  pace: number
  session: Session | null
}
export type Rng = () => number

export const newState = (): State => ({
  version: 1, minutes: 10, perDay: 7, items: {}, rules: [], talks: [], used: {},
  count: 0, sessions: 0, lastDay: null, pace: 13000, session: null,
})
/** Номер местного дня. */
export const dayOf = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)

const ready = topics.filter(t => t.content)
export const currentTopic = (s: State) => ready.find(t => !s.talks.includes(t.id)) ?? null
const firstSeen = (s: State) => new Map(Object.entries(s.items).map(([k, v]) => [k as ItemId, v.day]))
const knowsIn = (s: State) => (i: ItemId) => i in s.items
const newToday = (s: State, day: number) =>
  Object.entries(s.items).filter(([k, v]) => v.day === day && !reveals.has(k as ItemId)).length

/** Что открывается как часть уже выученной фразы и потому не считается новым. */
const reveals = (() => {
  const set = new Set<ItemId>()
  const known = new Map<ItemId, number>()
  let day = 0
  for (const t of ready) while (t.content!.order.some(i => !known.has(i))) {
    const step = nextStep(t.content!.order, known, allPhrases, day)
    if (!step) { day++; continue }
    known.set(step.item, day)
    if (!countsAsNew(step)) set.add(step.item)
  }
  return set
})()

const canTalk = (s: State) => {
  const t = currentTopic(s)
  return !!t && t.content!.order.every(i => (s.items[i]?.rung ?? 0) >= 3)
}
const leftToSee = (s: State) => currentTopic(s)?.content!.order.filter(i => !(i in s.items)) ?? []

/** Фразы для упражнений: всё знакомо, переносный смысл – только если фразу учили целиком. */
function usable(s: State, focus?: ItemId): Phrase[] {
  const known = firstSeen(s)
  return practicePhrases(known, allPhrases, focus).filter(p => !p.ru.includes('(') || known.has(chunkId(p.parts)))
}
/** «Что ты уже можешь сказать»: каждая часть хотя бы дважды верно собрана самой. */
export function canSay(s: State): Phrase[] {
  const solid = new Map(Object.entries(s.items).filter(([, v]) => v.rung >= 3).map(([k, v]) => [k as ItemId, v.day]))
  return practicePhrases(solid, allPhrases).filter(p => !p.ru.includes('(') || solid.has(chunkId(p.parts)))
}

export interface Preview { minutes: number; line: string; resume: boolean }
export function preview(s: State, day: number): Preview {
  const minutesFor = (n: number) => Math.max(1, Math.round(n * s.pace / 60000))
  if (s.session) return { resume: true, minutes: minutesFor(Math.max(1, s.session.size - s.session.done)), line: 'Продолжим с того же места.' }
  const size = sizeFor(s)
  const topic = currentTopic(s)
  const quota = s.perDay - newToday(s, day)
  let line: string
  if (s.lastDay !== null && day - s.lastDay >= 7) line = 'Давно не виделись! Сегодня только знакомое, без нового.'
  else if (!topic) line = 'Темы 1–3 пройдены. Повторим то, что ты уже умеешь.'
  else if (canTalk(s)) line = `Маленький разговор: ${topic.title.toLowerCase()}.`
  else if (leftToSee(s).length && quota > 0) line = `${s.count ? 'Немного нового и закрепление' : 'Первые фразы'}. Тема ${topic.id}: ${topic.title}.`
  else line = `Закрепим то, что уже встречалось. Тема ${topic.id}: ${topic.title}.`
  return { resume: false, minutes: minutesFor(size), line }
}
const sizeFor = (s: State) => Math.max(8, Math.round(s.minutes * 60000 / s.pace))

export function start(s: State, day: number, rng: Rng): State {
  if (s.session) return s
  const session: Session = {
    id: s.sessions + 1, minutes: s.minutes, size: sizeFor(s), done: 0, current: null, queue: [], retry: [],
    lastNew: -9, learned: [], talked: [], easy: s.lastDay !== null && day - s.lastDay >= 7,
  }
  return advance({ ...s, sessions: s.sessions + 1, lastDay: day, session }, day, rng)
}

const least = (s: State, list: Phrase[], rng: Rng) =>
  shuffle(list, rng).sort((a, b) => (s.used[a.parts] ?? -1) - (s.used[b.parts] ?? -1))[0]

function phraseFor(s: State, item: ItemId, rng: Rng): Phrase {
  if (item.startsWith('c:')) return allPhrases.find(p => chunkId(p.parts) === item)!
  // Лучше та фраза, где видна каждая часть: -ик упражняем на «ты учишься», а не на «спасибо».
  const list = usable(s, item)
  const clear = list.filter(p => itemsOf(p).every(knowsIn(s)))
  return least(s, clear.length ? clear : list, rng)!
}
/** Лишние плитки: знакомые части того же рода, чтобы выбирать пришлось по смыслу. */
function distractors(s: State, tiles: Tile[], rng: Rng): Tile[] {
  if (tiles[0]!.kind === 'syl') return []
  const have = new Set(tiles.map(t => `${t.kind}${t.text}`))
  const out: Tile[] = []
  const pool = shuffle(usable(s), rng).slice(0, 40).flatMap(p => tilesOf(p.parts, knowsIn(s)))
  for (const kind of ['suffix', 'word'] as const) {
    if (!tiles.some(t => t.kind === kind)) continue
    const extra = pool.find(t => t.kind === kind && !have.has(`${t.kind}${t.text}`))
    if (extra) { have.add(`${extra.kind}${extra.text}`); out.push(extra) }
  }
  return out
}
function make(s: State, rung: Rung, item: ItemId | null, phrase: Phrase, rng: Rng): Task {
  if (rung === 1) {
    const topic = (currentTopic(s) ?? ready.at(-1)!).content!
    const pool = [...topic.order.filter(i => i.startsWith('c:')).map(i => allPhrases.find(p => chunkId(p.parts) === i)!),
      ...topic.phrases.map(([parts, ru]) => ({ parts, ru, source: '' })), ...usable(s)]
    return { kind: 'choose', item, phrase, options: choose(phrase, pool, rng) }
  }
  const tiles = tilesOf(phrase.parts, knowsIn(s))
  // Одну плитку собирать незачем – сразу просим ввести.
  if (rung === 2 && tiles.length > 1) return { kind: 'build', item, phrase, tiles: shuffle([...tiles, ...distractors(s, tiles, rng)], rng) }
  return { kind: 'type', item, phrase }
}

/** Возвращаем задание заново: за это время слово могло разобраться на части. */
const again = (s: State, t: Task, rng: Rng): Task => t.kind === 'build' ? make(s, 2, t.item, t.phrase, rng) : t

/** Правило, и сразу попробовать его на деле – на последнем примере. */
const ruleTasks = (s: State, rule: Rule, rng: Rng): Task[] =>
  [{ kind: 'rule', rule: rule.id }, make(s, 2, null, examplePhrases(rule).at(-1)!, rng)]

/** Реплики темы, на которые отвечаю я. */
function talkTasks(s: State, topicId: number, rng: Rng): Task[] {
  return topics.find(t => t.id === topicId)!.content!.talk.flatMap((l, line) => l.who === 'me'
    ? [{ kind: 'talk' as const, topic: topicId, line, tiles: shuffle(tilesOf(l.parts, knowsIn(s)), rng) }] : [])
}

/** Выбирает следующее задание и кладёт его в session.current; null – занятие закончено. */
export function advance(s: State, day: number, rng: Rng): State {
  const x = s.session!
  const put = (current: Task | null, patch: Partial<Session> = {}, state: Partial<State> = {}): State =>
    ({ ...s, ...state, session: { ...x, ...patch, current } })
  const left = x.size - x.done

  if (x.queue.length) return put(x.queue[0]!, { queue: x.queue.slice(1) })
  const due = x.retry.findIndex(r => r.at <= x.done || left <= 0)
  if (due >= 0 && left > -5) return put(again(s, x.retry[due]!.task, rng), { retry: x.retry.filter((_, i) => i !== due) })
  if (left <= 0) return put(null)

  // Правила, до которых не дошла очередь сразу после новой вещи.
  const rule = !x.easy && left >= 2 && (x.done - x.lastNew >= 3 || canTalk(s))
    && dueRule(currentTopic(s)?.id ?? ready.at(-1)!.id, firstSeen(s), new Set(s.rules))
  if (rule) {
    const [card, drill] = ruleTasks(s, rule, rng)
    return put(card!, { queue: [drill!], lastNew: x.done })
  }
  if (canTalk(s) && !x.easy) {
    const topic = currentTopic(s)!.id
    const [first, ...rest] = talkTasks(s, topic, rng)
    return put(first!, { queue: rest })
  }

  const items = Object.entries(s.items) as [ItemId, ItemState][]
  const fresh = items.filter(([, v]) => v.rung <= 2).length
  if (!x.easy && left >= 6 && fresh < 5 && x.done - x.lastNew >= 3) {
    const order = currentTopic(s)?.content!.order ?? []
    const step = nextStep(order, firstSeen(s), allPhrases, day)
    if (step && (!countsAsNew(step) || newToday(s, day) < s.perDay))
      return put({ kind: 'see', step: step.kind, item: step.item, phrase: step.phrase }, { lastNew: x.done })
  }

  // Самостоятельный ввод – не в том же занятии, где вещь встретилась впервые.
  const active = items.filter(([, v]) => v.rung < 4)
  const rested = (gap: number, sameSession: boolean) => active
    .filter(([, v]) => s.count - v.last > gap && (v.rung < 3 || sameSession || v.session < x.id))
    .sort((a, b) => a[1].last - b[1].last)[0]
  const pick = rested(2, false) ?? rested(2, true) ?? rested(0, true)
  if (pick) return put(make(s, pick[1].rung, pick[0], phraseFor(s, pick[0], rng), rng))

  const phrase = least(s, usable(s), rng)
  return put(phrase ? make(s, rng() < 0.4 ? 2 : 3, null, phrase, rng) : null)
}

const bump = (v: ItemState, count: number): ItemState =>
  v.rung === 4 ? { ...v, last: count } : v.ok + 1 >= 2 ? { ...v, rung: (v.rung + 1) as Rung, ok: 0, last: count } : { ...v, ok: v.ok + 1, last: count }

/** Принимает ответ на текущее задание и сразу готовит следующее: прервать можно когда угодно. */
export function answer(s: State, ok: boolean, ms: number, day: number, rng: Rng): State {
  const x = s.session!
  const t = x.current!
  const count = s.count + 1
  const items = { ...s.items }
  let { rules: seenRules, talks } = s
  const session: Session = { ...x, done: x.done + 1, current: null }
  const used = { ...s.used }

  if (t.kind === 'see') {
    items[t.item] = { day, session: x.id, rung: 1, ok: 0, last: count }
    session.learned = [...x.learned, t.item]
    used[t.phrase.parts] = count
    const topic = currentTopic(s)
    const rule = topic && dueRule(topic.id, firstSeen({ ...s, items }), new Set(seenRules))
    if (rule) session.queue = [...ruleTasks({ ...s, items }, rule, rng), ...session.queue]
  } else if (t.kind === 'rule') {
    seenRules = [...seenRules, t.rule]
  } else if (t.kind === 'talk') {
    const last = topics.find(q => q.id === t.topic)!.content!.talk.findLastIndex(l => l.who === 'me')
    if (t.line === last) { talks = [...talks, t.topic]; session.talked = [...x.talked, t.topic] }
  } else {
    used[t.phrase.parts] = count
    const rung = t.kind === 'choose' ? 1 : t.kind === 'build' ? 2 : 3
    const inside = itemsOf(t.phrase)
    for (const [k, v] of Object.entries(items) as [ItemId, ItemState][]) {
      const focus = k === t.item
      // Собрать или ввести фразу – значит применить каждую её часть.
      const part = rung > 1 && (inside.includes(k) || k === chunkId(t.phrase.parts))
      if (ok && (focus || part && v.rung === rung)) items[k] = bump(v, count)
      else if (!ok && focus) items[k] = { ...v, ok: 0, last: count }
    }
    if (!ok) session.retry = [...x.retry, { task: t, at: x.done + 4 }]
  }
  // Темп считаем по спокойным ответам: долгие паузы не в счёт.
  const pace = Math.round(s.pace * 0.95 + Math.min(Math.max(ms, 2000), 45000) * 0.05)
  return advance({ ...s, count, items, used, rules: seenRules, talks, pace, session }, day, rng)
}
export const finish = (s: State): State => ({ ...s, session: null })

/** Все вещи, которые нужны, чтобы понять задание: для проверок. */
export function taskNovelty(s: State, t: Task): ItemId[] {
  if (t.kind === 'rule') return examplePhrases(rules.find(r => r.id === t.rule)!).flatMap(p => novelty(p, knowsIn(s)))
  if (t.kind === 'talk') return topics.find(q => q.id === t.topic)!.content!.talk.flatMap(l => novelty({ ...l, source: '' }, knowsIn(s)))
  return novelty(t.phrase, knowsIn(s))
}
