import { structureOf, wordsOf } from '../core/lang'
import type { ItemId, Phrase } from '../core/types'
import { chunkId, itemsOf, novelty, withinOf } from './analyze'
import { similarAllows } from './similar'

/** Источник «фразы» из одного слова: для слов, которым не нашлось фразы. */
export const BARE = 'слово'

/** Что выучено: вещь → номер дня первой встречи. */
export type Known = ReadonlyMap<ItemId, number>

export type StepKind =
  | 'phrase'  // готовая фраза целиком
  | 'new'     // одно новое слово или суффикс в понятной фразе
  | 'reveal'  // смотрим, из чего сделана уже выученная фраза
  | 'guess'   // производное слово: корень и суффикс знакомы, можно догадаться
export interface Step { kind: StepKind; item: ItemId; phrase: Phrase }

/** Производное слово, о котором можно догадаться: корень и суффиксы уже выучены. */
export function guessable(id: ItemId, known: Known): boolean {
  if (!id.startsWith('w:')) return false
  const s = structureOf(id.slice(2))
  if (!s) return false
  return knowsRoot(s.root, known) && s.suffixes.every(x => known.has(`d:${x}`))
}
const knowsRoot = (w: string, known: Known) =>
  known.has(`w:${w}`) || known.has('i:mima:mi') && w === 'mima' || guessable(`w:${w}`, known)
/** Догадки и разбор знакомых фраз не занимают место среди новых слов дня. */
export const countsAsNew = (step: Step) => step.kind === 'phrase' || step.kind === 'new'

/** Как показать вещь: ищем фразу, где ново только это. */
export function introduce(item: ItemId, known: Known, phrases: readonly Phrase[]): Step | null {
  const knows = (id: ItemId) => known.has(id)
  if (item.startsWith('c:')) {
    const phrase = phrases.find(p => chunkId(p.parts) === item)
    return phrase ? { kind: 'phrase', item, phrase } : null
  }
  if (item.startsWith('d:')) {
    // Суффикс слова открываем на знакомом слове, корень которого тоже знаком.
    const shows = (w: ItemId) => {
      const s = w.startsWith('w:') ? structureOf(w.slice(2)) : null
      return !!s && s.suffixes.join() === item.slice(2) && knowsRoot(s.root, known)
    }
    const phrase = phrases.filter(p => itemsOf(p).some(shows) && !novelty(p, knows).length)
      .sort((a, b) => wordsOf(a.parts).length - wordsOf(b.parts).length)[0]
    return phrase ? { kind: 'reveal', item, phrase } : null
  }
  let best: Phrase | null = null
  let bestLength = Infinity
  for (const p of phrases) {
    const length = wordsOf(p.parts).length
    // Перевод с пояснением в скобках – это выражение. Для первой встречи оно только запутает.
    // Слово без фразы – только если лучше ничего нет.
    if ((p.source === BARE ? 9 : length) >= bestLength || p.ru.includes('(')) continue
    const fresh = novelty(p, knows)
    if (fresh.length === 1 && fresh[0] === item) { best = p; bestLength = p.source === BARE ? 9 : length }
  }
  if (best) return { kind: guessable(item, known) ? 'guess' : 'new', item, phrase: best }
  // Разбираем самую понятную из выученных фраз: где меньше всего необъяснённых частей.
  let learned: Phrase | null = null
  let fewest = Infinity
  for (const p of phrases) {
    if (!known.has(chunkId(p.parts))) continue
    const parts = itemsOf(p)
    const unclear = parts.filter(i => !knows(i)).length
    if (parts.includes(item) && unclear < fewest) { learned = p; fewest = unclear }
  }
  return learned ? { kind: 'reveal', item, phrase: learned } : null
}

/** Следующий шаг: первая по порядку вещь, которую сегодня можно показать честно. */
export function nextStep(order: readonly ItemId[], known: Known, phrases: readonly Phrase[], day: number): Step | null {
  for (const item of order) {
    if (known.has(item) || !similarAllows(item, known, day)) continue
    const step = introduce(item, known, phrases)
    if (step) return step
  }
  return null
}

/** Фразы, в которых уже всё знакомо. `focus` – сначала те, где есть эта вещь. */
export function practicePhrases(known: Known, phrases: readonly Phrase[], focus?: ItemId): Phrase[] {
  const ready = phrases.filter(p => novelty(p, id => known.has(id)).length === 0)
  return focus ? ready.filter(p => withinOf(p).includes(focus)) : ready
}
