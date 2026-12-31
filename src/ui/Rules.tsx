import { glossOf, writeItem } from '../core/gloss'
import { core } from '../core/lang'
import type { ItemId } from '../core/types'
import { rules } from '../course/rules'
import { topics } from '../course/topics'
import type { State } from '../engine/lesson'
import { plural } from './plural'
import { RuleCard } from './RuleCard'

const VERB = ['Направление и участники', 'Хочу, могу, надо', 'Закончено', 'Время', 'Кто', 'Кого', 'Не', 'Откуда я знаю', 'Вопрос', 'Связь с другой фразой']
const NOUN = ['Который по счёту', 'Много', 'Чей', 'Этот или тот', 'Где, куда, с кем', 'Именно или не']

/** Части слова по местам: показываем только те, что уже встретились. */
function Order({ title, root, names, slots, kind, state }: { title: string; root: string; names: string[]; slots: Record<string, string>[]; kind: 'v' | 'n'; state: State }) {
  const list = slots.map((s, i) => ({
    name: names[i]!,
    items: Object.keys(s).map((k): ItemId => kind === 'n' && (k === 'ðaŋ' || k === 'tʼak') ? `d:${k}` : `${kind}:${k}`).filter(i => i in state.items),
  })).filter(x => x.items.length)
  if (!list.length) return null
  return (
    <details className="why"><summary>{title}</summary>
      <ol className="order">
        <li><b>{root}</b></li>
        {list.map(x => <li key={x.name}><b>{x.name}</b><br />{x.items.map(i => `${writeItem(i)} ${glossOf(i).split(',')[0]}`).join(', ')}</li>)}
      </ol>
    </details>
  )
}

export function Rules({ state }: { state: State }) {
  const met = rules.filter(r => state.rules.includes(r.id))
  return (
    <main className="screen">
      <h1>Правила</h1>
      {met.length === 0
        ? <p>Пока пусто. Правило появляется здесь после того, как ты встретишь его в занятии.</p>
        : <p>{met.length} {plural(met.length, 'правило', 'правила', 'правил')} из тех, что ты уже встретила.</p>}
      <section>
        <Order title="Глагол по порядку" root="Корень: само действие" names={VERB} slots={core.verbSlots} kind="v" state={state} />
        <Order title="Имя по порядку" root="Корень: само слово" names={NOUN} slots={core.nounSlots} kind="n" state={state} />
      </section>
      {topics.filter(t => met.some(r => r.topic === t.id)).map(t => (
        <section key={t.id} className="block">
          <h2>{t.id}. {t.title}</h2>
          <div>{met.filter(r => r.topic === t.id).map(r => <details key={r.id} className="why"><summary>{r.title}</summary><RuleCard rule={r} untitled /></details>)}</div>
        </section>
      ))}
    </main>
  )
}
