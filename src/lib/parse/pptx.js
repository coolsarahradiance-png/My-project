// PPTX: слайды → блоки. Номер слайда используется как «страница».
import { mergeSegs, segsText } from './model.js';

const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function xml(str) {
  return new DOMParser().parseFromString(str, 'application/xml');
}

function paraSegs(p) {
  const segs = [];
  for (const node of p.childNodes) {
    const ln = node.localName;
    if (ln === 'r' || ln === 'fld') {
      const rPr = node.getElementsByTagNameNS(A, 'rPr')[0];
      const t = node.getElementsByTagNameNS(A, 't')[0];
      if (!t) continue;
      const b = rPr && (rPr.getAttribute('b') === '1' || rPr.getAttribute('b') === 'true');
      const i = rPr && (rPr.getAttribute('i') === '1' || rPr.getAttribute('i') === 'true');
      segs.push({ t: t.textContent, ...(b ? { b: true } : {}), ...(i ? { i: true } : {}) });
    } else if (ln === 'br') segs.push({ t: ' ' });
  }
  return mergeSegs(segs);
}

function relsMap(str, base) {
  const map = {};
  if (!str) return map;
  const d = xml(str);
  for (const r of d.getElementsByTagName('Relationship')) {
    let target = r.getAttribute('Target');
    if (!target.startsWith('/')) {
      const parts = base.split('/').slice(0, -1);
      for (const seg of target.split('/')) {
        if (seg === '..') parts.pop();
        else if (seg !== '.') parts.push(seg);
      }
      target = parts.join('/');
    } else target = target.slice(1);
    map[r.getAttribute('Id')] = target;
  }
  return map;
}

const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };

export async function parsePptx(buf) {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(buf);
  const pres = xml(await zip.file('ppt/presentation.xml').async('string'));
  const presRels = relsMap(await zip.file('ppt/_rels/presentation.xml.rels')?.async('string'), 'ppt/presentation.xml');
  const order = [...pres.getElementsByTagNameNS(P, 'sldId')].map((s) => presRels[s.getAttributeNS(R, 'id')]);
  const blocks = [];
  const images = {};
  const warnings = [];

  for (let si = 0; si < order.length; si++) {
    const path = order[si];
    const f = zip.file(path);
    if (!f) continue;
    const page = si + 1;
    const d = xml(await f.async('string'));
    const rels = relsMap(await zip.file(path.replace('slides/', 'slides/_rels/') + '.rels')?.async('string'), path);
    let title = null;
    const body = [];

    // Обходим дерево фигур по порядку.
    const shapes = d.getElementsByTagNameNS(P, 'spTree')[0];
    const visit = async (node) => {
      for (const sh of node.children) {
        const ln = sh.localName;
        if (ln === 'grpSp') { await visit(sh); continue; }
        if (ln === 'sp') {
          const ph = sh.getElementsByTagNameNS(P, 'ph')[0];
          const phType = ph?.getAttribute('type') || '';
          const paras = [...sh.getElementsByTagNameNS(A, 'p')]
            .map((p) => {
              const segs = paraSegs(p);
              const lvl = +(p.getElementsByTagNameNS(A, 'pPr')[0]?.getAttribute('lvl') || 0);
              const numbered = !!p.getElementsByTagNameNS(A, 'buAutoNum')[0];
              return { segs, text: segsText(segs), depth: lvl, numbered };
            })
            .filter((p) => p.text);
          if (!paras.length) continue;
          if ((phType === 'title' || phType === 'ctrTitle') && !title) {
            title = paras.map((p) => p.text).join(' ');
            continue;
          }
          if (paras.length === 1) body.push({ type: 'p', segs: paras[0].segs, text: paras[0].text, page });
          else {
            const lead = paras[0];
            if (/:$/.test(lead.text) && paras.length > 2) {
              body.push({ type: 'p', segs: lead.segs, text: lead.text, page });
              paras.shift();
            }
            body.push({ type: 'list', ordered: paras.some((p) => p.numbered), items: paras, page });
          }
        } else if (ln === 'graphicFrame') {
          const tbl = sh.getElementsByTagNameNS(A, 'tbl')[0];
          if (!tbl) continue;
          const rows = [...tbl.getElementsByTagNameNS(A, 'tr')].map((tr) =>
            [...tr.getElementsByTagNameNS(A, 'tc')].map((tc) => {
              const segs = mergeSegs([...tc.getElementsByTagNameNS(A, 'p')].flatMap((p, k) => (k ? [{ t: ' ' }, ...paraSegs(p)] : paraSegs(p))));
              return { segs, text: segsText(segs) };
            })
          );
          const firstRow = tbl.getElementsByTagNameNS(A, 'tblPr')[0]?.getAttribute('firstRow') === '1';
          body.push({ type: 'table', rows, header: firstRow || rows.length > 1, page });
        } else if (ln === 'pic') {
          const blip = sh.getElementsByTagNameNS(A, 'blip')[0];
          const target = blip && rels[blip.getAttributeNS(R, 'embed')];
          const imgFile = target && zip.file(target);
          if (!imgFile) continue;
          const ext = target.split('.').pop().toLowerCase();
          if (!MIME[ext]) { warnings.push(`Слайд ${page}: изображение формата ${ext} пропущено`); continue; }
          const b64 = await imgFile.async('base64');
          const id = 'img' + Object.keys(images).length;
          images[id] = `data:${MIME[ext]};base64,${b64}`;
          const descr = sh.getElementsByTagNameNS(P, 'cNvPr')[0]?.getAttribute('descr') || '';
          body.push({ type: 'image', imageId: id, caption: descr, page });
        }
      }
    };
    if (shapes) await visit(shapes);
    blocks.push({ type: 'h', level: 2, text: title || `Слайд ${page}`, page });
    blocks.push(...body);

    // Заметки докладчика — как дополнительный текст.
    const noteRel = Object.values(rels).find((t) => t.includes('notesSlide'));
    if (noteRel && zip.file(noteRel)) {
      const nd = xml(await zip.file(noteRel).async('string'));
      const txt = [...nd.getElementsByTagNameNS(A, 'p')].map((p) => segsText(paraSegs(p))).filter((t) => t && !/^\d+$/.test(t));
      if (txt.length) blocks.push({ type: 'p', text: 'Заметки: ' + txt.join(' '), segs: [{ t: 'Заметки: ' + txt.join(' ') }], page, flags: ['notes'] });
    }
  }
  return { blocks, images, warnings, pageInfo: 'slide' };
}
