import { useMemo, useState } from 'react'
import { glossOf, writeItem } from '../core/gloss'
import { core, ipa, meta, russian, structureOf } from '../core/lang'
import type { ItemId } from '../core/types'
import { anatomy, literal } from '../engine/anatomy'
import { examples, family, formsOf, lookalikes, search, topicNames, wordsOfTopic } from '../engine/dictionary'
import type { State } from '../engine/lesson'
import { Voice } from './Voice'
import { AddWord } from './AddWord'
import { Equation, Reasons, Target } from './Phrase'

interface Props { state: State; word: string | null; query: string; onQuery: (q: string) => void; onWord: (w: string | null) => void; onLearn: (i: ItemId) => void }

function List({ words, state, onWord }: { words: string[]; state: State; onWord: (w: string) => void }) {
  return (
    <ul className="wordlist">
      {words.map(w => (
        <li key={w}><button onClick={() => onWord(w)}>
          <b>{russian(w)}</b> <span className="soft">{ipa(w)}</span><br />{core.D[w]![0]}{`w:${w}` in state.items ? <span className="soft"> · учишь</span> : null}
        </button></li>
      ))}
    </ul>
  )
}

export function Dictionary({ state, word, query, onQuery, onWord, onLearn }: Props) {
  const [topic, setTopic] = useState('')
  const found = useMemo(() => search(query), [query])
  if (word) return <WordPage key={word} word={word} state={state} onWord={onWord} onLearn={onLearn} />
  const list = query.trim() ? found : topic ? wordsOfTopic(topic) : []
  return (
    <main className="screen">
      <h1>Словарь</h1>
      <input className="field" type="search" value={query} onChange={e => onQuery(e.target.value)} aria-label="Искать слово" placeholder="по-русски или нгиманнит"
        autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} />
      {!query.trim() && (
        <label className="topic">Тема
          <select className="field" value={topic} onChange={e => setTopic(e.target.value)}>
            <option value="">выбери тему</option>
            {topicNames.map(t => <option key={t}>{t}</option>)}
          </select>
        </label>
      )}
      {query.trim() && !found.length && <p>Такого слова нет. Попробуй другое, близкое по смыслу.</p>}
      <List words={list} state={state} onWord={onWord} />
    </main>
  )
}

function WordPage({ word, state, onWord, onLearn }: { word: string; state: State; onWord: (w: string | null) => void; onLearn: (i: ItemId) => void }) {
  const m = meta[word]!
  const id: ItemId = `w:${word}`
  const solid = !word.includes(' ')
  const kin = family(word), twins = lookalikes(word)
  const uses = solid ? examples(word, i => i in state.items) : []
  const governs = m.governs?.replace(/^-/, '')
  const needs: string[] = []
  if (m.pos === 'v') {
    needs.push('Глагол: дальше приклеиваются время и «кто».')
    if (m.object === 'none') needs.push('«Кого» или «что» к нему не приклеивают.')
    else needs.push('Если назван предмет, на глаголе стоит -вэ «его» или -пхэ «их».')
    if (governs) needs.push(`Имя после него получает ${writeItem(`n:${governs}`)} «${glossOf(`n:${governs}`)}».`)
  } else needs.push('К нему приклеиваются «мой», «много», «в», «с». Если добавить время и «кто», слово само станет сказуемым.')
  return (
    <main className="screen">
      <button className="quiet back" onClick={() => onWord(null)}>← К поиску</button>
      <Target parts={word} big />
      <p className="meaning">{core.D[word]![0]}</p>
      {solid && <Voice parts={word} />}
      <AddWord item={id} state={state} onLearn={onLearn} />
      {solid && <section className="block"><h2>Откуда это слово</h2>{structureOf(word) ? <Equation word={word} /> : <p>Это корень: на части он не делится.</p>}<Reasons parts={word} />{needs.map(t => <p key={t}>{t}</p>)}</section>}
      {twins.length > 0 && <section className="block"><h2>Не перепутай</h2>
        <p>Отличается только щелчком или выдохом:</p><List words={twins} state={state} onWord={onWord} /></section>}
      {kin.length > 1 && <section className="block"><h2>Семья слова</h2>
        <ul className="family">{kin.map(k => (
          <li key={k.word} style={{ paddingLeft: Math.min(k.depth, 3) * 20 }}>
            {k.word === word ? <p><b>{russian(k.word)}</b> – {core.D[k.word]![0]}</p> : <button className="quiet" onClick={() => onWord(k.word)}>{russian(k.word)} – {core.D[k.word]![0]}</button>}
          </li>
        ))}</ul></section>}
      {uses.length > 0 && <section className="block"><h2>Примеры</h2>
        <ul className="learned">{uses.map(p => <li key={p.parts}><Target parts={p.parts} /><p>{p.ru}</p></li>)}</ul></section>}
      {solid && <section className="block"><h2>Как меняется</h2>
        <ul className="learned">{formsOf(word).map(f => <li key={f}><b>{russian(f)}</b><br /><span className="soft">{literal(anatomy(f)[0]!)}</span></li>)}</ul></section>}
    </main>
  )
}
