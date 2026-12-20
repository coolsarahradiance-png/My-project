// HTML → блоки. Используется для DOCX (через mammoth) и может использоваться для .html.
import { mergeSegs, segsText } from './model.js';

function inlineSegs(node, fmt = {}, out = []) {
  for (const ch of node.childNodes) {
    if (ch.nodeType === 3) {
      out.push({ t: ch.nodeValue, ...(fmt.b ? { b: true } : {}), ...(fmt.i ? { i: true } : {}) });
    } else if (ch.nodeType === 1) {
      const tag = ch.tagName.toLowerCase();
      if (tag === 'ul' || tag === 'ol' || tag === 'table' || tag === 'img') continue;
      if (tag === 'br') { out.push({ t: ' ' }); continue; }
      const f = { ...fmt };
      if (tag === 'strong' || tag === 'b') f.b = true;
      if (tag === 'em' || tag === 'i') f.i = true;
      if (tag === 'p' || tag === 'div') {
        if (out.length) out.push({ t: ' ' });
      }
      inlineSegs(ch, f, out);
    }
  }
  return out;
}

function collectImages(node, ctx, page) {
  const res = [];
  for (const img of node.querySelectorAll ? node.querySelectorAll('img') : []) {
    const src = img.getAttribute('src') || '';
    if (!src.startsWith('data:')) continue;
    const id = 'img' + Object.keys(ctx.images).length;
    ctx.images[id] = src;
    res.push({ type: 'image', imageId: id, caption: img.getAttribute('alt') || '', page });
  }
  return res;
}

function listBlock(el, depth = 0, items = []) {
  for (const li of el.children) {
    if (li.tagName.toLowerCase() !== 'li') continue;
    const segs = mergeSegs(inlineSegs(li));
    items.push({ segs, text: segsText(segs), depth });
    for (const sub of li.children) {
      const t = sub.tagName.toLowerCase();
      if (t === 'ul' || t === 'ol') listBlock(sub, depth + 1, items);
    }
  }
  return items;
}

function tableBlock(el) {
  const rows = [];
  let header = false;
  for (const tr of el.querySelectorAll('tr')) {
    const cells = [];
    for (const c of tr.children) {
      const tag = c.tagName.toLowerCase();
      if (tag !== 'td' && tag !== 'th') continue;
      if (tag === 'th' && rows.length === 0) header = true;
      const segs = mergeSegs(inlineSegs(c));
      cells.push({ segs, text: segsText(segs) });
      const span = parseInt(c.getAttribute('colspan') || '1', 10);
      for (let k = 1; k < span; k++) cells.push({ segs: [], text: '' });
    }
    if (cells.length) rows.push(cells);
  }
  if (!header && rows.length > 1) {
    // Первая строка целиком жирная — считаем шапкой.
    const r0 = rows[0];
    header = r0.every((c) => !c.text || c.segs.every((s) => s.b || !s.t.trim()));
  }
  return { type: 'table', rows, header };
}

export function htmlToBlocks(html, ctx = { images: {} }, page = null) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const blocks = [];
  const walk = (parent) => {
    for (const el of parent.children) {
      const tag = el.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) {
        const segs = mergeSegs(inlineSegs(el));
        blocks.push({ type: 'h', level: +tag[1], segs, text: segsText(segs), page });
      } else if (tag === 'p' || tag === 'blockquote' || tag === 'pre') {
        blocks.push(...collectImages(el, ctx, page));
        const segs = mergeSegs(inlineSegs(el));
        if (segsText(segs)) blocks.push({ type: 'p', segs, text: segsText(segs), page });
      } else if (tag === 'ul' || tag === 'ol') {
        blocks.push({ type: 'list', ordered: tag === 'ol', items: listBlock(el), page });
        blocks.push(...collectImages(el, ctx, page));
      } else if (tag === 'table') {
        blocks.push(tableBlock(el));
        blocks[blocks.length - 1].page = page;
        blocks.push(...collectImages(el, ctx, page));
      } else if (tag === 'img') {
        const wrap = doc.createElement('div');
        wrap.appendChild(el.cloneNode());
        blocks.push(...collectImages(wrap, ctx, page));
      } else if (tag === 'div' || tag === 'section' || tag === 'article' || tag === 'main' || tag === 'body') {
        walk(el);
      } else {
        const segs = mergeSegs(inlineSegs(el));
        if (segsText(segs)) blocks.push({ type: 'p', segs, text: segsText(segs), page });
      }
    }
  };
  walk(doc.body);
  return blocks;
}
