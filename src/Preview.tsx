import { useMemo } from 'react'
import { core, ipa, russian } from './core/lang'
import type { ItemId } from './core/types'
import { walkTopic } from './course/course'
import { topics } from './course/topics'
import type { Step } from './engine/select'
import { ruleText } from './course/rules'
import type { CourseStep } from './course/course'

const LABEL: Record<Step['kind'], string> = {
  phrase: 'Новая фраза', new: 'Новое', reveal: 'Разбираем знакомое', guess: 'Догадайся',
}
const PRED: Partial<Record<ItemId, string>> = {
  'g:pred': 'слово само становится сказуемым', 'f:nap': 'nap – я есть', 'f:nik': 'nik – ты есть', 'f:nat': 'nat – он, она есть',
}
function describe(item: ItemId): string | null {
  if (item.startsWith('c:')) return null
  if (PRED[item]) return PRED[item]
  const id = item.slice(2)
  if (item.startsWith('w:')) return `${id} – ${core.D[id]?.[0] ?? ''}`
  const slots = item.startsWith('v:') ? core.verbSlots : core.nounSlots
  return `-${id} – ${slots.find(s => id in s)?.[id] ?? ''}`
}

/** Временная страница этапа 2: порядок, который строит программа. На этапе 3 её сменят экраны занятий. */
export function Preview() {
  const plan = useMemo(() => {
    const known = new Map<ItemId, number>()
    let day = 1
    return topics.filter(t => t.content).map(t => {
      const r = walkTopic(t.id, known, day)
      day = r.day + 1
      const days = new Map<number, CourseStep[]>()
      for (const s of r.steps) days.set(s.day, [...(days.get(s.day) ?? []), s])
      return { topic: t, days: [...days] }
    })
  }, [])
  return (
    <main>
      <h1>Нгиманнит</h1>
      <p className="lead">Черновик: в каком порядке программа ведёт тебя по первым темам. В каждой строке ново только одно, правило – сразу после встречи с ним.</p>
      {plan.map(({ topic, days }) => (
        <section key={topic.id}>
          <h2>{topic.id}. {topic.title}</h2>
          {days.map(([day, steps]) => (
            <div key={day}>
              <h3>День {day}</h3>
              <ol>
                {steps.map(s => (
                  <li key={s.item}>
                    <p className="target">{russian(s.phrase.parts)}</p>
                    <p className="ipa">{ipa(s.phrase.parts)}</p>
                    <p>{s.phrase.ru}</p>
                    <p className="hint">{[LABEL[s.kind], describe(s.item)].filter(Boolean).join(': ')}</p>
                    {s.rule && (
                      <aside>
                        <h4>{s.rule.title}</h4>
                        <p>{ruleText(s.rule)}</p>
                        {s.rule.examples.map(([parts, ru]) => <p key={parts}><b>{russian(parts)}</b> – {ru}</p>)}
                      </aside>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          ))}
          <h3>Разговор в конце темы</h3>
          <ul className="talk">
            {topic.content!.talk.map((l, i) => (
              <li key={i} className={l.who}>
                <p className="target">{russian(l.parts)}</p>
                <p>{l.ru}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  )
}
