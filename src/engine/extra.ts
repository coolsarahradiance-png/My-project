import { glossOf } from '../core/gloss'
import { core, meta, structureOf, wordsOf } from '../core/lang'
import type { ItemId, Phrase } from '../core/types'
import { type Knows } from './analyze'
import { accepted } from './check'
import { shuffle } from './options'
import { areSimilar } from './similar'
import { assembled, tilesOfWord, type Tile } from './tiles'

type Rng = () => number

/** Части, которые по-русски переводятся одним и тем же предлогом: рядом в выборе они нечестны. */
const CLASH: [ItemId, ItemId][] = [['n:ŋa', 'n:nam'], ['n:tip', 'n:kʼat'], ['n:mi', 'n:nam']]
const clash = (a: ItemId, b: ItemId) => CLASH.some(([x, y]) => x === a && y === b || x === b && y === a)
const slotOf = (i: ItemId) => (i[0] === 'v' ? core.verbSlots : core.nounSlots).findIndex(s => i.slice(2) in s)

/** Фраза, где одну часть нужно вставить: какие плитки и что предложить. */
export function gap(p: Phrase, item: ItemId, known: readonly ItemId[], phrases: readonly Phrase[], rng: Rng): { hole: number; options: ItemId[] } | null {
  const knows: Knows = i => known.includes(i)
  const tiles = gapTiles(p, knows)
  const hole = tiles.findIndex(t => t.item === item && t.kind === 'suffix')
  if (hole < 0) return null
  const good = accepted(p, phrases)
  const swap = (i: ItemId) => tiles.map((t, k): Tile => k === hole ? { ...t, parts: i.slice(2), item: i } : t)
  const wrong = shuffle(known.filter(i => i !== item && i[0] === item[0] && slotOf(i) >= 0 && !clash(i, item) && !areSimilar(i, item)), rng)
    .filter(i => !good.includes(assembled(swap(i)).surface))
    .sort((a, b) => Number(slotOf(b) === slotOf(item)) - Number(slotOf(a) === slotOf(item)))
    .slice(0, 3)
  return wrong.length < 2 ? null : { hole, options: shuffle([item, ...wrong], rng) }
}
export const gapTiles = (p: Phrase, knows: Knows): Tile[] => wordsOf(p.parts).flatMap(w => tilesOfWord(w, knows))

const senses = (s: string) => s.replace(/\([^)]*\)/g, '').split(/[,;/]/).map(x => x.trim()).filter(Boolean)
const derived = Object.keys(meta).filter(w => meta[w]!.level === 1 && structureOf(w))

/** Значения для догадки: верное, родня того же корня и слова с тем же суффиксом. */
export function guessOptions(item: ItemId, rng: Rng): string[] {
  const w = item.slice(2)
  const s = structureOf(w)!
  const kin = shuffle(derived.filter(x => x !== w && structureOf(x)!.root === s.root), rng)
  const alike = shuffle(derived.filter(x => structureOf(x)!.suffixes.join() === s.suffixes.join() && !kin.includes(x)), rng)
  // Если родни мало, подойдёт любое другое слово с суффиксом.
  const rest = shuffle(derived.filter(x => x !== w), rng)
  const out = [glossOf(item)]
  for (const x of [...kin.slice(0, 2), ...alike, ...rest]) {
    if (out.length === 4) break
    const text = glossOf(`w:${x}`)
    if (!out.some(o => senses(o).some(q => senses(text).includes(q)))) out.push(text)
  }
  return shuffle(out, rng)
}

/** Пары, которые отличаются только выдохом или щелчком. */
export function similarPairs(items: readonly ItemId[]): [ItemId, ItemId][] {
  const groups = new Map<string, ItemId[]>()
  for (const i of items) if ('wvn'.includes(i[0]!)) {
    const key = i.replace(/[ʼʰ]/g, '')
    groups.set(key, [...(groups.get(key) ?? []), i])
  }
  return [...groups.values()].flatMap(g => g.flatMap((a, k) => g.slice(k + 1).map((b): [ItemId, ItemId] => [a, b])))
}
export const pairKey = (p: readonly [ItemId, ItemId]) => [...p].sort().join('|')
