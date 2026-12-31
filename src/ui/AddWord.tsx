import type { ItemId } from '../core/types'
import type { State } from '../engine/lesson'
import { teachable } from '../engine/own'
import { glossOf, writeItem } from '../core/gloss'

/** Кнопка «учить это слово»; для знакомого слова – просто пометка. */
export function AddWord({ item, state, onLearn, named }: { item: ItemId; state: State; onLearn: (i: ItemId) => void; named?: boolean }) {
  if (!item.startsWith('w:') || !teachable(item.slice(2))) return null
  const name = named ? ` ${writeItem(item)} – ${glossOf(item).split(',')[0]}` : ''
  if (item in state.items) return <p className="note">{named ? `${writeItem(item)} – ` : ''}{named ? 'уже учишь' : 'Ты уже учишь это слово.'}</p>
  if (state.own.includes(item)) return <p className="note" role="status">{named ? `${writeItem(item)} – ` : ''}{named ? 'скоро появится в занятии' : 'Добавлено. Слово появится в ближайших занятиях.'}</p>
  return <button className="add" onClick={() => onLearn(item)}>Учить{name || ' это слово'}</button>
}
