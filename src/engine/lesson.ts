import type { ItemId, Phrase } from '../core/types'
import { dueRule, examplePhrases, rules, type Rule } from '../course/rules'
import { topics } from '../course/topics'
import { chunkId, itemsOf, novelty, withinOf } from './analyze'
import { gap, guessOptions, pairKey, similarPairs } from './extra'
import { grade, isDue, type Memo } from './memory'
import { nextWords, phrasesFor } from './own'
import { choose, shuffle } from './options'
import { BARE, countsAsNew, nextStep, practicePhrases, type StepKind } from './select'
import { tilesOf, type Tile } from './tiles'

/** Ступени: выбрать перевод → собрать → ввести самой → готово (дальше разговор). */
export type Rung = 1 | 2 | 3 | 4
export interface ItemState {
  day: number; session: number; rung: Rung; ok: number; last: number
  /** Разбор знакомого или догадка: среди новых слов дня не считается. */
  free?: boolean
  /** Карточка «понимаю»: появляется, когда перевод дважды выбран верно. */
  u?: Memo
  /** Карточка «могу сказать»: появляется, когда дважды верно введено самой. */
  s?: Memo
}

export type Task =
  | { kind: 'see'; step: StepKind; item: ItemId; phrase: Phrase }
  | { kind: 'rule'; rule: string }
  | { kind: 'choose'; item: ItemId | null; phrase: Phrase; options: string[] }
  | { kind: 'build'; item: ItemId | null; phrase: Phrase; tiles: Tile[] }
  | { kind: 'gap'; item: ItemId; phrase: Phrase; hole: number; options: ItemId[] }
  | { kind: 'guess'; item: ItemId; phrase: Phrase; options: string[] }
  | { kind: 'pair'; item: ItemId; pair: [ItemId, ItemId] }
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
  /** Части, в которых сегодня была ошибка. */
  missed?: ItemId[]
  /** Начался последний шаг занятия – «Повторить». */
  recap?: boolean
}
export interface State {
  version: 2
  minutes: 5 | 10 | 15
  perDay: number
  items: Record<string, ItemState>
  rules: string[]
  talks: number[]
  /** Слова, которые я добавила сама: идут первыми в очереди нового. */
  own: ItemId[]
  /** Вид записи: транскрипция видна, если не выключена; монгольское письмо – если включено. */
  view?: { ipa?: boolean; script?: boolean }
  /** Буквы монгольского письма: звук → карточка повторения. */
  letters?: Record<string, Memo>
  /** День, когда были последние новые буквы: больше одной группы в день не даём. */
  lettersDay?: number
  /** Похожие слова, которые я уже различала: пара → карточка. */
  pairs: Record<string, Memo>
  /** День, когда повторений больше, чем на занятие: нового не даём. */
  restDay: number | null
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
  version: 2, own: [], pairs: {}, restDay: null, minutes: 10, perDay: 7, items: {}, rules: [], talks: [], used: {},
  count: 0, sessions: 0, lastDay: null, pace: 13000, session: null,
})
/** Номер местного дня. */
export const dayOf = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)

const ready = topics.filter(t => t.content)
export const currentTopic = (s: State) => ready.find(t => !s.talks.includes(t.id)) ?? null
const firstSeen = (s: State) => new Map(Object.entries(s.items).map(([k, v]) => [k as ItemId, v.day]))
const knowsIn = (s: State) => (i: ItemId) => i in s.items
const newToday = (s: State, day: number) => Object.values(s.items).filter(v => v.day === day && !v.free).length

/** Прогресс, сохранённый до появления карточек, переносим без потерь. */
export function upgrade(old: State | (Omit<State, 'version' | 'pairs' | 'restDay' | 'own'> & { version: 1 }) | (Omit<State, 'own'> & { own?: ItemId[] })): State {
  if (old.version === 2) return old.own ? old as State : { ...old, own: [] }
  const items = Object.fromEntries(Object.entries(old.items).map(([k, v]): [string, ItemState] => [k, {
    ...v,
    ...(v.rung >= 2 ? { u: grade(undefined, v.day, 'good') } : {}),
    ...(v.rung >= 4 ? { s: grade(undefined, v.day, 'good') } : {}),
  }]))
  return { ...old, version: 2, own: [], items, pairs: {}, restDay: null }
}

