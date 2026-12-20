// Компоненты упражнений.
import { useEffect, useRef, useState, useMemo } from 'preact/hooks';
import { Icon } from './icons.jsx';
import { state } from '../lib/store.js';
import { shuffle } from '../lib/util.js';
import { highlightExpected } from '../lib/check.js';
import { EX_META, factAnswerText } from '../lib/exercises.js';
import { isLatin } from '../lib/extract/latin.js';
import { Flags } from './common.jsx';

const TYPE_ICON = { mcq: 'list', multi: 'list', match: 'puzzle', flash: 'brain', type: 'keyboard', cloze: 'edit', order: 'steps', enum: 'list', complex: 'layers', ident: 'pin', intro: 'bulb', bricks: 'puzzle' };

export function ExTag({ ex }) {
  return (
    <div class="ex-tag">
      <Icon name={TYPE_ICON[ex.type]} /> {EX_META[ex.type].label}
      {ex.again && <span class="badge bad" style={{ textTransform: 'none' }}>повтор ошибки</span>}
    </div>
  );
}

function Main({ ex }) {
  const long = (ex.main || '').length > 90;
  return (
    <div class={'q-main' + (long ? ' long' : '')}>
      {ex.label && <span class="label">{ex.label}</span>}
      <span class={isLatin(ex.main || '') ? 'lat' : ''}>{ex.main}</span>
    </div>
  );
}

function Ctx({ ex }) {
  const f = state.idx.byId.get(ex.factIds[0]) || state.facts.find((x) => x.id === ex.factIds[0]);
  if (!f) return null;
  return (
    <div class="ctx">
      <Icon name="pin" size={15} />
      <span class="ctx-t">{f.topic} <Flags fact={f} /></span>
    </div>
  );
}

// ---------- Знакомство ----------
export function IntroView({ ex, onSource }) {
  const facts = ex.factIds.map((id) => state.idx.byId.get(id)).filter(Boolean);
  return (
    <div>
      <h2 class="ex-title">Новое: прочитайте и запомните</h2>
      {facts.map((f) => (
        <div class="intro-card" key={f.id}>
          <IntroFact f={f} />
          <div class="row" style={{ marginTop: 10, justifyContent: 'space-between' }}>
            <button class="src-ref" onClick={() => onSource(f)}><Icon name="file" /> Источник</button>
            <div class="row"><Flags fact={f} /></div>
          </div>
        </div>
      ))}
      <div class="tiny muted">Формулировки — дословно из вашего материала.</div>
    </div>
  );
}

function IntroFact({ f }) {
  const d = f.data;
  switch (f.kind) {
    case 'term':
      return <><div class="k">Термин{d.ctx ? ' · ' + d.ctx : ''}</div><div class="t">{d.ru}</div><div class="v lat">{d.la}</div></>;
    case 'attr':
      return <><div class="k">{d.header0 || 'Структура'} · {d.attribute}</div><div class="t">{d.entity}</div><div class="v">{d.value}</div></>;
    case 'def':
      return <><div class="k">{d.style === 'qa' ? 'Вопрос' : 'Понятие'}{d.ctx ? ' · ' + d.ctx : ''}</div><div class="t">{d.term}</div><div class="v">{d.def}</div></>;
    case 'list':
      return <><div class="k">{d.ordered ? 'Последовательность' : 'Перечень'} ({d.items.length})</div><div class="t">{d.lead}</div>{d.ordered ? <ol class="v">{d.items.map((x) => <li>{x}</li>)}</ol> : <ul class="v">{d.items.map((x) => <li>{x}</li>)}</ul>}</>;
    case 'cloze':
      return <><div class="k">Ключевая формулировка</div><div class="v">{d.text.slice(0, d.at)}<b class="kw-hit">{d.answer}</b>{d.text.slice(d.at + d.answer.length)}</div></>;
    case 'label':
      return <><div class="k">Обозначение на изображении</div><div class="t">№{d.n} — {d.answer}</div></>;
    default:
      return null;
  }
}

