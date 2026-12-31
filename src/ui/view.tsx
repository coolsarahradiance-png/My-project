import { createContext } from 'react'

/** Что показывать рядом с русской записью. letters – выученные монгольские буквы, если это письмо включено: незнакомые не мешают речи. */
export const View = createContext<{ ipa: boolean; letters: readonly string[] }>({ ipa: true, letters: [] })

/** Старомонгольское письмо идёт сверху вниз, столбцы – слева направо. */
export function Mongol({ text, large }: { text: string; large?: boolean }) {
  return <p className={large ? 'mongol large' : 'mongol'} lang="mn-Mong">{text}</p>
}
