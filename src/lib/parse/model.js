// Единая модель документа, в которую приводятся все форматы.
//
// Block:
//   { id, type: 'h'|'p'|'list'|'table'|'image', page, path: string[], flags: string[], ... }
//   h:     { level, text, segs }
//   p:     { text, segs }
//   list:  { ordered, items: [{ text, segs, depth }] }
//   table: { header: boolean, rows: [[{ text, segs }]] }
//   image: { imageId, caption }
// segs — отрезки текста с форматированием: [{ t, b?: true, i?: true }]

import { clean, oneLine } from '../util.js';

export function segsText(segs) {
  return oneLine(segs.map((s) => s.t).join(''));
}

// Склеивает соседние отрезки с одинаковым форматированием.
export function mergeSegs(segs) {
  const out = [];
  for (const s of segs) {
    if (!s.t) continue;
    const last = out[out.length - 1];
    if (last && !!last.b === !!s.b && !!last.i === !!s.i) last.t += s.t;
    else out.push({ t: s.t, ...(s.b ? { b: true } : {}), ...(s.i ? { i: true } : {}) });
  }
  // Пробелы по краям жирного отрезка переносим в обычный текст.
  return out.map((s) => ({ ...s, t: s.t.replace(/\s+/g, ' ') }));
}

export function textSegs(text) {
  return [{ t: oneLine(text) }];
}

// Разбор markdown-подобного **жирного** текста на отрезки.
export function mdSegs(text) {
  const segs = [];
  const re = /\*\*(.+?)\*\*|__(.+?)__/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) segs.push({ t: text.slice(last, m.index) });
    segs.push({ t: m[1] || m[2], b: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) segs.push({ t: text.slice(last) });
  return mergeSegs(segs);
}

export function finalizeDoc(raw) {
  const path = [];
  const blocks = [];
  let n = 0;
  for (const b of raw.blocks) {
    if (b.type === 'h') {
      const level = Math.max(1, Math.min(6, b.level || 1));
      path.length = level - 1;
      path[level - 1] = b.text;
    }
    if (b.type === 'p' || b.type === 'h') {
      if (!b.segs) b.segs = textSegs(b.text);
      b.segs = mergeSegs(b.segs);
      b.text = clean(b.text || segsText(b.segs));
      if (!b.text) continue;
    }
    if (b.type === 'list') {
      b.items = (b.items || [])
        .map((it) => ({ ...it, segs: mergeSegs(it.segs || textSegs(it.text)), text: oneLine(it.text || segsText(it.segs || [])) }))
        .filter((it) => it.text);
      if (!b.items.length) continue;
    }
    if (b.type === 'table') {
      b.rows = (b.rows || [])
        .map((r) => r.map((c) => ({ ...c, segs: mergeSegs(c.segs || textSegs(c.text)), text: oneLine(c.text) })))
        .filter((r) => r.some((c) => c.text));
      if (!b.rows.length) continue;
    }
    blocks.push({
      ...b,
      id: 'b' + n++,
      page: b.page ?? null,
      path: Array.from(path, (x) => x || ''),
      flags: b.flags || [],
    });
  }
  return { ...raw, blocks };
}

export function blockPlainText(b) {
  if (b.type === 'list') return b.items.map((i) => (b.ordered ? '• ' : '– ') + i.text).join('\n');
  if (b.type === 'table') return b.rows.map((r) => r.map((c) => c.text).join(' | ')).join('\n');
  if (b.type === 'image') return b.caption || '[изображение]';
  return b.text;
}
