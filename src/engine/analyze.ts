import { core, meta, structureOf, wordsOf } from '../core/lang'
import type { ItemId, Phrase } from '../core/types'

const has = (slots: Record<string, string>[], from: number, s: string) => {
  for (let i = from; i < slots.length; i++) if (s in slots[i]!) return i
  return -1
}
const PAST = ['a', 'ðe', 'ki']
/** Вопросительные слова, которые в словаре стоят целиком. */
const WHOLE: Record<string, string> = {
  'tʰan-ŋa': 'tʰaŋŋa', 'tʰan-mi': 'tʰammi', 'tʰan-tip': 'tʰantip', 'tʰan-kʼat': 'tʰaŋkʼat',
}
const deriv = (s: string): ItemId => `d:${s === 'em' ? 'm' : s}`

/** Из каких «вещей» состоит одно слово, записанное частями. Бросает ошибку на неизвестной части. */
export function itemsOfWord(parts: string): readonly ItemId[] {
  let items = wordCache.get(parts)
  if (!items) wordCache.set(parts, items = analyzeWord(parts))
  return items
}
const wordCache = new Map<string, readonly ItemId[]>()
function analyzeWord(parts: string): ItemId[] {
  if (WHOLE[parts]) return [`w:${WHOLE[parts]}`]
  const items: ItemId[] = []
  let m = parts.split('-')
  if (m[0]!.startsWith('~')) { items.push('r:redup'); m = [m[0]!.slice(1), ...m.slice(1)] }
  const root = m[0]!
  const info = meta[root]
  if (!info) throw new Error(`Нет слова «${root}» (${parts})`)
  let rest = m.slice(1)
  let slot = 0
  const next = rest[0]
  // Неправильные глаголы: форма видна целиком, поэтому и учится целиком.
  if (root === 'nem' && next === 'ni' && rest[1]) {
    items.push(`f:n${rest[1]}`); rest = rest.slice(2); slot = 5
  } else if (root === 'nem' && next && PAST.includes(next)) items.push('i:nem:me')
  else if (root === 'βipʼa' && next && PAST.includes(next)) items.push('i:βipʼa:ŋe')
  else if (root === 'βipʼa' && next === 'ða') { items.push('i:βipʼa:βi'); rest = rest.slice(1); slot = 4 }
  else if (root === 'mima' && (next === 'me' || next === 'ða')) items.push('i:mima:mi')
  else if (root === 'mima' && next && PAST.includes(next)) items.push('i:mima:man')
  else items.push(`w:${root}`)

  let verb = info.pos === 'v'
  for (const s of rest) {
    if (!verb) {
      const i = has(core.nounSlots, slot, s)
      if (i >= 0) { items.push(s === 'ðaŋ' || s === 'tʼak' ? deriv(s) : `n:${s}`); slot = i + 1; continue }
      if (s in core.derivation) { items.push(deriv(s)); verb = s === 'kʷe'; slot = 0; continue }
      // Имя само стало сказуемым: «я человек».
      items.push('g:pred'); verb = true; slot = 0
    }
    const i = has(core.verbSlots, slot, s)
    if (i >= 0) { items.push(`v:${s}`); slot = i + 1; continue }
    if (s in core.derivation) { items.push(deriv(s)); verb = s === 'kʷe'; slot = 0; continue }
    throw new Error(`Непонятная часть «${s}» в «${parts}»`)
  }
  return items
}

/** Приёмы без собственной части. По форме их не видно, поэтому узнаём по переводу. */
function idioms(p: Phrase): ItemId[] {
  const out: ItemId[] = []
  const all = p.parts
  if (/-θe-[^ ]*-pʼat|-θe-[^ ]*-θap/.test(all)) out.push('g:would')
  if (/pat-tip/.test(all)) out.push('g:superlative')
  else if (/старше|дешевле|важнее|интереснее|не такой|такая же|, чем /.test(p.ru)) out.push('g:compare')
  if (/, котор|, в котор|, с котор|, о котор|когда ты родилась/.test(p.ru)) out.push('g:relative')
  if (/\d|часов|минут(?![уа])/i.test(p.ru)) out.push('g:count')
  return out
}

/** Имена для диалогов – слова языка: «Звезда» и «Цветок». */
export const NAMES = ['tipan', 'temi']
const chunkKey = (w: string) => {
  const [head, ...rest] = w.split('-')
  return NAMES.includes(head!) && rest.join('-') === 'ni-at' ? '@-ni-at' : w
}
export const chunkId = (parts: string): ItemId => `c:${wordsOf(parts).map(chunkKey).join(' ')}`

/** Все вещи фразы, если разбирать её полностью. */
export function itemsOf(p: Phrase): readonly ItemId[] {
  let items = phraseCache.get(p)
  if (!items) phraseCache.set(p, items = [...new Set([...wordsOf(p.parts).flatMap(w => itemsOfWord(w)), ...idioms(p)])])
  return items
}
const phraseCache = new WeakMap<Phrase, readonly ItemId[]>()

/** Всё, что тренирует фраза: части, она сама целиком и суффиксы внутри производных слов. */
export function withinOf(p: Phrase): readonly ItemId[] {
  let items = withinCache.get(p)
  if (!items) withinCache.set(p, items = [...new Set([...itemsOf(p), chunkId(p.parts), ...itemsOf(p).flatMap(derivations)])])
  return items
}
const withinCache = new WeakMap<Phrase, readonly ItemId[]>()
export function derivations(i: ItemId): ItemId[] {
  const s = i.startsWith('w:') ? structureOf(i.slice(2)) : null
  return s ? [...derivations(`w:${s.root}`), ...s.suffixes.map(deriv)] : []
}

export type Knows = (id: ItemId) => boolean

/**
 * Что во фразе незнакомо. Выученные готовые фразы внутри считаются знакомыми,
 * даже если их части ещё не объяснены. Ищем разбиение с наименьшим числом нового.
 */
export function novelty(p: Phrase, knows: Knows): ItemId[] {
  // Частый случай: всё уже знакомо по отдельности.
  if (itemsOf(p).every(knows)) return []
  const words = wordsOf(p.parts)
  const keys = words.map(chunkKey)
  const whole = knows(chunkId(p.parts))
  const best: ItemId[][] = Array.from({ length: words.length + 1 }, () => [])
  for (let i = words.length - 1; i >= 0; i--) {
    best[i] = [...new Set([...itemsOfWord(words[i]!).filter(x => !knows(x)), ...best[i + 1]!])]
    for (let j = i + 1; j <= words.length; j++)
      if (knows(`c:${keys.slice(i, j).join(' ')}`) && best[j]!.length < best[i]!.length) best[i] = best[j]!
  }
  return whole ? [] : [...new Set([...best[0]!, ...idioms(p).filter(x => !knows(x))])]
}
