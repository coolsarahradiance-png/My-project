import { useEffect, useState } from 'preact/hooks';
import { Icon, Logo } from './ui/icons.jsx';
import { useStore, Toasts, Ring, Bar } from './ui/common.jsx';
import { PathView } from './ui/Path.jsx';
import { TrainView } from './ui/Train.jsx';
import { MaterialsView, DocView } from './ui/Materials.jsx';
import { StatsView } from './ui/Stats.jsx';
import { ProfileView } from './ui/Profile.jsx';
import { SessionView } from './ui/Session.jsx';
import { state, toast } from './lib/store.js';
import { buildSession } from './lib/session.js';
import { factStats } from './lib/course.js';
import { levelFromXp, currentStreak, today, dailyChallenge } from './lib/game.js';

const NAV = [
  { id: 'path', label: 'Путь', icon: 'map' },
  { id: 'train', label: 'Тренировка', icon: 'train' },
  { id: 'materials', label: 'Материалы', icon: 'book' },
  { id: 'stats', label: 'Статистика', icon: 'chart' },
  { id: 'profile', label: 'Профиль', icon: 'user' },
];

function routeFromHash() {
  const h = (location.hash || '').replace('#', '');
  return NAV.some((n) => n.id === h) ? h : 'path';
}

export function App() {
  const s = useStore();
  const [route, setRoute] = useState(routeFromHash());
  const [docRoute, setDocRoute] = useState(null);
  const [session, setSession] = useState(null);

  useEffect(() => {
    const h = () => { setRoute(routeFromHash()); setDocRoute(null); };
    addEventListener('hashchange', h);
    return () => removeEventListener('hashchange', h);
  }, []);

  const go = (r, params) => {
    if (r === 'doc') {
      setDocRoute(params);
      if (route !== 'materials') { history.replaceState(null, '', '#materials'); setRoute('materials'); }
    } else {
      setDocRoute(null);
      if (location.hash !== '#' + r) location.hash = r;
      setRoute(r);
    }
    window.scrollTo(0, 0);
  };

  const start = (mode, opts = {}) => {
    const sess = buildSession(mode, opts, { facts: state.facts, idx: state.idx, mem: state.mem, course: state.course, profile: state.profile });
    if (!sess || !sess.items.length) {
      toast(mode === 'review' ? 'На сегодня повторять нечего — отличная работа!' : 'Для этого режима пока нет подходящих фактов.');
      return;
    }
    setSession(sess);
  };

  if (!s.ready) {
    return <div style={{ display: 'grid', placeItems: 'center', height: '100vh' }}><div class="col" style={{ alignItems: 'center' }}><div style={{ width: 64 }}><Logo /></div><div class="muted">Загрузка…</div></div></div>;
  }

  const stats = factStats(s.facts, s.mem);
  const p = s.profile;
  const day = today(p);
  let page;
  if (route === 'materials' && docRoute) page = <DocView key={docRoute.docId + (docRoute.blockId || '')} {...docRoute} go={go} />;
  else if (route === 'path') page = <PathView start={start} go={go} />;
  else if (route === 'train') page = <TrainView start={start} go={go} />;
  else if (route === 'materials') page = <MaterialsView go={go} />;
  else if (route === 'stats') page = <StatsView start={start} />;
  else page = <ProfileView />;

  return (
    <>
      <div class="app">
        <nav class="side" aria-label="Разделы">
          <div class="logo"><Logo /> Anatomy Quest</div>
          {NAV.map((n) => (
            <button key={n.id} class={'nav-btn' + (route === n.id ? ' on' : '')} onClick={() => go(n.id)}>
              <Icon name={n.icon} /> {n.label}
              {n.id === 'train' && stats.due > 0 && <span class="badge bad">{stats.due}</span>}
            </button>
          ))}
          <div class="grow" />
          <div class="tiny muted" style={{ padding: '0 10px' }}>{s.cloud === 'on' ? 'Прогресс синхронизирован' : s.cloud === 'connecting' ? 'Подключение к облаку…' : 'Сохранено в браузере'}</div>
        </nav>
        <main class="main-wrap">
          <header class="topbar">
            <div class="logo" style={{ padding: 0, fontSize: 17 }}><Logo /></div>
            <div class="row" style={{ gap: 16 }}>
              <span class="stat" title="Серия дней" style={{ color: 'var(--flame)' }}><Icon name="flame" fill /> {currentStreak(p)}</span>
              <span class="stat" title="Опыт" style={{ color: 'var(--xp)' }}><Icon name="bolt" fill /> {p.xp}</span>
              <button class="stat" style={{ background: 'none', border: 0, cursor: 'pointer', color: stats.due ? 'var(--bad)' : 'var(--muted)' }} onClick={() => start('review')} title="Повторить сегодня"><Icon name="refresh" /> {stats.due}</button>
            </div>
          </header>
          <div class="main">{page}</div>
        </main>
        <aside class="aside">
          <div class="row" style={{ justifyContent: 'space-around' }}>
            <span class="stat" style={{ color: 'var(--flame)', fontSize: 18 }} title="Серия дней"><Icon name="flame" fill /> {currentStreak(p)}</span>
            <span class="stat" style={{ color: 'var(--xp)', fontSize: 18 }} title="Опыт"><Icon name="bolt" fill /> {p.xp}</span>
            <span class="stat" style={{ color: 'var(--ok)', fontSize: 18 }} title="Освоено фактов"><Icon name="brain" /> {stats.mastered}</span>
          </div>
          <Aside stats={stats} day={day} start={start} go={go} />
        </aside>
      </div>
      <nav class="tabbar" aria-label="Разделы">
        {NAV.map((n) => (
          <button key={n.id} class={route === n.id ? 'on' : ''} onClick={() => go(n.id)}><Icon name={n.icon} />{n.label}</button>
        ))}
      </nav>
      {session && <SessionView key={session.id} session={session} onExit={() => setSession(null)} />}
      <Toasts />
    </>
  );
}

