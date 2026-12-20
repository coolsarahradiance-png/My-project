// Прохождение учебной сессии.
import { useEffect, useState, useRef } from 'preact/hooks';
import { Icon } from './icons.jsx';
import { state, commitProgress, finishSession } from '../lib/store.js';
import { grade, applyResult, needsSelfRating, sessionAcc, MODES } from '../lib/session.js';
import { RATINGS, fmtIntervalCard } from './srsview.js';
import { Bar, Modal, SourceModal, Confetti, beep } from './common.jsx';
import { ExTag, IntroView, McqView, MultiView, MatchView, FlashView, TypeView, ClozeView, IdentView, OrderView, EnumView, ComplexView, BricksView, ExpectedView, expectedText } from './exercises.jsx';
import { levelFromXp } from '../lib/game.js';

export function SessionView({ session, onExit }) {
  const [, force] = useState(0);
  const rerender = () => force((x) => x + 1);
  const [value, setValue] = useState(null);
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState(null);
  const [hintUsed, setHintUsed] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [awaitRate, setAwaitRate] = useState(false);
  const [gain, setGain] = useState(null);
  const [source, setSource] = useState(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [summary, setSummary] = useState(null);
  const [timeLeft, setTimeLeft] = useState(null);
  const examMode = session.mode === 'exam' || session.mode === 'chapter-exam';
  const intensive = session.mode === 'intensive';
  const ex = session.items[session.pos];
  const startLevel = useRef(levelFromXp(state.profile.xp).level);

  const resetItem = () => {
    setValue(null); setChecked(false); setResult(null); setHintUsed(false); setRevealed(false); setAwaitRate(false); setGain(null);
  };

  // Таймер интенсива
  useEffect(() => {
    if (!intensive || !ex || checked || ex.type === 'intro') { setTimeLeft(null); return; }
    const limit = state.profile.settings.intensiveTime || 15;
    setTimeLeft(limit);
    const t0 = Date.now();
    const id = setInterval(() => {
      const left = limit - Math.floor((Date.now() - t0) / 1000);
      setTimeLeft(left);
      if (left <= 0) { clearInterval(id); submit(true); }
    }, 250);
    return () => clearInterval(id);
  }, [session.pos, checked, intensive]);

  useEffect(() => {
    if (!ex && !summary) setSummary(finishSession(session));
  }, [session.pos, ex]);

  if (summary) return <Summary session={session} summary={summary} onExit={onExit} startLevel={startLevel.current} onSource={setSource} source={source} />;
  if (!ex) return null;

  const next = () => {
    session.pos++;
    resetItem();
    rerender();
  };

  const apply = (res, self) => {
    const out = applyResult(session, ex, res, { self, hint: hintUsed, state });
    commitProgress();
    return out;
  };

  function submit(timeout = false) {
    if (checked) return;
    let res;
    if (timeout && value == null) res = { correct: false, per: {}, timeout: true };
    else res = grade(ex, value);
    if (res.timeout) ex.factIds.forEach((id) => (res.per[id] = { correct: false }));
    setResult(res);
    setChecked(true);
    beep(res.correct || res.partial ? 'ok' : 'bad');
    if (examMode) {
      const out = apply(res, 3);
      session.results[session.results.length - 1].answer = value;
      setGain(out);
      next();
      return;
    }
    if (needsSelfRating(ex, res, session.mode)) setAwaitRate(true);
    else setGain(apply(res, res.correct ? 3 : res.partial ? 2 : 1));
  }

  const rate = (g) => {
    if (ex.type === 'flash') {
      const res = grade(ex, g);
      setResult(res);
      setChecked(true);
      setGain(apply(res, g));
      beep(g > 1 ? 'ok' : 'bad');
      return;
    }
    setAwaitRate(false);
    setGain(apply(result, g));
  };

  const onMatchDone = (mist) => {
    const res = grade(ex, mist);
    setResult(res);
    setChecked(true);
    setGain(apply(res, 3));
  };

  const canCheck = (() => {
    if (value == null) return false;
    if (typeof value === 'string') return value.trim().length > 0;
    if (Array.isArray(value)) return ex.type === 'order' ? value.length === ex.items.length : value.some((x) => (typeof x === 'string' ? x.trim() : x != null));
    return true;
  })();

  const props = { ex, value, setValue, checked, result, hintUsed, onHint: () => setHintUsed(true), onSubmit: () => canCheck && submit(), examMode };
  let body;
  switch (ex.type) {
    case 'intro': body = <IntroView ex={ex} onSource={setSource} />; break;
    case 'mcq': body = <McqView {...props} />; break;
    case 'multi': body = <MultiView {...props} />; break;
    case 'match': body = <MatchView ex={ex} onDone={onMatchDone} checked={checked} />; break;
    case 'flash': body = <FlashView ex={ex} revealed={revealed} setRevealed={setRevealed} />; break;
    case 'type': body = <TypeView {...props} />; break;
    case 'cloze': body = <ClozeView {...props} />; break;
    case 'ident': body = <IdentView {...props} />; break;
    case 'order': body = <OrderView {...props} />; break;
    case 'enum': body = <EnumView {...props} />; break;
    case 'complex': body = <ComplexView {...props} />; break;
    case 'bricks': body = <BricksView {...props} />; break;
  }

  const fact = state.idx.byId.get(ex.factIds[0]);
  const fbCls = checked && !examMode && !awaitRate ? (result?.correct ? 'ok' : result?.partial ? 'partial' : 'bad') : awaitRate ? 'ok' : '';
  const progress = session.items.length ? session.pos / session.items.length : 0;

  return (
    <div class="session">
      <div class="s-head">
        <button class="icon-btn" onClick={() => setConfirmExit(true)} aria-label="Выйти"><Icon name="x" /></button>
        <Bar value={progress} cls="ok" />
        <div class="stat" style={{ color: 'var(--xp)' }}><Icon name="bolt" fill /> {session.xp}</div>
      </div>
      <div class="s-body">
        <div class="s-inner">
          {timeLeft != null && <div class="timer"><i style={{ width: (timeLeft / (state.profile.settings.intensiveTime || 15)) * 100 + '%' }} /></div>}
          {ex.type !== 'intro' && <ExTag ex={ex} />}
          {examMode && <div class="badge brand" style={{ marginBottom: 10 }}>{MODES[session.mode].title}: вопрос {session.pos + 1} из {session.items.length}</div>}
          {body}
        </div>
      </div>
      <div class={'s-foot ' + fbCls}>
        <div class="s-foot-inner">
          {ex.type === 'intro' && <><span class="muted small">Прочитайте внимательно — дальше будут задания.</span><button class="btn" onClick={next} autofocus>Продолжить</button></>}

          {ex.type === 'flash' && !checked && (revealed ? <RateBar onRate={rate} title="Насколько уверенно вы вспомнили?" fact={fact} /> : <><span class="muted small">Вспомните ответ, затем откройте его</span><button class="btn" onClick={() => setRevealed(true)}>Показать ответ</button></>)}

          {ex.type === 'match' && !checked && <span class="muted small">Выберите элемент слева и соответствующий ему справа</span>}

          {!['intro', 'flash', 'match'].includes(ex.type) && !checked && (
            <>
              {!examMode && <button class="btn ghost" onClick={() => submit(true)}>Не знаю</button>}
              {examMode && <span />}
              <button class="btn ok" disabled={!canCheck} onClick={() => submit()}>{examMode ? 'Ответить' : 'Проверить'}</button>
            </>
          )}

          {checked && awaitRate && (
            <>
              <Feedback ex={ex} result={result} fact={fact} onSource={setSource} compact />
              <RateBar onRate={rate} title={result?.correct ? 'Верно! Насколько уверенно вспомнили?' : 'Частично верно. Насколько уверенно вспомнили?'} fact={fact} hintCap={hintUsed || result?.partial} recognition={['mcq', 'multi'].includes(ex.type) || ex.choice} />
            </>
          )}

          {checked && !awaitRate && !examMode && ex.type !== 'intro' && (
            <>
              <Feedback ex={ex} result={result} fact={fact} onSource={setSource} gain={gain} />
              <button class={'btn ' + (result?.correct ? 'ok' : result?.partial ? 'warn' : 'bad')} onClick={next} autofocus>Продолжить</button>
            </>
          )}
        </div>
      </div>
      {source && <SourceModal fact={source} onClose={() => setSource(null)} />}
      {confirmExit && (
        <Modal title="Прервать занятие?" onClose={() => setConfirmExit(false)}>
          <p>Ответы, которые вы уже дали, сохранены и учтены в интервальном повторении.{session.mode === 'learn' ? ' Урок не будет отмечен как завершённый.' : ''}</p>
          <div class="row" style={{ justifyContent: 'flex-end' }}>
            <button class="btn ghost" onClick={() => setConfirmExit(false)}>Продолжить занятие</button>
            <button class="btn bad" onClick={() => { commitProgress(); onExit(); }}>Выйти</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function RateBar({ onRate, title, fact, hintCap, recognition }) {
  useEffect(() => {
    const h = (e) => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return; const g = +e.key; if (g >= 1 && g <= 4) onRate(g); };
    addEventListener('keydown', h);
    return () => removeEventListener('keydown', h);
  }, [onRate]);
  const card = fact ? state.mem[fact.id] : null;
  return (
    <div style={{ width: '100%' }}>
      <div class="rate-title">{title}{hintCap ? <span class="muted small"> · с подсказкой/частично — не выше «С трудом»</span> : recognition ? <span class="muted small"> · выбор из вариантов засчитывается слабее свободного ответа</span> : null}</div>
      <div class="rate">
        {RATINGS.map((r) => (
          <button key={r.v} class={'btn ' + (r.v === 1 ? 'bad' : r.v === 2 ? 'warn' : r.v === 3 ? '' : 'ok')} onClick={() => onRate(r.v)}>
            {r.label}<small>{r.key} · {fmtIntervalCard(card, r.v, { hintCap, recognition })}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

function Feedback({ ex, result, fact, onSource, gain, compact }) {
  const ok = result?.correct;
  const partial = result?.partial;
  const showAnswer = !ok && ex.type !== 'match' && ex.type !== 'complex' && ex.type !== 'enum' && ex.type !== 'order' && ex.type !== 'flash';
  return (
    <div class="fb">
      <div class="fb-icon"><Icon name={ok ? 'check' : partial ? 'gauge' : 'x'} /></div>
      <div class="grow">
        <h3>{ok ? pick(['Отлично!', 'Верно!', 'Точно!', 'Так держать!']) : partial ? 'Частично верно' : ex.type === 'flash' ? 'Вернём этот факт скоро' : result?.timeout ? 'Время вышло' : 'Неверно'}</h3>
        {result?.note && <div class="small">{result.note}</div>}
        {showAnswer && (!compact || partial) && <div class="answer small">{partial ? 'Полный ответ' : 'Правильный ответ'}: <ExpectedView expected={expectedText(ex)} result={result} /></div>}
        {partial && !compact && <div class="tiny muted">Засчитано частично: половина опыта, повторение как «С трудом» — факт вернётся раньше обычного.</div>}
        {!ok && !partial && !compact && ex.type !== 'flash' && <div class="tiny muted">Засчитано как «Не вспомнил» — факт вернётся в этой же сессии и в ближайшем повторении.</div>}
        <div class="row" style={{ marginTop: 4, gap: 14 }}>
          {fact && <button class="src-ref" onClick={() => onSource(fact)}><Icon name="file" /> Источник</button>}
          {gain?.xp > 0 && <span class="stat small xp-pop" style={{ color: 'var(--xp)' }}><Icon name="bolt" fill size={18} />+{gain.xp} XP</span>}
          {gain?.newlyMastered > 0 && <span class="badge ok">освоено!</span>}
        </div>
      </div>
    </div>
  );
}

function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

function Summary({ session, summary, onExit, startLevel, onSource, source }) {
  const acc = sessionAcc(session);
  const mins = Math.max(1, Math.round((Date.now() - session.startedAt) / 60000));
  const lvl = levelFromXp(state.profile.xp);
  const examMode = session.mode === 'exam' || session.mode === 'chapter-exam';
  const passed = session.mode === 'chapter-exam' && acc >= 0.8;
  const empty = session.answers === 0;
  return (
    <div class="session">
      {!empty && acc >= 0.7 && <Confetti />}
      <div class="s-body">
        <div class="s-inner done">
          <svg class="trophy" viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="56" fill={examMode && !passed && session.mode === 'chapter-exam' ? 'var(--card2)' : 'var(--xp)'} opacity=".2" />
            <path d="M38 26h44v22a22 22 0 0 1-44 0V26Z" fill="var(--xp)" />
            <path d="M38 32H24v6a14 14 0 0 0 14 14M82 32h14v6a14 14 0 0 1-14 14" stroke="var(--xp)" stroke-width="6" fill="none" />
            <rect x="54" y="70" width="12" height="14" fill="var(--xp)" />
            <rect x="40" y="84" width="40" height="10" rx="3" fill="var(--xp)" />
            <path d="m60 34 3.5 7 7.7 1.1-5.6 5.4 1.3 7.7L60 51.6l-6.9 3.6 1.3-7.7-5.6-5.4 7.7-1.1L60 34Z" fill="#fff" />
          </svg>
          <h1>{empty ? 'Нет заданий' : session.mode === 'chapter-exam' ? (passed ? 'Экзамен главы сдан!' : 'Экзамен не сдан') : session.mode === 'learn' ? 'Урок пройден!' : 'Сессия завершена!'}</h1>
          <div class="muted">{session.title}{session.subtitle ? ' · ' + session.subtitle : ''}</div>
          {session.mode === 'chapter-exam' && !passed && !empty && <p class="small">Для зачёта нужно 80% верных ответов. Ошибки уже добавлены в «Слабые места».</p>}
          <div class="done-stats">
            <div class="done-stat" style={{ '--c': 'var(--xp)' }}><div class="h">Опыт</div><div class="v">+{session.xp}</div></div>
            <div class="done-stat" style={{ '--c': 'var(--ok)' }}><div class="h">Точность</div><div class="v">{Math.round(acc * 100)}%</div></div>
            <div class="done-stat" style={{ '--c': 'var(--brand)' }}><div class="h">Время</div><div class="v">{mins} мин</div></div>
          </div>
          {(summary.bonus.length > 0 || session.newMastered > 0 || summary.streakUp || lvl.level > startLevel) && (
            <div class="card" style={{ textAlign: 'left', marginBottom: 18 }}>
              {lvl.level > startLevel && <div class="row"><Icon name="crown" /> <b>Новый уровень {lvl.level}: {lvl.title}</b></div>}
              {summary.streakUp && <div class="row"><Icon name="flame" style={{ color: 'var(--flame)' }} /> Серия: {state.profile.streak.count} {state.profile.streak.count === 1 ? 'день' : 'дн.'}</div>}
              {session.newMastered > 0 && <div class="row"><Icon name="brain" /> В долговременную память перешло фактов: {session.newMastered}</div>}
              {summary.bonus.map((b, i) => <div class="row" key={i}><Icon name="star" /> {b.label}{b.xp ? ` +${b.xp} XP` : ''}</div>)}
              {summary.achievements.map((a) => <div class="row" key={a.id}><Icon name="trophy" /> Достижение: <b>{a.title}</b></div>)}
            </div>
          )}
          {examMode && !empty && <ExamReview session={session} onSource={onSource} />}
          <button class="btn wide" onClick={onExit} style={{ marginTop: 10 }}>Продолжить</button>
        </div>
      </div>
      {source && <SourceModal fact={source} onClose={() => onSource(null)} />}
    </div>
  );
}

function ExamReview({ session, onSource }) {
  const wrong = session.results.filter((r) => !r.correct);
  return (
    <div class="card" style={{ textAlign: 'left' }}>
      <h3>Разбор ошибок ({wrong.length})</h3>
      {!wrong.length && <p class="muted">Ошибок нет.</p>}
      {wrong.map((r, i) => {
        const ex = session.items.find((x) => x.key === r.key);
        const f = state.idx.byId.get(r.factIds[0]);
        if (!ex || !f) return null;
        return (
          <div class="fact-row" key={i}>
            <Icon name="x" style={{ color: 'var(--bad)', flex: 'none', width: 20 }} />
            <div class="grow">
              <div class="small muted">{ex.prompt}</div>
              <div style={{ fontWeight: 800 }}>{ex.main || ex.before + '…' || ''}</div>
              <div class="small">Ответ: {ex.type === 'complex' ? ex.fields.map((x) => `${x.label}: ${x.answer}`).join(' · ') : expectedText(ex)}</div>
              <button class="src-ref" onClick={() => onSource(f)}><Icon name="file" /> Источник</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
