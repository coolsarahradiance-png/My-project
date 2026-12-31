import { data } from '../core/lang'
import type { Phrase } from '../core/types'

/** Поправки к готовым фразам. Сам файл данных не меняем. */
export const FIXES: Record<string, string | null> = {
  // после k и ŋ «этот» стоит впереди отдельным словом
  'ŋine-ni-ap-βe-kʷa epiŋ-na': 'ŋine-ni-ap-βe-kʷa na epiŋ',
  // tetʼak в словаре «гроза»; для «погоды» теперь есть своё слово, см. core/added.ts
  'βekʷe-ni-at tetʼak-tip': 'βekʷe-ni-at θeteθa-tip',
}
const seen = new Set<string>()
/** Готовые фразы и конструкции из ngimannit.json, без повторов. */
export const library: Phrase[] = [
  ...Object.entries(data.phrases).flatMap(([t, l]) => l.map(p => ({ parts: p.parts, ru: p.ru, source: t }))),
  ...data.constructions_b1.map(p => ({ parts: p.parts, ru: p.ru, source: 'Конструкции' })),
].flatMap(p => {
  const parts = p.parts in FIXES ? FIXES[p.parts] : p.parts
  if (!parts || seen.has(parts)) return []
  seen.add(parts)
  return [{ ...p, parts }]
})
