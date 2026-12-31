import { core, data, meta, structureOf } from '../core/lang'
import type { ItemId, Phrase } from '../core/types'
import { allPhrases } from '../course/course'
import { itemsOf } from './analyze'
import { areSimilar } from './similar'

export const topicNames = Object.keys(data.words_by_topic)
/** Слова темы: сначала основные. */
export const wordsOfTopic = (t: string) => Object.keys(data.words_by_topic[t] ?? {}).sort((a, b) => meta[a]!.level - meta[b]!.level)

const flat = (s: string) => s.toLowerCase().replace(/ё/g, 'е')
/** Поиск по-русски и на языке. Точные совпадения первыми. */
export function search(query: string, limit = 60): string[] {
  const q = flat(query.trim())
  if (!q) return []
  const sounds = core.parseCyrillicOrIpa(q.replace(/\s/g, ''))?.join('') ?? null
  const scored: [number, string][] = []
  for (const w in core.D) {
    const ru = flat(core.D[w]![0])
    const parts = ru.replace(/\([^)]*\)/g, '').split(/[,;]/).map(x => x.trim())
    const bare = w.replace(/ /g, '')
    const score = sounds === bare ? 0 : parts.includes(q) ? 1 : parts.some(p => p.startsWith(q)) ? 2 : ru.split(/[\s,;(]+/).some(x => x.startsWith(q)) ? 3
      : q.length > 1 && sounds && bare.startsWith(sounds) ? 4 : q.length > 2 && ru.includes(q) ? 5 : 9
    if (score < 9) scored.push([score + meta[w]!.level / 10, w])
  }
  return scored.sort((a, b) => a[0] - b[0]).slice(0, limit).map(x => x[1])
}
const children = (() => {
  const map = new Map<string, string[]>()
  for (const w in meta) { const s = structureOf(w); if (s) map.set(s.root, [...(map.get(s.root) ?? []), w]) }
  return map
})()
/** Семья слова: самый первый корень и всё, что от него образовано. */
export function family(word: string): { word: string; depth: number }[] {
  let root = word
  for (let s = structureOf(root); s && s.root in meta; s = structureOf(root)) root = s.root
  const out: { word: string; depth: number }[] = []
  const walk = (w: string, depth: number) => { out.push({ word: w, depth }); for (const c of children.get(w) ?? []) if (!out.some(x => x.word === c)) walk(c, depth + 1) }
  walk(root, 0)
  return out
}
/** Слова, которые отличаются только выдохом или щелчком. */
export const lookalikes = (word: string) => Object.keys(meta).filter(w => areSimilar(`w:${w}`, `w:${word}`))
/** Примеры: сначала те, где всё остальное знакомо, потом короткие. */
export function examples(word: string, known: (i: ItemId) => boolean, n = 3): Phrase[] {
  const id: ItemId = `w:${word}`
  return allPhrases.filter(p => itemsOf(p).includes(id))
    .map(p => ({ p, unknown: itemsOf(p).filter(i => i !== id && !known(i)).length }))
    .sort((a, b) => a.unknown - b.unknown || a.p.parts.length - b.p.parts.length).slice(0, n).map(x => x.p)
}
/** Главные формы слова: из них видно, что куда приклеивается. */
export const formsOf = (word: string): string[] => meta[word]!.pos === 'v'
  ? ['ni-ap', 'ni-ik', 'ni-at', 'ŋe-ni-ap', 'ni-ap-kʷa', 'a-ap', 'βi-ap'].map(x => `${word}-${x}`)
  : ['pʼa', 'ak', 'ŋa', 'mi', 'kʼat'].map(x => `${word}-${x}`)
