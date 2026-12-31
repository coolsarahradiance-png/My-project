import { useEffect, useRef, useState } from 'react'
import type { ItemId } from '../core/types'
import { adopt, answer, dayOf, finish, newState, start, upgrade, type State } from '../engine/lesson'
import { load, save } from '../storage'
import { Done } from './Done'
import { Dictionary } from './Dictionary'
import { Lesson } from './Lesson'
import { Nav, type Tab } from './Nav'
import { Today } from './Today'
import { Understand } from './Understand'
import { emptyDraft, Write } from './Write'

export function App() {
  const [state, setState] = useState<State | null>(null)
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('today')
  // Черновики живут здесь, чтобы не пропасть при переходе между экранами.
  const [draft, setDraft] = useState(emptyDraft)
  const [message, setMessage] = useState('')
  const [word, setWord] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [trouble, setTrouble] = useState(false)
  const writes = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    load().then(
      s => setState(s ? (s.session && !s.session.current ? finish(upgrade(s)) : upgrade(s)) : newState()),
      () => { setTrouble(true); setState(newState()) },
    )
    void navigator.storage?.persist?.().catch(() => false)
  }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [open, tab, word])

  if (!state) return null
  const update = (s: State) => {
    setState(s)
    // Записи идут по очереди, чтобы старая не легла поверх новой.
    writes.current = writes.current.then(() => save(s)).then(() => setTrouble(false), () => setTrouble(true))
  }
  const learn = (i: ItemId) => update(adopt(state, i))
  const look = (w: string) => { setWord(w); setTab('words') }
  const today = () => dayOf(new Date())

  return (
    <>
      {trouble && <p className="trouble" role="status">Не получается сохранить прогресс на этом устройстве. Заниматься можно, но после закрытия всё начнётся заново.</p>}
      {!open || !state.session
        ? <>
          {tab === 'write' && <Write state={state} draft={draft} onDraft={setDraft} onLearn={learn} />}
          {tab === 'read' && <Understand state={state} text={message} onText={setMessage} onLearn={learn} onWord={look} />}
          {tab === 'words' && <Dictionary state={state} word={word} query={query} onQuery={setQuery} onWord={setWord} onLearn={learn} />}
          {tab === 'today' && <Today state={state} day={today()} onMinutes={minutes => update({ ...state, minutes })}
            onStart={() => { update(start(state, today(), Math.random)); setOpen(true) }} />}
          <Nav tab={tab} onTab={t => { if (t === 'words') setWord(null); setTab(t) }} />
        </>
        : <Lesson state={state} onClose={() => setOpen(false)}
            onAnswer={(reply, ms) => update(answer(state, reply, ms, today(), Math.random))}
            done={<Done state={state} onFinish={() => { update(finish(state)); setOpen(false) }} />} />}
    </>
  )
}
