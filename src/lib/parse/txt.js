// Простой текст / Markdown / OCR-текст → блоки.
import { mdSegs } from './model.js';

const BULLET = /^\s*([-–—•*·▪●○◦]|\d{1,2}[.)]|[а-яa-z][.)])\s+(.*)$/i;

function isTableLine(l) {
  return (/\|/.test(l) && l.split('|').filter((x) => x.trim()).length >= 2) || /\t\S.*\t?/.test(l);
}

function splitRow(l) {
  if (l.includes('|')) {
    return l.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
  }
  return l.split(/\t+/).map((c) => c.trim());
}

export function parseText(text, { page = 1, flags = [] } = {}) {
  const blocks = [];
  let curPage = page;
  const lines = text.replace(/\r/g, '').split('\n');
  let para = [];
  let list = null;
  let table = null;

  const flushPara = () => {
    if (para.length) {
      const t = para.join(' ').trim();
      if (t) blocks.push({ type: 'p', text: t.replace(/\*\*/g, ''), segs: mdSegs(t), page: curPage, flags });
    }
    para = [];
  };
  const flushList = () => {
    if (list && list.items.length) blocks.push({ ...list, page: curPage, flags });
    list = null;
  };
  const flushTable = () => {
    if (table && table.rows.length >= 2) {
      const rows = table.rows.filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c) || !c));
      const header = table.rows.length !== rows.length || rows[0].every((c) => c.split(/\s+/).length <= 4);
      blocks.push({
        type: 'table',
        header,
        rows: rows.map((r) => r.map((c) => ({ text: c.replace(/\*\*/g, ''), segs: mdSegs(c) }))),
        page: curPage,
        flags,
      });
    } else if (table) {
      table.raw.forEach((l) => para.push(l));
      flushPara();
    }
    table = null;
  };
  const flushAll = () => { flushPara(); flushList(); flushTable(); };

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (line.includes('\f')) {
      flushAll();
      curPage += (line.match(/\f/g) || []).length;
      line = line.replace(/\f/g, '');
    }
    const trimmed = line.trim();
    if (!trimmed) { flushAll(); continue; }

    const h = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      flushAll();
      blocks.push({ type: 'h', level: h[1].length, text: h[2].replace(/\*\*/g, ''), page: curPage, flags });
      continue;
    }

    if (isTableLine(line)) {
      flushPara(); flushList();
      if (!table) table = { rows: [], raw: [] };
      table.rows.push(splitRow(line));
      table.raw.push(trimmed);
      continue;
    } else if (table) flushTable();

    const b = trimmed.match(BULLET);
    if (b) {
      flushPara();
      const ordered = /^\d/.test(trimmed);
      if (!list) list = { type: 'list', ordered, items: [] };
      const depth = Math.min(3, Math.floor((line.match(/^\s*/)[0].length) / 2));
      list.items.push({ text: b[2].replace(/\*\*/g, ''), segs: mdSegs(b[2]), depth });
      continue;
    }
    if (list && /^\s{2,}/.test(line) && list.items.length) {
      const it = list.items[list.items.length - 1];
      it.text += ' ' + trimmed.replace(/\*\*/g, '');
      it.segs = mdSegs((it.segs.map((s) => (s.b ? `**${s.t}**` : s.t)).join('')) + ' ' + trimmed);
      continue;
    }
    flushList();

    // Эвристика заголовка: короткая строка без конечной точки, отдельная от абзацев.
    const prevBlank = i === 0 || !lines[i - 1].trim();
    const nextBlank = i + 1 >= lines.length || !lines[i + 1].trim();
    const wc = trimmed.split(/\s+/).length;
    if (prevBlank && nextBlank && wc <= 12 && !/[.,;:]$/.test(trimmed) && /[A-Za-zА-Яа-яЁё]/.test(trimmed)) {
      const caps = trimmed === trimmed.toUpperCase() && /[А-ЯA-Z]{3}/.test(trimmed);
      blocks.push({ type: 'h', level: caps ? 2 : 3, text: trimmed.replace(/\*\*/g, ''), page: curPage, flags });
      continue;
    }
    // Подпись к списку/таблице («Виды мышц:») — отдельный абзац, чтобы не склеиться с предыдущим текстом.
    const next = (lines[i + 1] || '').trim();
    if (/:$/.test(trimmed) && (BULLET.test(next) || isTableLine(lines[i + 1] || ''))) {
      flushPara();
      para.push(trimmed);
      flushPara();
      continue;
    }
    para.push(trimmed);
  }
  flushAll();
  return blocks;
}

export async function parseTxt(buf) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    text = new TextDecoder('windows-1251').decode(buf);
  }
  return { blocks: parseText(text), images: {}, warnings: [], pageInfo: text.includes('\f') ? 'page' : 'section' };
}