// ---------- Выбор ответа ----------
export function McqView({ ex, value, setValue, checked, result, examMode }) {
  useKeys(!checked, (k) => { const i = +k - 1; if (i >= 0 && i < ex.options.length) setValue(i); });
  return (
    <div>
      {ex.prompt !== '' && <><h2 class="ex-title">{ex.prompt}</h2><Ctx ex={ex} /><Main ex={ex} /></>}
      <div class="opts">
        {ex.options.map((o, i) => {
          let cls = 'opt';
          if (checked) {
            if (i === ex.correct && !examMode) cls += ' right';
            else if (i === value && !result.correct) cls += ' wrong';
            else if (i === value) cls += ' right';
          } else if (value === i) cls += ' sel';
          return (
            <button class={cls} key={i} disabled={checked} onClick={() => setValue(i)}>
              <span class="k">{i + 1}</span>
              <span class={isLatin(o) ? 'lat' : ''}>{o}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MultiView({ ex, value, setValue, checked }) {
  value = value || [];
  const toggle = (i) => setValue(value.includes(i) ? value.filter((x) => x !== i) : [...value, i]);
  const want = new Set(ex.correctSet);
  return (
    <div>
      {ex.prompt !== '' && <><h2 class="ex-title">{ex.prompt}</h2><Ctx ex={ex} /><Main ex={ex} /></>}
      <div class="opts">
        {ex.options.map((o, i) => {
          let cls = 'opt';
          const sel = value.includes(i);
          if (checked) {
            if (want.has(i)) cls += sel ? ' right' : ' wrong';
            else if (sel) cls += ' wrong';
          } else if (sel) cls += ' sel';
          return (
            <button class={cls} key={i} disabled={checked} onClick={() => toggle(i)}>
              <span class="k">{sel ? '✓' : ''}</span><span>{o}</span>
            </button>
          );
        })}
      </div>
      {checked && <div class="tiny muted" style={{ marginTop: 10 }}>Зелёным отмечены верные элементы, красным — пропущенные или лишние.</div>}
    </div>
  );
}

// ---------- Соединение пар ----------
export function MatchView({ ex, onDone, checked }) {
  const left = useMemo(() => shuffle(ex.pairs.map((p, i) => ({ ...p, i }))), [ex.key]);
  const right = useMemo(() => shuffle(ex.pairs.map((p, i) => ({ ...p, i }))), [ex.key]);
  const [selL, setSelL] = useState(null);
  const [selR, setSelR] = useState(null);
  const [done, setDone] = useState(new Set());
  const [flash, setFlash] = useState(null);
  const [mist, setMist] = useState({});
  useEffect(() => {
    if (selL == null || selR == null) return;
    if (selL === selR) {
      const nd = new Set(done); nd.add(selL);
      setDone(nd);
      if (nd.size === ex.pairs.length) setTimeout(() => onDone(mist), 250);
    } else {
      const m = { ...mist };
      const fid = ex.pairs[selL].factId;
      m[fid] = (m[fid] || 0) + 1;
      setMist(m);
      setFlash([selL, selR]);
      setTimeout(() => setFlash(null), 450);
    }
    setSelL(null); setSelR(null);
  }, [selL, selR]);
  const cls = (side, p) => {
    let c = 'opt';
    if (done.has(p.i)) c += ' good';
    if (side === 'l' && selL === p.i) c += ' sel';
    if (side === 'r' && selR === p.i) c += ' sel';
    if (flash && ((side === 'l' && flash[0] === p.i) || (side === 'r' && flash[1] === p.i))) c += ' flash';
    return c;
  };
  return (
    <div>
      <h2 class="ex-title">{ex.prompt}</h2>
      <div class="match">
        <div class="opts">{left.map((p) => <button key={'l' + p.i} class={cls('l', p)} disabled={done.has(p.i) || checked} onClick={() => setSelL(p.i)}><span class={isLatin(p.l) ? 'lat' : ''}>{p.l}</span></button>)}</div>
        <div class="opts">{right.map((p) => <button key={'r' + p.i} class={cls('r', p)} disabled={done.has(p.i) || checked} onClick={() => setSelR(p.i)}><span class={isLatin(p.r) ? 'lat' : ''}>{p.r}</span></button>)}</div>
      </div>
    </div>
  );
}

// ---------- Карточка активного воспроизведения ----------
export function FlashView({ ex, revealed, setRevealed }) {
  useKeys(!revealed, (k) => (k === ' ' || k === 'Enter') && setRevealed(true));
  return (
    <div>
      <h2 class="ex-title">{ex.prompt}</h2>
      <Ctx ex={ex} />
      <div class="flip">
        {ex.label && <div class="ex-tag" style={{ color: 'var(--muted)' }}>{ex.label}</div>}
        <div style={{ fontSize: 21, fontWeight: 800 }} class={isLatin(ex.main) ? 'lat' : ''}>{ex.main}</div>
        {revealed ? <div class="ans">{ex.answer}</div> : <div class="muted small" style={{ marginTop: 18 }}>Сначала вспомните ответ целиком — проговорите или запишите, — затем откройте.</div>}
      </div>
      {!revealed && <button class="btn ghost brand wide" style={{ marginTop: 16 }} onClick={() => setRevealed(true)}><Icon name="eye" /> Показать ответ</button>}
    </div>
  );
}

// ---------- Свободный ввод / пропуск / идентификация ----------
function useAutofocus(dep) {
  const ref = useRef();
  useEffect(() => { setTimeout(() => ref.current?.focus(), 60); }, [dep]);
  return ref;
}

export function ExpectedView({ expected, result }) {
  if (result?.hit) {
    const parts = highlightExpected(expected, result.hit);
    return <span>{parts.map((p, i) => <span key={i} class={p.hit ? 'kw-hit' : ''}>{p.t}</span>)}</span>;
  }
  return <span class={isLatin(expected) ? 'lat' : ''}>{expected}</span>;
}

export function TypeView({ ex, value, setValue, checked, result, hintUsed, onHint, onSubmit, examMode }) {
  value = value || '';
  const ref = useAutofocus(ex.key);
  const long = ex.long;
  return (
    <div>
      <h2 class="ex-title">{ex.prompt}</h2>
      <Ctx ex={ex} />
      <Main ex={ex} />
      {long ? (
        <textarea ref={ref} class="answer-input" rows={4} value={value} disabled={checked} placeholder="Ваш ответ…" onInput={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) onSubmit(); }} />
      ) : (
        <input ref={ref} type="text" class={'answer-input' + (ex.strictLatin ? ' lat' : '')} value={value} disabled={checked} placeholder={ex.strictLatin ? 'Латинское название…' : 'Ваш ответ…'} autocomplete="off" autocapitalize="off" spellcheck={false} onInput={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSubmit()} />
      )}
      {long && !checked && <div class="tiny muted" style={{ marginTop: 6 }}>Длинный ответ проверяется по ключевым словам эталона. Ctrl+Enter — проверить.</div>}
      {ex.strictLatin && !checked && <div class="tiny muted" style={{ marginTop: 6 }}>Латынь проверяется строго. Допустимы сокращения m., n., a., v., lig. и т. п.</div>}
      {!examMode && ex.hint && !checked && (hintUsed ? <div class="hint-line">{ex.hint}</div> : <button class="btn link" onClick={onHint}><Icon name="bulb" /> Подсказка (снижает оценку)</button>)}
      {checked && long && result && <KeywordReport ex={ex} result={result} />}
    </div>
  );
}

function KeywordReport({ ex, result }) {
  return (
    <div class="card flat" style={{ marginTop: 14 }}>
      <div class="small" style={{ fontWeight: 800, marginBottom: 6 }}>Эталон из материала · совпало ключевых слов: {Math.round((result.score || 0) * 100)}%</div>
      <ExpectedView expected={ex.answer} result={result} />
      {result.missingLatin?.length > 0 && <div class="tiny" style={{ color: 'var(--bad)', marginTop: 6 }}>Не указаны точно латинские термины: {result.missingLatin.join(', ')}</div>}
    </div>
  );
}

export function ClozeView({ ex, value, setValue, checked, result, hintUsed, onHint, onSubmit, examMode }) {
  const ref = useAutofocus(ex.key);
  if (ex.choice) {
    return (
      <div>
        <h2 class="ex-title">Выберите пропущенное</h2>
        <Ctx ex={ex} />
        <div class="cloze">{ex.before}<span class="blank">{checked ? (examMode ? ex.options[value] : ex.answer) : value != null ? ex.options[value] : '\u00a0'}</span>{ex.after}</div>
        <McqView ex={{ ...ex, prompt: '', main: null }} value={value} setValue={setValue} checked={checked} result={result} examMode={examMode} />
      </div>
    );
  }
  return (
    <div>
      <h2 class="ex-title">{ex.prompt}</h2>
      <Ctx ex={ex} />
      <div class="cloze">
        {ex.before}
        <input ref={ref} type="text" class={ex.strictLatin ? 'lat' : ''} style={{ width: Math.max(150, ex.answer.length * 11) + 'px' }} value={value || ''} disabled={checked} autocomplete="off" spellcheck={false} onInput={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSubmit()} />
        {ex.after}
      </div>
      {!examMode && ex.hint && !checked && (hintUsed ? <div class="hint-line">{ex.hint}</div> : <button class="btn link" onClick={onHint}><Icon name="bulb" /> Подсказка</button>)}
    </div>
  );
}

export function IdentView(props) {
  const { ex } = props;
  const doc = Object.values(state.docs).find((d) => d.images?.[ex.imageId] && state.idx.byId.get(ex.factIds[0])?.docId === d.id);
  const src = doc?.images?.[ex.imageId];
  const img = (
    <div style={{ textAlign: 'center', marginBottom: 14 }}>
      {src ? (
        <div class="img-box">
          <img src={src} alt="изображение из материала" />
          {ex.x != null && <span class="marker pulse" style={{ left: ex.x * 100 + '%', top: ex.y * 100 + '%' }}>?</span>}
        </div>
      ) : <div class="muted small">Изображение хранится только на устройстве, где был загружен файл.</div>}
    </div>
  );
  if (ex.options) return <div>{img}<McqView {...props} ex={{ ...ex, main: null }} /></div>;
  return <div>{img}<TypeView {...props} ex={{ ...ex, main: null }} /></div>;
}

// ---------- Последовательность ----------
export function OrderView({ ex, value, setValue, checked }) {
  value = value || [];
  const bank = useMemo(() => shuffle(ex.items), [ex.key]);
  const remaining = bank.filter((x) => !value.includes(x));
  return (
    <div>
      <h2 class="ex-title">{ex.prompt}</h2>
      <Ctx ex={ex} />
      <Main ex={ex} />
      <div class="order-list">
        {!value.length && <div class="muted small">Нажимайте элементы по порядку</div>}
        {value.map((x, i) => {
          const st = checked ? (ex.items[i] === x ? ' right' : ' wrong') : '';
          return (
            <div class={'order-item' + st} key={x}>
              <span class="num">{i + 1}</span>
              <button class="opt grow" disabled={checked} onClick={() => setValue(value.filter((y) => y !== x))}>{x}</button>
            </div>
          );
        })}
      </div>
      {!checked && <div class="opts">{remaining.map((x) => <button class="opt" key={x} onClick={() => setValue([...value, x])}>{x}</button>)}</div>}
      {checked && (
        <div class="card flat"><div class="small" style={{ fontWeight: 800 }}>Верный порядок:</div><ol style={{ margin: '6px 0 0', paddingLeft: 22 }}>{ex.items.map((x) => <li>{x}</li>)}</ol></div>
      )}
    </div>
  );
}

// ---------- Перечисление ----------
export function EnumView({ ex, value, setValue, checked, result }) {
  value = value || '';
  const ref = useAutofocus(ex.key);
  return (
    <div>
      <h2 class="ex-title">{ex.prompt}{ex.ordered ? ' по порядку' : ''}</h2>
      <Ctx ex={ex} />
      <Main ex={ex} />
      <textarea ref={ref} class="answer-input" rows={Math.min(8, ex.items.length + 1)} value={value} disabled={checked} placeholder="Каждый элемент — с новой строки" onInput={(e) => setValue(e.target.value)} />
      {checked && result && (
        <div class="card flat" style={{ marginTop: 12 }}>
          <div class="small" style={{ fontWeight: 800, marginBottom: 6 }}>Названо {(result.matched || []).filter(Boolean).length} из {ex.items.length}</div>
          {ex.items.map((it, i) => (
            <div key={i} class="row" style={{ alignItems: 'flex-start', gap: 8, margin: '4px 0' }}>
              <Icon name={result.matched?.[i] ? 'check' : 'x'} size={18} style={{ color: result.matched?.[i] ? 'var(--ok)' : 'var(--bad)', flex: 'none', marginTop: 3 }} />
              <span>{it}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- Комплексный вопрос ----------
export function ComplexView({ ex, value, setValue, checked, result }) {
  value = value || [];
  const set = (i, v) => { const a = ex.fields.map((fl, k) => value[k] || (fl.bank ? [] : '')); a[i] = v; setValue(a); };
  return (
    <div>
      <h2 class="ex-title">{ex.prompt}</h2>
      <Ctx ex={ex} />
      <Main ex={ex} />
      <div class="fields">
        {ex.fields.map((fl, i) => {
          const r = result?.fields?.[i];
          return (
            <div class="field" key={i}>
              <label>{fl.label}</label>
              {fl.bank ? (
                <Bricks bank={fl.bank} value={Array.isArray(value[i]) ? value[i] : []} onChange={(v) => set(i, v)} checked={checked} result={r} small />
              ) : fl.long ? (
                <textarea rows={2} value={value[i] || ''} disabled={checked} onInput={(e) => set(i, e.target.value)} />
              ) : (
                <input type="text" class={fl.strictLatin ? 'lat' : ''} value={value[i] || ''} disabled={checked} autocomplete="off" spellcheck={false} onInput={(e) => set(i, e.target.value)} />
              )}
              {checked && r && (
                <div class="res" style={{ color: r.correct ? 'var(--ok-d)' : r.partial ? '#a76a00' : 'var(--bad)' }}>
                  <b>{r.correct ? '✓ ' : r.partial ? '≈ ' : '✗ '}</b>
                  <ExpectedView expected={fl.answer} result={r} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function useKeys(active, fn) {
  useEffect(() => {
    if (!active) return;
    const h = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      fn(e.key);
    };
    addEventListener('keydown', h);
    return () => removeEventListener('keydown', h);
  }, [active, fn]);
}

// ---------- Сборка ответа из кирпичиков ----------
export function Bricks({ bank, value, onChange, checked, result, small, keys }) {
  const used = new Set(value);
  const add = (k) => !checked && !used.has(k) && onChange([...value, k]);
  const remove = (pos) => !checked && onChange(value.filter((_, i) => i !== pos));
  useKeys(keys && !checked, (key) => { if (key === 'Backspace' && value.length) onChange(value.slice(0, -1)); });
  return (
    <div class={'bricks' + (small ? ' small' : '')}>
      <div class={'bricks-answer' + (checked ? ' checked' : '')}>
        {!value.length && <span class="bricks-ph">{checked ? 'Ответ не собран' : 'Нажимайте на слова, чтобы собрать ответ'}</span>}
        {value.map((k, i) => (
          <button key={k} type="button" class={'brick ' + (checked ? result?.status?.[i] || '' : '')} onClick={() => remove(i)} disabled={checked}>{bank[k]}</button>
        ))}
      </div>
      <div class="bricks-bank">
        {bank.map((t, k) => (
          <button key={k} type="button" class={'brick' + (used.has(k) ? ' used' : '')} onClick={() => add(k)} disabled={checked || used.has(k)} aria-hidden={used.has(k)}>{t}</button>
        ))}
      </div>
    </div>
  );
}

export function BricksView({ ex, value, setValue, checked, result }) {
  value = Array.isArray(value) ? value : [];
  const cloze = ex.before != null;
  return (
    <div>
      <h2 class="ex-title">{cloze ? 'Соберите пропущенное' : ex.prompt}</h2>
      <Ctx ex={ex} />
      {cloze ? (
        <div class="cloze">{ex.before}<span class="blank">{value.length ? value.map((k) => ex.bank[k]).join(' ') : '\u00a0'}</span>{ex.after}</div>
      ) : (
        <Main ex={ex} />
      )}
      <Bricks bank={ex.bank} value={value} onChange={setValue} checked={checked} result={result} keys />
      {!checked && <div class="tiny muted" style={{ marginTop: 8 }}>Среди слов есть лишние. Нажмите на слово в ответе, чтобы убрать его. Части ответа через запятую можно ставить в любом порядке.</div>}
    </div>
  );
}

export function expectedText(ex) {
  switch (ex.type) {
    case 'mcq': return ex.options[ex.correct];
    case 'multi': return ex.correctSet.map((i) => ex.options[i]).join('; ');
    case 'type': case 'ident': return ex.options ? ex.options[ex.correct] : ex.answer;
    case 'cloze': case 'bricks': return ex.answer;
    case 'order': return ex.items.join(' → ');
    case 'enum': return ex.items.join('; ');
    default: return '';
  }
}

export { factAnswerText };
