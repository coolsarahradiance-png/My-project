import { useRef, useState } from 'react'
import { pack, unpack, type Backup as File_ } from '../backup'
import type { State } from '../engine/lesson'
import { exportVoices, importVoices } from '../voice'
import { framed } from './install'
import { plural } from './plural'

const things = (s: State) => { const n = Object.keys(s.items).length; return `${n} ${plural(n, 'слово и часть', 'слова и части', 'слов и частей')}` }
const when = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : ` от ${d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}` }

/** Сохранить прогресс в файл и вернуть его из файла. */
export function Backup({ state, onChange }: { state: State; onChange: (s: State) => void }) {
  const [found, setFound] = useState<File_ | null>(null)
  const [note, setNote] = useState('')
  const [text, setText] = useState('')
  const picker = useRef<HTMLInputElement>(null)

  const save = async () => {
    setNote('')
    let voice: Record<string, string> = {}
    let lost = false
    try { voice = await exportVoices() } catch { lost = true }
    const d = new Date()
    const name = `ngimannit-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`
    const url = URL.createObjectURL(new Blob([pack(state, voice)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: name })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
    setNote(`Файл ${name} готов: ищи его в загрузках.${lost ? ' Записи голоса в него не попали.' : ''}`)
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(pack(state)); setNote('Прогресс скопирован. Вставь его в приложении на другом телефоне или по другому адресу.') }
    catch { setNote('Браузер не разрешил копирование.') }
  }
  const read = (t: string) => {
    const b = unpack(t)
    setFound(b); setNote(b ? '' : 'Это не похоже на прогресс из этого приложения. Ничего не изменилось.')
  }
  const accept = async () => {
    if (!found) return
    onChange(found.state); setFound(null); setText('')
    try { await importVoices(found.voice ?? {}); setNote('Готово, прогресс перенесён.') }
    catch { setNote('Прогресс перенесён, но записи голоса сохранить не получилось.') }
  }
  return (
    <section className="block">
      <h2>Прогресс</h2>
      <p>Он хранится только на этом телефоне. Время от времени сохраняй файл: если телефон потеряется, с ним можно продолжить.</p>
      {!framed && <button onClick={() => void save()}>Сохранить в файл</button>}
      <button onClick={() => picker.current?.click()}>Загрузить из файла</button>
      <input ref={picker} className="away" type="file" tabIndex={-1} aria-label="Файл с прогрессом" accept=".json,application/json"
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) f.text().then(read, () => setNote('Не получилось прочитать файл.')) }} />
      <details className="why" open={framed || undefined}>
        <summary>Перенести текстом, без файла</summary>
        <div className="fresh">
          <button onClick={() => void copy()}>Скопировать прогресс</button>
          <textarea className="plain" rows={3} value={text} onChange={e => setText(e.target.value)} aria-label="Скопированный прогресс" placeholder="Сюда вставь скопированный прогресс" />
          <button disabled={!text.trim()} onClick={() => read(text)}>Загрузить из текста</button>
          <p className="note">Записи голоса так не переносятся, для них нужен файл.</p>
        </div>
      </details>
      {found && (
        <div className="word" role="alertdialog" aria-label="Заменить прогресс?">
          <p>Нашёлся прогресс{when(found.saved)}: {things(found.state)}. Здесь сейчас: {things(state)}.</p>
          <p><b>Заменить здешний прогресс?</b> Вернуть его потом нельзя, если он не сохранён в файл.</p>
          <button className="add" onClick={() => void accept()}>Заменить</button>
          <button className="quiet" onClick={() => setFound(null)}>Оставить как есть</button>
        </div>
      )}
      {note && <p className="hint" role="status">{note}</p>}
    </section>
  )
}
