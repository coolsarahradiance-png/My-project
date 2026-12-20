// PDF → блоки: восстановление строк, абзацев, заголовков, списков и простых таблиц по координатам.

let pdfjsPromise = null;
async function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const pdfjs = await import('pdfjs-dist');
      const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      return pdfjs;
    })();
  }
  return pdfjsPromise;
}

const BULLET = /^([-–—•*·▪●○◦]|\d{1,2}[.)]|[а-яa-z][.)])\s+/i;

function isBold(page, fontName, styles) {
  const fam = styles?.[fontName]?.fontFamily || '';
  let name = '';
  try { name = page.commonObjs.get(fontName)?.name || ''; } catch { /* шрифт не загружен */ }
  return /bold|black|heavy|semibold|-bd|demi/i.test(name + ' ' + fam);
}

export function linesFromItems(items) {
  const parts = items
    .filter((it) => it.str && it.str.trim())
    .map((it) => {
      const size = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10;
      return { str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, size, bold: !!it.bold };
    })
    .sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const p of parts) {
    const line = lines.find((l) => Math.abs(l.y - p.y) < Math.max(l.size, p.size) * 0.45);
    if (line) { line.parts.push(p); line.size = Math.max(line.size, p.size); }
    else lines.push({ y: p.y, size: p.size, parts: [p] });
  }
  lines.sort((a, b) => b.y - a.y);
  for (const l of lines) {
    l.parts.sort((a, b) => a.x - b.x);
    const cells = [];
    let cur = null, prevEnd = null;
    for (const p of l.parts) {
      const gap = prevEnd == null ? 0 : p.x - prevEnd;
      if (!cur || gap > l.size * 1.6) {
        cur = { x: p.x, segs: [] };
        cells.push(cur);
      } else if (gap > l.size * 0.12 && !/\s$/.test(cur.segs.at(-1)?.t || '')) {
        cur.segs.push({ t: ' ' });
      }
      cur.segs.push({ t: p.str, ...(p.bold ? { b: true } : {}) });
      prevEnd = p.x + p.w;
    }
    for (const c of cells) c.text = c.segs.map((s) => s.t).join('').replace(/\s+/g, ' ').trim();
    l.cells = cells;
    l.x = cells[0]?.x ?? 0;
    l.text = cells.map((c) => c.text).join('  ');
    l.segs = cells.flatMap((c, i) => (i ? [{ t: '  ' }, ...c.segs] : c.segs));
    l.bold = l.parts.every((p) => p.bold);
  }
  return lines;
}

function joinSegs(a, b) {
  const lastSeg = a[a.length - 1];
  if (lastSeg && /[а-яa-z]-$/i.test(lastSeg.t) && /^[а-яa-z]/.test(b[0]?.t || '')) {
    return [...a.slice(0, -1), { ...lastSeg, t: lastSeg.t.slice(0, -1) }, ...b];
  }
  return [...a, { t: ' ' }, ...b];
}

export function blocksFromLines(lines, page, bodySize) {
  const blocks = [];
  let para = null, list = null, table = null;
  let prev = null;
  const flush = () => {
    if (para) blocks.push(para);
    if (list) blocks.push(list);
    if (table) {
      if (table.rows.length >= 2) blocks.push(table);
      else table.rows.forEach((r) => blocks.push({ type: 'p', segs: [{ t: r.map((c) => c.text).join(' ') }], page }));
    }
    para = list = table = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const gap = prev ? prev.y - l.y : 0;
    const bigGap = prev && gap > Math.max(prev.size, l.size) * 1.75;
    const words = l.text.split(/\s+/).length;
    // Заголовок
    if (l.size >= bodySize * 1.18 && words <= 16) {
      const level = l.size >= bodySize * 1.7 ? 1 : l.size >= bodySize * 1.4 ? 2 : 3;
      const last = blocks[blocks.length - 1];
      if (!para && !list && !table && last?.type === 'h' && last.level === level && prev && !bigGap) {
        last.text += ' ' + l.text;
      } else {
        flush();
        blocks.push({ type: 'h', level, text: l.text, page });
      }
      prev = l; continue;
    }
    // Таблица: строка с несколькими колонками
    if (l.cells.length >= 2) {
      if (!table) { flush(); table = { type: 'table', rows: [], cols: l.cells.map((c) => c.x), header: false, page, flags: ['pdf-table'] }; }
      const row = table.cols.map(() => ({ text: '', segs: [] }));
      for (const c of l.cells) {
        let k = 0, best = Infinity;
        table.cols.forEach((x, j) => { const d = Math.abs(x - c.x); if (d < best) { best = d; k = j; } });
        if (best > bodySize * 4 && l.cells.length > table.cols.length) { table.cols.push(c.x); row.push({ text: '', segs: [] }); k = row.length - 1; }
        row[k].text = (row[k].text + ' ' + c.text).trim();
        row[k].segs = row[k].segs.length ? joinSegs(row[k].segs, c.segs) : c.segs;
      }
      if (table.rows.length === 0) table.header = l.bold || l.cells.every((c) => c.text.split(/\s+/).length <= 4);
      table.rows.push(row);
      prev = l; continue;
    }
    if (table) {
      // Продолжение ячейки на следующей строке.
      const lastRow = table.rows[table.rows.length - 1];
      let k = -1, best = Infinity;
      table.cols.forEach((x, j) => { const d = Math.abs(x - l.x); if (d < best) { best = d; k = j; } });
      if (!bigGap && best < bodySize * 2 && k > 0) {
        lastRow[k].text += ' ' + l.text;
        lastRow[k].segs = joinSegs(lastRow[k].segs, l.segs);
        prev = l; continue;
      }
      flush();
    }
    const bm = l.text.match(BULLET);
    if (bm) {
      if (para) { blocks.push(para); para = null; }
      if (!list) list = { type: 'list', ordered: /^\d/.test(l.text), items: [], page, x: l.x };
      list.items.push({ text: l.text.slice(bm[0].length), segs: stripPrefix(l.segs, bm[0].length), depth: l.x > list.x + bodySize ? 1 : 0 });
      prev = l; continue;
    }
    if (list && !bigGap && l.x > list.x + bodySize * 0.5) {
      const it = list.items[list.items.length - 1];
      it.segs = joinSegs(it.segs, l.segs);
      it.text = it.segs.map((s) => s.t).join('');
      prev = l; continue;
    }
    if (list) { blocks.push(list); list = null; }
    const indent = prev && l.x > prev.x + bodySize * 1.2;
    if (!para || bigGap || indent || (prev && prev.bold !== l.bold && l.bold && words < 12)) {
      if (para) blocks.push(para);
      para = { type: 'p', segs: l.segs.slice(), page };
    } else {
      para.segs = joinSegs(para.segs, l.segs);
    }
    prev = l;
  }
  flush();
  for (const b of blocks) {
    if (b.type === 'p') b.text = b.segs.map((s) => s.t).join('');
    if (b.type === 'table') delete b.cols;
    if (b.type === 'list') delete b.x;
  }
  return blocks;
}

