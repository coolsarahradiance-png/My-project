import { useMemo } from 'react'
import { canSay, preview, type State } from '../engine/lesson'
import { nextLetters } from '../engine/script'
import { Install } from './Install'
import { plural } from './plural'
import { Target } from './Phrase'

interface Props { state: State; day: number; onMinutes: (m: State['minutes']) => void; onStart: () => void; onScript: () => void; onSettings: () => void }

export function Today({ state, day, onMinutes, onStart, onScript, onSettings }: Props) {
  const plan = preview(state, day)
  const say = useMemo(() => canSay(state), [state])
  // Каждый день показываем другие три фразы.
  const three = say.length <= 3 ? say : [0, 1, 2].map(i => say[(day + Math.floor(i * say.length / 3)) % say.length]!)
  const fresh = nextLetters(state.letters ?? {}).length > 0 && state.lettersDay !== day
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
      {state.sessions === 0 && <Install title="Сначала поставь на экран «Домой»" />}
      <section className="say">
        <h2>Что ты уже можешь сказать</h2>
        {say.length === 0
          ? <p>Пока пусто. Первые фразы появятся здесь после первого занятия.</p>
          : <>
              <p>{say.length} {plural(say.length, 'фраза', 'фразы', 'фраз')}, например:</p>
              <ul>{three.map(p => <li key={p.parts}><Target parts={p.parts} /><p>{p.ru}</p></li>)}</ul>
            </>}
      </section>
      {state.view?.script && <button className="wide" onClick={onScript}>Монгольское письмо: {fresh ? 'новые буквы' : 'повторить'}</button>}
      <button className="quiet wide" onClick={onSettings}>Настройки</button>
    </main>
  )
}
