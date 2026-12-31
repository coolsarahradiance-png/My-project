import { ipa, russian } from '../core/lang'
import type { ItemId } from '../core/types'
import { breakdown } from '../engine/tiles'

/** Русская запись крупно, транскрипция мельче. */
export function Target({ parts, big }: { parts: string; big?: boolean }) {
  return (
    <div className={big ? 'target big' : 'target'}>
      <p className="ru">{russian(parts)}</p>
      <p className="ipa">{ipa(parts)}</p>
    </div>
  )
}
/** «къинэ́ учиться + -ни сейчас + -ап я» */
export function Parts({ parts, knows }: { parts: string; knows: (i: ItemId) => boolean }) {
  const words = breakdown(parts, knows)
  if (!words.length) return null
  return (
    <ul className="parts" aria-label="Из чего состоит">
      {words.map((w, i) => (
        <li key={i}>{w.map((p, k) => <span key={k}><b>{p.text}</b> {p.gloss}</span>)}</li>
      ))}
    </ul>
  )
}
