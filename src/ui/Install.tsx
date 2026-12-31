import { useInstall } from './install'

/** Подсказка, как поставить приложение на экран «Домой». */
export function Install({ title }: { title: string }) {
  const i = useInstall()
  if (!i) return null
  return (
    <section className="block">
      <h2>{title}</h2>
      {i.way === 'button' ? <button className="add" onClick={i.ask}>Установить на телефон</button>
        : i.way === 'apple' ? <p>В Safari нажми «Поделиться» (квадрат со стрелкой вверх), потом «На экран „Домой“». Дальше открывай приложение с экрана «Домой»: там свой отдельный прогресс.</p>
        : <p>В Chrome открой меню (три точки) и выбери «Установить приложение» или «Добавить на главный экран».</p>}
    </section>
  )
}
