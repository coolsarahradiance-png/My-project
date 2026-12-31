import { glossOf, surface, writeItem } from '../core/gloss'
import { core, russian, stripPunct, wordsOf } from '../core/lang'
import type { ItemId, Phrase } from '../core/types'
import { itemsOfWord, type Knows } from './analyze'

export type Verdict =
  | { ok: true; note?: 'typo' | 'other' }
  | { ok: false; hint: string; item?: ItemId }

export const plainRu = (ru: string) =>
  stripPunct(ru.replace(/\([^)]*\)/g, '')).replace(/[«»–-]/g, ' ').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim().toLowerCase()

/** Все известные способы сказать то же самое. */
export function accepted(p: { parts: string; ru: string }, phrases: readonly Phrase[]): string[] {
  const same = phrases.filter(x => plainRu(x.ru) === plainRu(p.ru)).map(x => surface(x.parts))
  return [...new Set([surface(p.parts), ...same])]
}

/** Ввод русскими буквами или транскрипцией → звуки по словам. null – есть чужие знаки. */
export const bareWords = (text: string) =>
  text.normalize('NFC').replace(/[.,!?:;…"«»()–—-]/g, ' ').replace(/[ʼ’‘`´]/g, "'").split(/\s+/).filter(Boolean)
export function readInput(text: string): string[][] | null {
  const words = bareWords(text)
  const out = words.map(w => core.parseCyrillicOrIpa(w))
  return out.every(w => w !== null) ? out as string[][] : null
}

export function distance(a: readonly string[], b: readonly string[]): number {
  let row = b.map((_, i) => i + 1)
  a.forEach((x, i) => {
    let prev = i, left = i + 1
    row = b.map((y, j) => {
      const v = Math.min(row[j]! + 1, left + 1, prev + (x === y ? 0 : 1))
      prev = row[j]!; left = v
      return v
    })
  })
  return row.at(-1) ?? a.length
}

const name = (i: ItemId) => `${writeItem(i)} «${glossOf(i)}»`

/**
 * Что именно не так: первая часть, которая отличается.
 * Часть, которую ещё не объясняли, не называем – показываем слово целиком.
 */
function explain(expected: string, given: string, knows: Knows): Verdict {
  const wordWith = (i: ItemId) => russian(wordsOf(expected).find(w => itemsOfWord(w).includes(i))!)
  const mine = (i: ItemId) => knows(i) ? name(i) : writeItem(i)
  const split = (p: string) => wordsOf(p).flatMap(w => itemsOfWord(w)).filter(i => i !== 'g:pred')
  const e = split(expected)
  const g = split(given)
  if ([...e].sort().join() === [...g].sort().join()) {
    const i = e.findIndex((x, k) => x !== g[k])
    return i < 0
      ? { ok: false, hint: 'Части верные, но прицеплены не к тем словам.' }
      : { ok: false, hint: `Все части верные, другой только порядок: ${mine(e[i]!)} должно стоять раньше.` }
  }
  const missing = e.find(x => !g.includes(x))
  const extra = g.find(x => !e.includes(x))
  if (missing && !knows(missing)) return { ok: false, hint: `Посмотри на слово ${wordWith(missing)}.` }
  if (missing && extra) return { ok: false, item: missing, hint: `Здесь нужно ${name(missing)}, а у тебя ${mine(extra)}.` }
  if (missing) return { ok: false, item: missing, hint: `Не хватает части ${name(missing)}.` }
  if (extra) return { ok: false, item: extra, hint: `Лишняя часть: ${mine(extra)}.` }
  return { ok: false, hint: 'Одна из частей стоит дважды.' }
}

/** Проверка собранного из плиток. */
export function checkBuilt(p: { parts: string; ru: string }, built: { parts: string; surface: string; text: string }, phrases: readonly Phrase[], syllabic: boolean, knows: Knows): Verdict {
  const good = accepted(p, phrases)
  if (built.surface === good[0] || syllabic && built.surface === good[0]!.replace(/ /g, '')) return { ok: true }
  if (good.includes(built.surface)) return { ok: true, note: 'other' }
  if (syllabic) return { ok: false, hint: built.surface.length < good[0]!.replace(/ /g, '').length ? 'Не хватает слога.' : 'Слоги стоят в другом порядке.' }
  if (!built.parts) return { ok: false, hint: 'Начни со слова: части с чёрточкой прицепляются к нему сзади.' }
  try { return explain(p.parts, built.parts, knows) }
  catch { return { ok: false, hint: 'Эти части так не соединяются.' } }
}

/** Проверка того, что введено руками. */
export function checkTyped(p: { parts: string; ru: string }, text: string, phrases: readonly Phrase[], knows: Knows): Verdict {
  const words = readInput(text)
  if (!words?.length) return { ok: false, hint: 'Не узнала некоторые буквы. Пиши по-русски, как слышится, ударение не нужно.' }
  const got = words.flat()
  const good = accepted(p, phrases)
  const i = good.findIndex(s => s.replace(/ /g, '') === got.join(''))
  if (i === 0) return { ok: true }
  if (i > 0) return { ok: true, note: 'other' }

  const target = wordsOf(p.parts)
  const real = words.map(w => core.parse(w))
  const wanted = target.map(w => core.join(w))
  // Описка: одна буква, и получилось не другое слово языка, а ничего не значащее.
  if (words.length === target.length) {
    const off = words.map((w, k) => distance(w, wanted[k]!))
    const wrong = off.findIndex(d => d > 0)
    if (off.reduce((a, b) => a + b, 0) === 1 && real[wrong]!.length === 0 && wanted[wrong]!.length > 3) return { ok: true, note: 'typo' }
  }
  if (real.every(r => r.length)) {
    // Из нескольких прочтений берём самое близкое к нужному.
    const parts = real.map((r, k) => {
      const all = r.map(x => x.map(y => y[0]).join('-'))
      return all.find(x => x === target[k]) ?? all.find(x => x.split('-')[0] === target[k]?.split('-')[0]) ?? all[0]!
    }).join(' ')
    try { return explain(p.parts, parts, knows) } catch { /* ниже – простая подсказка */ }
  }
  const k = target.findIndex((_, n) => (words[n]?.join('') ?? '') !== wanted[n]!.join(''))
  if (k < 0) return { ok: false, hint: 'В конце есть лишнее слово.' }
  const mine = words[k] ? words[k]!.map(x => core.cy(x)).join('') : null
  return { ok: false, hint: mine ? `Посмотри на слово ${russian(target[k]!)}: у тебя «${mine}».` : `Не хватает слова ${russian(target[k]!)}.` }
}

/** Подсказка после неверного выбора перевода: часть, которая решает дело. */
export function explainChoice(p: Phrase, chosen: string, phrases: readonly Phrase[], knows: Knows): { hint: string; item?: ItemId } {
  const other = phrases.find(x => x.ru === chosen)
  const theirs = other ? wordsOf(other.parts).flatMap(w => itemsOfWord(w)) : []
  const item = wordsOf(p.parts).flatMap(w => itemsOfWord(w)).find(i => knows(i) && i !== 'g:pred' && !theirs.includes(i))
  return item ? { hint: `Здесь есть ${name(item)}.`, item } : { hint: 'Посмотри на фразу ещё раз целиком.' }
}
