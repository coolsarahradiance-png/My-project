import { glossOf, surface, writeItem } from '../core/gloss'
import { core, russian, wordsOf } from '../core/lang'
import type { ItemId } from '../core/types'
import { itemsOfWord, type Knows } from './analyze'

/**
 * Плитка для сборки фразы:
 *  word   – слово или корень, с него начинается новое слово
 *  suffix – приклеивается к предыдущему
 *  syl    – слог; так собирают готовую фразу из одного слова
 */
export interface Tile { kind: 'word' | 'suffix' | 'syl'; parts: string; text: string; item?: ItemId }

const suffixTile = (item: ItemId): Tile => ({ kind: 'suffix', parts: item.slice(2), text: writeItem(item), item })

/** Делит слово на плитки. Если какая-то часть ещё не знакома, слово остаётся целым. */
export function tilesOfWord(word: string, knows: Knows): Tile[] {
  const whole: Tile = { kind: 'word', parts: word, text: russian(word) }
  const items = itemsOfWord(word).filter(i => i !== 'g:pred')
  const m = word.split('-')
  if (!items.every(knows)) return [whole]
  const irregular = items[0]!.startsWith('f:')
  const head = irregular ? m.slice(0, 3).join('-') : m[0]!
  const rest = irregular ? m.slice(3) : m.slice(1)
  if (!irregular && items[0] !== `w:${head}` || rest.length !== items.length - 1) return [whole]
  return [{ kind: 'word', parts: head, text: russian(head), item: items[0] }, ...items.slice(1).map(suffixTile)]
}

const VOWEL = /^[iea]$/
/** Слоги: согласный перед гласным уходит к нему, остальные закрывают предыдущий слог. */
export function syllables(word: string): string[] {
  const s = core.join(word)
  const out: string[] = []
  let cur = ''
  s.forEach((x, i) => {
    const starts = VOWEL.test(x) ? i === 0 || VOWEL.test(s[i - 1]!) : i > 0 && VOWEL.test(s[i + 1] ?? '')
    if (starts && cur) { out.push(cur); cur = '' }
    cur += x
  })
  return cur ? [...out, cur] : out
}

export function tilesOf(parts: string, knows: Knows): Tile[] {
  const words = wordsOf(parts)
  const tiles = words.flatMap(w => tilesOfWord(w, knows))
  if (tiles.length > 1) return tiles
  const syl = syllables(words[0]!)
  return syl.length > 1 ? syl.map(s => ({ kind: 'syl', parts: s, text: core.cy(s) })) : tiles
}

/** Собранное: части для join или просто звуки, если складывали слоги. */
export function assembled(tiles: readonly Tile[]): { parts: string; surface: string; text: string } {
  if (tiles[0]?.kind === 'syl') {
    const s = tiles.map(t => t.parts).join('')
    return { parts: s, surface: s, text: tiles.map(t => t.text).join('') }
  }
  let parts = ''
  for (const t of tiles) parts += t.kind === 'suffix' ? (parts ? `-${t.parts}` : '') : `${parts ? ' ' : ''}${t.parts}`
  if (!parts || tiles[0]!.kind === 'suffix') return { parts: '', surface: '', text: tiles.map(t => t.text).join(' ') }
  return { parts, surface: surface(parts), text: russian(parts) }
}

export interface Piece { text: string; gloss: string }
/** Разбор фразы по частям – только тех слов, где всё уже знакомо. */
export function breakdown(parts: string, knows: Knows): Piece[][] {
  return wordsOf(parts).map(w => tilesOfWord(w, knows))
    .filter(ts => ts.every(t => t.item))
    .map(ts => ts.map(t => ({ text: t.text, gloss: glossOf(t.item!) })))
}