function Aside({ stats, day, start, go }) {
  const p = state.profile;
  const lvl = levelFromXp(p.xp);
  const ch = dailyChallenge();
  const goal = p.settings.dailyGoal;
  return (
    <>
      <div class="card">
        <div class="row" style={{ alignItems: 'center' }}>
          <Ring value={day.xp / goal} size={64} color="var(--xp)">{Math.min(100, Math.round((day.xp / goal) * 100))}%</Ring>
          <div class="grow">
            <b>Цель дня</b>
            <div class="small muted">{day.xp} / {goal} XP{day.goalHit ? ' · выполнено' : ''}</div>
          </div>
        </div>
      </div>
      <div class="card">
        <b>Повторить сегодня</b>
        <div class="small muted" style={{ margin: '4px 0 10px' }}>{stats.due ? `${stats.due} фактов ждут повторения` : 'Всё повторено — можно изучать новое'}</div>
        <button class="btn sm wide" disabled={!stats.due} onClick={() => start('review')}><Icon name="refresh" /> Повторение</button>
        {stats.weak > 0 && <button class="btn sm ghost wide" style={{ marginTop: 10 }} onClick={() => start('weak')}><Icon name="target" /> Слабые места · {stats.weak}</button>}
      </div>
      <div class="card">
        <div class="tiny muted" style={{ fontWeight: 900, textTransform: 'uppercase' }}>Испытание дня</div>
        <b>{ch.title}</b>
        <div class="bar xp" style={{ marginTop: 8, height: 10 }}><i style={{ width: (Math.min(ch.target, day.ch[ch.counter] || 0) / ch.target) * 100 + '%' }} /></div>
        <div class="tiny muted" style={{ marginTop: 4 }}>{day.chDone ? 'Выполнено · +30 XP' : `${Math.min(ch.target, day.ch[ch.counter] || 0)} / ${ch.target} · +30 XP`}</div>
      </div>
      <div class="card">
        <div class="row"><Icon name="crown" style={{ color: 'var(--xp)', width: 22 }} /><b>Ур. {lvl.level} · {lvl.title}</b></div>
        <Bar value={lvl.progress} cls="xp" />
        <div class="tiny muted" style={{ marginTop: 4 }}>{lvl.next - p.xp} XP до следующего уровня</div>
      </div>
      <div class="card">
        <b>Память</b>
        <div class="small" style={{ marginTop: 6 }}>
          <div class="row" style={{ justifyContent: 'space-between' }}><span>Освоено</span><b style={{ color: 'var(--ok-d)' }}>{stats.mastered}</b></div>
          <div class="row" style={{ justifyContent: 'space-between' }}><span>Закрепление</span><b>{stats.consolidating}</b></div>
          <div class="row" style={{ justifyContent: 'space-between' }}><span>Заучивание</span><b>{stats.learning}</b></div>
          <div class="row" style={{ justifyContent: 'space-between' }}><span>Не начато</span><b>{stats.new}</b></div>
        </div>
        <button class="btn link" onClick={() => go('stats')}>Подробная статистика →</button>
      </div>
    </>
  );
}
