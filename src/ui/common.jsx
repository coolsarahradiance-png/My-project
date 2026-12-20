import { useEffect, useState, useRef } from 'preact/hooks';
import { state, subscribe } from '../lib/store.js';
import { Icon } from './icons.jsx';
import { REVIEW_FLAGS } from '../lib/extract/index.js';

export function useStore() {
  const [, set] = useState(0);
  useEffect(() => subscribe((v) => set(v)), []);
  return state;
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);
  return (
    <div class="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="modal" style={wide ? { width: 'min(960px,100%)' } : null} role="dialog" aria-label={title}>
        <div class="modal-head">
          <h2>{title}</h2>
          <button class="icon-btn" onClick={onClose} aria-label="Закрыть"><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Ring({ value = 0, size = 64, stroke = 7, color = 'var(--brand)', track = 'var(--card2)', children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} stroke-width={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} stroke-width={stroke} stroke-linecap="round" stroke-dasharray={c} stroke-dashoffset={c * (1 - Math.min(1, Math.max(0, value)))} style={{ transition: 'stroke-dashoffset .6s' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: size / 4.2 }}>{children}</div>
    </div>
  );
}

export function Bar({ value, cls = '' }) {
  return <div class={'bar ' + cls}><i style={{ width: Math.round(Math.min(1, Math.max(0, value)) * 100) + '%' }} /></div>;
}

