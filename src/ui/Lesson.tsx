import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { glossOf, writeItem } from '../core/gloss'
import { ipa, russian } from '../core/lang'
import type { ItemId, Phrase } from '../core/types'
import { rules } from '../course/rules'
import { topics } from '../course/topics'
import { checkBuilt, checkTyped, explainChoice, type Verdict } from '../engine/check'
import { gapTiles } from '../engine/extra'
import { phrasesFor } from '../engine/own'
import type { Reply, State, Task } from '../engine/lesson'
import { assembled, type Tile } from '../engine/tiles'
import { Equation, Focus, Parts, Reasons, Target } from './Phrase'
import { RuleCard } from './RuleCard'
import { Voice } from './Voice'

interface Props { state: State; onClose: () => void; onAnswer: (reply: Reply, ms: number) => void; done: ReactNode }
type Held = { task: Task; verdict: Verdict; n: number }

const SEE = {
  phrase: 'Новая фраза', new: 'Новое', reveal: 'Смотри, из чего это сделано', guess: 'Новое',
}
const talkOf = (id: number) => topics.find(t => t.id === id)!.content!.talk
const phraseOf = (t: Task): Phrase | null =>
  t.kind === 'rule' || t.kind === 'pair' ? null : t.kind === 'talk' ? { ...talkOf(t.topic)[t.line]!, source: '' } : t.phrase

export function Lesson({ state, onClose, onAnswer, done }: Props) {
  const x = state.session!
  // Ответ уже сохранён, но разбор остаётся на экране, пока не нажата «Дальше».
  const [held, setHeld] = useState<Held | null>(null)
  const began = useRef(performance.now())
  const task = held?.task ?? x.current
  const n = held?.n ?? x.done
  useEffect(() => { began.current = performance.now(); window.scrollTo(0, 0) }, [n])

  if (!task) return done
  const knows = (i: ItemId) => i in state.items
  const phrases = phrasesFor(state.own)
  const reply = (verdict: Verdict) => {
    setHeld({ task, verdict, n })
    onAnswer(verdict, performance.now() - began.current)
  }
  const pass = () => onAnswer({ ok: true }, performance.now() - began.current)

  return (
    <main className="lesson">
      <header>
        <button className="close" onClick={onClose} aria-label="Прервать занятие">✕</button>
        <progress max={x.size} value={Math.min(x.done, x.size)} aria-label="Сколько пройдено" />
      </header>
      {x.recap && <p className="step"><b>Повторить</b> – то, что было сегодня</p>}
      {task.kind === 'see' ? <See key={n} task={task} onNext={pass} />
        : task.kind === 'rule' ? <Learn key={n} id={task.rule} onNext={pass} />
        : held && task.kind === 'pair' ? <PairFeedback task={task} verdict={held.verdict} onNext={() => setHeld(null)} />
        : held ? <Feedback task={task} verdict={held.verdict} state={state} onNext={() => setHeld(null)} />
        : task.kind === 'choose' ? <Choose key={n} phrases={phrases} task={task} knows={knows} onReply={reply} />
        : task.kind === 'build' ? <Build key={n} phrases={phrases} phrase={task.phrase} tiles={task.tiles} knows={knows} onReply={reply}
            head={<><h1>Собери фразу</h1><p className="prompt">{task.phrase.ru}</p></>} />
        : task.kind === 'type' ? <Type key={n} phrases={phrases} phrase={task.phrase} knows={knows} onReply={reply}
            head={<><h1>Напиши сама</h1><p className="prompt">{task.phrase.ru}</p></>} />
        : task.kind === 'gap' ? <Gap key={n} task={task} knows={knows} onReply={reply} />
        : task.kind === 'guess' ? <Guess key={n} task={task} onReply={reply} />
        : task.kind === 'pair' ? <Pair key={n} task={task} onReply={reply} />
        : <Talk key={n} phrases={phrases} task={task} knows={knows} onReply={reply} />}
    </main>
  )
}

function See({ task, onNext }: { task: Extract<Task, { kind: 'see' }>; onNext: () => void }) {
  return (
    <>
      <div className="stage">
        <h1>{SEE[task.step]}</h1>
        <Target parts={task.phrase.parts} big />
        <p className="meaning">{task.phrase.ru}</p>
        <Voice parts={task.phrase.parts} />
        <Focus parts={task.phrase.parts} item={task.item} />
        <Reasons parts={task.phrase.parts} shown={task.item} />
        {task.step === 'phrase' && <p className="note">Части заучивать не нужно: запомни фразу целиком, а к каждой части мы ещё вернёмся.</p>}
      </div>
      <footer><button className="primary" onClick={onNext}>Дальше</button></footer>
    </>
  )
}
function Learn({ id, onNext }: { id: string; onNext: () => void }) {
  return (
    <>
      <div className="stage"><h1>Правило</h1><RuleCard rule={rules.find(r => r.id === id)!} /></div>
      <footer><button className="primary" onClick={onNext}>Попробовать</button></footer>
    </>
  )
}

