import type { ItemId } from '../core/types'

/** Неделя между словами, которые отличаются только выдохом (ʰ) или щелчком (ʼ). */
export const SIMILAR_GAP_DAYS = 7
const bare = (id: ItemId) => id.replace(/[ʼʰ]/g, '')

export function areSimilar(a: ItemId, b: ItemId): boolean {
  const kind = a[0]
  return a !== b && kind === b[0] && 'wvn'.includes(kind!) && bare(a) === bare(b)
}
/** Можно ли начать `id` в день `day`, если `known` хранит день первой встречи. */
export function similarAllows(id: ItemId, known: ReadonlyMap<ItemId, number>, day: number): boolean {
  for (const [other, seen] of known)
    if (day - seen < SIMILAR_GAP_DAYS && areSimilar(id, other)) return false
  return true
}