/** Что ещё предстоит узнать: сначала добавленное мной, потом тема. */
const queueOf = (s: State): ItemId[] => [...s.own.filter(i => !(i in s.items)), ...currentTopic(s)?.content!.order ?? []]
/** Добавить слово в обучение. */
export const adopt = (s: State, i: ItemId): State => s.own.includes(i) || i in s.items ? s : { ...s, own: [...s.own, i] }

const canTalk = (s: State) => {
  const t = currentTopic(s)
  return !!t && t.content!.order.every(i => (s.items[i]?.rung ?? 0) >= 3)
}
const leftToSee = (s: State) => queueOf(s).filter(i => !(i in s.items))

/** Фразы для упражнений: всё знакомо, переносный смысл – только если фразу учили целиком. */
const speakable = (known: ReadonlyMap<ItemId, number>, phrases: readonly Phrase[]) =>
  practicePhrases(known, phrases).filter(p => !p.ru.includes('(') || known.has(chunkId(p.parts)))
/** Список меняется, только когда появляется новая вещь, поэтому последний помним. */
let cache: { key: string; list: Phrase[] } = { key: '', list: [] }
function usable(s: State, focus?: ItemId): Phrase[] {
  const key = `${Object.keys(s.items).join('|')}#${s.own.join('|')}`
  if (cache.key !== key) cache = { key, list: speakable(firstSeen(s), phrasesFor(s.own)) }
  return focus ? cache.list.filter(p => withinOf(p).includes(focus)) : cache.list
}
/** «Что ты уже можешь сказать»: каждая часть хотя бы дважды верно собрана самой. */
export const canSay = (s: State): Phrase[] =>
  speakable(new Map(Object.entries(s.items).filter(([, v]) => v.rung >= 3).map(([k, v]) => [k as ItemId, v.day])), phrasesFor(s.own))
    .filter(p => p.source !== BARE)

interface Review { item: ItemId; side: 'u' | 's'; due: number }
/** Что пора повторить. Если пора сказать, отдельно спрашивать «понимаю» не нужно. */
function reviews(s: State, day: number): Review[] {
  const out: Review[] = []
  for (const [k, v] of Object.entries(s.items)) {
    if (isDue(v.s, day)) out.push({ item: k as ItemId, side: 's', due: v.s!.due })
    else if (isDue(v.u, day)) out.push({ item: k as ItemId, side: 'u', due: v.u!.due })
  }
  return out.sort((a, b) => a.due - b.due)
}
/** Сколько заданий нужно, чтобы всё повторить: одна фраза повторяет сразу несколько вещей. */
export function reviewTasks(s: State, day: number, limit = Infinity): number {
  let left = reviews(s, day)
  let n = 0
  while (left.length && n < limit) {
    const { item, side } = left[0]!
    const covers = covering(left, side)
    const best = usable(s, item).reduce<Phrase | null>((a, p) => !a || covers(p) > covers(a) ? p : a, null)
    const inside = new Set<ItemId>(best ? withinOf(best) : [])
    left = left.filter(r => r.item !== item && !(inside.has(r.item) && (side === 's' || r.side === 'u')))
    n++
  }
  return n
}
/** Сколько повторений закроет фраза. */
const covering = (list: readonly Review[], side: 'u' | 's') => {
  const need = new Set(list.filter(r => side === 's' || r.side === 'u').map(r => r.item))
  return (p: Phrase) => withinOf(p).filter(i => need.has(i)).length
}

export interface Preview { minutes: number; line: string; resume: boolean }
export function preview(s: State, day: number): Preview {
  const minutesFor = (n: number) => Math.max(1, Math.round(n * s.pace / 60000))
  if (s.session) return { resume: true, minutes: minutesFor(Math.max(1, s.session.size - s.session.done)), line: 'Продолжим с того же места.' }
  const size = sizeFor(s)
  const topic = currentTopic(s)
  const quota = s.perDay - newToday(s, day)
  const load = reviewTasks(s, day, size + 1)
  const where = topic ? `Тема ${topic.id}: ${topic.title}.` : 'Слова, которые ты добавила.'
  let line: string
  if (s.lastDay !== null && day - s.lastDay >= 7) line = 'Давно не виделись! Сегодня только знакомое, без нового.'
  else if (!topic && !leftToSee(s).length && load <= size && s.restDay !== day) line = 'Все темы пройдены! Повторим знакомое и добавим слов из словаря.'
  else if (load > size || s.restDay === day) line = 'Сегодня только повторение: накопилось знакомое, нового не будет.'
  else if (canTalk(s)) line = `Маленький разговор: ${topic!.title.toLowerCase()}.`
  else if (leftToSee(s).length && quota > 0) line = `${!s.count ? 'Первые фразы' : load ? 'Повторим знакомое и добавим немного нового' : 'Немного нового и закрепление'}. ${where}`
  else line = `Закрепим то, что уже встречалось. ${where}`
  return { resume: false, minutes: minutesFor(size), line }
}
const sizeFor = (s: State) => Math.max(8, Math.round(s.minutes * 60000 / s.pace))

