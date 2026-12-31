import { useEffect, useRef, useState } from 'react'
import { surface } from '../core/gloss'
import { core, stripPunct } from '../core/lang'
import { dropVoice, loadVoice, saveVoice } from '../voice'

/** Внутри чужой страницы (пробная версия) микрофон запрещён, там кнопку не показываем. */
const canRecord = () => window.self === window.top && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
const canSpeak = () => 'speechSynthesis' in window
/** Дольше записывать незачем: это слово или фраза. */
const LIMIT = 15000

/** Записать своё произношение, прослушать его, а голос браузера – только примерно. */
export function Voice({ parts }: { parts: string }) {
  const key = surface(parts)
  const [mine, setMine] = useState<Blob | null>(null)
  const [recording, setRecording] = useState(false)
  const [problem, setProblem] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  const alive = useRef(true)
  const sound = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    alive.current = true
    let here = true
    setMine(null); setProblem('')
    loadVoice(key).then(b => { if (here) setMine(b ?? null) }, () => undefined)
    return () => {
      here = false; alive.current = false
      if (recorder.current?.state === 'recording') recorder.current.stop()
      sound.current?.pause()
      if (canSpeak()) speechSynthesis.cancel()
    }
  }, [key])

  const record = async () => {
    setProblem('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const off = () => stream.getTracks().forEach(t => t.stop())
      if (!alive.current) return off()
      const r = new MediaRecorder(stream), pieces: Blob[] = []
      const timer = setTimeout(() => { if (r.state === 'recording') r.stop() }, LIMIT)
      r.ondataavailable = e => { if (e.data.size) pieces.push(e.data) }
      r.onstop = () => {
        clearTimeout(timer); off()
        // Ушла с экрана, не остановив запись, – не сохраняем.
        if (!alive.current) return
        setRecording(false)
        const b = new Blob(pieces, { type: r.mimeType })
        if (!b.size) return setProblem('Запись не получилась. Попробуй ещё раз.')
        saveVoice(key, b).then(() => setMine(b), () => setProblem('Не получилось сохранить запись на этом устройстве.'))
      }
      recorder.current = r
      r.start(); setRecording(true)
    } catch { setProblem('Браузер не дал доступ к микрофону. Разреши его в настройках сайта и попробуй снова.') }
  }
  const play = () => {
    if (!mine) return
    sound.current?.pause()
    const url = URL.createObjectURL(mine), a = new Audio(url)
    sound.current = a
    a.onended = () => URL.revokeObjectURL(url)
    a.play().catch(() => setProblem('Не получилось проиграть запись.'))
  }
  const speak = () => {
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(core.cy(stripPunct(parts)))
    u.lang = 'ru-RU'; u.rate = 0.8
    const v = speechSynthesis.getVoices().find(x => x.lang.startsWith('ru'))
    if (v) u.voice = v
    u.onerror = e => { if (e.error !== 'canceled' && e.error !== 'interrupted') setProblem('В этом браузере нет русского голоса.') }
    speechSynthesis.speak(u)
  }
  if (!canRecord() && !canSpeak()) return null
  return (
    <div className="voice">
      {canSpeak() && !recording && <button className="chip" onClick={speak}>Послушать (примерно)</button>}
      {canRecord() && (recording
        ? <button className="chip on" onClick={() => recorder.current?.stop()}>Остановить запись</button>
        : <button className="chip" onClick={() => void record()}>{mine ? 'Записать заново' : 'Записать себя'}</button>)}
      {mine && !recording && <button className="chip" onClick={play}>Моя запись</button>}
      {mine && !recording && <button className="chip" onClick={() => { void dropVoice(key).then(() => setMine(null), () => setProblem('Не получилось удалить.')) }}>Удалить запись</button>}
      {problem && <p className="hint" role="status">{problem}</p>}
    </div>
  )
}
