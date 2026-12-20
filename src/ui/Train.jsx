// Режимы обучения.
import { useState } from 'preact/hooks';
import { Icon } from './icons.jsx';
import { useStore } from './common.jsx';
import { factStats } from '../lib/course.js';
import { MODES } from '../lib/session.js';
import { stage, isDue, isWeak } from '../lib/srs.js';
import { dailyChallenge, today } from '../lib/game.js';
import { plural } from '../lib/util.js';

const CARDS = [
  { mode: 'learn', icon: 'bulb', c: 'var(--c-vein)' },
  { mode: 'memorize', icon: 'brain', c: 'var(--c-bone)' },
  { mode: 'review', icon: 'refresh', c: 'var(--c-lymph)' },
  { mode: 'weak', icon: 'target', c: 'var(--c-muscle)' },
  { mode: 'exam', icon: 'trophy', c: '#6b4de6' },
  { mode: 'intensive', icon: 'bolt', c: 'var(--c-nerve)' },
  { mode: 'marathon', icon: 'steps', c: 'var(--c-artery)' },
];

export function TrainView({ start, go }) {
  const s = useStore();
  const [scope, setScope] = useState('');
  const [examSize, setExamSize] = useState(s.profile.settings.examSize);
  const facts = s.facts.filter((f) => f.status === 'active' && (!scope || s.course.find((c) => c.id === scope)?.factIds.includes(f.id)));
  const st = factStats(facts, s.mem);
  const now = Date.now();
  const learnable = facts.filter((f) => ['learning', 'consolidating'].includes(stage(s.mem[f.id]))).length;
  const nextLesson = s.course.flatMap((c) => c.lessons).find((l) => (!scope || l.chapterId === scope) && l.factIds.some((id) => !s.mem[id] || s.mem[id].state === 'new'));
  const counts = {
    learn: st.new,
    memorize: learnable,
    review: facts.filter((f) => isDue(s.mem[f.id], now)).length,
    weak: facts.filter((f) => isWeak(s.mem[f.id])).length,
    exam: facts.length,
    intensive: st.studied,
    marathon: facts.length,
  };
  const ch = dailyChallenge();
  const day = today(s.profile);
  const chProg = Math.min(ch.target, day.ch[ch.counter] || 0);

  if (!s.course.length) {
    return (
      <div class="empty card"><h3>Сначала загрузите материал</h3><p>Режимы тренировки строятся из ваших файлов.</p><button class="btn" onClick={() => go('materials')}>К материалам</button></div>
    );
  }

  const run = (mode) => {
    if (mode === 'learn') {
      if (nextLesson) start('learn', { lessonId: nextLesson.id });
      return;
    }
    if (mode === 'marathon') {
      const chId = scope || s.course.find((c) => c.factIds.some((id) => stage(s.mem[id]) !== 'mastered'))?.id || s.course[0].id;
      start('marathon', { chapterId: chId });
      return;
    }
    start(mode, { chapterId: scope || null, size: mode === 'exam' ? examSize : undefined });
  };

  const desc = {
    learn: nextLesson ? `Следующий урок: «${nextLesson.title}»` : 'Все уроки начаты — используйте другие режимы.',
    memorize: `${learnable} ${plural(learnable, 'факт', 'факта', 'фактов')} на этапах заучивания и закрепления`,
    review: counts.review ? `${counts.review} ${plural(counts.review, 'факт', 'факта', 'фактов')} к повторению сегодня` : 'На сегодня всё повторено',
    weak: counts.weak ? `${counts.weak} ${plural(counts.weak, 'факт', 'факта', 'фактов')} с ошибками или неуверенными ответами` : 'Слабых мест пока нет',
    exam: `Случайные вопросы из ${scope ? 'главы' : 'всего материала'} (${facts.length} фактов)`,
    intensive: `30 быстрых заданий по ${s.profile.settings.intensiveTime} с`,
    marathon: scope ? 'Вся выбранная глава подряд' : 'Глава целиком: новые факты + повторение, разные типы заданий',
  };
  const disabled = { learn: !nextLesson, memorize: !learnable, review: !counts.review, weak: !counts.weak, intensive: !st.studied && facts.length < 10, exam: !facts.length, marathon: !facts.length };

  return (
    <div>
      <div class="page-head">
        <h1>Тренировка</h1>
        <div style={{ minWidth: 220 }}>
          <label class="sr" for="scope">Область</label>
          <select id="scope" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="">Весь материал</option>
            {s.course.map((c) => <option value={c.id} key={c.id}>{c.title}</option>)}
          </select>
        </div>
      </div>
      <div class="card" style={{ marginBottom: 18, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <div class="mode-ic" style={{ '--c': 'var(--xp)' }}><Icon name="star" /></div>
        <div class="grow">
          <div class="tiny muted" style={{ fontWeight: 800, textTransform: 'uppercase' }}>Испытание дня · +30 XP</div>
          <h3 style={{ margin: '2px 0 8px' }}>{ch.title}</h3>
          <div class="bar xp"><i style={{ width: (chProg / ch.target) * 100 + '%' }} /></div>
          <div class="tiny muted" style={{ marginTop: 4 }}>{day.chDone ? 'Выполнено!' : `${chProg} / ${ch.target}`}</div>
        </div>
        {!day.chDone && <button class="btn sm" onClick={() => run(ch.mode)} disabled={disabled[ch.mode]}>Начать</button>}
      </div>
      <div class="grid2">
        {CARDS.map((c) => (
          <div class="mode-card" key={c.mode}>
            <div class="mode-ic" style={{ '--c': c.c }}><Icon name={c.icon} /></div>
            <div class="grow">
              <h3>{MODES[c.mode].title} {counts[c.mode] > 0 && ['review', 'weak'].includes(c.mode) && <span class="badge bad">{counts[c.mode]}</span>}</h3>
              <p>{MODES[c.mode].desc}</p>
              <p class="small" style={{ color: 'var(--ink)', fontWeight: 700 }}>{desc[c.mode]}</p>
              {c.mode === 'exam' && (
                <div class="row" style={{ marginBottom: 10 }}>
                  {[20, 30, 50, 80].map((n) => <button class={'chip' + (examSize === n ? ' on' : '')} onClick={() => setExamSize(n)} key={n}>{n} вопр.</button>)}
                </div>
              )}
              <button class="btn sm" disabled={disabled[c.mode]} onClick={() => run(c.mode)}>Начать</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
