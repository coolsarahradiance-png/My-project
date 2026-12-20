// Карта прохождения материала.
import { useState, useEffect } from 'preact/hooks';
import { Icon } from './icons.jsx';
import { useStore, Ring, Bar } from './common.jsx';
import { lessonProgress } from '../lib/course.js';
import { claimChest } from '../lib/store.js';
import { stage } from '../lib/srs.js';

const COLORS = ['var(--c-vein)', 'var(--c-muscle)', 'var(--c-lymph)', 'var(--c-bone)', 'var(--c-nerve)', 'var(--c-artery)'];
const OFFS = [0, 46, 74, 46, 0, -46, -74, -46];

export function PathView({ start, go }) {
  const s = useStore();
  const [open, setOpen] = useState(null);
  useEffect(() => {
    const h = (e) => { if (!e.target.closest('.node-wrap')) setOpen(null); };
    addEventListener('click', h);
    return () => removeEventListener('click', h);
  }, []);
  if (!s.course.length) return <Welcome go={go} hasDocs={Object.keys(s.docs).length > 0} />;

  // Следующий урок — первый незавершённый.
  let nextId = null;
  outer: for (const ch of s.course) for (const l of ch.lessons) { if (!lessonProgress(l, s.mem).complete) { nextId = l.id; break outer; } }

  return (
    <div>
      {s.course.map((ch, ci) => {
        const color = COLORS[ci % COLORS.length];
        const progs = ch.lessons.map((l) => lessonProgress(l, s.mem));
        const studied = progs.reduce((a, p) => a + p.studied, 0);
        const mastered = progs.reduce((a, p) => a + p.mastered, 0);
        const total = ch.factIds.length;
        const allDone = progs.every((p) => p.complete);
        const exam = s.profile.exams[ch.id];
        const chestOpen = !!s.profile.chests?.[ch.id];
        let k = 0;
        return (
          <section class="unit" key={ch.id} style={{ '--c': color }}>
            <div class="unit-head" style={{ '--c': color }}>
              <div class="grow">
                <div class="sub">Глава {ci + 1} · {ch.docName}</div>
                <h2>{ch.title}</h2>
                <div class="sub">{ch.lessons.length} ур. · изучено {studied}/{total} · освоено {mastered}</div>
                <Bar value={total ? studied / total : 0} />
              </div>
              <button class="btn sm" onClick={() => start('marathon', { chapterId: ch.id })} title="Пройти главу целиком"><Icon name="steps" /> Марафон</button>
            </div>
            <div class="path">
              {ch.lessons.map((l, li) => {
                const p = progs[li];
                const off = OFFS[k++ % OFFS.length];
                const isNext = l.id === nextId;
                const cls = p.mastered === p.total ? 'mastered' : p.complete ? 'done' : p.started || isNext ? '' : 'idle';
                return (
                  <div class={'node-wrap' + (isNext ? ' next' : '') + (open === l.id ? ' open' : '')} key={l.id} style={{ transform: `translateX(${off}px)` }}>
                    {isNext && <div class="start-tag" style={{ '--c': color }}>{p.started ? 'Продолжить' : 'Начать'}</div>}
                    <button class={'node ' + cls} style={{ '--c': cls === '' ? color : undefined }} onClick={(e) => { e.stopPropagation(); setOpen(open === l.id ? null : l.id); }} aria-label={l.title}>
                      <NodeRing value={p.mastery} />
                      <Icon name={p.mastered === p.total ? 'crown' : p.complete ? 'check' : 'star'} fill={!p.complete} />
                    </button>
                    <div class="node-label">{short(l.title)}{l.part ? ` · ${l.part}/${l.parts}` : ''}</div>
                    {open === l.id && <LessonPop lesson={l} p={p} color={color} start={start} go={go} />}
                  </div>
                );
              })}
              <div class={'node-wrap' + (open === 'chest' + ch.id ? ' open' : '')} style={{ transform: `translateX(${OFFS[k++ % OFFS.length]}px)` }}>
                <button class={'node chest' + (allDone ? '' : ' idle')} style={{ '--c': 'var(--xp)' }} onClick={(e) => { e.stopPropagation(); setOpen(open === 'chest' + ch.id ? null : 'chest' + ch.id); }} aria-label="Награда главы">
                  <Icon name="chest" />
                </button>
                <div class="node-label">Награда главы</div>
                {open === 'chest' + ch.id && (
                  <div class="pop" style={{ '--c': 'var(--c-nerve)' }}>
                    <h3>{chestOpen ? 'Награда получена' : allDone ? 'Глава пройдена!' : 'Сундук закрыт'}</h3>
                    <div class="small">{allDone ? 'Все уроки главы изучены.' : `Пройдите все уроки главы (${progs.filter((x) => x.complete).length}/${progs.length}).`}</div>
                    {allDone && !chestOpen && <button class="btn" onClick={() => { claimChest(ch.id); setOpen(null); }}>Забрать +40 XP</button>}
                  </div>
                )}
              </div>
              <div class={'node-wrap' + (open === 'exam' + ch.id ? ' open' : '')} style={{ transform: `translateX(${OFFS[k++ % OFFS.length]}px)` }}>
                <button class={'node exam' + (exam?.best >= 0.8 ? ' passed' : '') + (allDone ? '' : ' locked')} onClick={(e) => { e.stopPropagation(); setOpen(open === 'exam' + ch.id ? null : 'exam' + ch.id); }} aria-label="Экзамен главы">
                  <Icon name="trophy" />
                </button>
                <div class="node-label">Экзамен главы{exam ? ` · лучший ${Math.round(exam.best * 100)}%` : ''}</div>
                {open === 'exam' + ch.id && (
                  <div class="pop" style={{ '--c': '#6b4de6' }}>
                    <h3>Экзамен: {short(ch.title)}</h3>
                    <div class="small">20 вопросов на свободное воспроизведение, без подсказок. Зачёт — от 80%. {exam ? `Попыток: ${exam.tries}, лучший результат ${Math.round(exam.best * 100)}%.` : ''}</div>
                    {!allDone && <div class="small" style={{ marginTop: 6, opacity: 0.9 }}>Рекомендуется после прохождения всех уроков главы.</div>}
                    <button class="btn" onClick={() => start('chapter-exam', { chapterId: ch.id })}>{allDone ? 'Начать экзамен' : 'Сдать досрочно'}</button>
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function NodeRing({ value }) {
  const r = 44, c = 2 * Math.PI * r;
  return (
    <svg class="node-ring" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r={r} stroke="var(--card2)" />
      <circle cx="50" cy="50" r={r} stroke="var(--ok)" stroke-dasharray={c} stroke-dashoffset={c * (1 - value)} stroke-linecap="round" transform="rotate(-90 50 50)" />
    </svg>
  );
}

function LessonPop({ lesson, p, color, start, go }) {
  const s = useStore();
  const kinds = {};
  for (const id of lesson.factIds) {
    const f = s.idx.byId.get(id);
    if (f) kinds[f.kind] = (kinds[f.kind] || 0) + 1;
  }
  const KN = { term: 'термины', attr: 'характеристики', def: 'определения', list: 'перечни', cloze: 'формулировки', label: 'изображения' };
  const first = s.idx.byId.get(lesson.factIds[0]);
  return (
    <div class="pop" style={{ '--c': color }} onClick={(e) => e.stopPropagation()}>
      <h3>{lesson.title}{lesson.part ? ` · часть ${lesson.part}` : ''}</h3>
      <div class="small">{lesson.factIds.length} фактов: {Object.entries(kinds).map(([k, n]) => `${KN[k]} ${n}`).join(', ')}</div>
      <div class="small" style={{ marginTop: 4 }}>Изучено {p.studied}/{p.total} · освоено {p.mastered}{p.due ? ` · к повторению ${p.due}` : ''}</div>
      <button class="btn" onClick={() => start('learn', { lessonId: lesson.id })}>{p.complete ? 'Практика урока' : p.started ? 'Продолжить урок' : 'Начать урок'} · ~{Math.max(3, Math.round(lesson.factIds.length * 0.8))} мин</button>
      {first && <button class="btn ghost" onClick={() => go('doc', { docId: first.docId, blockId: first.blockId })}>Открыть в материале</button>}
    </div>
  );
}

function short(t) {
  return t.length > 60 ? t.slice(0, 58) + '…' : t;
}

function Welcome({ go, hasDocs }) {
  return (
    <div>
      <div class="hero">
        <div>
          <h1>Ваш конспект — в систему запоминания</h1>
          <p>Загрузите учебный материал по анатомии: приложение разобьёт его на короткие уроки, сделает задания из ваших же формулировок и будет возвращать трудное через рассчитанные интервалы.</p>
          <button class="btn" onClick={() => go('materials')}><Icon name="upload" /> {hasDocs ? 'К материалам' : 'Загрузить материал'}</button>
        </div>
        <HeroArt />
      </div>
      <div class="steps">
        <div class="step"><b>1</b><h3>Загрузка</h3><p class="small muted">PDF, DOCX, PPTX, TXT, фото страниц. Текст, таблицы, латынь извлекаются автоматически.</p></div>
        <div class="step"><b>2</b><h3>Разбор на факты</h3><p class="small muted">Структуры, начало/прикрепление/функция, определения, перечни — с ссылкой на источник.</p></div>
        <div class="step"><b>3</b><h3>Уроки 5–10 минут</h3><p class="small muted">Знакомство → узнавание → свободное воспроизведение → комплексные вопросы.</p></div>
        <div class="step"><b>4</b><h3>Повторение</h3><p class="small muted">Каждый факт имеет свой уровень освоения; забытое возвращается почти сразу.</p></div>
      </div>
    </div>
  );
}

function HeroArt() {
  // Стилизованная мышца с сухожилиями и «картой» узлов.
  return (
    <svg class="art" viewBox="0 0 320 240" aria-hidden="true">
      <path d="M40 200c30-10 50-40 60-80s30-70 60-70 50 30 60 70 30 70 60 80" stroke="rgba(255,255,255,.25)" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="2 26" />
      <g transform="translate(160 118)">
        <path d="M-18-92c-10 0-14 8-14 18 0 18-22 34-22 74s22 56 22 74c0 10 4 18 14 18h36c10 0 14-8 14-18 0-18 22-34 22-74s-22-56-22-74c0-10-4-18-14-18Z" fill="#e2474f" />
        <path d="M-34-40c12 6 22 8 34 8s22-2 34-8M-40 0c14 6 26 8 40 8s26-2 40-8M-34 40c12 6 22 8 34 8s22-2 34-8" stroke="#ff9aa0" stroke-width="5" fill="none" stroke-linecap="round" />
        <rect x="-10" y="-118" width="20" height="30" rx="8" fill="#fff" />
        <rect x="-10" y="88" width="20" height="30" rx="8" fill="#fff" />
      </g>
      <g font-family="Nunito, sans-serif" font-weight="900" font-size="13">
        <rect x="200" y="30" width="108" height="30" rx="10" fill="#fff" /><text x="212" y="50" fill="#2f5bea">origo ✓</text>
        <rect x="10" y="96" width="118" height="30" rx="10" fill="#fff" /><text x="22" y="116" fill="#1fa463">functio ✓</text>
        <rect x="206" y="176" width="104" height="30" rx="10" fill="#f5b400" /><text x="218" y="196" fill="#3b2a00">insertio ?</text>
      </g>
    </svg>
  );
}
