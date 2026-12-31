export type VerbObject = 'required_if_known' | 'optional' | 'none'
export interface WordMeta {
  pos: 'v' | 'n'
  level: 1 | 2
  root?: string
  suffixes?: string[]
  object?: VerbObject
  governs?: string
}
export interface RawPhrase { parts: string; form: string; ru: string }
export interface LanguageData {
  script: { letters: Record<string, string> }
  words_by_topic: Record<string, Record<string, string>>
  words_meta: Record<string, WordMeta>
  phrases: Record<string, RawPhrase[]>
  dialogues: Record<string, RawPhrase[]>
  constructions_b1: (RawPhrase & { title: string; how: string })[]
}

/**
 * «Вещь», которую можно выучить:
 *  w:слово         слово
 *  v:часть         суффикс глагола        n:часть  суффикс имени
 *  d:часть         суффикс, делающий новые слова (d:m – это и -m, и -em)
 *  f:нап           слитная форма «быть» (nap, nik, nat…)
 *  i:глагол:основа особая основа неправильного глагола
 *  c:части         готовая фраза, которую учат целиком
 *  g:имя           приём, у которого нет своей части (сравнение, «который»)
 *  r:redup         повтор первого слога
 */
export type ItemId = `${'w' | 'v' | 'n' | 'd' | 'f' | 'i' | 'c' | 'g' | 'r'}:${string}`

export interface Phrase { parts: string; ru: string; source: string }
