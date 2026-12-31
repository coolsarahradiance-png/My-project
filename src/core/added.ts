import type { LanguageData } from './types'

/**
 * Слова, которых нет в ngimannit.json: добавлены по просьбе автора языка («додумай слова для погоды»).
 * Новых корней нет: каждое сложено из готового слова и готового суффикса, по образцу слова из словаря.
 */
export const ADDED = [
  // как ketʼipθa «холод» от ketʼip «холодный»: небо + состояние
  { word: 'θeteθa', ru: 'погода', pos: 'n', root: 'θete', suffix: '-θa', topic: 'Природа' },
  // как pʰakʷe «почернеть»: облако + стать
  { word: 'ekeŋkʷe', ru: 'хмуриться (о небе)', pos: 'v', root: 'ekeŋ', suffix: '-kʷe', topic: 'Природа' },
  // как ekeŋðaŋ «безоблачный»: ветер + без
  { word: 'θiθeðaŋ', ru: 'безветренный', pos: 'n', root: 'θiθe', suffix: '-ðaŋ', topic: 'Природа' },
] as const

export function withAdded(raw: LanguageData): LanguageData {
  const topics = { ...raw.words_by_topic }, meta = { ...raw.words_meta }
  for (const a of ADDED) {
    topics[a.topic] = { ...topics[a.topic], [a.word]: a.ru }
    meta[a.word] = { pos: a.pos, level: 1, root: a.root, suffixes: [a.suffix], ...(a.pos === 'v' ? { object: 'none' as const } : {}) }
  }
  return { ...raw, words_by_topic: topics, words_meta: meta }
}
