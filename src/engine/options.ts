import { glossOf } from '../core/gloss'
import type { ItemId, Phrase } from '../core/types'
import { surface } from '../core/gloss'
import { itemsOf } from './analyze'
import { plainRu } from './check'

const senses = (i: ItemId) => glossOf(i).replace(/\([^)]*\)/g, '').split(/[,;/]/).map(s => s.trim()).filter(Boolean)
const synonyms = (a: ItemId, b: ItemId) => a === b || a[0] === b[0] && senses(a).some(s => senses(b).includes(s))

/** Могут ли два перевода подойти к одной фразе. */
export function sameMeaning(a: Phrase, b: Phrase): boolean {
  if (surface(a.parts) === surface(b.parts)) return true
  const x = plainRu(a.ru).split(' ').sort().join(' ')
  const y = plainRu(b.ru).split(' ').sort().join(' ')
  if (x === y) return true
  const p = itemsOf(a), q = itemsOf(b)
  return p.length === q.length && p.every(i => q.some(j => synonyms(i, j))) && q.every(j => p.some(i => synonyms(i, j)))
}

/** Перевод и до трёх неверных вариантов; сначала берём похожие, чтобы выбор был осмысленным. */
export function choose(p: Phrase, pool: readonly Phrase[], rng: () => number): string[] {
  const mine = new Set(itemsOf(p))
  const near = pool.filter(x => !sameMeaning(p, x))
    .map(x => ({ x, score: itemsOf(x).filter(i => mine.has(i)).length / Math.max(mine.size, itemsOf(x).length) + rng() * 0.4 }))
    .sort((a, b) => b.score - a.score)
  const picked: Phrase[] = [p]
  for (const { x } of near) {
    if (picked.length === 4) break
    if (!picked.some(y => sameMeaning(x, y))) picked.push(x)
  }
  return shuffle(picked.map(x => x.ru), rng)
}
export function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!] }
  return a
}
