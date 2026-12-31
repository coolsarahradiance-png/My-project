import type { State } from '../engine/lesson'
import { Backup } from './Backup'
import { Install } from './Install'

export function Settings({ state, onChange, onClose }: { state: State; onChange: (s: State) => void; onClose: () => void }) {
  const view = state.view ?? {}
  return (
    <main className="screen">
      <button className="quiet back" onClick={onClose}>← Назад</button>
      <h1>Настройки</h1>
      <fieldset>
        <legend>Сколько заниматься</legend>
        {([5, 10, 15] as const).map(m => (
          <label key={m}><input type="radio" name="minutes" checked={state.minutes === m} onChange={() => onChange({ ...state, minutes: m })} /><span>{m} мин</span></label>
        ))}
      </fieldset>
      <section className="block">
        <h2>Новых слов в день</h2>
        <div className="stepper">
          <button aria-label="Меньше" disabled={state.perDay <= 3} onClick={() => onChange({ ...state, perDay: state.perDay - 1 })}>−</button>
          <b aria-live="polite">{state.perDay}</b>
          <button aria-label="Больше" disabled={state.perDay >= 15} onClick={() => onChange({ ...state, perDay: state.perDay + 1 })}>+</button>
        </div>
        <p className="note">Если накопилось много повторений, новых слов в этот день не будет.</p>
      </section>
      <section className="block">
        <h2>Вид записи</h2>
        <label className="switch"><input type="checkbox" checked={view.ipa ?? true} onChange={e => onChange({ ...state, view: { ...view, ipa: e.target.checked } })} /><span>Транскрипция под русской записью</span></label>
        <label className="switch"><input type="checkbox" checked={view.script ?? false} onChange={e => onChange({ ...state, view: { ...view, script: e.target.checked } })} /><span>Монгольское письмо</span></label>
        <p className="note">Монгольское письмо учится отдельно, по 2–3 буквы в день. Кнопка появится на экране «Сегодня», а в занятиях это письмо видно только там, где все буквы уже знакомы.</p>
      </section>
      <Backup state={state} onChange={onChange} />
      <Install title="На экран «Домой»" />
    </main>
  )
}
