import { REASONS } from '../course/reasons'
import { glossOf, writeItem } from '../core/gloss'
import { core, meta, russian, structureOf, wordsOf } from '../core/lang'
import type { ItemId } from '../core/types'
import { itemsOfWord } from './analyze'
import { tilesOfWord } from './tiles'

export interface Part { item: ItemId; text: string; gloss: string; why: string; kin: string[] }
export interface Anatomy {
  word: string
  parts: Part[]
  /** Имя стало сказуемым – приём без своей части. */
  predicate: boolean
  /** Почему звучит не так, как части по отдельности. */
  sounds: string[]
}

/** Родственные слова из словаря: корень → то, что от него образовано. */
const kinOf = (() => {
  const map = new Map<string, string[]>()
  for (const w in meta) {
    const s = structureOf(w)
    if (s && meta[w]!.level === 1) map.set(s.root, [...(map.get(s.root) ?? []), w])
  }
  return (w: string) => map.get(w) ?? []
})()

const quote = (w: string) => `${russian(w)} «${core.D[w]![0]}»`

export function whyOf(item: ItemId): string {
  if (REASONS[item]) return REASONS[item]
  const w = item.slice(2)
  if (!item.startsWith('w:')) return ''
  const s = structureOf(w)
  if (s) return `Складывается из ${quote(s.root)} и ${s.suffixes.map(x => `${writeItem(`d:${x}`)} «${DERIVED[x] ?? glossOf(`d:${x}`)}»`).join(', ')}.`
  return meta[w]?.pos === 'v' ? 'Корень глагола: само действие. С него глагол начинается.' : ''
}
export const DERIVED: Record<string, string> = { m: 'то, что получилось', kam: 'место', piŋ: 'кто делает', mik: 'маленький' }

/** Слияние на стыках: сравниваем части по отдельности с готовым словом. */
function soundsOf(word: string): string[] {
  if (/^nem-ni-/.test(word)) return []
  const pieces = word.split('-').map(p => core.seg(p))
  const apart = pieces.flat()
  const whole = core.join(word)
  if (apart.length !== whole.length) return []
  return apart.flatMap((x, i) => {
    if (x === whole[i]) return []
    const near = apart[i + 1] ?? ''
    return [`На стыке ${core.cy(x)} перед ${core.cy(near)} звучит как ${core.cy(whole[i]!)}: так легче произнести.`]
  })
}

/** Полный разбор: каждая часть фразы со значением и причиной. */
export function anatomy(parts: string): Anatomy[] {
  return wordsOf(parts).map(word => {
    const items = itemsOfWord(word)
    const list = tilesOfWord(word, () => true).map((t, i): Part => {
      const item = t.item ?? items[i]!
      const kin = item.startsWith('w:') ? kinOf(item.slice(2)).filter(w => w !== item.slice(2)).slice(0, 3).map(quote) : []
      return { item, text: t.text, gloss: glossOf(item), why: whyOf(item), kin }
    })
    return { word: russian(word), parts: list, predicate: items.includes('g:pred'), sounds: [...new Set(soundsOf(word))] }
  })
}
/** Дословно: «хороший + сейчас + ты». */
export const literal = (a: Anatomy) => a.parts.map(p => p.gloss.replace(/\s*\([^)]*\)/g, '').split(',')[0]!.trim()).join(' + ')
