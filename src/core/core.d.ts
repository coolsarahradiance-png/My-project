/** Одна часть разбора: [часть, значение, номер места]. */
export type ParsedPart = [part: string, meaning: string, slot: number]
export type Slots = Record<string, string>[]
export interface Core {
  D: Record<string, [ru: string, pos: 'v' | 'n', topic: string]>
  seg(w: string): string[]
  /** Склеивает ОДНО слово из частей: 'mapi-ni-ap' → массив звуков. */
  join(parts: string): string[]
  word(s: string): string[][]
  cy(s: string): string
  cyStress(s: string): string
  ipa(s: string): string
  mongolian(s: string): string
  parseCyrillicOrIpa(t: string): string[] | null
  parse(t: string[]): ParsedPart[][]
  number(n: number): string
  verbSlots: Slots
  nounSlots: Slots
  derivation: Record<string, string>
}
export function createCore(data: unknown): Core
