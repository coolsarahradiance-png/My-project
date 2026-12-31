import { core, russian, wordsOf } from './lang'
import type { ItemId } from './types'

/** Короткие значения там, где словарное сбивает новичка. */
const SHORT: Partial<Record<ItemId, string>> = {
  'w:epiŋ': 'человек', 'w:kap': 'и, а', 'g:pred': 'слово само становится сказуемым',
  'f:nap': 'я есть', 'f:nik': 'ты есть', 'f:nat': 'он или она есть',
  'f:nim': 'мы есть', 'f:nikak': 'вы есть', 'f:natak': 'они есть',
  'i:mima:mi': 'дать', 'i:mima:man': 'дать', 'i:nem:me': 'быть', 'i:βipʼa:ŋe': 'идти', 'i:βipʼa:βi': 'идти', 'r:redup': 'часто', 'w:na': 'этот, это', 'n:mi': 'к, в (куда)', 'w:tʰantip': 'почему, откуда', 'w:naken': 'день, солнце', 'w:ðiβa': 'тёплый, горячий', 'w:kapʼam': 'билет', 'w:taβap': 'два',
}
export function glossOf(item: ItemId): string {
  if (SHORT[item]) return SHORT[item]
  const id = item.slice(2)
  if (item.startsWith('w:')) return core.D[id]?.[0] ?? ''
  const slots = item.startsWith('v:') ? core.verbSlots : core.nounSlots
  return slots.find(s => id in s)?.[id] ?? core.derivation[id] ?? ''
}
/** Как вещь пишется по-русски: «къинэ́», «-ап», «нап». */
export function writeItem(item: ItemId): string {
  const id = item.slice(2)
  if (item.startsWith('w:') || item.startsWith('c:')) return russian(id)
  if (item.startsWith('f:')) return russian(`nem-ni-${id.slice(1)}`)
  if (item.startsWith('i:')) return russian(id.split(':')[0]!)
  return `-${core.cy(id)}`
}
/** «-ап – я»; у готовых фраз и приёмов подписи нет или она одна. */
export function label(item: ItemId): string | null {
  if (item.startsWith('c:')) return null
  if (item.startsWith('g:')) return glossOf(item)
  return `${writeItem(item)} – ${glossOf(item)}`
}
export const surface = (parts: string) => wordsOf(parts).map(w => core.join(w).join('')).join(' ')