const FORGOT: Verdict = { ok: false, hint: 'Ничего страшного, посмотри ещё раз. Скоро вернёмся к этой фразе.' }

function Choose({ task, phrases, knows, onReply }: { phrases: readonly Phrase[]; task: Extract<Task, { kind: 'choose' }>; knows: (i: ItemId) => boolean; onReply: (v: Verdict) => void }) {
  return (
    <>
      <div className="stage"><h1>Что это значит?</h1><Target parts={task.phrase.parts} big /></div>
      <footer className="options">
        {task.options.map(o => (
          <button key={o} onClick={() => onReply(o === task.phrase.ru ? { ok: true } : { ok: false, ...explainChoice(task.phrase, o, phrases, knows) })}>{o}</button>
        ))}
        <button className="quiet" onClick={() => onReply(FORGOT)}>Не помню</button>
      </footer>
    </>
  )
}

type Of<K extends Task['kind']> = { task: Extract<Task, { kind: K }>; onReply: (v: Verdict) => void }
const named = (i: ItemId) => `${writeItem(i)} «${glossOf(i)}»`

/** Вставить одну часть на своё место. */
function Gap({ task, knows, onReply }: Of<'gap'> & { knows: (i: ItemId) => boolean }) {
  const tiles = gapTiles(task.phrase, knows)
  return (
    <>
      <div className="stage">
        <h1>Какой части не хватает?</h1>
        <p className="prompt">{task.phrase.ru}</p>
        <p className="gap">{tiles.map((t, i) => (
          <span key={i} className={i === task.hole ? 'hole' : t.kind}>{i === task.hole ? <span aria-label="пропуск">?</span> : t.text}</span>
        ))}</p>
      </div>
      <footer>
        <div className="pick">
          {task.options.map(o => (
            <button key={o} className="tile" onClick={() => onReply(o === task.item
              ? { ok: true } : { ok: false, item: task.item, hint: `Здесь нужно ${named(task.item)}, а у тебя ${named(o)}.` })}>{writeItem(o)}</button>
          ))}
        </div>
        <button className="quiet" onClick={() => onReply(FORGOT)}>Не помню</button>
      </footer>
    </>
  )
}
/** Слово, о котором можно догадаться: корень и суффикс уже знакомы. */
function Guess({ task, onReply }: Of<'guess'>) {
  const right = glossOf(task.item)
  return (
    <>
      <div className="stage">
        <h1>Догадайся</h1>
        <p className="target big"><span className="ru">{writeItem(task.item)}</span></p>
        <Equation word={task.item.slice(2)} hidden />
      </div>
      <footer className="options">
        {task.options.map(o => (
          <button key={o} onClick={() => onReply(o === right ? { ok: true } : { ok: false, hint: `${writeItem(task.item)} – это «${right}». Теперь ты знаешь это слово.` })}>{o}</button>
        ))}
      </footer>
    </>
  )
}
const written = (i: ItemId) => ipa(i.slice(2))
/** Два похожих слова рядом: выбрать нужное. */
function Pair({ task, onReply }: Of<'pair'>) {
  return (
    <>
      <div className="stage"><h1>Не перепутай</h1><p className="prompt">Где здесь «{glossOf(task.item)}»?</p></div>
      <footer className="options">
        {task.pair.map(i => (
          <button key={i} onClick={() => onReply(i === task.item ? { ok: true } : { ok: false, hint: 'Эти слова отличаются одним звуком. Посмотри на них рядом.' })}>
            <b>{writeItem(i)}</b> <span className="soft">{i.startsWith('w:') ? '' : '-'}{written(i)}</span>
          </button>
        ))}
        <button className="quiet" onClick={() => onReply(FORGOT)}>Не помню</button>
      </footer>
    </>
  )
}
function PairFeedback({ task, verdict, onNext }: { task: Extract<Task, { kind: 'pair' }>; verdict: Verdict; onNext: () => void }) {
  return (
    <>
      <div className="stage" role="status">
        <h1>{verdict.ok ? 'Верно' : 'Почти. Смотри, как надо'}</h1>
        {!verdict.ok && <p className="hint">{verdict.hint}</p>}
        <ul className="learned">{task.pair.map(i => <li key={i}><b>{writeItem(i)}</b> – {glossOf(i)}</li>)}</ul>
        <p>Знак ъ – короткий щелчок, х – выдох. Без них звук простой.</p>
      </div>
      <footer><button className="primary" autoFocus onClick={onNext}>Дальше</button></footer>
    </>
  )
}

interface Work { phrase: Phrase; phrases: readonly Phrase[]; knows: (i: ItemId) => boolean; head: ReactNode; onReply: (v: Verdict) => void; extra?: ReactNode }

