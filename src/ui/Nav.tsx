export type Tab = 'today' | 'write' | 'read' | 'words' | 'rules'
const TABS: [Tab, string][] = [['today', 'Сегодня'], ['write', 'Написать'], ['read', 'Понять'], ['words', 'Словарь'], ['rules', 'Правила']]

export function Nav({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  return (
    <nav className="nav" aria-label="Экраны">
      {TABS.map(([id, name]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => onTab(id)}>{name}</button>)}
    </nav>
  )
}
