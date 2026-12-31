import { label } from '../core/gloss'
import { topics } from '../course/topics'
import { chunkId } from '../engine/analyze'
import { phrasesFor } from '../engine/own'
import { canSay, type State } from '../engine/lesson'
import { russian } from '../core/lang'
import { plural } from './plural'

export function Done({ state, onFinish }: { state: State; onFinish: () => void }) {
  const x = state.session!
  const n = canSay(state).length
  const learned = x.learned.map(i => {
    if (!i.startsWith('c:')) return label(i)!
    const p = phrasesFor(state.own).find(q => chunkId(q.parts) === i)!
    return `${russian(p.parts)} – ${p.ru}`
  })
  return (
    <main className="lesson">
      <div className="stage">
        <h1>Готово на сегодня</h1>
        {x.talked.map(t => <p key={t}>Ты провела целый разговор: «{topics.find(q => q.id === t)!.title}».</p>)}
        {n > 0 && <p>Ты уже можешь сказать {n} {plural(n, 'фразу', 'фразы', 'фраз')}.</p>}
        {learned.length > 0 && <><h2>Новое в этом занятии</h2><ul className="learned">{learned.map(t => <li key={t}>{t}</li>)}</ul></>}
      </div>
      <footer><button className="primary" onClick={onFinish}>На главный экран</button></footer>
    </main>
  )
}
