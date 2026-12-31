import { useMemo } from 'react'
import { canSay, preview, type State } from '../engine/lesson'
import { rules } from '../course/rules'
import { plural } from './plural'
import { Target } from './Phrase'
import { RuleCard } from './RuleCard'

interface Props { state: State; day: number; onMinutes: (m: State['minutes']) => void; onStart: () => void }

export function Today({ state, day, onMinutes, onStart }: Props) {
  const plan = preview(state, day)
  const say = useMemo(() => canSay(state), [state])
  // Каждый день показываем другие три фразы.
  const three = say.length <= 3 ? say : [0, 1, 2].map(i => say[(day + Math.floor(i * say.length / 3)) % say.length]!)
  const known = rules.filter(r => state.rules.includes(r.id))
  return (
    <main className="today">
      <h1>Сегодня</h1>
      <p className="plan">{plan.line}</p>
      <button className="primary" onClick={onStart}>{plan.resume ? 'Продолжить' : 'Начать'}</button>
      <p className="minutes">Примерно {plan.minutes} {plural(plan.minutes, 'минута', 'минуты', 'минут')}</p>
      {!plan.resume && (
        <fieldset>
          <legend>Сколько заниматься</legend>
          {([5, 10, 15] as const).map(m => (
            <label key={m}>
              <input type="radio" name="minutes" checked={state.minutes === m} onChange={() => onMinutes(m)} />
              <span>{m} мин</span>
            </label>
          ))}
        </fieldset>
      )}
      <section className="say">
        <h2>Что ты уже можешь сказать</h2>
        {say.length === 0
          ? <p>Пока пусто. Первые фразы появятся здесь после первого занятия.</p>
          : <>
              <p>{say.length} {plural(say.length, 'фраза', 'фразы', 'фраз')}, например:</p>
              <ul>{three.map(p => <li key={p.parts}><Target parts={p.parts} /><p>{p.ru}</p></li>)}</ul>
            </>}
      </section>
      {known.length > 0 && (
        <section className="say">
          <h2>Правила, которые ты уже встретила</h2>
          {known.map(r => <details key={r.id} className="why"><summary>{r.title}</summary><RuleCard rule={r} /></details>)}
        </section>
      )}
    </main>
  )
}
