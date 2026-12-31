import { core, data, meta, russian, wordsOf } from '../core/lang'
import { grade, isDue, type Memo } from './memory'
import { shuffle } from './options'
import type { Rng } from './lesson'

/** По две-три буквы за раз. Порядок – чтобы сразу читались знакомые слова. */
export const GROUPS = [['a', 'n', 'i'], ['m', 'e'], ['p', 't'], ['k', 'ŋ'], ['β', 'θ'], ['ð', 'kʼ'], ['tʼ', 'pʼ'], ['tʰ', 'kʰ'], ['pʰ', 'kʷ']]
export const letterOf = (sound: string) => data.script.letters[sound]!
export type Letters = Record<string, Memo>
export const nextLetters = (known: Letters): string[] => GROUPS.find(g => g.some(x => !(x in known))) ?? []

/** Слова основного словаря, которые целиком читаются этими буквами. */
export const readable = (sounds: readonly string[]): string[] =>
  Object.keys(meta).filter(w => meta[w]!.level === 1 && !w.includes(' ') && core.seg(w).length > 2 && core.seg(w).every(x => sounds.includes(x)))

/** Все ли звуки фразы уже знакомы как буквы. */
export const readsScript = (parts: string, letters: readonly string[]): boolean =>
  letters.length > 0 && wordsOf(parts).every(w => core.join(w).every(x => letters.includes(x)))

export type ScriptTask =
  | { kind: 'see'; sound: string; word: string }
  | { kind: 'sound'; sound: string; options: string[] }  // буква → звук
  | { kind: 'letter'; sound: string; options: string[] } // звук → буква
  | { kind: 'read'; word: string; options: string[] }    // слово → русская запись

/** Короткая дорожка: новые буквы, потом буквы, которым пришёл срок, потом слова. */
export function scriptLesson(known: Letters, day: number, allowNew: boolean, rng: Rng): { fresh: string[]; tasks: ScriptTask[] } {
  const fresh = allowNew ? nextLetters(known) : []
  const all = [...Object.keys(known), ...fresh]
  const due = shuffle(Object.keys(known).filter(x => isDue(known[x], day)), rng).slice(0, 5)
  const words = readable(all)
  const near = (x: string) => [x, ...shuffle(all.filter(y => y !== x), rng).slice(0, 3)]
  const quiz = (x: string): ScriptTask[] => [{ kind: 'sound', sound: x, options: shuffle(near(x), rng) }, { kind: 'letter', sound: x, options: shuffle(near(x), rng) }]
  const picked: string[] = []
  // Слова подбираем так, чтобы в них были именно новые буквы или те, что пора повторить.
  for (const x of shuffle([...fresh, ...due, ...fresh, ...all], rng)) {
    if (picked.length >= 4) break
    const w = shuffle(words.filter(q => core.seg(q).includes(x) && !picked.includes(q)), rng)[0]
    if (w) picked.push(w)
  }
  const reads = picked.map((word): ScriptTask => {
    // Рядом ставим самые похожие слова: читать придётся до конца.
    const like = shuffle(words.filter(q => q !== word), rng).sort((a, b) => shared(b, word) - shared(a, word)).slice(0, 3)
    return { kind: 'read', word, options: shuffle([word, ...like], rng) }
  })
  return {
    fresh,
    tasks: [
      ...fresh.map((sound): ScriptTask => ({ kind: 'see', sound, word: words.filter(w => core.seg(w).includes(sound)).sort((a, b) => a.length - b.length)[0]! })),
      ...shuffle(fresh.flatMap(quiz), rng), ...due.flatMap(x => shuffle(quiz(x), rng).slice(0, 1)), ...reads,
    ],
  }
}
const shared = (a: string, b: string) => { const x = core.seg(a), y = core.seg(b); return x.filter(q => y.includes(q)).length - Math.abs(x.length - y.length) }
/** Какие буквы проверяет задание. */
export const lettersIn = (t: ScriptTask): string[] => t.kind === 'read' ? [...new Set(core.seg(t.word))] : [t.sound]
/** После дорожки: буква, в которой была ошибка, вернётся раньше. */
export function closeLesson(known: Letters, fresh: readonly string[], tasks: readonly ScriptTask[], failed: ReadonlySet<string>, day: number): Letters {
  const out = { ...known }
  const seen = new Set(tasks.filter(t => t.kind !== 'see').flatMap(lettersIn))
  for (const x of new Set([...fresh, ...seen])) if (fresh.includes(x) || isDue(out[x], day) || failed.has(x)) out[x] = grade(out[x], day, failed.has(x) ? 'again' : 'good')
  return out
}
/** Как звук пишется по-русски. */
export const soundName = (x: string) => /[aei]/.test(x) ? russian(x).normalize('NFD').replace(/\u0301/g, '') : core.cy(x)
