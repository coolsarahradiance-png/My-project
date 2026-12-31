import { useState } from 'react'
import { glossOf } from '../core/gloss'
import { core, mongolian, russian } from '../core/lang'
import { closeLesson, letterOf, lettersIn, scriptLesson, soundName, type Letters, type ScriptTask } from '../engine/script'
import { Mongol } from './view'

interface Props { letters: Letters; day: number; rested: boolean; onClose: () => void; onDone: (l: Letters, fresh: boolean) => void }
const JOIN = '\u200d'

/** Короткая дорожка монгольского письма. Прогресс сохраняется в конце. */
export function Script({ letters, day, rested, onClose, onDone }: Props) {
  const [plan] = useState(() => scriptLesson(letters, day, rested, Math.random))
  const [queue, setQueue] = useState(plan.tasks)
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set())
  const [picked, setPicked] = useState<string | null>(null)
  const t = queue[0]
  const total = plan.tasks.length

  const next = (rest: ScriptTask[]) => {
    setPicked(null); setQueue(rest); window.scrollTo(0, 0)
    if (!rest.length) onDone(closeLesson(letters, plan.fresh, plan.tasks, failed, day), plan.fresh.length > 0)
  }
  if (!t) return (
    <main className="lesson"><div className="stage">
      <h1>Готово</h1>
      <p className="meaning">{total === 0 ? 'Сегодня буквам пора отдохнуть. Возвращайся завтра.' : plan.fresh.length ? `Новые буквы: ${plan.fresh.map(soundName).join(', ')}.` : 'Ты повторила знакомые буквы.'}</p>
    </div><footer><button className="primary" onClick={onClose}>На главный экран</button></footer></main>
  )
  const right = t.kind === 'read' ? t.word : t.sound
  const ok = picked === right
  const answer = (o: string) => {
    setPicked(o)
    // При ошибке слабой считаем букву, которую спутали, а в слове – те, которых нет в выбранном.
    if (o !== right) setFailed(new Set([...failed, ...(t.kind === 'read' ? lettersIn(t).filter(x => !core.seg(o).includes(x)) : [right])]))
  }
  const show = (o: string) => t.kind === 'read' ? russian(o) : t.kind === 'letter' ? <Mongol text={letterOf(o)} large /> : soundName(o)
  return (
    <main className="lesson">
      <header>
        <button className="close" onClick={onClose} aria-label="Прервать">✕</button>
        <progress max={total} value={Math.max(0, total - queue.length)} aria-label="Сколько пройдено" />
      </header>
      {t.kind === 'see' ? <>
        <div className="stage">
          <h1>Новая буква</h1>
          <p className="meaning">Звук <b>{soundName(t.sound)}</b></p>
          <Mongol text={letterOf(t.sound)} large />
          <p>Буква меняет вид: в начале слова, в середине и в конце.</p>
          <div className="forms">
            {[letterOf(t.sound) + JOIN, JOIN + letterOf(t.sound) + JOIN, JOIN + letterOf(t.sound)].map((f, i) => <div key={i}><Mongol text={f} large /><p className="note">{['начало', 'середина', 'конец'][i]}</p></div>)}
          </div>
          <div className="inword"><Mongol text={mongolian(t.word)} large /><p><b>{russian(t.word)}</b><br />{glossOf(`w:${t.word}`)}</p></div>
          <p className="note">Читай сверху вниз: одна буква – один звук.</p>
        </div>
        <footer><button className="primary" onClick={() => next(queue.slice(1))}>Дальше</button></footer>
      </> : <>
        <div className="stage">
          <h1>{picked === null ? t.kind === 'read' ? 'Прочитай слово' : t.kind === 'sound' ? 'Какой это звук?' : 'Найди букву' : ok ? 'Верно' : 'Почти'}</h1>
          {t.kind === 'letter' ? <p className="meaning">Звук <b>{soundName(t.sound)}</b></p> : <Mongol text={t.kind === 'read' ? mongolian(t.word) : letterOf(t.sound)} large />}
          {picked !== null && t.kind === 'read' && <p className="meaning"><b>{russian(t.word)}</b> – {glossOf(`w:${t.word}`)}</p>}
          {picked !== null && t.kind === 'read' && <ul className="spell">{core.seg(t.word).map((x, i) => <li key={i}><Mongol text={letterOf(x)} /> {soundName(x)}</li>)}</ul>}
          {picked !== null && t.kind !== 'read' && <div className="inword"><Mongol text={letterOf(t.sound)} large /><p className="meaning">{soundName(t.sound)}</p></div>}
          {picked !== null && !ok && <p className="hint">Ты выбрала {t.kind === 'letter' ? `букву «${soundName(picked)}»` : `«${show(picked)}»`}. Скоро попробуем ещё раз.</p>}
        </div>
        {picked === null
          ? <footer className={t.kind === 'letter' ? 'options letters' : 'options'}>{t.options.map(o => <button key={o} aria-label={t.kind === 'letter' ? `буква ${t.options.indexOf(o) + 1}` : undefined} onClick={() => answer(o)}>{show(o)}</button>)}</footer>
          : <footer><button className="primary" onClick={() => next(ok ? queue.slice(1) : [...queue.slice(1, 4), t, ...queue.slice(4)])}>Дальше</button></footer>}
      </>}
    </main>
  )
}
