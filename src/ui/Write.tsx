import { useMemo, useRef, useState } from 'react'
import { core, mongolian, wordsOf } from '../core/lang'
import type { ItemId } from '../core/types'
import { allPhrases } from '../course/course'
import { topics } from '../course/topics'
import { chunkId, itemsOfWord } from '../engine/analyze'
import type { State } from '../engine/lesson'
import { askLabel, asksFor, blank, compose, familiar, placesFor, tidy, type Kind, type Message } from '../message/compose'
import { ABOUT, FEEL, PRON, THINGS, THIS, VERBS, WHEN, WHO, WITH } from '../message/tables'
import { Voice } from './Voice'
import { AddWord } from './AddWord'
import { Parts, Reasons, Target } from './Phrase'

interface Line { parts: string; ru: string }
export interface Draft { lines: Line[]; now: Message }
export const emptyDraft: Draft = { lines: [], now: blank() }

const KINDS: [Kind, string][] = [['do', 'Что делаю'], ['be', 'Где я, с кем'], ['feel', 'Какая я'], ['this', 'Как вокруг'], ['have', 'Что у меня есть']]
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
/** Готовые фразы курса: их учат целиком. */
const ready = topics.flatMap(t => t.content?.order ?? []).filter(i => i.startsWith('c:')).map(i => ({ item: i, p: allPhrases.find(p => chunkId(p.parts) === i)! }))

interface Choice { key: string; text: string; patch: Partial<Message> }
interface Row { id: string; title: string; choices: Choice[] }
const none = (key: string, text: string, patch: Partial<Message>): Choice => ({ key, text, patch })

/** Какие вопросы задать, чтобы собрать фразу. */
function rows(m: Message): Row[] {
  const out: Row[] = []
  const people = m.mode === 'lets' || m.ask === 'who' || m.kind === 'this' ? [] : WHO
  if (people.length) out.push({ id: 'who', title: m.kind === 'have' ? 'У кого' : 'Кто', choices: people.map(w => ({ key: w.id, text: m.kind === 'have' ? `у ${w.gen}` : w.nom, patch: { who: w.id } })) })
  if (m.kind === 'do') {
    out.push({ id: 'verb', title: 'Что делает', choices: VERBS.map(v => ({ key: v.w, text: v.inf, patch: { verb: v.w } })) })
    out.push({ id: 'mode', title: 'Хочу, могу, надо', choices: ([['plain', 'просто делаю'], ['want', 'хочу'], ['can', 'могу'], ['must', 'надо'], ['lets', 'давай']] as const).map(([k, text]) => ({ key: k, text, patch: { mode: k } })) })
    const f = VERBS.find(v => v.w === m.verb)!.flags
    if ((f === 'о' || f === 'д') && m.ask !== 'what' && m.ask !== 'whom') out.push({ id: 'object', title: f === 'д' ? 'Кому' : 'Кого или что', choices: [
      none('-', 'не называть', { pron: null, thing: null }),
      ...PRON.map(p => ({ key: `p${p.id}`, text: f === 'д' ? p.dat : p.ru, patch: { pron: p.id, thing: null } })),
      ...(f === 'о' ? THINGS.filter(t => t.use.includes('о')).map(t => ({ key: `t${t.id}`, text: t.acc, patch: { thing: t.id, pron: null } })) : []),
    ] })
    if (f === 'п' && m.ask !== 'about') out.push({ id: 'about', title: 'О чём', choices: [none('-', 'не называть', { about: null }), ...ABOUT.map(x => ({ key: x.id, text: x.ru, patch: { about: x.id } }))] })
  }
  if (m.kind === 'feel') out.push({ id: 'state', title: 'Какая', choices: FEEL.map(x => ({ key: x.w, text: x[m.ask === 'who' ? 'm' : WHO.find(w => w.id === m.who)!.sex], patch: { state: x.w } })) })
  if (m.kind === 'this') out.push({ id: 'state', title: 'Как', choices: THIS.map(x => ({ key: x.w, text: x.ru, patch: { state: x.w } })) })
  if (m.kind === 'have') out.push({ id: 'thing', title: 'Что', choices: THINGS.filter(t => t.use.includes('е')).map(t => ({ key: t.id, text: t.ru, patch: { thing: t.id } })) })
  if (m.kind === 'do' || m.kind === 'be') {
    if (m.ask !== 'where') out.push({ id: 'place', title: placesFor(m)[0]!.id === placesFor(m)[0]!.parts.split('-')[0] && placesFor(m)[0]!.parts.endsWith('-mi') ? 'Куда' : 'Где', choices: [none('-', 'не называть', { place: null }), ...placesFor(m).map(x => ({ key: x.id, text: x.ru, patch: { place: x.id } }))] })
    out.push({ id: 'with', title: 'С кем', choices: [none('-', 'не называть', { with: null }), ...WITH.map(x => ({ key: x.id, text: x.ru, patch: { with: x.id } }))] })
  }
  if (m.kind === 'do' || m.kind === 'be') out.push({ id: 'tense', title: 'Время', choices: ([['now', 'сейчас или вообще'], ['past', 'уже было'], ['will', 'ещё будет']] as const).map(([k, text]) => ({ key: k, text, patch: { tense: k } })) })
  if (m.kind !== 'have' && m.ask !== 'when') out.push({ id: 'when', title: 'Когда', choices: [none('-', 'не называть', { when: null }), ...WHEN.filter(w => w.tense.includes(m.tense)).map(x => ({ key: x.id, text: x.ru, patch: { when: x.id } }))] })
  if (m.mode !== 'lets') {
    out.push({ id: 'not', title: 'Да или нет', choices: [{ key: 'yes', text: 'утверждаю', patch: { not: false } }, { key: 'no', text: 'не', patch: { not: true } }] })
    out.push({ id: 'ask', title: 'Вопрос', choices: asksFor(m).map(a => ({ key: a, text: askLabel(m, a), patch: { ask: a } })) })
  }
  // Оставляем только то, что действительно меняет фразу, и то, что выбрано сейчас.
  return out.map(r => ({ ...r, choices: r.choices.filter(c => { const n = { ...m, ...c.patch }; return sameJson(n, m) || Object.entries(c.patch).every(([k, v]) => tidy(n)[k as keyof Message] === v) }) })).filter(r => r.choices.length > 1)
}

