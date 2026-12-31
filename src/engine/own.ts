import { core, meta } from '../core/lang'
import type { ItemId, Phrase } from '../core/types'
import { allPhrases } from '../course/course'
import { itemsOf } from './analyze'
import { compose, blank } from '../message/compose'
import { FEEL, THIS, VERBS } from '../message/tables'
import { BARE } from './select'

const senses = (w: string) => core.D[w]![0].replace(/\s*\([^)]*\)/g, '').split(/,\s*/)
const shared = (() => {
  const n = new Map<string, number>()
  for (const w in core.D) for (const s of new Set(senses(w))) n.set(s, (n.get(s) ?? 0) + 1)
  return (s: string) => n.get(s)! > 1
})()
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** Слова, для которых «что такое…?» звучит странно: наречия, числа, связки. */
const NOT_THINGS = ['Основа', 'Связки', 'Время']

/**
 * Простые фразы для слова, которое добавлено вручную: из частей, которые есть в теме 2–5.
 * Последняя – само слово: она нужна, пока другие части не выучены.
 */
function build(w: string): Phrase[] {
  const [ru, pos, topic] = core.D[w]!
  const source = 'Добавлено мной'
  const list: Phrase[] = []
  // Если у другого слова такой же перевод, показываем полный.
  const first = senses(w).find(s => !shared(s))
  const name = first ?? ru
  if (pos === 'v') {
    if (VERBS.some(v => v.w === w)) list.push({ ...compose({ ...blank(), verb: w }), source })
    if (first) list.push({ parts: `${w}-ŋe-ni-ap`, ru: `Хочу ${name}.`, source })
  } else if (THIS.some(x => x.w === w)) list.push({ ...compose({ ...blank('this'), state: w }), source })
  else if (FEEL.some(x => x.w === w)) list.push({ ...compose({ ...blank('feel'), state: w }), source })
  else if (/(ый|ий|ой)$/.test(name) && !name.includes(' ')) list.push({ parts: `${w}-ni-at`, ru: `Он ${name}.`, source })
  else if (first && !NOT_THINGS.includes(topic)) list.push({ parts: `tʰan-ni-at ${w}`, ru: `Что такое ${name}?`, source })
  return [...list, { parts: w, ru: cap(name), source: BARE }]
}
const cache = new Map<string, Phrase[]>()
const phrasesOfWord = (w: string) => cache.get(w) ?? cache.set(w, build(w)).get(w)!

let last: { key: string; list: readonly Phrase[] } = { key: '', list: allPhrases }
/** Все фразы курса и фразы для добавленных мной слов. */
export function phrasesFor(own: readonly ItemId[]): readonly Phrase[] {
  const key = own.join('|')
  if (last.key !== key) last = { key, list: [...allPhrases, ...own.flatMap(i => phrasesOfWord(i.slice(2)))] }
  return last.list
}
/** После всех тем новые слова берём из словаря: сначала основные и те, для которых есть готовая фраза. */
export function nextWords(knows: (i: ItemId) => boolean, n: number): ItemId[] {
  ranked ??= Object.keys(meta).filter(teachable).sort((a, b) => rank(a) - rank(b))
  const out: ItemId[] = []
  for (const w of ranked) if (!knows(`w:${w}`)) { out.push(`w:${w}`); if (out.length === n) break }
  return out
}
let ranked: string[] | null = null
let inPhrases: Set<ItemId> | null = null
const rank = (w: string) => {
  inPhrases ??= new Set(allPhrases.flatMap(p => [...itemsOf(p)]))
  return meta[w]!.level * 2 + (inPhrases.has(`w:${w}`) ? 0 : 1)
}
/** Можно ли учить это слово отдельно: слова из двух частей разбираются иначе. */
export const teachable = (w: string) => !w.includes(' ') && w in meta
