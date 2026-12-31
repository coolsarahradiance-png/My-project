import { useSyncExternalStore } from 'react'

interface Prompt extends Event { prompt: () => Promise<unknown> }
let ready: Prompt | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach(f => f())
// Android предлагает установку сам, но рано: запоминаем и показываем своей кнопкой.
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ready = e as Prompt; tell() })
window.addEventListener('appinstalled', () => { ready = null; tell() })

export const framed = window.self !== window.top
const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1

/** Как поставить приложение на этот телефон; null – уже стоит или нельзя. */
export function useInstall(): { way: 'button' | 'apple' | 'menu' ; ask: () => void } | null {
  const prompt = useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f) } }, () => ready)
  if (installed || framed) return null
  const phone = apple || /Android/.test(navigator.userAgent)
  if (prompt) return { way: 'button', ask: () => { void prompt.prompt(); ready = null; tell() } }
  return phone ? { way: apple ? 'apple' : 'menu', ask: () => undefined } : null
}

/** Сохраняет приложение на телефоне, чтобы оно открывалось без интернета. */
export function keepOffline() {
  if (!import.meta.env.PROD || framed || !('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('./sw.js').then(r => {
    // Новую версию ищем при запуске и при возвращении в приложение; откроется она в следующий раз.
    const look = () => { if (document.visibilityState === 'visible') r.update().catch(() => undefined) }
    look()
    document.addEventListener('visibilitychange', look)
  }).catch(() => undefined)
}
