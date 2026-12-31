import { analyzable } from './engine/known'
import { finish, upgrade, type State } from './engine/lesson'

/** Один файл с прогрессом и, если есть, записями голоса. */
export interface Backup { app: 'ngimannit'; saved: string; state: State; voice?: Record<string, string> }

export const pack = (state: State, voice?: Record<string, string>): string =>
  JSON.stringify({ app: 'ngimannit', saved: new Date().toISOString(), state, ...(voice && Object.keys(voice).length ? { voice } : {}) } satisfies Backup)

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const isMemo = (x: unknown) => isObject(x) && ['due', 'last', 'stability', 'difficulty', 'reps', 'lapses'].every(k => num(x[k]))
const memoOrNone = (x: unknown) => x === undefined || isMemo(x)
const all = (x: unknown, ok: (v: unknown) => boolean) => isObject(x) && Object.values(x).every(ok)
const list = (x: unknown, type: string) => Array.isArray(x) && x.every(v => typeof v === type)
const isItem = (x: unknown) => isObject(x) && ['day', 'session', 'rung', 'ok', 'last'].every(k => num(x[k])) && [1, 2, 3, 4].includes(x.rung as number) && memoOrNone(x.u) && memoOrNone(x.s)

/** Читает файл; если это не наш прогресс или он повреждён – null, и ничего не меняется. */
export function unpack(text: string): Backup | null {
  let b: unknown
  try { b = JSON.parse(text.trim()) } catch { return null }
  if (!isObject(b) || b.app !== 'ngimannit' || !isObject(b.state)) return null
  const s = b.state
  const good = (s.version === 1 || s.version === 2) && all(s.items, isItem) && all(s.used, num)
    && list(s.rules, 'string') && list(s.talks, 'number') && [5, 10, 15].includes(s.minutes as number)
    && num(s.perDay) && s.perDay >= 3 && s.perDay <= 15 && num(s.count) && num(s.sessions) && num(s.pace) && s.pace > 0
    && (s.lastDay === null || num(s.lastDay)) && (s.version === 1 || all(s.pairs, isMemo) && (s.restDay === null || num(s.restDay)))
    && (s.own === undefined || list(s.own, 'string')) && (s.letters === undefined || all(s.letters, isMemo)) && (s.lettersDay === undefined || num(s.lettersDay))
    && (s.view === undefined || isObject(s.view))
  if (!good) return null
  // Начатое занятие не переносим: каждый ответ из него уже учтён. Незнакомые этой версии вещи пропускаем.
  const state = finish(upgrade(s as unknown as State))
  const voice = isObject(b.voice) ? Object.fromEntries(Object.entries(b.voice).filter((e): e is [string, string] => typeof e[1] === 'string' && /^data:audio\/[^,]*;base64,/.test(e[1]))) : {}
  return {
    app: 'ngimannit', saved: typeof b.saved === 'string' ? b.saved : '', voice,
    state: { ...state, items: Object.fromEntries(Object.entries(state.items).filter(([i]) => analyzable(i))), own: state.own.filter(analyzable) },
  }
}
