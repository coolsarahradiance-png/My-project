import { useEffect, useMemo, useState } from 'react'
import { russian } from '../core/lang'
import { glossOf } from '../core/gloss'
import type { ItemId } from '../core/types'
import { literal, anatomy } from '../engine/anatomy'
import type { State } from '../engine/lesson'
import { itemsToLearn, understand, type ReadWord } from '../message/read'
import { AddWord } from './AddWord'
import { Reasons, Target } from './Phrase'

interface Props { state: State; text: string; onText: (t: string) => void; onLearn: (i: ItemId) => void; onWord: (w: string) => void }

export function Understand({ state, text, onText, onLearn, onWord }: Props) {
  // Разбор идёт после короткой паузы, чтобы не мешать печатать.
  const [settled, setSettled] = useState(text)
  useEffect(() => { const t = setTimeout(() => setSettled(text), 350); return () => clearTimeout(t) }, [text])
  const known = Object.keys(state.items).length
  const result = useMemo(() => understand(settled, i => i in state.items), [settled, known])
  return (
    <main className="screen">
      <h1>Понять сообщение</h1>
      <textarea className="plain" rows={4} value={text} onChange={e => onText(e.target.value)} aria-label="Сообщение подруги" placeholder="Вставь сообщение русскими буквами или транскрипцией"
        autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} />
      {text && <button className="quiet" onClick={() => onText('')}>Очистить</button>}
      {!text && <p className="note">Разберу каждое слово по частям и объясню, зачем нужна каждая. Ударения не важны.</p>}
      {result.map((s, i) => (
        <section key={i} className="sentence">
          <p className="meaning">{s.ru ?? 'Целиком перевести не смогла. Вот каждое слово:'}</p>
          {s.sexless && s.ru && <p className="note">«Он» и «она», «его» и «её» здесь звучат одинаково. Кто это – понятно из разговора.</p>}
          {s.words.map((w, k) => <Word key={k} word={w} state={state} onLearn={onLearn} onWord={onWord} />)}
        </section>
      ))}
    </main>
  )
}

function Word({ word, state, onLearn, onWord }: { word: ReadWord; state: State; onLearn: (i: ItemId) => void; onWord: (w: string) => void }) {
  const [best, ...others] = word.readings
  if (!best) return (
    <div className="word"><p className="ru">{word.text}</p>
      <p className="hint">{word.near ? <>Такого слова нет. Может быть, это <b>{russian(word.near)}</b> – {anatomy(word.near).map(literal).join(' ')}?</> : 'Не узнала это слово. Возможно, это имя или описка.'}</p></div>
  )
  const items = itemsToLearn(best)
  return (
    <div className="word">
      <Target parts={best} />
      <p>{anatomy(best).map(literal).join(' ')}</p>
      <details className="why"><summary>Разобрать по частям</summary>
        <Reasons parts={best} />
        {others.length > 0 && <p className="note">Можно прочесть и так: {others.map(o => anatomy(o).map(literal).join(' ')).filter((x, i, l) => l.indexOf(x) === i).join('; ')}.</p>}
        {items.map(i => <button key={i} className="quiet" onClick={() => onWord(i.slice(2))}>Открыть в словаре: {glossOf(i)}</button>)}
      </details>
      {items.filter(i => !(i in state.items)).map(i => <AddWord key={i} item={i} state={state} onLearn={onLearn} named />)}
    </div>
  )
}
