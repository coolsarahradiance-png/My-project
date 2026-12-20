// Статистика запоминания.
import { useRef, useEffect, useState } from 'preact/hooks';
import { Icon } from './icons.jsx';
import { useStore, SourceModal } from './common.jsx';
import { factStats, topicDifficulty, mostForgotten, dueForecast } from '../lib/course.js';
import { dayKey, DAY, plural } from '../lib/util.js';
import { factTitle, factAnswerText } from '../lib/exercises.js';

export function StatsView({ start }) {
  const s = useStore();
  const [source, setSource] = useState(null);
  const facts = s.facts.filter((f) => f.status === 'active');
  const st = factStats(facts, s.mem);
  const diff = topicDifficulty(facts, s.mem).slice(0, 8);
  const forgot = mostForgotten(facts, s.mem, 10);
  const fc = dueForecast(facts, s.mem, 7);
  const p = s.profile;
  const days = [];
  for (let i = 20; i >= 0; i--) {
    const k = dayKey(Date.now() - i * DAY);
    const d = p.days[k] || {};
    days.push({ k, answers: d.answers || 0, correct: d.correct || 0, mastered: d.snap?.mastered, xp: d.xp || 0 });
  }
  // Заполняем пропуски в снимках освоенных фактов
  let last = 0;
  for (const d of days) { if (d.mastered == null) d.mastered = last; else last = d.mastered; }
  const totalAnswers = p.counters.answers;
  const acc = totalAnswers ? Math.round((p.counters.correct / totalAnswers) * 100) : 0;

  if (!facts.length) return <div class="empty card"><h3>Статистика появится после загрузки материала</h3></div>;

  return (
    <div>
      <div class="page-head"><h1>Статистика запоминания</h1></div>
      <div class="grid3" style={{ marginBottom: 14 }}>
        <div class="kpi"><b>{st.studied}</b><span>изучено фактов из {st.total}</span></div>
        <div class="kpi" style={{ borderColor: 'var(--ok)' }}><b style={{ color: 'var(--ok-d)' }}>{st.mastered}</b><span>действительно освоено (стабильность ≥ 21 дн.)</span></div>
        <div class="kpi"><b style={{ color: 'var(--c-bone)' }}>{st.consolidating + st.learning}</b><span>на этапе заучивания и закрепления</span></div>
        <div class="kpi" style={{ borderColor: st.due ? 'var(--bad)' : 'var(--line)' }}><b style={{ color: st.due ? 'var(--bad)' : undefined }}>{st.due}</b><span>нужно повторить сегодня</span></div>
      </div>
      <div class="card" style={{ marginBottom: 14 }}>
        <h3>Пройдено ≠ выучено</h3>
        <div class="small muted" style={{ marginBottom: 10 }}>Всего ответов: {totalAnswers} (верных {acc}%). Ниже — реальное распределение фактов по стадиям памяти.</div>
        <div class="stack-bar" role="img" aria-label="Распределение фактов по стадиям">
          {[['mastered', 'var(--ok)'], ['consolidating', 'var(--c-bone)'], ['learning', 'var(--c-nerve)'], ['new', 'var(--card2)']].map(([k, c]) => <i key={k} style={{ width: (st[k] / st.total) * 100 + '%', background: c }} />)}
        </div>
        <div class="row small" style={{ marginTop: 10, gap: 16 }}>
          <Legend c="var(--ok)" l={`Освоено ${st.mastered}`} />
          <Legend c="var(--c-bone)" l={`Закрепление ${st.consolidating}`} />
          <Legend c="var(--c-nerve)" l={`Заучивание ${st.learning}`} />
          <Legend c="var(--card2)" l={`Не начато ${st.new}`} />
        </div>
      </div>
      <div class="grid2" style={{ marginBottom: 14 }}>
        <div class="card">
          <h3>Ответы по дням</h3>
          <BarsChart data={days} />
          <div class="row small muted"><Legend c="var(--ok)" l="верно" /><Legend c="var(--bad)" l="ошибки" /></div>
        </div>
        <div class="card">
          <h3>Освоенные факты — динамика</h3>
          <LineChart data={days.map((d) => d.mastered)} labels={days.map((d) => d.k.slice(8))} />
        </div>
      </div>
      <div class="card" style={{ marginBottom: 14 }}>
        <h3>Прогноз повторений на неделю</h3>
        {fc.map((d, i) => (
          <div class="hbar" key={d.day}>
            <span>{i === 0 ? 'Сегодня (включая просроченные)' : i === 1 ? 'Завтра' : new Date(d.day + 'T12:00').toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric' })}</span>
            <div class="bar" style={{ height: 10 }}><i style={{ width: Math.min(100, (d.n / Math.max(1, ...fc.map((x) => x.n))) * 100) + '%' }} /></div>
            <b>{d.n}</b>
          </div>
        ))}
      </div>
      <div class="grid2">
        <div class="card">
          <h3>Трудные темы</h3>
          {!diff.length && <div class="muted small">Недостаточно ответов для анализа.</div>}
          {diff.map((t) => (
            <div class="hbar" key={t.topic}>
              <span title={t.chapter}>{t.topic}</span>
              <div class="bar" style={{ height: 10 }}><i style={{ width: t.failRate * 100 + '%', background: 'var(--bad)' }} /></div>
              <b>{Math.round(t.failRate * 100)}%</b>
            </div>
          ))}
          {diff.length > 0 && <div class="tiny muted">Доля ответов «не вспомнил» по теме.</div>}
        </div>
        <div class="card">
          <h3>Чаще всего забывается</h3>
          {!forgot.length && <div class="muted small">Пока нет забытых фактов.</div>}
          {forgot.map(({ f, fails }) => (
            <div class="fact-row" key={f.id}>
              <div class="grow">
                <div style={{ fontWeight: 800 }}>{factTitle(f)}</div>
                <div class="small muted">{factAnswerText(f).slice(0, 140)}</div>
              </div>
              <span class="badge bad">{fails}×</span>
              <button class="icon-btn" onClick={() => setSource(f)} title="Источник"><Icon name="file" /></button>
            </div>
          ))}
          {forgot.length > 0 && <button class="btn sm" style={{ marginTop: 10 }} onClick={() => start('weak', {})}>Тренировать слабые места</button>}
        </div>
      </div>
      {source && <SourceModal fact={source} onClose={() => setSource(null)} />}
    </div>
  );
}

function Legend({ c, l }) {
  return <span class="row" style={{ gap: 6 }}><i style={{ flex: 'none', width: 12, height: 12, borderRadius: 4, background: c, display: 'inline-block', border: '1px solid var(--line)' }} />{l}</span>;
}

function useWidth() {
  const ref = useRef();
  const [w, setW] = useState(320);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function BarsChart({ data }) {
  const [ref, w] = useWidth();
  const h = 170, pad = 22;
  const max = Math.max(5, ...data.map((d) => d.answers));
  const bw = (w - pad) / data.length;
  return (
    <div ref={ref}>
      <svg class="chart" width={w} height={h} role="img" aria-label="Ответы по дням">
        {data.map((d, i) => {
          const hc = ((h - 30) * d.correct) / max, hw = ((h - 30) * (d.answers - d.correct)) / max;
          const x = pad + i * bw + 2;
          return (
            <g key={d.k}>
              <rect x={x} y={h - 18 - hc} width={Math.max(2, bw - 4)} height={hc} rx="3" fill="var(--ok)"><title>{d.k}: {d.correct} верно</title></rect>
              <rect x={x} y={h - 18 - hc - hw} width={Math.max(2, bw - 4)} height={hw} rx="3" fill="var(--bad)"><title>{d.k}: {d.answers - d.correct} ошибок</title></rect>
              {i % 4 === 0 && <text x={x + bw / 2 - 2} y={h - 4} text-anchor="middle">{d.k.slice(8)}.{d.k.slice(5, 7)}</text>}
            </g>
          );
        })}
        <text x="0" y="12">{max}</text>
      </svg>
    </div>
  );
}

function LineChart({ data, labels }) {
  const [ref, w] = useWidth();
  const h = 170, pad = 26;
  const max = Math.max(5, ...data);
  const pts = data.map((v, i) => [pad + (i * (w - pad - 8)) / Math.max(1, data.length - 1), h - 20 - ((h - 34) * v) / max]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return (
    <div ref={ref}>
      <svg class="chart" width={w} height={h} role="img" aria-label="Освоенные факты по дням">
        <path d={d + ` L ${pts.at(-1)[0]} ${h - 20} L ${pad} ${h - 20} Z`} fill="color-mix(in srgb, var(--ok) 18%, transparent)" />
        <path d={d} fill="none" stroke="var(--ok)" stroke-width="3" stroke-linejoin="round" />
        {pts.map((p, i) => i % 4 === 0 && <text key={i} x={p[0]} y={h - 4} text-anchor="middle">{labels[i]}</text>)}
        <text x="0" y="12">{max}</text>
        <circle cx={pts.at(-1)[0]} cy={pts.at(-1)[1]} r="5" fill="var(--ok)" />
      </svg>
    </div>
  );
}