export function start(s: State, day: number, rng: Rng): State {
  if (s.session) return s
  // Все темы пройдены: дальше слова идут из словаря, по нескольку в день.
  if (!currentTopic(s) && !leftToSee(s).length) s = { ...s, own: [...s.own, ...nextWords(knowsIn(s), s.perDay)] }
  const session: Session = {
    id: s.sessions + 1, minutes: s.minutes, size: sizeFor(s), done: 0, current: null, queue: [], retry: [],
    lastNew: -9, learned: [], talked: [], easy: s.lastDay !== null && day - s.lastDay >= 7,
  }
  const restDay = reviewTasks(s, day, session.size + 1) > session.size ? day : s.restDay
  return advance({ ...s, restDay, sessions: s.sessions + 1, lastDay: day, session }, day, rng)
}

const least = (s: State, list: Phrase[], rng: Rng) =>
  shuffle(list, rng).sort((a, b) => (s.used[a.parts] ?? -1) - (s.used[b.parts] ?? -1))[0]

function phraseFor(s: State, item: ItemId, rng: Rng): Phrase {
  if (item.startsWith('c:')) return phrasesFor(s.own).find(p => chunkId(p.parts) === item)!
  // Лучше та фраза, где видна каждая часть: -ик упражняем на «ты учишься», а не на «спасибо».
  const list = usable(s, item)
  const clear = list.filter(p => itemsOf(p).every(knowsIn(s)))
  return least(s, clear.length ? clear : list, rng)!
}
/** Для повторения берём фразу, которая закроет больше всего; из равных – ту, что давно не встречалась. */
function reviewTask(s: State, list: Review[], easy: boolean, rng: Rng): Task {
  const { item, side } = list[0]!
  const covers = covering(list, side)
  const options = usable(s, item)
  const most = Math.max(0, ...options.map(covers))
  const phrase = item.startsWith('c:') ? phraseFor(s, item, rng) : least(s, options.filter(p => covers(p) === most), rng) ?? phraseFor(s, item, rng)
  if (side === 'u' && /^[vn]:/.test(item) && rng() < 0.5) {
    const g = gap(phrase, item, Object.keys(s.items) as ItemId[], phrasesFor(s.own), rng)
    if (g) return { kind: 'gap', item, phrase, ...g }
  }
  return make(s, side === 'u' ? 1 : easy || rng() < 0.4 ? 2 : 3, item, phrase, rng)
}
/** Пара похожих слов: обе уже выучены порознь, теперь учимся их различать. */
function pairTasks(s: State, day: number, rng: Rng): Task[] {
  const firm = Object.entries(s.items).filter(([, v]) => v.rung >= 3).map(([k]) => k as ItemId)
  const pair = similarPairs(firm).find(p => { const m = s.pairs[pairKey(p)]; return !m || isDue(m, day) })
  return pair ? shuffle(pair, rng).map(item => ({ kind: 'pair', item, pair })) : []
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
    const pool = [...topic.order.filter(i => i.startsWith('c:')).map(i => phrasesFor(s.own).find(p => chunkId(p.parts) === i)!),
      ...topic.phrases.map(([parts, ru]) => ({ parts, ru, source: '' })), ...usable(s)]
    return { kind: 'choose', item, phrase, options: choose(phrase, pool, rng) }
  }
  if (rung === 2 && item && s.items[item]?.rung === 2 && s.items[item]!.ok === 0) {
    // Суффикс сначала вставляем на место, потом собираем с ним всю фразу.
    const g = /^[vn]:/.test(item) && gap(phrase, item, Object.keys(s.items) as ItemId[], phrasesFor(s.own), rng)
    if (g) return { kind: 'gap', item, phrase, ...g }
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

const RECAP = 5
/** Что повторить в конце: сначала то, где была ошибка, потом новое за сегодня. */
const recapItems = (x: Session) => [...new Set([...x.missed ?? [], ...x.learned])].slice(0, RECAP)
function recapTasks(s: State, rng: Rng): Task[] {
  const taken = new Set<string>()
  return recapItems(s.session!).flatMap(item => {
    const phrase = phraseFor(s, item, rng)
    if (taken.has(phrase.parts)) return []
    taken.add(phrase.parts)
    const t = make(s, 2, item, phrase, rng)
    // Вводить руками в день знакомства рано: тогда просто вспоминаем перевод.
    return [t.kind === 'type' ? make(s, 1, item, phrase, rng) : t]
  })
}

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
  if (!x.recap && left <= recapItems(x).length) {
    const [first, ...rest] = recapTasks(s, rng)
    // Шаг входит в выбранные минуты, поэтому занятие им и заканчивается.
    if (first) return put(first, { recap: true, queue: rest, size: x.done + 1 + rest.length })
  }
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
  const pairs = x.easy ? [] : pairTasks(s, day, rng)
  if (pairs.length) return put(pairs[0]!, { queue: pairs.slice(1) })
  if (!x.easy && s.restDay !== day && left >= 6 && fresh < 5 && x.done - x.lastNew >= 3) {
    const order = queueOf(s)
    const step = nextStep(order, firstSeen(s), phrasesFor(s.own), day)
    if (step && (!countsAsNew(step) || newToday(s, day) < s.perDay))
      return put(step.kind === 'guess'
        ? { kind: 'guess', item: step.item, phrase: step.phrase, options: guessOptions(step.item, rng) }
        : { kind: 'see', step: step.kind, item: step.item, phrase: step.phrase }, { lastNew: x.done })
  }

  // Самостоятельный ввод – не в том же занятии, где вещь встретилась впервые.
  const active = items.filter(([, v]) => v.rung < (x.easy ? 3 : 4))
  const rested = (gap: number, sameSession: boolean) => active
    .filter(([, v]) => s.count - v.last > gap && (v.rung < 3 || sameSession || v.session < x.id))
    .sort((a, b) => a[1].last - b[1].last)[0]
  // Повторение и закрепление свежего чередуются.
  const list = reviews(s, day)
  if (list.length && (x.done % 2 === 0 || x.easy || !active.length)) return put(reviewTask(s, list, x.easy, rng))
  const pick = rested(2, false) ?? rested(2, true) ?? rested(0, true) ?? rested(-1, true)
  if (pick) return put(make(s, pick[1].rung, pick[0], phraseFor(s, pick[0], rng), rng))
  if (list.length) return put(reviewTask(s, list, x.easy, rng))

  const phrase = least(s, usable(s), rng)
  return put(phrase ? make(s, x.easy || rng() < 0.4 ? 2 : 3, null, phrase, rng) : null)
}

