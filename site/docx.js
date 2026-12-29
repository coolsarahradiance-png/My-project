// Сборка файла Word (.docx) без библиотек: несколько XML в архиве ZIP без сжатия.
// makeDocx(title, blocks) -> Uint8Array. Виды блоков:
//   ['h1'|'h2'|'p'|'small'|'title', текст или куски]     кусок – строка или { t, b, i, ipa, font, rtl, soft, br }
//   ['table', [ширина столбца в долях], [заголовки], [[ячейка, …], …]]
//   ['gloss', [[слово, разбор], …]]                       разбор слово под словом
'use strict';

const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = u => { let c = ~0; for (const b of u) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), out = [], dir = []; let at = 0;
  const num = (...p) => { const a = []; for (const [v, n] of p) for (let i = 0; i < n; i++) a.push((v >>> (8 * i)) & 255); return Uint8Array.from(a); };
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text), same = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [crc32(d), 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
    dir.push(num([0x02014b50, 4], [20, 2], ...same, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), n);
    const head = num([0x04034b50, 4], ...same); out.push(head, n, d); at += head.length + n.length + d.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0);
  const all = [...out, ...dir, num([0x06054b50, 4], [0, 4], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2])], res = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
  let p = 0; for (const x of all) { res.set(x, p); p += x.length; }
  return res;
}

const xml = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const PAGE = 9638;                                       // ширина текста на листе A4 с полями 2 см
function docRun(r) {
  if (typeof r === 'string') r = { t: r };
  const f = r.font || (r.ipa && 'Times New Roman');
  const pr = (f ? `<w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:eastAsia="${f}" w:cs="${f}"/>` : '') + (r.b ? '<w:b/><w:bCs/>' : '') + (r.i ? '<w:i/><w:iCs/>' : '') + (r.ipa || r.font ? '<w:noProof/>' : '')
    + (r.soft ? '<w:color w:val="5A5F80"/><w:sz w:val="18"/><w:szCs w:val="18"/>' : r.font ? '<w:sz w:val="26"/><w:szCs w:val="26"/>' : '') + (r.rtl ? '<w:rtl/>' : '');
  return `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}${r.br ? '<w:br/>' : ''}<w:t xml:space="preserve">${xml(r.t)}</w:t></w:r>`;
}
const docRuns = x => [x].flat().filter(r => (typeof r === 'string' ? r : r?.t)).map(docRun).join('');
const docPar = (x, style, more = '') => `<w:p>${style || more ? `<w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${more}</w:pPr>` : ''}${docRuns(x)}</w:p>`;
function docTable(cols, head, rows, style) {
  const sum = cols.reduce((a, b) => a + b, 0), w = cols.map(c => Math.floor(c / sum * PAGE));
  const row = (cells, top) => `<w:tr><w:trPr><w:cantSplit/>${top ? '<w:tblHeader/>' : ''}</w:trPr>${w.map((x, i) => `<w:tc><w:tcPr><w:tcW w:w="${x}" w:type="dxa"/></w:tcPr>${docPar(cells[i] ?? '', 'Cell')}</w:tc>`).join('')}</w:tr>`;
  return `<w:tbl><w:tblPr><w:tblStyle w:val="${style}"/><w:tblW w:w="${w.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblLook w:val="0020" w:firstRow="${head ? 1 : 0}" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="1" w:noVBand="1"/></w:tblPr><w:tblGrid>${w.map(x => `<w:gridCol w:w="${x}"/>`).join('')}</w:tblGrid>${head ? row(head, true) : ''}${rows.map(r => row(r)).join('')}</w:tbl>${docPar('', 'Gap')}`;
}
function docGloss(words) {
  let s = ''; const n = 5;
  for (let i = 0; i < words.length; i += n) { const l = words.slice(i, i + n); s += docTable(Array(n).fill(1), null, [l.map(x => ({ t: x[0], ipa: 1, b: 1 })), l.map(x => ({ t: x[1], soft: 1 }))], 'Plain'); }
  return s;
}
function makeDocx(title, blocks) {
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const ST = { title: 'Title', h1: 'Heading1', h2: 'Heading2', small: 'Note' };
  const body = blocks.map(b => (b[0] === 'table' ? docTable(b[1], b[2], b[3], 'Grid') : b[0] === 'gloss' ? docGloss(b[1]) : docPar(b[1], ST[b[0]]))).join('');
  const style = (id, name, ppr, rpr, extra = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/>${extra}<w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
  const size = n => `<w:sz w:val="${n}"/><w:szCs w:val="${n}"/>`, line = n => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="C3CDF3"/>`, mar = '<w:tblCellMar><w:left w:w="85" w:type="dxa"/><w:right w:w="85" w:type="dxa"/></w:tblCellMar>';
  const next = '<w:next w:val="Normal"/><w:qFormat/>', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', ct = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
  return zip([
    ['[Content_Types].xml', `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${ct}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${ct}.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="${ct}.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['docProps/core.xml', `${H}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(title)}</dc:title><dc:language>ru-RU</dc:language></cp:coreProperties>`],
    ['word/_rels/document.xml.rels', `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${rel}/footer" Target="footer1.xml"/></Relationships>`],
    ['word/footer1.xml', `${H}<w:ftr ${NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`],
    ['word/styles.xml', `${H}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>${size(22)}<w:lang w:val="ru-RU" w:eastAsia="ru-RU" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/>${mar}</w:tblPr></w:style>
${style('Title', 'Title', '<w:spacing w:after="160"/>', `<w:b/><w:bCs/><w:color w:val="27348B"/>${size(44)}`, next)}
${style('Heading1', 'heading 1', '<w:keepNext/><w:spacing w:before="320" w:after="120"/><w:outlineLvl w:val="0"/>', `<w:b/><w:bCs/><w:color w:val="27348B"/>${size(30)}`, next)}
${style('Heading2', 'heading 2', '<w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="1"/>', `<w:b/><w:bCs/>${size(24)}`, next)}
${style('Note', 'Note', '', `<w:color w:val="5A5F80"/>${size(18)}`)}
${style('Cell', 'Cell', '<w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/>', '')}
${style('Gap', 'Gap', '<w:spacing w:after="0" w:line="120" w:lineRule="exact"/>', size(8))}
<w:style w:type="table" w:styleId="Plain"><w:name w:val="Plain"/><w:basedOn w:val="TableNormal"/></w:style>
<w:style w:type="table" w:styleId="Grid"><w:name w:val="Grid"/><w:basedOn w:val="TableNormal"/><w:tblPr><w:tblBorders>${['top', 'bottom', 'insideH'].map(line).join('')}</w:tblBorders></w:tblPr><w:tblStylePr w:type="firstRow"><w:rPr><w:b/><w:bCs/></w:rPr><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="EEF1FD"/></w:tcPr></w:tblStylePr></w:style></w:styles>`],
    ['word/document.xml', `${H}<w:document ${NS}><w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`],
  ]);
}

if (typeof module !== 'undefined') module.exports = { makeDocx, crc32 };