export function Write({ state, draft, onDraft, onLearn }: { state: State; draft: Draft; onDraft: (d: Draft) => void; onLearn: (i: ItemId) => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const [shown, setShown] = useState<string | null>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const m = useMemo(() => tidy(draft.now), [draft.now])
  const now = compose(m)
  const knows = (i: ItemId) => i in state.items
  const lines = [...draft.lines, now]
  const text = lines.map(l => core.cy(l.parts)).join(' ')
  const mongol = lines.map(l => mongolian(l.parts)).join(' ')
  const change = (d: Draft) => { setCopied(null); setShown(null); onDraft(d) }
  const show = (id: string | null) => { setOpen(id); setMore(false) }
  const strange = [...new Set(wordsOf(now.parts).flatMap(w => itemsOfWord(w)))].filter(i => !knows(i) && i !== 'g:pred')

  const copy = async (text: string) => {
    setShown(text)
    try { await navigator.clipboard.writeText(text); setCopied('yes') }
    catch {
      // Браузер не дал доступ: выделяем текст и пробуем по-старому.
      await new Promise(r => requestAnimationFrame(r))
      area.current?.focus(); area.current?.select()
      setCopied(document.execCommand('copy') ? 'yes' : 'no')
    }
  }
  const choices = (r: Row) => {
    const list = r.choices.map(c => ({ ...c, on: sameJson({ ...m, ...c.patch }, m), known: familiar(m, tidy({ ...m, ...c.patch }), knows) }))
    const first = list.filter(c => c.on || c.known), rest = list.filter(c => !c.on && !c.known)
    const chip = (c: typeof list[number]) => (
      <button key={c.key} className="chip" aria-pressed={c.on} onClick={() => { change({ ...draft, now: tidy({ ...m, ...c.patch }) }); show(null) }}>{c.text}</button>
    )
    return (
      <div className="chips">
        {first.map(chip)}
        {more ? rest.map(chip) : rest.length > 0 && <button className="quiet" onClick={() => setMore(true)}>ещё</button>}
      </div>
    )
  }
  const chunks = ready.filter(x => knows(x.item)), newChunks = ready.filter(x => !knows(x.item))
  const chunk = (x: typeof ready[number]) => (
    <button key={x.item} className="chip" onClick={() => { change({ ...draft, lines: [...draft.lines, { parts: x.p.parts, ru: x.p.ru }] }); show(null) }}>{x.p.ru.replace(/\s*\(.*\)/, '')}</button>
  )
  return (
    <main className="screen">
      <h1>Написать подруге</h1>
      {draft.lines.length > 0 && (
        <ul className="learned">
          {draft.lines.map((l, i) => (
            <li key={i} className="sent">
              <div><Target parts={l.parts} /><p>{l.ru}</p></div>
              <button className="close" aria-label={`Убрать фразу «${l.ru}»`} onClick={() => change({ ...draft, lines: draft.lines.filter((_, k) => k !== i) })}>✕</button>
            </li>
          ))}
        </ul>
      )}
      <section className="now" aria-live="polite">
        <Target parts={now.parts} big />
        <p className="meaning">{now.ru}</p>
      </section>
      <button className="primary" onClick={() => void copy(text)}>{copied === 'yes' ? 'Скопировано' : 'Скопировать'}</button>
      {copied === 'yes' && <p className="note" role="status">Теперь вставь сообщение в переписку с подругой.</p>}
      {state.view?.script && <button onClick={() => void copy(mongol)}>Скопировать монгольским письмом</button>}
      <textarea ref={area} readOnly value={shown ?? text} rows={3} aria-label="Текст сообщения" className={copied === 'no' ? 'plain' : 'away'} tabIndex={copied === 'no' ? 0 : -1} />
      {copied === 'no' && <p className="note" role="status">Браузер не разрешил скопировать. Нажми на текст и скопируй его сама.</p>}

      <div className="rows">
        <div className="chips kinds">
          {KINDS.map(([k, name]) => <button key={k} className="chip" aria-pressed={m.kind === k} onClick={() => { change({ ...draft, now: tidy({ ...blank(k), who: k === 'this' ? 'i' : m.kind === 'this' ? 'i' : m.who }) }); show(null) }}>{name}</button>)}
        </div>
        {rows(m).map(r => {
          const on = r.choices.find(c => sameJson({ ...m, ...c.patch }, m))
          return (
            <div key={r.id} className="row">
              <button className="rowhead" aria-expanded={open === r.id} onClick={() => show(open === r.id ? null : r.id)}><span>{r.title}</span><b>{on && on.key !== '-' ? on.text : '–'}</b></button>
              {open === r.id && choices(r)}
            </div>
          )
        })}
        <div className="row">
          <button className="rowhead" aria-expanded={open === 'ready'} onClick={() => show(open === 'ready' ? null : 'ready')}><span>Готовые фразы</span><b>привет, спасибо…</b></button>
          {open === 'ready' && <div className="chips">
            {chunks.map(chunk)}
            {more ? newChunks.map(chunk) : newChunks.length > 0 && <button className="quiet" onClick={() => setMore(true)}>ещё</button>}
          </div>}
        </div>
      </div>
      <button onClick={() => { change({ lines: [...draft.lines, now], now: blank() }); show(null) }}>Добавить ещё фразу</button>
      {(draft.lines.length > 0 || !sameJson(draft.now, emptyDraft.now)) && <button className="quiet" onClick={() => { change(emptyDraft); show(null) }}>Начать заново</button>}

      <Voice parts={now.parts} />
      <Parts parts={now.parts} />
      <details className="why"><summary>Почему так: каждая часть</summary><Reasons parts={now.parts} /></details>
      {strange.length > 0 && (
        <section className="fresh">
          <p className="note">Здесь есть то, чего ты ещё не проходила. Отправить можно и так, а слова – добавить в занятия.</p>
          {strange.filter(i => i.startsWith('w:')).map(i => <AddWord key={i} item={i} state={state} onLearn={onLearn} named />)}
        </section>
      )}
    </main>
  )
}