function stripPrefix(segs, n) {
  const out = [];
  let left = n;
  for (const s of segs) {
    if (left <= 0) { out.push(s); continue; }
    if (s.t.length <= left) { left -= s.t.length; continue; }
    out.push({ ...s, t: s.t.slice(left) });
    left = 0;
  }
  return out;
}

function bodyFontSize(allLines) {
  const hist = new Map();
  for (const l of allLines) {
    const k = Math.round(l.size * 2) / 2;
    hist.set(k, (hist.get(k) || 0) + l.text.length);
  }
  let best = 10, bestN = -1;
  for (const [k, n] of hist) if (n > bestN) { best = k; bestN = n; }
  return best;
}

async function renderPage(page, scale = 1.6) {
  if (typeof document === 'undefined') return null;
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(vp.width);
  canvas.height = Math.ceil(vp.height);
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp, canvas }).promise;
  return canvas.toDataURL('image/jpeg', 0.82);
}

export async function parsePdf(buf, onProgress = () => {}) {
  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
  const pages = [];
  const imageOps = new Set([pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintImageMaskXObject].filter(Boolean));
  for (let n = 1; n <= doc.numPages; n++) {
    onProgress(`Страница ${n} из ${doc.numPages}`, n / doc.numPages);
    const page = await doc.getPage(n);
    const ops = await page.getOperatorList();
    const hasImage = ops.fnArray.some((f) => imageOps.has(f));
    const tc = await page.getTextContent();
    for (const it of tc.items) it.bold = it.fontName ? isBold(page, it.fontName, tc.styles) : false;
    const lines = linesFromItems(tc.items);
    pages.push({ n, page, lines, hasImage, chars: lines.reduce((s, l) => s + l.text.length, 0) });
  }
  const bodySize = bodyFontSize(pages.flatMap((p) => p.lines));
  const blocks = [];
  const images = {};
  const warnings = [];
  const needOcr = [];
  let rendered = 0;
  for (const p of pages) {
    blocks.push(...blocksFromLines(p.lines, p.n, bodySize));
    const scanned = p.chars < 25;
    if ((p.hasImage || scanned) && rendered < 60) {
      try {
        const url = await renderPage(p.page, scanned ? 2 : 1.4);
        if (url) {
          const id = 'img' + Object.keys(images).length;
          images[id] = url;
          rendered++;
          blocks.push({ type: 'image', imageId: id, caption: `Страница ${p.n}`, page: p.n });
          if (scanned) needOcr.push({ page: p.n, imageId: id });
        }
      } catch (e) {
        warnings.push(`Страница ${p.n}: не удалось отрисовать изображение (${e.message})`);
      }
    }
  }
  if (pages.some((p) => p.lines.some((l) => l.cells.length >= 2))) {
    warnings.push('В PDF найдены таблицы: структура восстановлена по координатам, факты из них помечены для проверки.');
  }
  return { blocks, images, warnings, needOcr, pageInfo: 'page' };
}
