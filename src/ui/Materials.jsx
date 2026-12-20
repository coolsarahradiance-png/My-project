// Загрузка и управление учебными материалами.
import { useState, useRef, useEffect } from 'preact/hooks';
import { Icon } from './icons.jsx';
import { useStore, Modal, BlockView, Flags, SourceModal, locationText } from './common.jsx';
import { ACCEPT, parseFile, parsePastedText } from '../lib/parse/index.js';
import { addDocument, removeDocument, reextract, toast, updateFact, confirmFact, setFactStatus, addUserFact, deleteFact } from '../lib/store.js';
import { factTitle, factAnswerText } from '../lib/exercises.js';
import { stage, STAGE_LABEL } from '../lib/srs.js';
import { getSample } from '../lib/platform.js';
import { plural } from '../lib/util.js';
import { blockPlainText } from '../lib/parse/model.js';

const KIND_LABEL = { term: 'Термин RU↔LAT', attr: 'Характеристика', def: 'Определение / вопрос', list: 'Перечень', cloze: 'Пропуск', label: 'Обозначение на изображении' };
const TYPE_LABEL = { pdf: 'PDF', docx: 'DOCX', pptx: 'PPTX', txt: 'TXT', image: 'Изображение' };

export function MaterialsView({ go }) {
  const s = useStore();
  const [jobs, setJobs] = useState([]);
  const [over, setOver] = useState(false);
  const [paste, setPaste] = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const input = useRef();

  const updJob = (id, patch) => setJobs((js) => js.map((j) => (j.id === id ? { ...j, ...patch } : j)));

  async function handleFiles(files) {
    const sample = await Promise.race([getSample(), new Promise((r) => setTimeout(() => r(null), 1500))]);
    for (const file of files) {
      const id = Math.random().toString(36).slice(2);
      setJobs((js) => [{ id, name: file.name, status: 'work', msg: 'Чтение файла…', p: 0 }, ...js]);
      try {
        const doc = await parseFile(file, { sample, onProgress: (msg, p) => updJob(id, { msg, p }) });
        const res = addDocument(doc);
        const kinds = {};
        res.facts.forEach((f) => (kinds[f.kind] = (kinds[f.kind] || 0) + 1));
        updJob(id, { status: 'done', docId: doc.id, msg: `${doc.blocks.length} блоков · ${res.facts.length} фактов`, kinds, flagged: res.flagged, review: res.review, warnings: doc.warnings || [] });
        if (!res.facts.length) updJob(id, { status: 'warn', msg: 'Текст извлечён, но учебных фактов не найдено. Проверьте документ или добавьте вопросы вручную.' });
      } catch (e) {
        console.error(e);
        updJob(id, { status: 'error', msg: e.message || String(e) });
      }
    }
  }

  const docs = Object.values(s.docs).sort((a, b) => b.addedAt - a.addedAt);
  return (
    <div>
      <div class="page-head"><h1>Материалы</h1><span class="muted small">Хранилище: {s.storageKind === 'indexeddb' ? 'браузер (IndexedDB)' : s.storageKind}{s.cloud === 'on' ? ' + облако Claude' : ''}</span></div>
      <div
        class={'dropzone' + (over ? ' over' : '')}
        onClick={() => input.current.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); handleFiles([...e.dataTransfer.files]); }}
        role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && input.current.click()}
      >
        <Icon name="upload" />
        <h3 style={{ margin: '8px 0 4px' }}>Перетащите файлы или нажмите, чтобы выбрать</h3>
        <div class="muted small">PDF · DOCX · PPTX · TXT/MD · фото страниц и конспектов (PNG, JPG, WEBP)</div>
        <input ref={input} type="file" multiple accept={ACCEPT} style={{ display: 'none' }} onChange={(e) => { handleFiles([...e.target.files]); e.target.value = ''; }} />
      </div>
      <div class="row" style={{ marginTop: 10 }}>
        <button class="btn link" onClick={() => setPaste(true)}><Icon name="edit" /> Вставить текст вручную</button>
      </div>

      {jobs.length > 0 && (
        <div class="card" style={{ marginTop: 16 }}>
          <h3>Обработка</h3>
          <div class="log">
            {jobs.map((j) => (
              <div key={j.id} class="fact-row">
                <Icon name={j.status === 'done' ? 'check' : j.status === 'error' ? 'x' : j.status === 'warn' ? 'warn' : 'clock'} style={{ width: 22, flex: 'none', color: j.status === 'done' ? 'var(--ok)' : j.status === 'error' ? 'var(--bad)' : 'var(--warn)' }} />
                <div class="grow">
                  <b>{j.name}</b>
                  <div class="small muted">{j.msg}</div>
                  {j.status === 'work' && <div class="bar" style={{ height: 8, marginTop: 6 }}><i style={{ width: Math.round((j.p || 0.05) * 100) + '%' }} /></div>}
                  {j.kinds && <div class="row" style={{ marginTop: 6 }}>{Object.entries(j.kinds).map(([k, n]) => <span class="badge" key={k}>{KIND_LABEL[k]}: {n}</span>)}</div>}
                  {j.flagged > 0 && <div class="small" style={{ marginTop: 6 }}><span class="badge warn">⚠ {j.flagged} требуют проверки</span>{j.review ? ` — ${j.review} исключены из обучения до подтверждения` : ''}</div>}
                  {j.warnings?.map((w, i) => <div class="small muted" key={i}>• {w}</div>)}
                  {j.docId && <button class="btn link" onClick={() => go('doc', { docId: j.docId })}>Открыть разбор →</button>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {s.conflicts.length > 0 && (
        <div class="warnbox" style={{ marginTop: 16 }}><Icon name="warn" /><div><b>Найдены расхождения между материалами: {s.conflicts.length}.</b> Откройте любой документ → вкладка «Расхождения».</div></div>
      )}

      <h2 class="section-title" style={{ marginTop: 26 }}>Загруженные файлы</h2>
      {!docs.length && <div class="empty card"><h3>Пока пусто</h3><p>Загрузите конспект, методичку или презентацию — из них будут созданы уроки.</p></div>}
      <div class="col">
        {docs.map((d) => {
          const fs = s.facts.filter((f) => f.docId === d.id);
          const flagged = fs.filter((f) => f.flags.length || f.status === 'review').length;
          const studied = fs.filter((f) => stage(s.mem[f.id]) !== 'new').length;
          return (
            <div class="card row" key={d.id} style={{ alignItems: 'flex-start' }}>
              <div class="mode-ic" style={{ '--c': 'var(--c-bone)' }}><Icon name={d.type === 'image' ? 'image' : 'file'} /></div>
              <div class="grow">
                <h3 style={{ marginBottom: 2, overflowWrap: 'anywhere' }}>{d.name}</h3>
                <div class="small muted">{TYPE_LABEL[d.type]} · добавлен {new Date(d.addedAt).toLocaleDateString('ru-RU')} · {d.blocks.length} блоков</div>
                <div class="row" style={{ marginTop: 8 }}>
                  <span class="badge brand">{fs.length} фактов</span>
                  <span class="badge ok">изучено {studied}</span>
                  {flagged > 0 && <span class="badge warn">⚠ проверить {flagged}</span>}
                  {d.imagesLocalOnly && <span class="badge" title="Изображения хранятся только на устройстве, где файл был загружен">изображения — локально</span>}
                </div>
              </div>
              <div class="row">
                <button class="btn sm" onClick={() => go('doc', { docId: d.id })}>Открыть</button>
                <button class="icon-btn" title="Удалить" onClick={() => setConfirmDel(d)}><Icon name="trash" /></button>
              </div>
            </div>
          );
        })}
      </div>

      {paste && <PasteModal onClose={() => setPaste(false)} onDone={(doc) => { const r = addDocument(doc); toast(`Добавлено фактов: ${r.facts.length}`); setPaste(false); go('doc', { docId: doc.id }); }} />}
      {confirmDel && (
        <Modal title="Удалить материал?" onClose={() => setConfirmDel(null)}>
          <p>«{confirmDel.name}» и весь прогресс по его фактам будут удалены. Это действие нельзя отменить.</p>
          <div class="row" style={{ justifyContent: 'flex-end' }}>
            <button class="btn ghost" onClick={() => setConfirmDel(null)}>Отмена</button>
            <button class="btn bad" onClick={() => { removeDocument(confirmDel.id); setConfirmDel(null); }}>Удалить</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function PasteModal({ onClose, onDone }) {
  const [name, setName] = useState('Конспект');
  const [text, setText] = useState('');
  return (
    <Modal title="Вставить текст" onClose={onClose}>
      <div class="col">
        <input id="paste-name" type="text" value={name} onInput={(e) => setName(e.target.value)} placeholder="Название" />
        <textarea id="paste-text" rows={12} value={text} onInput={(e) => setText(e.target.value)} placeholder={'# Заголовок\nЖевательная мышца, m. masseter — …\n- пункт списка\nМышца | Начало | Прикрепление'} />
        <div class="tiny muted">Поддерживается разметка: «# » — заголовок, «- » — список, «|» или Tab — таблица, **жирный** — ключевой термин.</div>
        <div class="row" style={{ justifyContent: 'flex-end' }}>
          <button class="btn" disabled={!text.trim()} onClick={() => onDone(parsePastedText(name || 'Конспект', text))}>Обработать</button>
        </div>
      </div>
    </Modal>
  );
}

// ================= Просмотр документа =================

export function DocView({ docId, blockId, go }) {
  const s = useStore();
  const doc = s.docs[docId];
  const [tab, setTab] = useState('text');
  const [q, setQ] = useState('');
  const [selBlock, setSelBlock] = useState(blockId || null);
  const [edit, setEdit] = useState(null);
  const [source, setSource] = useState(null);
  useEffect(() => {
    if (blockId) setTimeout(() => document.getElementById('blk-' + blockId)?.scrollIntoView({ block: 'center' }), 80);
  }, [blockId]);
  if (!doc) return <div class="empty"><h3>Документ не найден</h3><button class="btn" onClick={() => go('materials')}>К материалам</button></div>;
  const facts = s.facts.filter((f) => f.docId === docId);
  const byBlock = new Map();
  facts.forEach((f) => { if (!byBlock.has(f.blockId)) byBlock.set(f.blockId, []); byBlock.get(f.blockId).push(f); });
  const toReview = facts.filter((f) => (f.flags.length && !f.confirmed) || f.status === 'review');
  const conflicts = s.conflicts.filter((c) => [c.a, c.b].some((id) => facts.find((f) => f.id === id)));
  const images = doc.blocks.filter((b) => b.type === 'image');
  const ql = q.trim().toLowerCase();
  const blocks = ql ? doc.blocks.filter((b) => blockPlainText(b).toLowerCase().includes(ql)) : doc.blocks;

  return (
    <div>
      <button class="btn link" onClick={() => go('materials')}><Icon name="back" /> Материалы</button>
      <div class="page-head">
        <div>
          <h1 style={{ overflowWrap: 'anywhere' }}>{doc.name}</h1>
          <div class="muted small">{facts.length} фактов · {doc.blocks.length} блоков · {doc.pageInfo === 'slide' ? 'ссылки на слайды' : doc.pageInfo === 'page' ? 'ссылки на страницы' : 'ссылки на разделы'}</div>
        </div>
        <button class="btn ghost sm" onClick={() => { reextract(docId); toast('Факты пересозданы; правки и прогресс сохранены.'); }}><Icon name="refresh" /> Обработать заново</button>
      </div>
      {doc.warnings?.length > 0 && <div class="warnbox" style={{ marginBottom: 14 }}><Icon name="warn" /><div>{doc.warnings.map((w, i) => <div key={i}>{w}</div>)}</div></div>}
      <div class="tabs" role="tablist">
        {[['text', 'Материал'], ['facts', `Факты (${facts.length})`], ['review', `Проверка (${toReview.length})`], ['conflicts', `Расхождения (${conflicts.length})`], ['images', `Изображения (${images.length})`]].map(([k, l]) => (
          <button key={k} class={tab === k ? 'on' : ''} onClick={() => setTab(k)} role="tab" aria-selected={tab === k}>{l}</button>
        ))}
      </div>

      {tab === 'text' && (
        <div>
          <input type="search" placeholder="Поиск по тексту…" value={q} onInput={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
          <div class="tiny muted" style={{ marginBottom: 8 }}>Нажмите на блок, чтобы увидеть созданные из него факты, исправить их или добавить свой вопрос. Синий значок — количество фактов.</div>
          <div class="card" style={{ padding: 8 }}>
            {blocks.map((b) => (
              <div key={b.id}>
                <BlockView block={b} doc={doc} hl={selBlock === b.id} count={(byBlock.get(b.id) || []).length} onClick={() => setSelBlock(selBlock === b.id ? null : b.id)} mark={ql || null} />
                {selBlock === b.id && <BlockFacts block={b} doc={doc} facts={byBlock.get(b.id) || []} onEdit={setEdit} />}
              </div>
            ))}
          </div>
        </div>
      )}
      {tab === 'facts' && <FactList facts={facts} onEdit={setEdit} onSource={setSource} />}
      {tab === 'review' && <ReviewList facts={toReview} doc={doc} onEdit={setEdit} />}
      {tab === 'conflicts' && <ConflictList conflicts={conflicts} onSource={setSource} />}
      {tab === 'images' && <ImagesTab doc={doc} facts={facts} />}
      {edit && <FactEditor fact={edit} onClose={() => setEdit(null)} />}
      {source && <SourceModal fact={source} onClose={() => setSource(null)} />}
    </div>
  );
}

function FactLine({ f, onEdit, onSource, compact }) {
  const s = useStore();
  const c = s.mem[f.id];
  const st = stage(c);
  return (
    <div class="fact-row">
      <div class="grow">
        <div class="row" style={{ gap: 6 }}>
          <span class="badge">{KIND_LABEL[f.kind]}</span>
          <span class={'badge ' + (st === 'mastered' ? 'ok' : st === 'new' ? '' : 'brand')}>{STAGE_LABEL[st]}</span>
          {f.status === 'excluded' && <span class="badge bad">исключён</span>}
          {f.status === 'review' && <span class="badge warn">ждёт проверки</span>}
          <Flags fact={f} />
        </div>
        <div style={{ fontWeight: 800, marginTop: 4 }}>{factTitle(f)}</div>
        {f.kind !== 'cloze' && <div class="small">{factAnswerText(f)}</div>}
        {!compact && <div class="tiny muted">{f.topic}{f.page ? ` · стр. ${f.page}` : ''}{c?.lapses ? ` · забывался ${c.lapses} раз` : ''}</div>}
      </div>
      <div class="row" style={{ gap: 2 }}>
        {onSource && <button class="icon-btn" title="Источник" onClick={() => onSource(f)}><Icon name="file" /></button>}
        <button class="icon-btn" title="Исправить" onClick={() => onEdit(f)}><Icon name="edit" /></button>
        {f.status === 'excluded'
          ? <button class="icon-btn" title="Вернуть в обучение" onClick={() => setFactStatus(f.id, 'active')}><Icon name="refresh" /></button>
          : <button class="icon-btn" title="Исключить (ошибка распознавания)" onClick={() => setFactStatus(f.id, 'excluded')}><Icon name="x" /></button>}
      </div>
    </div>
  );
}

function BlockFacts({ block, doc, facts, onEdit }) {
  const [adding, setAdding] = useState(false);
  const [ai, setAi] = useState(null);
  const [aiAvail, setAiAvail] = useState(false);
  useEffect(() => { let on = true; Promise.race([getSample(), new Promise((r) => setTimeout(() => r(null), 1500))]).then((x) => on && setAiAvail(!!x)); return () => (on = false); }, []);
  const baseFact = facts[0] || { docId: doc.id, blockId: block.id, page: block.page, path: block.path, chapter: block.path.filter(Boolean)[1] || block.path.filter(Boolean)[0] || doc.name, topic: block.path.filter(Boolean).at(-1) || doc.name };
  async function genAi() {
    setAi({ status: 'work' });
    try {
      const sample = await getSample();
      const text = blockPlainText(block);
      const out = await sample.json(
        `Ты помогаешь студенту-медику запомнить фрагмент учебного материала по анатомии.
Составь от 2 до 5 дополнительных вопросов для самопроверки СТРОГО по этому фрагменту.
Правила: не добавляй сведений, которых нет во фрагменте; ответ — дословная цитата или точная выдержка из фрагмента; латинские термины не изменяй.
Верни JSON: {"items":[{"q":"вопрос","a":"ответ из фрагмента"}]}.
Фрагмент:
"""${text.slice(0, 4000)}"""`,
        { modelTier: 'default' }
      );
      const items = (out?.items || []).filter((x) => x.q && x.a);
      // Оставляем только вопросы, ответ на которые действительно содержится во фрагменте.
      const norm = (x) => x.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
      const nt = norm(text);
      const ok = items.filter((x) => nt.includes(norm(x.a)) || norm(x.a).split(' ').filter((w) => w.length > 3).every((w) => nt.includes(w)));
      for (const x of ok) addUserFact(baseFact, 'def', { term: x.q, def: x.a, style: 'qa' }, 'ai', text.slice(0, 300));
      setAi({ status: 'done', n: ok.length, dropped: items.length - ok.length });
    } catch (e) {
      setAi({ status: 'error', msg: e.code === 'not_granted' ? 'Доступ к Claude не разрешён.' : e.message });
    }
  }
  return (
    <div class="card flat" style={{ margin: '4px 0 12px', background: 'var(--card2)' }}>
      {!facts.length && <div class="small muted">Из этого блока факты не извлечены.</div>}
      {facts.map((f) => <FactLine key={f.id} f={f} onEdit={onEdit} compact />)}
      <div class="row" style={{ marginTop: 8 }}>
        <button class="btn sm ghost" onClick={() => setAdding(true)}><Icon name="plus" /> Свой вопрос</button>
        {aiAvail && <button class="btn sm ghost" onClick={genAi} disabled={ai?.status === 'work'}><Icon name="sparkle" /> Доп. вопросы (ИИ)</button>}
      </div>
      {ai?.status === 'work' && <div class="small muted">Claude составляет вопросы…</div>}
      {ai?.status === 'done' && <div class="small">Добавлено вопросов: {ai.n}. Они помечены как «дополнительные (ИИ)».{ai.dropped ? ` Отброшено ${ai.dropped}: ответ не найден во фрагменте.` : ''}</div>}
      {ai?.status === 'error' && <div class="small" style={{ color: 'var(--bad)' }}>{ai.msg}</div>}
      {adding && <AddFactModal base={baseFact} block={block} onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddFactModal({ base, block, onClose }) {
  const [kind, setKind] = useState('def');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const save = () => {
    if (kind === 'def') addUserFact(base, 'def', { term: a.trim(), def: b.trim(), style: /\?$/.test(a.trim()) ? 'qa' : 'def' }, 'user', blockPlainText(block).slice(0, 300));
    if (kind === 'term') addUserFact(base, 'term', { ru: a.trim(), la: b.trim(), ctx: '' }, 'user', blockPlainText(block).slice(0, 300));
    if (kind === 'list') addUserFact(base, 'list', { lead: a.trim(), items: b.split('\n').map((x) => x.trim()).filter(Boolean), ordered: false }, 'user', blockPlainText(block).slice(0, 300));
    onClose();
  };
  return (
    <Modal title="Добавить свой вопрос" onClose={onClose}>
      <div class="row" style={{ marginBottom: 12 }}>
        {[['def', 'Вопрос / ответ'], ['term', 'Термин RU ↔ LAT'], ['list', 'Перечень']].map(([k, l]) => <button key={k} class={'chip' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>{l}</button>)}
      </div>
      <div class="col">
        <input type="text" id="af-a" value={a} onInput={(e) => setA(e.target.value)} placeholder={kind === 'term' ? 'Русское название' : kind === 'list' ? 'Что перечислить' : 'Вопрос или термин'} />
        {kind === 'list'
          ? <textarea id="af-b" rows={5} value={b} onInput={(e) => setB(e.target.value)} placeholder="Элементы — каждый с новой строки" />
          : <textarea id="af-b" rows={3} value={b} onInput={(e) => setB(e.target.value)} placeholder={kind === 'term' ? 'Латинское название' : 'Ответ (как в материале)'} />}
        <div class="tiny muted">Вопрос будет помечен как «добавлено вами» и привязан к этому фрагменту.</div>
        <div class="row" style={{ justifyContent: 'flex-end' }}><button class="btn" disabled={!a.trim() || !b.trim()} onClick={save}>Добавить</button></div>
      </div>
    </Modal>
  );
}

function FactList({ facts, onEdit, onSource }) {
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(80);
  const ql = q.toLowerCase();
  const list = facts.filter((f) => (!kind || f.kind === kind) && (!ql || (factTitle(f) + ' ' + factAnswerText(f)).toLowerCase().includes(ql)));
  return (
    <div>
      <div class="row" style={{ marginBottom: 10 }}>
        <button class={'chip' + (!kind ? ' on' : '')} onClick={() => setKind('')}>Все</button>
        {Object.entries(KIND_LABEL).map(([k, l]) => facts.some((f) => f.kind === k) && <button key={k} class={'chip' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>{l}</button>)}
      </div>
      <input type="search" placeholder="Поиск по фактам…" value={q} onInput={(e) => setQ(e.target.value)} style={{ marginBottom: 10 }} />
      <div class="card">
        {list.slice(0, limit).map((f) => <FactLine key={f.id} f={f} onEdit={onEdit} onSource={onSource} />)}
        {!list.length && <div class="muted">Ничего не найдено.</div>}
        {list.length > limit && <button class="btn ghost wide" onClick={() => setLimit(limit + 100)}>Показать ещё ({list.length - limit})</button>}
      </div>
    </div>
  );
}

function ReviewList({ facts, doc, onEdit }) {
  if (!facts.length) return <div class="empty card"><h3>Всё проверено</h3><p>Неоднозначных или плохо распознанных фактов нет.</p></div>;
  return (
    <div>
      <div class="infobox" style={{ marginBottom: 12 }}>Здесь факты, которые извлечены неуверенно (OCR, восстановленные таблицы PDF, автоматически определённые границы терминов). Сверьте их с исходным фрагментом: подтвердите, исправьте или исключите.</div>
      {facts.map((f) => {
        const b = doc.blocks.find((x) => x.id === f.blockId);
        return (
          <div class="card" key={f.id} style={{ marginBottom: 12 }}>
            <FactLine f={f} onEdit={onEdit} compact />
            {b && <details><summary class="small" style={{ cursor: 'pointer', fontWeight: 800 }}>Исходный фрагмент</summary><BlockView block={b} doc={doc} hl /></details>}
            <div class="row" style={{ marginTop: 10 }}>
              <button class="btn sm ok" onClick={() => confirmFact(f.id)}><Icon name="check" /> Верно</button>
              <button class="btn sm ghost" onClick={() => onEdit(f)}><Icon name="edit" /> Исправить</button>
              <button class="btn sm ghost" onClick={() => setFactStatus(f.id, 'excluded')}><Icon name="x" /> Исключить</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ConflictList({ conflicts, onSource }) {
  const s = useStore();
  if (!conflicts.length) return <div class="empty card"><h3>Противоречий не найдено</h3><p>Сравниваются одинаковые характеристики одних и тех же структур в разных загруженных файлах.</p></div>;
  return (
    <div class="col">
      {conflicts.map((c) => {
        const a = s.facts.find((f) => f.id === c.a), b = s.facts.find((f) => f.id === c.b);
        if (!a || !b) return null;
        return (
          <div class="card" key={c.id}>
            <div class="row"><Icon name="warn" style={{ color: 'var(--warn)', width: 22 }} /><h3 style={{ margin: 0 }}>{c.title}</h3></div>
            {[a, b].map((f) => (
              <div class="fact-row" key={f.id}>
                <div class="grow">
                  <div style={{ fontWeight: 700 }}>{factAnswerText(f)}</div>
                  <button class="src-ref" onClick={() => onSource(f)}><Icon name="file" /> {locationText(f, s.docs[f.docId])}</button>
                </div>
                {f.status !== 'excluded' && <button class="btn sm ghost" onClick={() => setFactStatus(f.id, 'excluded')}>Не учить эту версию</button>}
              </div>
            ))}
            <div class="tiny muted">Приложение не решает, какая версия верна, — уточните по учебнику или у преподавателя.</div>
          </div>
        );
      })}
    </div>
  );
}

function ImagesTab({ doc, facts }) {
  const s = useStore();
  const images = doc.blocks.filter((b) => b.type === 'image');
  const [sel, setSel] = useState(images[0]?.imageId || null);
  const [pt, setPt] = useState(null);
  const [ans, setAns] = useState('');
  if (!images.length) return <div class="empty card"><h3>Изображений нет</h3><p>Рисунки из DOCX/PPTX, страницы PDF с иллюстрациями и загруженные фото появятся здесь — их можно разметить для заданий на идентификацию.</p></div>;
  const blk = images.find((b) => b.imageId === sel);
  const src = doc.images?.[sel];
  const labels = facts.filter((f) => f.kind === 'label' && f.data.imageId === sel);
  const terms = [...new Set(s.facts.filter((f) => f.docId === doc.id && (f.kind === 'term' || f.kind === 'attr')).flatMap((f) => (f.kind === 'term' ? [f.data.ru, f.data.la] : [f.data.entity])))].slice(0, 400);
  const click = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPt({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
  };
  const save = () => {
    const base = { docId: doc.id, blockId: blk.id, page: blk.page, path: blk.path, chapter: blk.path.filter(Boolean)[1] || blk.path.filter(Boolean)[0] || doc.name, topic: blk.path.filter(Boolean).at(-1) || doc.name };
    addUserFact(base, 'label', { imageId: sel, n: String(labels.length + 1), answer: ans.trim(), x: pt.x, y: pt.y }, 'user');
    setPt(null); setAns('');
  };
  return (
    <div>
      <div class="row" style={{ marginBottom: 12 }}>
        {images.map((b, i) => <button key={b.id} class={'chip' + (sel === b.imageId ? ' on' : '')} onClick={() => { setSel(b.imageId); setPt(null); }}>{b.caption || `Изображение ${i + 1}`}</button>)}
      </div>
      <div class="infobox" style={{ marginBottom: 12 }}>Нажмите на структуру на изображении и укажите её название из материала — так создаётся задание «Анатомическая идентификация». Подписи-легенды вида «1 — …» распознаются автоматически.</div>
      {src ? (
        <div class="img-box" onClick={click} style={{ cursor: 'crosshair' }}>
          <img src={src} alt={blk?.caption || ''} />
          {labels.filter((f) => f.data.x != null).map((f) => <span key={f.id} class="marker" style={{ left: f.data.x * 100 + '%', top: f.data.y * 100 + '%' }}>{f.data.n}</span>)}
          {pt && <span class="marker pulse" style={{ left: pt.x * 100 + '%', top: pt.y * 100 + '%', background: 'var(--brand)' }}>+</span>}
        </div>
      ) : <div class="muted">Изображение недоступно на этом устройстве.</div>}
      {pt && (
        <div class="row" style={{ marginTop: 12 }}>
          <input type="text" id="label-ans" list="label-terms" class="grow" style={{ width: 'auto', flex: 1 }} value={ans} onInput={(e) => setAns(e.target.value)} placeholder="Название структуры" autofocus />
          <datalist id="label-terms">{terms.map((t) => <option value={t} key={t} />)}</datalist>
          <button class="btn sm" disabled={!ans.trim()} onClick={save}>Добавить метку</button>
        </div>
      )}
      <div class="card" style={{ marginTop: 14 }}>
        <h3>Метки ({labels.length})</h3>
        {labels.map((f) => (
          <div class="fact-row" key={f.id}><b>№{f.data.n}</b><span class="grow">{f.data.answer}</span><Flags fact={f} /><button class="icon-btn" onClick={() => deleteFact(f.id)} title="Удалить"><Icon name="trash" /></button></div>
        ))}
        {!labels.length && <div class="muted small">Меток пока нет.</div>}
      </div>
    </div>
  );
}

function FactEditor({ fact, onClose }) {
  const [d, setD] = useState({ ...fact.data, items: fact.data.items ? fact.data.items.join('\n') : undefined });
  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const F = (k, label, area) => (
    <div class="field" key={k}>
      <label for={'fe-' + k}>{label}</label>
      {area ? <textarea id={'fe-' + k} rows={3} value={d[k] || ''} onInput={set(k)} /> : <input id={'fe-' + k} type="text" value={d[k] || ''} onInput={set(k)} />}
    </div>
  );
  const save = () => {
    const data = { ...fact.data, ...d };
    if (fact.kind === 'list') data.items = String(d.items).split('\n').map((x) => x.trim()).filter(Boolean);
    if (fact.kind === 'cloze') {
      const at = data.text.indexOf(data.answer);
      if (at < 0) return alertMsg('Пропуск должен дословно входить в предложение.');
      data.at = at;
    }
    updateFact(fact.id, { data, flags: [], status: fact.status === 'review' ? 'active' : fact.status });
    onClose();
  };
  const [err, setErr] = useState('');
  function alertMsg(m) { setErr(m); }
  const doc = useStore().docs[fact.docId];
  const blk = doc?.blocks.find((b) => b.id === fact.blockId);
  return (
    <Modal title="Исправить факт" onClose={onClose}>
      {blk && <details open><summary class="small" style={{ cursor: 'pointer', fontWeight: 800 }}>Исходный фрагмент</summary><BlockView block={blk} doc={doc} hl /></details>}
      <div class="fields" style={{ marginTop: 12 }}>
        {fact.kind === 'term' && [F('ru', 'Русское название'), F('la', 'Латинское название'), F('ctx', 'Контекст (например, «Мышца»)')]}
        {fact.kind === 'attr' && [F('entity', 'Структура'), F('attribute', 'Характеристика'), F('value', 'Значение', true)]}
        {fact.kind === 'def' && [F('term', 'Понятие / вопрос'), F('def', 'Определение / ответ', true)]}
        {fact.kind === 'list' && [F('lead', 'Что перечисляется'), F('items', 'Элементы (по одному в строке)', true), <label key="ord" class="row small"><input type="checkbox" checked={!!d.ordered} onChange={set('ordered')} /> Порядок важен (последовательность)</label>]}
        {fact.kind === 'cloze' && [F('text', 'Предложение', true), F('answer', 'Пропускаемый фрагмент')]}
        {fact.kind === 'label' && [F('answer', 'Название структуры')]}
      </div>
      {err && <div class="small" style={{ color: 'var(--bad)', marginTop: 8 }}>{err}</div>}
      <div class="tiny muted" style={{ marginTop: 8 }}>Исправленный факт помечается «исправлено вами». Прогресс запоминания сохраняется.</div>
      <div class="row" style={{ justifyContent: 'space-between', marginTop: 14 }}>
        {fact.origin !== 'source' ? <button class="btn ghost sm" onClick={() => { deleteFact(fact.id); onClose(); }}><Icon name="trash" /> Удалить</button> : <span />}
        <button class="btn" onClick={save}>Сохранить</button>
      </div>
    </Modal>
  );
}
