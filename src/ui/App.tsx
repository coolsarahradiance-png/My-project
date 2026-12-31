import { useEffect, useRef, useState } from 'react'
import { answer, dayOf, finish, newState, start, upgrade, type State } from '../engine/lesson'
import { load, save } from '../storage'
import { Done } from './Done'
import { Lesson } from './Lesson'
import { Today } from './Today'

export function App() {
  const [state, setState] = useState<State | null>(null)
  const [open, setOpen] = useState(false)
  const [trouble, setTrouble] = useState(false)
  const writes = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    load().then(
      s => setState(s ? (s.session && !s.session.current ? finish(upgrade(s)) : upgrade(s)) : newState()),
      () => { setTrouble(true); setState(newState()) },
    )
    void navigator.storage?.persist?.().catch(() => false)
  }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [open])

  if (!state) return null
  const update = (s: State) => {
    setState(s)
    // Записи идут по очереди, чтобы старая не легла поверх новой.
    writes.current = writes.current.then(() => save(s)).then(() => setTrouble(false), () => setTrouble(true))
  }
  const today = () => dayOf(new Date())

  return (
    <>
      {trouble && <p className="trouble" role="status">Не получается сохранить прогресс на этом устройстве. Заниматься можно, но после закрытия всё начнётся заново.</p>}
      {!open || !state.session
        ? <Today state={state} day={today()} onMinutes={minutes => update({ ...state, minutes })}
            onStart={() => { update(start(state, today(), Math.random)); setOpen(true) }} />
        : <Lesson state={state} onClose={() => setOpen(false)}
            onAnswer={(reply, ms) => update(answer(state, reply, ms, today(), Math.random))}
            done={<Done state={state} onFinish={() => { update(finish(state)); setOpen(false) }} />} />}
    </>
  )
}