function bump(v: ItemState, count: number, day: number, g: 'good' | 'hard'): ItemState {
  if (v.rung === 4) return { ...v, last: count }
  if (v.ok + 1 < 2) return { ...v, ok: v.ok + 1, last: count }
  const up: ItemState = { ...v, rung: (v.rung + 1) as Rung, ok: 0, last: count }
  if (up.rung === 2) up.u = grade(v.u, day, g)
  if (up.rung === 4) up.s = grade(v.s, day, g)
  return up
}

/** Ответ: верно ли, была ли описка и какая часть подвела. */
export interface Reply { ok: boolean; note?: 'typo' | 'other'; item?: ItemId }

/** Принимает ответ на текущее задание и сразу готовит следующее: прервать можно когда угодно. */
export function answer(s: State, reply: boolean | Reply, ms: number, day: number, rng: Rng): State {
  const { ok, note, item: culprit }: Reply = typeof reply === 'boolean' ? { ok: reply } : reply
  const good = note === 'typo' ? 'hard' : 'good'
  const x = s.session!
  const t = x.current!
  const count = s.count + 1
  const items = { ...s.items }
  let { rules: seenRules, talks } = s
  const session: Session = { ...x, done: x.done + 1, current: null }
  const used = { ...s.used }

  let { pairs } = s
  /** Верный ответ повторяет каждую часть фразы, которой пришёл срок. */
  function recall(p: Phrase, said: boolean, only = withinOf(p)) {
    for (const i of only) {
      const v = items[i]
      if (!v) continue
      const next = { ...v }
      if (isDue(v.u, day)) next.u = grade(v.u, day, good)
      if (said && isDue(v.s, day)) next.s = grade(v.s, day, good)
      items[i] = next
    }
  }
  if (t.kind === 'see' || t.kind === 'guess') {
    const free = t.kind === 'guess' || t.step === 'reveal'
    items[t.item] = { day, session: x.id, rung: 1, ok: 0, last: count, ...(free ? { free } : {}) }
    session.learned = [...x.learned, t.item]
    used[t.phrase.parts] = count
    const topic = currentTopic(s)
    const rule = topic && dueRule(topic.id, firstSeen({ ...s, items }), new Set(seenRules))
    if (rule) session.queue = [...ruleTasks({ ...s, items }, rule, rng), ...session.queue]
  } else if (t.kind === 'rule') {
    seenRules = [...seenRules, t.rule]
  } else if (t.kind === 'pair') {
    const key = pairKey(t.pair)
    if (!ok) session.missed = [...x.missed ?? [], t.item]
    pairs = { ...pairs, [key]: grade(pairs[key], day, ok ? 'good' : 'again') }
    if (!ok) session.retry = [...x.retry, { task: t, at: x.done + 4 }]
  } else if (t.kind === 'talk') {
    if (ok) recall({ ...talkOf(t.topic)[t.line]!, source: '' }, true)
    const last = talkOf(t.topic).findLastIndex(l => l.who === 'me')
    if (t.line === last) { talks = [...talks, t.topic]; session.talked = [...x.talked, t.topic] }
  } else {
    used[t.phrase.parts] = count
    const rung = t.kind === 'choose' ? 1 : t.kind === 'type' ? 3 : 2
    const inside = withinOf(t.phrase)
    for (const [k, v] of Object.entries(items) as [ItemId, ItemState][]) {
      const focus = k === t.item
      // Собрать или ввести фразу – значит применить каждую её часть.
      const part = t.kind !== 'gap' && rung > 1 && inside.includes(k)
      if (ok && (focus || part && v.rung === rung)) items[k] = bump(v, count, day, good)
      else if (!ok && focus) items[k] = { ...v, ok: 0, last: count }
    }
    if (ok) recall(t.phrase, t.kind === 'build' || t.kind === 'type', t.kind === 'gap' ? [t.item] : undefined)
    if (!ok) {
      // Забытой считается та часть, которая подвела; остальные во фразе ни при чём.
      const lost = culprit && culprit in items ? culprit : t.item
      const side = t.kind === 'choose' || t.kind === 'gap' ? 'u' : 's'
      const v = lost && items[lost]
      if (v) session.missed = [...x.missed ?? [], lost]
      if (v?.[side]) items[lost!] = { ...v, [side]: grade(v[side], day, 'again') }
      session.retry = [...x.retry, { task: t, at: x.done + 4 }]
    }
  }
  // Темп считаем по спокойным ответам: долгие паузы не в счёт.
  const pace = Math.round(s.pace * 0.95 + Math.min(Math.max(ms, 2000), 45000) * 0.05)
  return advance({ ...s, count, items, used, rules: seenRules, talks, pairs, pace, session }, day, rng)
}
const talkOf = (id: number) => topics.find(q => q.id === id)!.content!.talk
export const finish = (s: State): State => ({ ...s, session: null })

/** Все вещи, которые нужны, чтобы понять задание: для проверок. */
export function taskNovelty(s: State, t: Task): ItemId[] {
  if (t.kind === 'rule') return examplePhrases(rules.find(r => r.id === t.rule)!).flatMap(p => novelty(p, knowsIn(s)))
  if (t.kind === 'pair') return t.pair.filter(i => !knowsIn(s)(i))
  if (t.kind === 'talk') return topics.find(q => q.id === t.topic)!.content!.talk.flatMap(l => novelty({ ...l, source: '' }, knowsIn(s)))
  return novelty(t.phrase, knowsIn(s))
}
