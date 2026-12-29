// node scripts/test_docx.js – файл Word: архив цел, опасные символы не ломают XML
const assert = require('assert'), { makeDocx, crc32 } = require('../site/docx.js');
const bad = 'a<b>&"c"\u0001\ud800 ]]> 𐤀ŋ', u = Buffer.from(makeDocx(bad, [['title', bad], ['h1', 'Раздел'], ['p', [{ t: bad, ipa: 1 }, 'x']], ['gloss', [['a-b', 'в-МН'], ['c', 'd']]], ['table', [1, 2], ['А', 'Б'], [[bad, [{ t: '1', b: 1 }, { t: '2', br: 1 }]], ['', null]]]]));
const files = {}; let p = 0;
while (u.readUInt32LE(p) === 0x04034b50) { const n = u.readUInt16LE(p + 26), size = u.readUInt32LE(p + 18), name = u.toString('utf8', p + 30, p + 30 + n), d = u.subarray(p + 30 + n, p + 30 + n + size); assert.equal(crc32(d), u.readUInt32LE(p + 14)); files[name] = d.toString('utf8'); p += 30 + n + size; }
assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
assert.equal(u.readUInt32LE(p), 0x02014b50); assert.equal(u.readUInt32LE(u.length - 6), p); assert.equal(Object.keys(files).length, 7);
for (const [name, t] of Object.entries(files)) {
  assert(!/[\u0000-\u0008]/.test(t) && !/&(?!amp;|lt;|gt;|quot;)/.test(t), name);
  const open = []; for (const [, end, tag, self] of t.replace(/<\?.*?\?>/g, '').matchAll(/<(\/?)([\w:]+)[^>]*?(\/?)>/g)) { if (end) assert.equal(open.pop(), tag, name); else if (!self) open.push(tag); }
  assert.equal(open.length, 0, name);
}
assert(files['word/document.xml'].includes('a&lt;b&gt;&amp;&quot;c&quot; ]]&gt; 𐤀ŋ'));
console.log('ok');
