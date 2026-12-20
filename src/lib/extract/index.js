// Извлечение учебных фактов из нормализованного документа.
// Принцип: ответы и формулировки фактов берутся из текста ДОСЛОВНО; ничего не придумывается.
import { hash, oneLine } from '../util.js';
import { findLatin, termPairs, splitEntity } from './latin.js';

export const REVIEW_FLAGS = {
  'ocr': 'распознано OCR',
  'ocr-low': 'низкое качество распознавания',
  'ocr-ai': 'распознано ИИ по изображению',
  'unreadable': 'есть нечитаемые фрагменты',
  'pdf-table': 'таблица из PDF восстановлена по координатам',
  'boundary': 'граница русского термина определена автоматически',
  'table-header-guess': 'шапка таблицы определена предположительно',
  'long-answer': 'очень длинный ответ',
};
// Флаги, при которых факт не попадает в обучение, пока пользователь его не подтвердит.
export const BLOCKING_FLAGS = new Set(['ocr-low', 'unreadable']);

const ATTR_WORDS = /^(начало|прикрепление|функци|действие|иннервац|кровоснабжен|origo|insertio|functio|innervatio|топографи|расположение|границ|стенк|содержимое|форма|строение|развитие|фасци|отношени|лимфоотток|венозн|синтопи|скелетотопи|голотопи|ветви|проекция|отверсти)/i;
const TRANSPOSED_HEAD = /^(признак|параметр|характеристик|критери|показател|особенност|сравнени|свойств)/i;
const SEQ_WORDS = /(последовательн|порядк|по ходу|слои|слоям|этап|стади|сверху вниз|снизу вверх|снаружи внутрь|изнутри кнаружи|от поверхност|ход нерва|ход сосуда|ход артерии)/i;
const GENERIC = /^(спереди|сзади|сверху|снизу|медиально|латерально|кпереди|кзади|изнутри|снаружи|дно|крыша|вход|выход|стенки?|границы?|содержимое|передняя|задняя|верхняя|нижняя|медиальная|латеральная|передняя стенка|задняя стенка|верхняя стенка|нижняя стенка|медиальная стенка|латеральная стенка|входное отверстие|выходное отверстие|пример|вывод|функция|начало|прикрепление|иннервация)$/i;
const CLASS_WORDS = /(дел[яи]т(ся)?|подраздел|различают|выделяют|бывают|относ[яи]тся|классифицир|группы|групп[уы])/i;

function boldRanges(segs) {
  const ranges = [];
  let pos = 0;
  let text = '';
  for (const s of segs) {
    const t = s.t;
    if (s.b) ranges.push([pos, pos + t.length]);
    pos += t.length;
    text += t;
  }
  return { text, ranges };
}