function Build({ phrase, phrases, knows, tiles, head, onReply, extra }: Work & { tiles: Tile[] }) {
  const [picked, setPicked] = useState<number[]>([])
  const made = assembled(picked.map(i => tiles[i]!))
  const syllabic = tiles[0]!.kind === 'syl'
  // Собранная строка не должна прятаться под кнопками.
  const line = useRef<HTMLDivElement>(null)
  const foot = useRef<HTMLElement>(null)
  useEffect(() => {
    const under = line.current!.getBoundingClientRect().bottom + 12 - foot.current!.getBoundingClientRect().top
    if (under > 0) window.scrollBy(0, under)
  }, [picked])
  return (
    <>
      <div className="stage">
        {head}
        <p className="made" aria-live="polite">{made.text || '\u00a0'}</p>
        <div ref={line} className="line" aria-label="Твоя фраза">
          {picked.map((i, k) => (
            <button key={i} className="tile" onClick={() => setPicked(picked.filter((_, q) => q !== k))} aria-label={`Убрать ${tiles[i]!.text}`}>{tiles[i]!.text}</button>
          ))}
        </div>
        {picked.length > 0 && <p className="note">Нажми на часть в строке, чтобы убрать её.</p>}
      </div>
      <footer ref={foot}>
        <div className="tiles">
          {tiles.map((t, i) => (
            <button key={i} className="tile" disabled={picked.includes(i)} onClick={() => setPicked([...picked, i])}>{t.text}</button>
          ))}
        </div>
        <button className="primary" disabled={!picked.length} onClick={() => onReply(checkBuilt(phrase, made, phrases, syllabic, knows))}>Проверить</button>
        <div className="more">{extra}<button className="quiet" onClick={() => onReply(FORGOT)}>Не помню</button></div>
      </footer>
    </>
  )
}

function Type({ phrase, phrases, knows, head, onReply, extra }: Work) {
  const [text, setText] = useState('')
  const submit = (e: FormEvent) => { e.preventDefault(); if (text.trim()) onReply(checkTyped(phrase, text, phrases, knows)) }
  return (
    <form onSubmit={submit}>
      <div className="stage">
        {head}
        <input id="answer" value={text} onChange={e => setText(e.target.value)} aria-label="Твой ответ" placeholder="русскими буквами"
          autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="done" autoFocus />
        <p className="note">Ударение не нужно. Вместо ъ можно ь или '.</p>
      </div>
      <footer>
        <button className="primary" disabled={!text.trim()}>Проверить</button>
        <div className="more">{extra}<button type="button" className="quiet" onClick={() => onReply(FORGOT)}>Не помню</button></div>
      </footer>
    </form>
  )
}

function Talk({ task, phrases, knows, onReply }: { phrases: readonly Phrase[]; task: Extract<Task, { kind: 'talk' }>; knows: (i: ItemId) => boolean; onReply: (v: Verdict) => void }) {
  const [typing, setTyping] = useState(false)
  const talk = talkOf(task.topic)
  const line = talk[task.line]!
  const head = (
    <>
      <h1>Разговор</h1>
      <ul className="talk">
        {talk.slice(0, task.line).map((l, i) => (
          <li key={i} className={l.who}>
            <p className="ru">{russian(l.parts)}</p>
            <details><summary>Перевод</summary>{l.ru}</details>
          </li>
        ))}
      </ul>
      <p className="ask">Твой ответ:</p>
      <p className="prompt">{line.ru}</p>
    </>
  )
  const phrase = { parts: line.parts, ru: line.ru, source: '' }
  const extra = <button type="button" className="quiet" onClick={() => setTyping(!typing)}>{typing ? 'Собрать из частей' : 'Написать самой'}</button>
  return typing
    ? <Type phrase={phrase} phrases={phrases} knows={knows} head={head} onReply={onReply} extra={extra} />
    : <Build phrase={phrase} phrases={phrases} knows={knows} tiles={task.tiles} head={head} onReply={onReply} extra={extra} />
}

function Feedback({ task, verdict, state, onNext }: { task: Task; verdict: Verdict; state: State; onNext: () => void }) {
  const p = phraseOf(task)!
  const next = useRef<HTMLButtonElement>(null)
  useEffect(() => { next.current?.focus({ preventScroll: true }) }, [])
  const rule = !verdict.ok && verdict.item ? rules.find(r => r.after.includes(verdict.item!) && state.rules.includes(r.id)) : undefined
  return (
    <>
      <div className="stage" role="status">
        <h1>{verdict.ok ? (verdict.note === 'typo' ? 'Верно, только одна буква другая' : 'Верно') : 'Почти. Смотри, как надо'}</h1>
        {verdict.ok && verdict.note === 'other' && <p>Так тоже можно. Наш вариант:</p>}
        <Target parts={p.parts} big />
        <p className="meaning">{p.ru}</p>
        {!verdict.ok && <p className="hint">{verdict.hint}</p>}
        {task.kind === 'guess' && <Equation word={task.item.slice(2)} />}
        <Voice parts={p.parts} />
        <Parts parts={p.parts} />
        <details className="why"><summary>Почему так: каждая часть</summary><Reasons parts={p.parts} /></details>
        {rule && <RuleCard rule={rule} short />}
      </div>
      <footer><button ref={next} className="primary" onClick={onNext}>Дальше</button></footer>
    </>
  )
}
