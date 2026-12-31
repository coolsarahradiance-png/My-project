import { useContext } from 'react'
import { glossOf, label, writeItem } from '../core/gloss'
import { ipa, mongolian, russian, structureOf, wordsOf } from '../core/lang'
import { readsScript } from '../engine/script'
import { Mongol, View } from './view'
import type { ItemId } from '../core/types'
import { itemsOfWord } from '../engine/analyze'
import { anatomy, DERIVED, literal, whyOf, type Part } from '../engine/anatomy'

/** Русская запись крупно, транскрипция мельче. */
export function Target({ parts, big }: { parts: string; big?: boolean }) {
  const view = useContext(View)
  return (
    <div className={big ? 'target big' : 'target'}>
      <p className="ru">{russian(parts)}</p>
      {view.ipa && <p className="ipa">{ipa(parts)}</p>}
      {big && readsScript(parts, view.letters) && <Mongol text={mongolian(parts)} />}
    </div>
  )
}
/** Коротко: «къинэ́ учиться + -ни сейчас + -ап я». */
export function Parts({ parts }: { parts: string }) {
  return (
    <ul className="parts" aria-label="Из чего состоит">
      {anatomy(parts).map((w, i) => (
        <li key={i}>{w.parts.map((p, k) => <span key={k}><b>{p.text}</b> {p.gloss}</span>)}</li>
      ))}
    </ul>
  )
}
function Reason({ part: p }: { part: Part }) {
  return (
    <div>
      <dt><b>{p.text}</b> – {p.gloss}</dt>
      {p.why && <dd>{p.why}</dd>}
      {p.kin.length > 0 && <dd>Родственные слова: {p.kin.join(', ')}.</dd>}
    </div>
  )
}
/** «къинэ́ учиться + -м то, что получилось = къинэ́м урок»; `hidden` – без ответа. */
export function Equation({ word, hidden }: { word: string; hidden?: boolean }) {
  const s = structureOf(word)!
  return (
    <ul className="parts equation">
      <li>
        <span><b>{russian(s.root)}</b> {glossOf(`w:${s.root}`)}</span>
        {s.suffixes.map(x => <span key={x}><b>{writeItem(`d:${x}`)}</b> {DERIVED[x] ?? glossOf(`d:${x}`)}</span>)}
      </li>
      <li>= {hidden ? '?' : <span><b>{russian(word)}</b> {glossOf(`w:${word}`)}</span>}</li>
    </ul>
  )
}
/** То новое, ради чего показана фраза, – с причиной и роднёй. */
export function Focus({ parts, item }: { parts: string; item: ItemId }) {
  const part = anatomy(parts).flatMap(w => w.parts).find(p => p.item === item)
  if (part) return <dl className="focus"><Reason part={part} /></dl>
  // Суффикс внутри слова: показываем слово, в котором он спрятан.
  const holder = item.startsWith('d:') && wordsOf(parts).flatMap(w => itemsOfWord(w))
    .find(i => i.startsWith('w:') && structureOf(i.slice(2))?.suffixes.includes(item.slice(2)))
  if (holder) return <div className="focus"><Equation word={holder.slice(2)} /><p>{whyOf(item)}</p></div>
  const text = label(item)
  return text ? <p className="focus">{text}</p> : null
}
/** Подробно: зачем здесь каждая часть, с чем она родственна и почему так звучит. */
/** `shown` – часть, которую уже объяснили выше на том же экране. */
export function Reasons({ parts, shown }: { parts: string; shown?: ItemId }) {
  const words = anatomy(parts).filter(w => w.parts.length > 1 || w.parts[0]!.item !== shown)
  return (
    <div className="reasons">
      {words.map((w, i) => (
        <section key={i}>
          {w.parts.length > 1 && <h2>{w.word}</h2>}
          {w.parts.length > 1 && <p className="literal">Дословно: {literal(w)}</p>}
          <dl>
            {w.parts.filter(p => p.item !== shown).map((p, k) => <Reason key={k} part={p} />)}
          </dl>
          {w.predicate && <p>Отдельного «есть» нет: слово само получает окончания глагола.</p>}
          {w.sounds.map(t => <p key={t}>{t}</p>)}
        </section>
      ))}
    </div>
  )
}