// Разбивает текст на предложения с сохранением позиций.
export function sentences(text) {
  const out = [];
  const re = /[^.!?]+(?:[.!?]+(?=\s+[А-ЯЁA-Z«(]|\s*$)|$)/g;
  let m, buf = '', bufStart = 0;
  // Не разрываем на сокращениях: m. n. a. v. lig. и т.п., инициалах, «т. е.», «рис.»
  const parts = [];
  while ((m = re.exec(text))) {
    if (!m[0]) { re.lastIndex++; continue; }
    parts.push({ t: m[0], s: m.index });
  }
  for (const p of parts) {
    if (!buf) bufStart = p.s;
    buf += p.t;
    if (/(\b(m|mm|n|nn|a|aa|v|vv|lig|ligg|r|rr|proc|gl|art|т|е|см|рис|стр|т\.е|др|пр|напр|св|им)\.)\s*$/i.test(buf.trim())) continue;
    out.push({ text: buf.trim(), start: bufStart + (buf.length - buf.trimStart().length) });
    buf = '';
  }
  if (buf.trim()) out.push({ text: buf.trim(), start: bufStart });
  return out;
}

function stripPunct(s) {
  return s.replace(/^[\s,:;.—–-]+|[\s,:;.—–-]+$/g, '').trim();
}

export function extractFacts(doc) {
  const facts = [];
  const seen = new Set();
  const { chapterLevel, topicLevel } = docLevels(doc);

  const base = (b) => ({
    docId: doc.id,
    blockId: b.id,
    page: b.page,
    path: b.path,
    chapter: b.path[chapterLevel - 1] || b.path[b.path.length - 1] || doc.name,
    topic: b.path[topicLevel - 1] || b.path[chapterLevel - 1] || b.path.filter(Boolean).at(-1) || doc.name,
    origin: 'source',
    flags: [...new Set((b.flags || []).filter((f) => REVIEW_FLAGS[f]))],
  });

  const add = (b, kind, data, quote, extraFlags = []) => {
    const key = kind + '|' + JSON.stringify(data);
    const id = 'f' + hash(doc.id + '|' + key);
    if (seen.has(id)) return null;
    seen.add(id);
    const f = { id, kind, data, quote: oneLine(quote || ''), ...base(b) };
    f.flags = [...new Set([...f.flags, ...extraFlags])];
    f.status = f.flags.some((x) => BLOCKING_FLAGS.has(x)) ? 'review' : 'active';
    facts.push(f);
    return f;
  };

  const termKeys = new Set();
  const addTerm = (b, ru, la, quote, flags = [], ctx = '') => {
    const k = ru.toLowerCase() + '|' + la.toLowerCase();
    if (termKeys.has(k)) return;
    termKeys.add(k);
    add(b, 'term', { ru, la, ctx }, quote, flags);
  };

  // Текстовые факты из абзаца или пункта списка.
  const textFacts = (b, segs, { inList = false, lead = '' } = {}) => {
    const { text, ranges } = boldRanges(segs);
    const plain = oneLine(text);
    if (!plain) return { defMade: false };
    let defMade = false;

    // 1. Пары терминов RU — LAT.
    const pairs = termPairs(text, ranges);
    for (const p of pairs) addTerm(b, p.ru, p.la, plain, p.flags, lead);

    // 2. Жирный «лид» абзаца: вопрос/термин → пояснение.
    const firstBold = ranges.find(([s, e]) => text.slice(s, e).trim());
    const leadingText = firstBold ? text.slice(0, firstBold[0]).trim() : null;
    if (firstBold && leadingText === '') {
      let term = text.slice(firstBold[0], firstBold[1]).trim();
      let rest = text.slice(firstBold[1]);
      // «**Мышца (musculus) — орган**, построенный…» — определение внутри жирного
      const inner = term.match(/^(.{2,60}?)\s+[—–]\s+(.+)$/);
      if (inner && !/[.:?]$/.test(term)) {
        term = inner[1];
        rest = inner[2] + rest;
      }
      const endsPunct = /[.:?]$/.test(term);
      const dash = rest.match(/^\s*(?:\([^)]*\)\s*)?[—–-]{1,3}\s+/);
      const restClean = stripPunct(rest.replace(/^\s*,\s*/, ''));
      const termClean = stripPunct(term.replace(/\([^)]*\)/g, '')).replace(/\s+/g, ' ');
      if (termClean && restClean.length >= 3 && termClean.split(/\s+/).length <= 12 && (endsPunct || dash || inner || inList)) {
        const def = dash ? stripPunct(rest.slice(dash[0].length)) : restClean;
        if (def.length >= 3 && !/^\([^)]*\)$/.test(def) && /[А-Яа-яЁёA-Za-z]{2}/.test(def)) {
          const style = /\?$/.test(term) || /^(почему|как|что|зачем|когда|где|чем)\b/i.test(termClean) ? 'qa' : 'def';
          add(b, 'def', { term: termClean, def, style, ...(lead ? { ctx: lead } : {}) }, plain, def.length > 700 ? ['long-answer'] : []);
          defMade = true;
        }
      }
    }

    // 3. Определения вида «X — Y» в обычных предложениях.
    const sents = sentences(text);
    for (const s of sents) {
      const st = oneLine(s.text);
      if (!defMade || s.start > 0) {
        const m = st.match(/^([А-ЯЁA-Z][^—–:;]{2,70}?)\s+[—–]\s+(это\s+)?([^—–].{2,})$/);
        if (m && !m[1].includes(',') && m[1].split(/\s+/).length <= 5 && (st.match(/ [—–] /g) || []).length === 1 && !/^(при|если|когда|поэтому|так как|но|а|он|она|оно|они|это|там|здесь)\b/i.test(m[1])) {
          add(b, 'def', { term: stripPunct(m[1]), def: stripPunct(m[3]), style: 'def', ...(lead ? { ctx: lead } : {}) }, st);
        }
      }
    }

    // 4. Классификации: «… делят на **A**, **B** и **C**».
    for (const s of sents) {
      const st = s.text;
      const inS = ranges.filter(([a, e]) => a >= s.start && e <= s.start + s.text.length + 1 && text.slice(a, e).trim());
      if (inS.length >= 2 && CLASS_WORDS.test(st)) {
        const items = inS.map(([a, e]) => stripPunct(text.slice(a, e))).filter((x) => x && x.split(/\s+/).length <= 6);
        if (items.length >= 2) {
          const leadTxt = stripPunct(text.slice(s.start, inS[0][0]).replace(/\s(на|в|по)?\s*$/, (x) => x));
          add(b, 'list', { lead: stripPunct(leadTxt) || lead || b.path.at(-1), items, ordered: false, style: 'class' }, oneLine(st));
        }
      }
    }

    // 5. Цепочки со стрелками: A → B → C.
    if ((text.match(/→/g) || []).length >= 2) {
      const chainM = text.match(/([^.:;]*?)[:]?\s*((?:[^→.;:]+→){2,}[^→.;:]+)/);
      if (chainM) {
        const items = chainM[2].split('→').map(stripPunct).filter(Boolean);
        if (items.length >= 3 && items.every((x) => x.split(/\s+/).length <= 8)) {
          add(b, 'list', { lead: stripPunct(chainM[1]) || lead || b.path.at(-1), items, ordered: true, style: 'chain' }, plain);
        }
      }
    }

    // 6. Пропуски (cloze) в предложениях: жирный термин или латинский термин.
    for (const s of sents) {
      const st = s.text;
      const wc = st.split(/\s+/).length;
      if (wc < 5 || wc > 45) continue;
      const sEnd = s.start + st.length;
      const hasPair = pairs.some((p) => p.start >= s.start && p.end <= sEnd);
      let ans = null, kind = 'bold';
      const bolds = ranges.filter(([a, e]) => a >= s.start && e <= sEnd + 1).map(([a, e]) => ({ a, e, t: text.slice(a, e) }));
      const cands = bolds
        .map((x) => {
          const t = x.t.trim();
          const lead = x.t.length - x.t.trimStart().length;
          return { start: x.a + lead - s.start, t: stripPunct(t) };
        })
        .filter((x) => x.t.length >= 3 && x.t.split(/\s+/).length <= 5 && x.t.length < st.length * 0.6 && x.start > 0);
      if (cands.length) ans = cands[0];
      if (!ans && !hasPair) {
        const lat = findLatin(st).filter((l) => l.hasAbbr || l.words >= 2);
        if (lat.length) { ans = { start: lat[0].start, t: lat[0].text }; kind = 'latin'; }
      }
      if (!ans) continue;
      const idx = st.indexOf(ans.t, Math.max(0, ans.start - 2));
      if (idx < 0) continue;
      add(b, 'cloze', { text: oneLine(st), answer: ans.t, at: idx, akind: kind, ...(lead ? { ctx: lead } : {}) }, oneLine(st));
    }
    return { defMade };
  };

  const blocks = doc.blocks;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const prev = blocks[i - 1];
    if (b.type === 'p') {
      // Абзац-«лид» перед списком/таблицей («Мышцы вокруг глаза:») — сам по себе не факт.
      const next = blocks[i + 1];
      const allBold = b.segs.every((sg) => sg.b || !sg.t.trim());
      if (next && (next.type === 'list' || next.type === 'table') && ((/:\s*$/.test(b.text) && b.text.split(/\s+/).length <= 14) || (allBold && b.text.split(/\s+/).length <= 16))) {
        const pairs = termPairs(b.text, boldRanges(b.segs).ranges);
        for (const p of pairs) addTerm(b, p.ru, p.la, b.text, p.flags);
        continue;
      }
      textFacts(b, b.segs);
    } else if (b.type === 'list') {
      const lead = listLead(b, prev);
      let boldLeadItems = 0;
      const enumItems = [];
      for (const it of b.items) {
        const firstSeg = it.segs.find((s) => s.t.trim());
        const r = textFacts(b, it.segs, { inList: true, lead });
        if (firstSeg?.b) {
          boldLeadItems++;
          enumItems.push(stripPunct(firstSeg.t.replace(/\([^)]*\)/g, '')));
        } else enumItems.push(stripPunct(it.text));
        void r;
      }
      const top = b.items.filter((it) => !it.depth);
      const items = boldLeadItems >= Math.ceil(b.items.length * 0.6)
        ? enumItems.filter((_, k) => b.items[k].segs.find((s) => s.t.trim())?.b)
        : enumItems;
      const short = items.every((x) => x.split(/\s+/).length <= 14);
      const generic = items.filter((x) => GENERIC.test(x.trim())).length >= items.length * 0.5;
      if (items.length >= 2 && items.length <= 14 && short && !generic && top.length >= 2) {
        const ordered = SEQ_WORDS.test(lead) || (b.ordered && SEQ_WORDS.test(b.path.at(-1) || ''));
        add(b, 'list', { lead, items, ordered, style: 'list' }, b.items.map((x) => x.text).join('; '));
      }
    } else if (b.type === 'table') {
      tableFacts(b, prev, add, addTerm);
    } else if (b.type === 'image') {
      imageLegendFacts(b, blocks[i + 1], prev, add);
    }
  }
  return facts;
}

