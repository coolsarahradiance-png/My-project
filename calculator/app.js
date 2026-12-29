{
const E = Engine, $ = i => document.getElementById(i), KEY = 'conlang-calculator';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return h > 10 && h < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
const dec = (x, k = 2) => x.toFixed(k).replace('.', ',');
const big = x => { if (x < 1e6) return Math.round(x).toLocaleString('ru-RU'); for (const [v, w] of [[1e12, 'трлн'], [1e9, 'млрд'], [1e6, 'млн']]) if (x >= v) return x >= v * 1e4 ? 'больше ' + (v === 1e12 ? '10 000 трлн' : '') : dec(x / v, 1) + ' ' + w; };
const fresh = () => {
  const P = E.defaultPassport(), i = E.inventory(P);
  return { P, cons: i.cons.join(' '), vows: i.vows.join(' '), ep: 'i', hiatus: 'keep', glide: 'j', forms: {}, off: {}, place: {}, custom: [],
    lex: [['niru', 'кошка', 'n'], ['sapi', 'рыба', 'n'], ['talu', 'человек', 'n'], ['kumi', 'дом', 'n'], ['mak', 'есть', 'vt'], ['lani', 'видеть', 'vt'], ['paku', 'бежать', 'va'], ['tir', 'спать', 'vp']],
    kind: 'n', root: 'niru', rootg: 'кошка', picks: { n: { num: 'PL', poss: 'P1', case: 'ACC' }, v: { asp: 'PFV', tense: 'PST', pers: '1SG' } },
    q: { s: 'n:0', v: 4, o: 'n:1', place: '', tense: 'PST', asp: 'IPFV', spl: false, opl: false, neg: false },
    target: 2000, load: 10, rsyl: 2, n: 47, nmode: '10', nb: 6, digits: 'pa ti ku na si mo lu ke ra to pin tas kul nam sir mul lis kes rin', powers: 'mun kal ris pul tor', zero: 'su', and: '', low: false, stx: null, saved: [], ts: 0 };
};
// Чужая или старая копия: берём только поля нужного вида, остальное из примера.
const clean = d => {
  const f = fresh(); if (!d || typeof d !== 'object') return f;
  for (const k in f) if (d[k] != null && typeof d[k] === typeof (f[k] ?? '') && Array.isArray(d[k]) === Array.isArray(f[k])) f[k] = d[k];
  for (const x of E.FEATURES) if (!x.opts[f.P[x.id]]) f.P[x.id] = x.def;
  f.lex = f.lex.filter(Array.isArray).map(r => [String(r[0] ?? ''), String(r[1] ?? ''), ['n', 'vt', 'va', 'vp'].includes(r[2]) ? r[2] : 'n']);
  f.custom = f.custom.filter(c => c && /^c\w+$/.test(c.id)).map(c => ({ id: c.id, kind: c.kind === 'v' ? 'v' : 'n', name: String(c.name), g: String(c.g), f: String(c.f) }));
  f.saved = f.saved.filter(Array.isArray).map(r => r.map(String)); f.picks = { n: f.picks.n || {}, v: f.picks.v || {} }; f.q = { ...fresh().q, ...f.q };
  for (const k in f.forms) f.forms[k] = String(f.forms[k]);
  if (f.kind !== 'v') f.kind = 'n';
  return f;
};
let S = fresh(), prev = null, last = null, lastW = null;
const lang = () => E.lang(S);

// ---------- хранение: база страницы, иначе этот браузер ----------
let ref = null, ready = false, busy = false, wait = 0;
const status = t => $('sync').textContent = t;
const local = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const push = async () => {
  if (!ref || !ready || busy) return; busy = true;
  const ts = S.ts;
  try { await ref.set({ json: JSON.stringify(S), ts }); status('Сохранено, видно на всех ваших устройствах.'); }
  catch (e) { status('Сохранено только в этом браузере: база не приняла запись.'); busy = false; return; }
  busy = false; if (S.ts !== ts) push();
};
const touch = () => { S.ts = Date.now(); local(); clearTimeout(wait); wait = setTimeout(push, 900); };
const connect = async () => {
  status('Сохраняется в этом браузере. Подключаю общее хранилище…');
  const slow = setTimeout(() => status('Сохраняется только в этом браузере.'), 10000);
  try {
    const db = window.claude?.use ? await window.claude.use('db') : null;
    if (!db) { clearTimeout(slow); return status('Сохраняется только в этом браузере.'); }
    ref = db.doc('calc/main');
    ref.onSnapshot(snap => {
      const d = snap.exists ? snap.data() : null;
      if (d && d.ts > S.ts) { try { S = clean(JSON.parse(d.json)); local(); all(); } catch (e) {} }
      if (snap.metadata?.fromCache) return;
      clearTimeout(slow); const first = !ready; ready = true;
      if (first) { status('Сохраняется на всех ваших устройствах.'); if (S.ts && (!d || S.ts > d.ts)) push(); }
    }, () => { clearTimeout(slow); status('Сохраняется только в этом браузере.'); });
  } catch (e) { clearTimeout(slow); status('Сохраняется только в этом браузере.'); }
};

// ---------- вывод ----------
const copy = async (btn, text) => { const t = btn.textContent; try { await navigator.clipboard.writeText(text); btn.textContent = 'Скопировано'; } catch (e) { btn.textContent = 'Не удалось скопировать'; } setTimeout(() => btn.textContent = t, 1800); };
const segHtml = (w, i) => w.segs.filter(s => s.m === i).map(s => s.ins ? `<u>${esc(s.s)}</u>` : esc(s.s)).join('');
const blocks = ws => ws.map(w => w.morphs.map((m, i) => `<div class="m${m.root ? ' r' : ''}"><b>${segHtml(w, i) || '–'}</b><span>${esc(m.label || m.g)}</span></div>`).join('')).join('<div class="gap"></div>');
const picks = () => S.picks[S.kind];

const drawWord = () => {
  const ws = E.build(S, S.kind, S.root, S.rootg || 'корень', picks()).map(m => E.word(m, lang())).filter(w => w.text);
  lastW = ws;
  $('blocks').innerHTML = blocks(ws); $('big').textContent = ws.map(w => w.text).join(' ') || 'Впишите корень';
  $('line').textContent = ws.length ? `[${ws.map(w => w.ipa).join(' ')}]  ${ws.map(w => w.gloss).join(' ')}` : '';
  const sum = f => ws.reduce((a, w) => a + f(w), 0), mo = sum(w => w.morphs.length), sy = sum(w => w.syl.length), so = sum(w => w.segs.length), ins = sum(w => w.segs.filter(s => s.ins).length);
  const unk = [...new Set(ws.flatMap(w => w.segs.filter(s => !s.known).map(s => s.s)))];
  $('wst').innerHTML = [[mo, plural(mo, 'морфема', 'морфемы', 'морфем')], [sy, plural(sy, 'слог', 'слога', 'слогов')], [so, plural(so, 'звук', 'звука', 'звуков')]].concat(ins ? [[ins, plural(ins, 'вставка', 'вставки', 'вставок') + ' на стыке']] : []).map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('') + (unk.length ? `<p class="warn" style="flex-basis:100%;margin:0">Этих звуков нет в наборе языка: ${esc(unk.join(', '))}</p>` : '');
};
const drawPicks = () => {
  const sl = E.slots(S, S.kind).filter(s => s.on), n = E.formCount(S, S.kind);
  $('forms').textContent = `У каждого ${S.kind === 'n' ? 'имени' : 'глагола'} ${n.toLocaleString('ru-RU')} ${plural(n, 'форма', 'формы', 'форм')}: ${sl.map(s => s.opts.length).join(' × ')}.`;
  $('picks').innerHTML = sl.map(s => { const cur = s.opts.some(o => o.id === picks()[s.id]) ? picks()[s.id] : s.opts[0].id;
    return `<fieldset><legend>${esc(s.name)}</legend><div class="ch">${s.opts.map(o => `<label><input type="radio" name="p-${s.id}" id="p-${s.id}-${o.id}" data-slot="${s.id}" value="${o.id}"${o.id === cur ? ' checked' : ''}><span>${esc(o.label)}${o.f ? ` <i>${s.place === 'suf' ? '-' : ''}${esc(o.f)}${s.place === 'pre' ? '-' : ''}</i>` : ''}</span></label>`).join('')}</div></fieldset>`; }).join('');
};
const drawSaved = () => {
  $('savedbox').hidden = !S.saved.length;
  $('saved').innerHTML = S.saved.map((r, i) => `<li><div><b>${esc(r[0])}</b><small>${esc(r[1])}</small></div><button class="x" data-del="${i}" aria-label="Удалить ${esc(r[0])}">×</button></li>`).join('');
};
const opt = (v, t, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`;
const drawLists = () => {
  const nouns = S.lex.map((r, i) => [r, i]).filter(([r]) => r[2] === 'n'), verbs = S.lex.map((r, i) => [r, i]).filter(([r]) => r[2] !== 'n');
  const who = [...nouns.map(([r, i]) => ['n:' + i, r[1] || r[0]]), ...Object.keys(E.FREE).slice(0, 6).map(k => [k.slice(1), E.FREE[k][1]])];
  if (!who.some(w => w[0] === S.q.s)) S.q.s = who[0][0]; if (!who.some(w => w[0] === S.q.o)) S.q.o = who[0][0];
  if (!verbs.some(([, i]) => i === +S.q.v)) S.q.v = verbs[0]?.[1] ?? -1;
  if (S.q.place !== '' && !nouns.some(([, i]) => i === +S.q.place)) S.q.place = '';
  $('q-s').innerHTML = who.map(w => opt(...w, S.q.s)).join(''); $('q-o').innerHTML = who.map(w => opt(...w, S.q.o)).join('');
  $('q-v').innerHTML = verbs.map(([r, i]) => opt(i, r[1] || r[0], S.q.v)).join('');
  $('q-place').innerHTML = opt('', 'не указано', S.q.place) + nouns.map(([r, i]) => opt(i, r[1] || r[0], S.q.place)).join('');
  for (const [id, sl] of [['tense', 'tense'], ['asp', 'asp']]) { const o = E.slots(S, 'v').find(s => s.id === sl).opts; if (!o.some(x => x.id === S.q[id])) S.q[id] = o[0].id; $('q-' + id).innerHTML = o.map(x => opt(x.id, x.label, S.q[id])).join(''); }
  $('fromlex').innerHTML = opt('', 'выбрать корень', '') + S.lex.map((r, i) => opt(i, `${r[0]} – ${r[1]}`, null)).join('');
};
const drawPhrase = () => {
  const r = last = E.phrase(S, S.q);
  $('ph').innerHTML = r.words.map(w => `<div><div class="w">${esc(w.text)}</div><div class="s">${esc(w.split)}</div><div class="gl">${esc(w.gloss)}</div></div>`).join('');
  $('phn').textContent = (r.order ? `Порядок ${r.order}. ` : '') + r.notes.join(' ');
  if (S.stx == null) drawSynth();
};
const phraseText = () => last ? last.words.map(w => w.split).join(' ') : '';
const drawSounds = () => {
  const L = lang(), nC = L.cons.length, nV = L.vows.length, b = E.budget(nC, nV, E.countLiquids(L.cons), L.syl), load = Math.min(100, Math.max(1, +S.load || 10)) / 100, need = Math.max(1, +S.target || 1);
  const off = (k, n) => { const [a, z] = E.RANGE[k][S.P[k]]; return n < a || n > z; };
  const w = [off('cons', nC) && `согласных ${nC}`, off('vow', nV) && `гласных ${nV}`].filter(Boolean);
  $('invw').hidden = $('invfix').hidden = !w.length; $('invw').textContent = `Набор расходится с паспортом: ${w.join(', ')}.`;
  const rows = [1, 2, 3, 4].map(n => [n, Math.pow(b, n)]), min = E.minSyllables(b, need, load), top = Math.log10(rows[3][1] + 1) || 1;
  $('bud').innerHTML = rows.map(([n, v]) => `<div class="${n === min ? 'me' : ''}"><span>${n} ${plural(n, 'слог', 'слога', 'слогов')}</span><span class="sx"><s style="width:${Math.max(1, Math.log10(v + 1) / top * 100)}%"></s></span><span>${big(v)}</span></div>`).join('');
  $('budt').textContent = `${nC} ${plural(nC, 'согласный', 'согласных', 'согласных')} и ${nV} ${plural(nV, 'гласный', 'гласных', 'гласных')} дают до ${big(b)} разных слогов. ` + (min === Infinity ? 'Этого мало для словаря.' : `Чтобы ${need.toLocaleString('ru-RU')} ${plural(need, 'корень занял', 'корня заняли', 'корней заняли')} не больше ${Math.round(load * 100)}% сочетаний, хватит корней длиной до ${min} ${min === 1 ? 'слога' : 'слогов'}.`) + ' Полосы в логарифмическом масштабе; это верхняя граница, без ваших личных запретов на сочетания.';
};
const drawRoots = () => {
  const L = lang(), used = new Set(S.lex.map(r => r[0])), out = new Set();
  if (!L.vows.length) return $('roots').textContent = 'Сначала добавьте хотя бы один гласный.';
  for (let i = 0; i < 400 && out.size < 14; i++) { const r = E.word([{ f: E.randomRoot(+S.rsyl, L, L.syl), g: '' }], L).text; if (r && !used.has(r)) out.add(r); }
  $('roots').innerHTML = [...out].map(r => `<button data-root="${esc(r)}">${esc(r)}</button>`).join('');
};
// ---------- счёт ----------
const PTS = [[34, 214], [42, 206], [52, 201], [62, 202], [72, 208], [66, 184], [86, 164], [108, 142], [126, 112], [146, 84], [174, 76], [200, 98]];
const pos = k => k <= 12 ? PTS[k - 1] : [400 - PTS[23 - k][0], PTS[23 - k][1]];
const drawBody = n => {
  const b = n > 0 ? E.bodyNumber(n) : null;
  return `<svg viewBox="0 0 400 270" role="group" aria-label="Человек с отмеченными точками счёта"><g fill="none" stroke="var(--root)" stroke-linecap="round" stroke-linejoin="round"><path d="M66 184L108 142L146 84M334 184L292 142L254 84" stroke-width="26"/><path d="M34 214L62 188M42 206L64 186M52 201L66 186M62 202L68 186M72 208L68 188M366 214L338 188M358 206L336 186M348 201L334 186M338 202L332 186M328 208L332 188" stroke-width="7"/></g><path d="M146 71C170 66 184 64 186 52H214C216 64 230 66 254 71C262 110 246 170 250 270H150C154 170 138 110 146 71Z" fill="var(--root)"/><ellipse cx="200" cy="30" rx="24" ry="29" fill="var(--root)"/><path d="M191 41Q200 48 209 41" fill="none" stroke="var(--rt)" stroke-width="2.5" stroke-linecap="round"/><circle cx="192" cy="27" r="2.6" fill="var(--rt)"/><circle cx="208" cy="27" r="2.6" fill="var(--rt)"/>`
    + Array.from({ length: E.LAP }, (_, i) => { const k = i + 1, [x, y] = pos(k), hand = Math.min(k, 24 - k) <= 5, on = b && k === b.point; return `<g data-p="${k}"><title>${k}: ${E.BODY[k <= 12 ? k - 1 : 23 - k]}</title><circle cx="${x}" cy="${y}" r="14" fill="transparent"/><circle cx="${x}" cy="${y}" r="${on ? 11 : hand ? 4.5 : 8}" fill="${on ? 'var(--sun)' : b && k < b.point ? 'var(--aff)' : 'var(--field)'}" stroke="#26143f" stroke-width="1.2"/>${on || !hand ? `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="${on ? 12 : 9.5}" font-weight="700" font-family="Alegreya Sans,sans-serif" fill="${!on && !(b && k < b.point) ? 'var(--ink)' : '#26143f'}" pointer-events="none">${k}</text>` : ''}</g>`; }).join('') + '</svg><p class="note">Нажмите на точку, чтобы выбрать число. Схема на 23 точки: от мизинца одной руки через грудь к мизинцу другой.</p>';
};
const drawNum = () => {
  const n = Math.max(0, Math.min(999999, Math.floor(+S.n || 0))), mode = S.nmode, isB = mode === 'body', few = mode === 'few';
  $('nbl').hidden = mode !== 'b'; $('nset').hidden = isB || few; $('body').hidden = !isB;
  if (isB) {
    $('body').innerHTML = drawBody(n); const b = n ? E.bodyNumber(n) : null;
    $('num').innerHTML = b ? `<div class="bl">${b.laps ? `<div class="m"><b>${b.laps}</b><span>${plural(b.laps, 'полный круг', 'полных круга', 'полных кругов')} по ${E.LAP}</span></div>` : ''}<div class="m r"><b>${E.BODY[b.idx]}</b><span>${b.idx === 11 ? 'середина' : b.far ? 'другая сторона' : 'первая сторона'}, точка ${b.point}</span></div></div>` : '<p>Счёт по телу начинается с единицы.</p>'; return;
  }
  if (few) { $('num').innerHTML = `<div class="bl"><div class="m r"><b>${['нисколько', 'один', 'два'][n] || (n < 6 ? 'несколько' : 'много')}</b><span>точных чисел дальше двух нет</span></div></div>`; return; }
  const base = mode === 'mix' ? 20 : mode === 'b' ? Math.max(2, Math.min(36, Math.floor(+S.nb) || 6)) : +mode, kind = mode === 'mix' ? 'mix' : 'b';
  const C = { digits: E.splitList2(S.digits), powers: E.splitList2(S.powers), zero: S.zero, and: S.and, low: S.low }, ws = E.numeral(n, kind, base, C, lang());
  const parts = E.decompose(n, kind, base), sum = parts.map(x => x.p ? `${x.d} × ${x.v}` : x.d).join(' + ');
  $('num').innerHTML = `<div class="bl">${blocks(ws)}</div>` + (kind === 'b' ? `<p>Запись с основой ${base}: <b>${E.toBase(n, base).join(base > 10 ? ' · ' : '')}</b></p>` : '') + (parts.length ? `<p>${n} = ${sum}</p>` : '') + (ws.some(w => w.miss) ? `<p class="warn">Не хватает слов: для этой системы нужны цифры от 1 до ${base - 1}, а для этого числа ещё и ${Math.max(0, ...parts.map(x => x.p))} ${plural(Math.max(0, ...parts.map(x => x.p)), 'разряд', 'разряда', 'разрядов')}.</p>` : '');
};
E.splitList2 = s => String(s).trim().split(/[\s,;]+/).filter(Boolean); // повторы важны: место в списке = число
const REFS = [['вьетнамский', 1.06], ['английский', 1.68], ['якутский', 2.17], ['суахили', 2.55], ['санскрит', 2.59], ['эскимосский', 3.72]];
const drawSynth = () => {
  if (S.stx == null) $('stx').value = phraseText();
  const r = E.synthesis($('stx').value), rows = [...REFS, ...(r.index ? [['ваш текст', r.index, 1]] : [])].sort((a, b) => a[1] - b[1]), max = Math.max(4, r.index);
  $('sbar').innerHTML = rows.map(([a, v, me]) => `<div class="${me ? 'me' : ''}"><span>${a}</span><span class="sx"><s style="width:${v / max * 100}%"></s></span><span>${dec(v)}</span></div>`).join('');
  $('stt').textContent = r.words ? `${r.morphs} ${plural(r.morphs, 'морфема', 'морфемы', 'морфем')} на ${r.words} ${plural(r.words, 'слово', 'слова', 'слов')}: ${E.synthType(r.index)} тип. В самом длинном слове ${r.longest} ${plural(r.longest, 'морфема', 'морфемы', 'морфем')}.${r.words < 30 ? ' Для надёжной оценки возьмите хотя бы 100 слов: одна фраза легко искажает индекс.' : ''}` : 'Текста пока нет.';
};
// ---------- правила ----------
const drawPass = () => {
  $('pass').innerHTML = E.FEATURES.map(f => `<label class="l">${f.name}<select id="P-${f.id}">${f.opts.map((o, i) => opt(i, o, S.P[f.id])).join('')}</select></label>`).join('');
  $('pnote').textContent = [2, 3, 4, 5].includes(S.P.fuse) ? 'Тон и чередование гласных внутри корня калькулятор пока не строит: он только присоединяет показатели или ставит их отдельно.' : '';
};
const drawAff = () => {
  for (const k of ['n', 'v']) $('aff-' + k).innerHTML = E.slots(S, k).map(s => `<div class="slot${s.on ? '' : ' off'}"><div class="row"><h4>${esc(s.name)}</h4><label class="c"><input type="checkbox" id="on-${s.id}" data-on="${s.id}"${s.on ? ' checked' : ''}>Есть в языке</label><select id="pl-${s.id}" data-place="${s.id}" aria-label="Место: ${esc(s.name)}">${[['', 'По паспорту: ' + { pre: 'до корня', suf: 'после корня', sep: 'отдельно' }[s.auto]], ['pre', 'До корня'], ['suf', 'После корня'], ['sep', 'Отдельным словом']].map(o => opt(...o, S.place[s.id] || '')).join('')}</select>${s.custom ? `<button class="x" data-cdel="${s.id}" aria-label="Удалить ${esc(s.name)}">×</button>` : ''}</div><div class="g">${s.opts.filter(o => !(s.custom && o.label === 'нет')).map(o => `<label>${esc(o.label)}<input class="f" id="F-${o.id}" data-form="${o.id}" value="${esc(o.f)}" placeholder="без показателя" autocapitalize="off" spellcheck="false"></label>`).join('')}</div></div>`).join('');
  $('free').innerHTML = Object.entries(E.FREE).map(([k, v]) => `<label class="l">${v[1]}<input class="f" id="F-${k}" data-form="${k}" value="${esc(S.forms[k] ?? v[2])}" autocapitalize="off" spellcheck="false"></label>`).join('');
};
const drawLex = () => $('lex').innerHTML = S.lex.map((r, i) => `<div class="lx"><input class="f" id="L-${i}-0" data-lex="${i},0" value="${esc(r[0])}" aria-label="Корень" placeholder="корень" autocapitalize="off" spellcheck="false"><input id="L-${i}-1" data-lex="${i},1" value="${esc(r[1])}" aria-label="Значение" placeholder="значение"><select id="L-${i}-2" data-lex="${i},2" aria-label="Тип">${[['n', 'имя'], ['vt', 'глагол: есть кого, что'], ['va', 'глагол: сам делает'], ['vp', 'глагол: с ним происходит']].map(o => opt(...o, r[2])).join('')}</select><button class="x" data-ldel="${i}" aria-label="Удалить ${esc(r[1])}">×</button></div>`).join('');
const drawClash = () => { const c = E.clashes(S); $('clash').hidden = !c.length; $('clash').textContent = c.join('. ') + '.'; };
const FIELDS = ['root', 'rootg', 'cons', 'vows', 'target', 'load', 'rsyl', 'n', 'nmode', 'nb', 'digits', 'powers', 'zero', 'and', 'ep', 'hiatus', 'glide'];
const calc = () => { drawWord(); drawPhrase(); drawSounds(); drawNum(); drawSynth(); drawClash(); };
const all = () => {
  FIELDS.forEach(k => { if ($(k).value !== String(S[k])) $(k).value = S[k]; }); $('low').checked = S.low; $('kind-' + S.kind).checked = true;
  if (S.stx != null) $('stx').value = S.stx;
  drawLists(); ['spl', 'opl', 'neg'].forEach(k => $('q-' + k).checked = S.q[k]);
  drawPass(); drawAff(); drawLex(); drawPicks(); drawSaved(); calc(); drawRoots();
};
// ---------- действия ----------
const setPass = p => { const inv = ['cons', 'vow', 'rare'].some(k => p[k] != null && p[k] !== S.P[k]); Object.assign(S.P, p); if (inv) fixInv(); if (p.count != null) S.nmode = ['10', 'mix', '20', 'b', 'body', 'few'][p.count]; all(); touch(); };
const fixInv = () => { const i = E.inventory(S.P); S.cons = i.cons.join(' '); S.vows = i.vows.join(' '); if (!i.vows.includes(S.ep)) S.ep = 'i'; };
const keepUndo = () => { prev = JSON.stringify(S); $('undo').hidden = false; };
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset, v = t.value;
  if (t.name === 'kind') { S.kind = v; drawPicks(); drawWord(); }
  else if (d.slot) { picks()[d.slot] = v; drawWord(); }
  else if (t.id.startsWith('q-')) { const k = t.id.slice(2); S.q[k] = t.type === 'checkbox' ? t.checked : k === 'v' ? +v : v; drawPhrase(); }
  else if (t.id === 'fromlex') { const r = S.lex[v]; if (!r || v === '') return; S.root = r[0]; S.rootg = r[1]; S.kind = r[2] === 'n' ? 'n' : 'v'; $('root').value = r[0]; $('rootg').value = r[1]; $('kind-' + S.kind).checked = true; t.value = ''; drawPicks(); drawWord(); }
  else if (t.id === 'stx') { S.stx = v; drawSynth(); }
  else if (t.id === 'low') { S.low = t.checked; drawNum(); }
  else if (FIELDS.includes(t.id)) { S[t.id] = v; if (t.id === 'rsyl') drawRoots(); else calc(); }
  else if (t.id.startsWith('P-')) { setPass({ [t.id.slice(2)]: +v }); return; }
  else if (d.form) { S.forms[d.form] = v.trim(); drawPicks(); calc(); }
  else if (d.on) { if (t.checked) delete S.off[d.on]; else S.off[d.on] = true; t.closest('.slot').classList.toggle('off', !t.checked); drawPicks(); calc(); }
  else if (d.place != null) { if (v) S.place[d.place] = v; else delete S.place[d.place]; drawPicks(); calc(); }
  else if (d.lex) { const [i, j] = d.lex.split(','); S.lex[i][j] = v; drawLists(); calc(); }
  else return;
  touch();
});
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-p]'); if (!t) return; const d = t.dataset;
  if (d.p) { S.n = +d.p; $('n').value = d.p; drawNum(); }
  else if (d.root) { S.root = d.root; S.rootg = ''; $('root').value = d.root; $('rootg').value = ''; drawWord(); $('word').scrollIntoView(); $('rootg').focus({ preventScroll: true }); }
  else if (d.del) { S.saved.splice(+d.del, 1); drawSaved(); }
  else if (d.ldel) { const i = +d.ldel, sh = r => r.startsWith?.('n:') ? (+r.slice(2) > i ? 'n:' + (r.slice(2) - 1) : +r.slice(2) === i ? '' : r) : r; S.lex.splice(i, 1); S.q.s = sh(S.q.s); S.q.o = sh(S.q.o); if (S.q.v > i) S.q.v--; if (S.q.place !== '') S.q.place = +S.q.place === i ? '' : S.q.place > i ? S.q.place - 1 : S.q.place; drawLex(); drawLists(); calc(); }
  else if (d.cdel) { S.custom = S.custom.filter(c => c.id !== d.cdel); drawAff(); drawPicks(); calc(); }
  else return;
  touch();
});
const on = (id, f) => $(id).addEventListener('click', f);
on('save', () => { const w = lastW.map(x => x.text).join(' '); if (!w) return; const row = [w, lastW.map(x => x.gloss).join(' ')]; if (!S.saved.some(r => r[0] === row[0] && r[1] === row[1])) S.saved.unshift(row); drawSaved(); touch(); $('save').textContent = 'Сохранено'; setTimeout(() => $('save').textContent = 'Сохранить слово', 1500); });
on('reset', () => { S.picks[S.kind] = {}; drawPicks(); drawWord(); touch(); });
on('copysaved', e => copy(e.currentTarget, S.saved.map(r => r.join('\t')).join('\n')));
on('copyph', e => copy(e.currentTarget, ['text', 'split', 'gloss'].map(k => last.words.map(w => w[k]).join(' ')).join('\n')));
on('fixinv', () => { fixInv(); all(); touch(); });
on('gen', drawRoots);
on('takeph', () => { S.stx = null; drawSynth(); touch(); });
on('pgo', () => { const r = E.parsePassport($('ptext').value), n = Object.keys(r.found).length; if (n) { keepUndo(); setPass(r.found); } $('pmsg').textContent = n ? `Применено признаков: ${n}. Тон и место прилагательного на расчёт не влияют.${r.missed.length ? ' Не выбраны или не распознаны: ' + r.missed.join(', ') + '.' : ''}` : 'В тексте не нашлось признаков. Нужен текст кнопки «Скопировать паспорт» из конструктора.'; });
on('c-add', () => { const name = $('c-name').value.trim(), f = $('c-f').value.trim(); if (!name || !f) return $(name ? 'c-f' : 'c-name').focus(); S.custom.push({ id: 'c' + Date.now().toString(36), kind: $('c-kind').value, name, g: $('c-g').value.trim() || name, f }); ['c-name', 'c-g', 'c-f'].forEach(i => $(i).value = ''); drawAff(); drawPicks(); calc(); touch(); });
on('l-add', () => { S.lex.push(['', '', 'n']); drawLex(); drawLists(); $(`L-${S.lex.length - 1}-0`).focus(); touch(); });
on('d-copy', e => { const t = JSON.stringify(S); $('dump').value = t; copy(e.currentTarget, t); });
on('d-load', () => { try { const d = JSON.parse($('dump').value); if (!d.P || !d.lex) throw 0; keepUndo(); S = clean(d); all(); touch(); $('dmsg').textContent = 'Язык загружен.'; } catch (e) { $('dmsg').textContent = 'Это не похоже на копию языка. Текущие данные не изменены.'; } });
on('d-reset', () => { keepUndo(); S = fresh(); all(); touch(); $('dmsg').textContent = 'Вернулся язык-пример. Можно отменить.'; });
on('undo', () => { S = clean(JSON.parse(prev)); $('undo').hidden = true; all(); touch(); $('dmsg').textContent = 'Отменено.'; });

const start = hot => {
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (hot && hot.ts && (!d || hot.ts >= d.ts)) d = hot;
  if (d) S = clean(d);
  all(); connect();
};
const hot = window.claude?.hot; hot?.snapshot?.(() => S);
if (hot?.ready) hot.ready(start); else start(hot?.data);
}
