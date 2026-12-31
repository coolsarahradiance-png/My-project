import raw from '../../data/ngimannit.json'
import { withAdded } from './added'
import { createCore } from './core.js'
import type { LanguageData, WordMeta } from './types'

/** Словарь: ngimannit.json без изменений и несколько слов из added.ts. */
export const data = withAdded(raw as unknown as LanguageData)
export const core = createCore(data)
export const meta: Record<string, WordMeta> = data.words_meta

const PUNCT = /[.,!?:;]/g
export const stripPunct = (s: string) => s.replace(PUNCT, '')
export const wordsOf = (parts: string) => stripPunct(parts).split(/\s+/).filter(Boolean)

/** Транскрипция с сохранением знаков препинания. */
export const ipa = (parts: string) =>
  parts.split(' ').map(w => core.join(stripPunct(w)).join('') + (w.match(/[.,!?:;]+$/)?.[0] ?? '')).join(' ')
/** Русская запись с ударением. */
export const russian = (parts: string) => core.cyStress(parts)

/** Монгольская запись; запятая и точка – как в grammar.punctuation, вопрос и восклицание оставляем обычными. */
export const mongolian = (parts: string) =>
  parts.split(' ').map(w => core.mongolian(stripPunct(w)) + (w.match(/[.,!?:;]+$/)?.[0] ?? '').replace(/[,:;]/g, '᠂').replace(/\./g, '᠃')).join(' ')

const VOWEL = /[iea]$/
/** Присоединяет словообразующий суффикс. После согласного -m звучит как -em. */
export function derive(root: string, suffixes: string[]): string {
  return suffixes.reduce((w, s) => {
    const bare = s.replace(/^-/, '')
    return core.join(`${w}-${bare === 'm' && !VOWEL.test(w) ? 'em' : bare}`).join('')
  }, root)
}

/** Слова, чьё строение в данных не указано, но видно из самих данных (проверено тестом). */
export const EXTRA_ROOTS: Record<string, { root: string; suffixes: string[] }> = Object.fromEntries(
  ([
    ['kʷetam', 'kʷeta', 'm'], ['kimpetem', 'kimpet', 'm'], ['kʼinem', 'kʼine', 'm'], ['kʼinepiŋ', 'kʼine', 'piŋ'],
    ['kʼinekam', 'kʼine', 'kam'], ['meθakam', 'meθa', 'kam'], ['tʰimekam', 'tʰime', 'kam'], ['kimpetkam', 'kimpet', 'kam'],
    ['ðakim', 'ðaki', 'm'], ['mapim', 'mapi', 'm'], ['niŋatem', 'niŋat', 'm'], ['ŋipʰaŋem', 'ŋipʰaŋ', 'm'],
    ['θimim', 'θimi', 'm'], ['kʷimem', 'kʷime', 'm'], ['nimpam', 'nimpa', 'm'], ['βinam', 'βina', 'm'],
    ['mimam', 'mima', 'm'], ['anamem', 'anam', 'm'], ['eŋammik', 'eŋak', 'mik'],
  ] as const).map(([w, root, s]) => [w, { root, suffixes: [s] }]),
)

export function structureOf(word: string): { root: string; suffixes: string[] } | null {
  const m = meta[word]
  if (m?.root && m.suffixes) return { root: m.root, suffixes: m.suffixes.map(s => s.replace(/^-/, '')) }
  return EXTRA_ROOTS[word] ?? null
}
