// node android/fonts.js <папка> – складывает в папку все шрифты, которые страница просит у Google Fonts.
// Какие шрифты и буквы нужны, узнаём у самой страницы: открываем все образцы письма и записываем запросы.
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { chromium } = require('playwright');
const out = path.resolve(process.argv[2]), site = path.join(__dirname, '../site'), HOST = 'https://fonts.googleapis.com/css2?';
const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
// Качаем пачкой: [[адрес, файл], …]
function get(list) {
  const cfg = path.join(out, '.curl');
  fs.writeFileSync(cfg, list.map(([u, f]) => `url = "${u}"\noutput = "${f}"`).join('\n'));
  execFileSync('curl', ['-sSf', '--retry', '4', '--retry-all-errors', '--parallel', '--parallel-max', '12', '-A', UA, '-K', cfg], { stdio: 'inherit' });
  fs.unlinkSync(cfg);
}
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage(), want = {};
  let base = '';
  await p.addInitScript(() => { window.IntersectionObserver = class { constructor(f) { this.f = f; } observe(target) { this.f([{ isIntersecting: true, target }]); } unobserve() {} disconnect() {} }; });
  await p.route('**/app.js', r => {
    const s = fs.readFileSync(path.join(site, 'app.js'), 'utf8'), t = s.replace('loaded.has(f)', 'false');
    if (t === s) throw new Error('в app.js изменилась функция loadFont');
    r.fulfill({ body: t, contentType: 'text/javascript' });
  });
  await p.route(HOST + '**', r => {
    const u = r.request().url(), q = new URL(u).searchParams;
    if (q.getAll('family').length > 1) base = u;
    else { const f = q.get('family'), t = q.get('text'); want[f] ??= { all: false, text: new Set() }; if (t) for (const c of t) want[f].text.add(c); else want[f].all = true; }
    r.fulfill({ body: '', contentType: 'text/css' });
  });
  await p.goto('file://' + path.join(site, 'index.html') + '#pismo');
  await p.waitForSelector('#writing'); await p.waitForTimeout(2500);
  const need = await p.evaluate(() => [...new Set([...SCRIPTS, ...SCRIPTS_MORE].map(x => x.font).filter(f => f && !f.startsWith('Z ')))]);
  await b.close();
  const miss = need.filter(f => !want[f]); if (miss.length || !base) throw new Error('не запрошены: ' + miss);
  const slug = f => f.replace(/ /g, '-');
  const css = [['base', base], ...Object.entries(want).map(([f, w]) => [slug(f), `${HOST}family=${f.replace(/ /g, '+')}${w.all ? '' : '&text=' + encodeURIComponent([...w.text].sort().join(''))}`])];
  get(css.map(([n, u]) => [u, path.join(out, n + '.css')]));
  const files = [];
  for (const [n] of css) {
    const f = path.join(out, n + '.css'); let i = 0;
    const s = fs.readFileSync(f, 'utf8').replace(/url\((https:[^)]+)\)/g, (_, u) => { const same = files.find(x => x[0] === u); if (same) return `url(${path.basename(same[1])})`; const name = `${n}-${i++}.woff2`; files.push([u, path.join(out, name)]); return `url(${name})`; });
    if (!i && !/url\(/.test(s)) throw new Error('пустой шрифт ' + n);
    fs.writeFileSync(f, s.replace(/\/\*.*?\*\/\n/g, ''));
  }
  get(files);
  console.log(`шрифтов ${css.length}, файлов ${files.length}, ${(files.reduce((s, x) => s + fs.statSync(x[1]).size, 0) / 1e6).toFixed(1)} МБ`);
})().catch(e => { console.error(e.message); process.exit(1); });