function listLead(b, prev) {
  if (prev && prev.type === 'p' && /:\s*$/.test(prev.text)) return stripPunct(prev.text.replace(/:\s*$/, ''));
  if (prev && prev.type === 'h') return prev.text;
  return b.path.at(-1) || '';
}

function tableFacts(b, prev, add, addTerm) {
  const rows = b.rows;
  if (!rows.length) return;
  const width = Math.max(...rows.map((r) => r.length));
  const caption = prev && prev.type === 'p' && prev.text.split(/\s+/).length <= 16 ? stripPunct(prev.text) : '';
  const flags = [];
  let header = b.header;
  if (!header && width > 2) { header = true; flags.push('table-header-guess'); }

  if (!header && width === 2) {
    for (const r of rows) {
      const [k, v] = r;
      if (!k?.text || !v?.text) continue;
      const ent = splitEntity(k.text);
      if (ent.la && ent.ru) addTerm(b, ent.ru, ent.la, k.text);
      add(b, 'def', { term: k.text, def: v.text, style: 'def', ...(caption ? { ctx: caption } : {}) }, `${k.text} — ${v.text}`, flags);
    }
    return;
  }

  const head = rows[0].map((c) => stripPunct(c.text));
  const body = rows.slice(1);
  const col0 = body.map((r) => r[0]?.text || '');
  const transposed = TRANSPOSED_HEAD.test(head[0] || '') || (col0.length >= 2 && col0.filter((t) => ATTR_WORDS.test(t)).length >= col0.length * 0.6);

  const cells = []; // {entity, attribute, value}
  if (transposed) {
    for (let j = 1; j < head.length; j++) {
      for (const r of body) {
        if (r[j]?.text && r[0]?.text) cells.push({ entity: head[j], attribute: stripPunct(r[0].text), value: r[j].text, row: j });
      }
    }
  } else {
    body.forEach((r, ri) => {
      const ent = r[0]?.text;
      if (!ent) return;
      for (let j = 1; j < r.length; j++) {
        let v = r[j]?.text;
        if (!v || /^[—–-]+$/.test(v.trim())) continue;
        // «То же» / «″» в ячейке — повтор значения из строки выше (как в исходной таблице).
        if (/^(то же|тоже|так же|аналогично|″|")\.?$/i.test(v.trim())) {
          let k = ri - 1;
          while (k >= 0 && /^(то же|тоже|так же|аналогично|″|")\.?$/i.test((body[k][j]?.text || '').trim())) k--;
          if (k < 0 || !body[k][j]?.text) continue;
          v = body[k][j].text;
        }
        cells.push({ entity: ent, attribute: head[j] || `Столбец ${j + 1}`, value: v, row: ri });
      }
    });
  }

  const header0 = transposed ? '' : head[0] || '';
  for (const c of cells) {
    const ent = splitEntity(c.entity);
    if (ent.la && ent.ru) addTerm(b, ent.ru, ent.la, c.entity, [], header0);
    add(
      b,
      'attr',
      {
        entity: c.entity,
        entityRu: ent.ru,
        entityLa: ent.la,
        attribute: c.attribute,
        value: c.value,
        header0,
        caption,
        row: c.row,
        table: b.id,
      },
      `${c.entity} — ${c.attribute}: ${c.value}`,
      flags
    );
  }
  // Латинские термины внутри ячеек значений (например, «ветвь n. mandibularis»).
  for (const r of body) {
    for (let j = 1; j < r.length; j++) {
      if (!r[j]?.text) continue;
      for (const p of termPairs(r[j].text, boldRanges(r[j].segs || []).ranges)) addTerm(b, p.ru, p.la, r[j].text, p.flags);
    }
  }
}

function imageLegendFacts(b, next, prev, add) {
  const cand = [next, prev].filter((x) => x && (x.type === 'p' || x.type === 'list'));
  for (const c of cand) {
    const text = c.type === 'list' ? c.items.map((i) => i.text).join('; ') : c.text;
    const re = /(?:^|[;,.\s])(\d{1,2})\s*[—–-]\s*([^;\n]+?)(?=(?:[;,.]?\s*\d{1,2}\s*[—–-])|[;\n]|$)/g;
    const found = [];
    let m;
    while ((m = re.exec(text))) found.push({ n: m[1], answer: stripPunct(m[2]) });
    if (found.length >= 2) {
      for (const f of found) add(b, 'label', { imageId: b.imageId, n: f.n, answer: f.answer, x: null, y: null }, text);
      return;
    }
  }
}

export function docLevels(doc) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const b of doc.blocks) if (b.type === 'h') counts[b.level]++;
  const levels = [1, 2, 3, 4, 5, 6].filter((l) => counts[l] > 0);
  if (!levels.length) return { chapterLevel: 1, topicLevel: 1 };
  let ch = levels[0];
  if (counts[ch] === 1 && levels.length > 1) ch = levels[1];
  const tp = levels.find((l) => l > ch) || ch;
  return { chapterLevel: ch, topicLevel: tp };
}