export function Toasts() {
  const s = useStore();
  return (
    <div class="toasts" aria-live="polite">
      {s.toasts.map((t) => (
        <div class={'toast ' + t.kind} key={t.id}>
          <Icon name={t.kind === 'achievement' ? 'trophy' : t.kind === 'error' ? 'warn' : 'info'} />
          <div>
            <div>{t.text}</div>
            {t.desc && <div class="tiny" style={{ opacity: 0.85 }}>{t.desc}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Flags({ fact }) {
  if (!fact) return null;
  return (
    <>
      {fact.origin === 'ai' && <span class="badge warn" title="Создано ИИ, не является цитатой из файла">дополнительный (ИИ)</span>}
      {fact.origin === 'user' && <span class="badge brand">добавлено вами</span>}
      {fact.edited && <span class="badge">исправлено вами</span>}
      {fact.flags.filter((f) => REVIEW_FLAGS[f]).map((f) => (
        <span class="badge warn" key={f} title="Требует проверки">⚠ {REVIEW_FLAGS[f]}</span>
      ))}
    </>
  );
}

export function locationText(fact, doc) {
  const parts = [];
  if (doc) parts.push(doc.name);
  const path = (fact.path || []).filter(Boolean);
  if (path.length) parts.push(path[path.length - 1]);
  if (fact.page) parts.push((doc?.pageInfo === 'slide' ? 'слайд ' : 'стр. ') + fact.page);
  return parts.join(' · ');
}

export function SourceRef({ fact, onOpen }) {
  const s = state;
  const doc = s.docs[fact.docId];
  return (
    <button class="src-ref" onClick={() => onOpen(fact)} title="Показать исходный фрагмент">
      <Icon name="file" />
      <span>{locationText(fact, doc)}</span>
    </button>
  );
}

function SegsView({ segs, mark }) {
  return segs.map((s, i) => {
    let content = s.t;
    if (mark && content.includes(mark)) {
      const k = content.indexOf(mark);
      content = [content.slice(0, k), <mark>{mark}</mark>, content.slice(k + mark.length)];
    }
    return s.b ? <b key={i}>{content}</b> : s.i ? <i key={i}>{content}</i> : <span key={i}>{content}</span>;
  });
}

export function BlockView({ block, doc, mark, hl, onClick, count }) {
  const b = block;
  let body;
  if (b.type === 'h') {
    const H = 'h' + Math.min(4, b.level);
    body = <H>{b.text}</H>;
  } else if (b.type === 'p') body = <p><SegsView segs={b.segs} mark={mark} /></p>;
  else if (b.type === 'list') {
    const L = b.ordered ? 'ol' : 'ul';
    body = <L>{b.items.map((it, i) => <li key={i} style={{ marginLeft: (it.depth || 0) * 16 }}><SegsView segs={it.segs} mark={mark} /></li>)}</L>;
  } else if (b.type === 'table') {
    const [h, ...rest] = b.header ? b.rows : [null, ...b.rows];
    body = (
      <div class="scroll">
        <table>
          {h && <thead><tr>{h.map((c, i) => <th key={i}><SegsView segs={c.segs} mark={mark} /></th>)}</tr></thead>}
          <tbody>{rest.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><SegsView segs={c.segs} mark={mark} /></td>)}</tr>)}</tbody>
        </table>
      </div>
    );
  } else if (b.type === 'image') {
    const src = doc?.images?.[b.imageId];
    body = src ? <div class="img-box"><img src={src} alt={b.caption || 'изображение'} loading="lazy" /></div> : <div class="muted small">[изображение недоступно на этом устройстве]</div>;
  }
  return (
    <div class={'doc-block' + (hl ? ' hl' : '') + (onClick ? ' click' : '')} onClick={onClick} id={'blk-' + b.id}>
      {b.page && <div class="pg">{doc?.pageInfo === 'slide' ? 'Слайд' : 'Стр.'} {b.page}</div>}
      {body}
      {b.flags?.length > 0 && <div class="row" style={{ marginTop: 6 }}>{b.flags.filter((f) => REVIEW_FLAGS[f]).map((f) => <span class="badge warn" key={f}>⚠ {REVIEW_FLAGS[f]}</span>)}</div>}
      {count > 0 && <span class="badge brand fcount">{count}</span>}
    </div>
  );
}

// Модальное окно с исходным фрагментом материала.
export function SourceModal({ fact, onClose }) {
  const s = state;
  const doc = s.docs[fact.docId];
  const ref = useRef();
  useEffect(() => {
    const el = ref.current?.querySelector('.hl');
    el?.scrollIntoView({ block: 'center' });
  }, []);
  if (!doc) return <Modal title="Источник" onClose={onClose}><p>Документ удалён.</p></Modal>;
  const i = doc.blocks.findIndex((b) => b.id === fact.blockId);
  const around = doc.blocks.slice(Math.max(0, i - 2), i + 3);
  const mark = fact.kind === 'cloze' ? fact.data.answer : fact.kind === 'attr' ? fact.data.value : fact.kind === 'term' ? fact.data.la : fact.kind === 'def' ? fact.data.term : null;
  return (
    <Modal title="Исходный фрагмент" onClose={onClose}>
      <div class="ctx"><Icon name="file" size={16} /> {locationText(fact, doc)}</div>
      <div class="row" style={{ marginBottom: 10 }}><Flags fact={fact} /></div>
      {fact.origin === 'ai' && <div class="warnbox" style={{ marginBottom: 12 }}><Icon name="warn" /> Этот вопрос создан ИИ как дополнительный. Ниже — фрагмент, на основе которого он составлен; сверяйтесь с ним.</div>}
      <div ref={ref} class="col" style={{ gap: 4 }}>
        {around.map((b) => <BlockView key={b.id} block={b} doc={doc} hl={b.id === fact.blockId} mark={b.id === fact.blockId ? mark : null} />)}
      </div>
      {fact.quote && <><hr /><div class="tiny muted">Сохранённая формулировка факта: «{fact.quote}»</div></>}
    </Modal>
  );
}

export function Confetti() {
  const colors = ['#2f5bea', '#f5b400', '#1fa463', '#e2474f', '#8a6cf0', '#ff7a1a'];
  const pieces = Array.from({ length: 70 }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.6,
    dur: 1.8 + Math.random() * 1.6,
    c: colors[i % colors.length],
    rot: Math.random() * 360,
  }));
  return (
    <div class="confetti" aria-hidden="true">
      {pieces.map((p, i) => <i key={i} style={{ left: p.left + '%', background: p.c, animationDuration: p.dur + 's', animationDelay: p.delay + 's', transform: `rotate(${p.rot}deg)` }} />)}
    </div>
  );
}

let actx = null;
export function beep(kind) {
  if (!state.profile.settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.connect(g); g.connect(actx.destination);
    const t = actx.currentTime;
    if (kind === 'ok') { o.frequency.setValueAtTime(660, t); o.frequency.setValueAtTime(880, t + 0.09); }
    else { o.frequency.setValueAtTime(220, t); o.frequency.setValueAtTime(180, t + 0.1); }
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.start(t); o.stop(t + 0.26);
  } catch { /* звук недоступен */ }
}
