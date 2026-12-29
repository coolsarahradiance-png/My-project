{
const E = Engine, A = E.AFF, $ = i => document.getElementById(i), KEY = 'body-language-calculator';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return h > 10 && h < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
const dec = x => x.toFixed(2).replace('.', ','), num = x => x.toLocaleString('ru-RU'), copyOf = x => JSON.parse(JSON.stringify(x));
const LONG = { root: 'tiða', chain: ['big', 'make', 'again', 'for', 'want', 'neg'], tense: 'long', ev: 'say', obj: 'b1p', subj: 's3p', link: 'since' };
const SAMPLE = 'Tiðasunaŋu wira. Naθimulakaŋubu miwu, kušuŋulu. – Θigaŋidiki? – ðamuŋu. – Θigaŋitafu lufaθakuduta. Lufaθakudaŋuluju sunajiŋura.';
const EX = [['tiðagapagifadušaŋulapirafu', 'потому что, говорят, они давно не хотели снова строить нам большой дом'], ['θakudušata', 'я не хочу есть'], ['θakušaduta', 'я хочу не есть'], ['tiðapafaŋumi', 'он давно построил мне дом'], ['jaluxuzuŋula', 'говорят, он давно перестал пить воду'], ['simakušucita', 'я вижу твоё лицо'], ['naθimulaðata', 'я выхожу'], ['tiðapaniŋiduni', 'тот, кто хочет быть строителем домов'], ['miwuraθu', 'кошек'], ['xiŋagaguta', 'я злюсь']];
const fresh = () => ({ aff: {}, lex: copyOf(E.LEX), digits: [...E.DIGITS], W: copyOf(LONG), text: SAMPLE, saved: [], n: 30, rsyl: 2, old: 'kʰeŋas',
  q: { s: 'miwu', sn: '', v: 'θaku', piece: '', neg: false, tense: '', ev: '', o: 'lufa', on: '', how: 'lu', place: '', ground: '', dir: 'loc', link: '' }, ts: 0 });
const cleanW = w => { const o = { root: String(w?.root || 'θaku'), chain: (Array.isArray(w?.chain) ? w.chain : []).filter(i => A[i]) }; for (const g of [...E.END_N, ...E.END_V]) if (A[w?.[g]]?.[3] === g) o[g] = w[g]; for (const k of ['inc', 'place']) if (w?.[k]) o[k] = String(w[k]); o.dir = E.DIR.includes(w?.dir) ? w.dir : 'loc'; return o; };
const clean = d => { // копия из хранилища или поля: берём только данные нужного вида
  const f = fresh(); if (!d || typeof d !== 'object') return f;
  for (const k in A) if (typeof d.aff?.[k] === 'string') f.aff[k] = d.aff[k];
  if (Array.isArray(d.lex)) f.lex = d.lex.filter(Array.isArray).map(r => { const o = [String(r[0] ?? ''), String(r[1] ?? ''), ['n', 't', 'v', 's'].includes(r[2]) ? r[2] : 'n']; if (r[3]) o.push(String(r[3])); return o; });
  if (Array.isArray(d.digits)) f.digits = f.digits.map((x, i) => String(d.digits[i] ?? x));
  if (Array.isArray(d.saved)) f.saved = d.saved.filter(Array.isArray).map(r => [String(r[0]), String(r[1])]);
  for (const k of ['text', 'old']) if (typeof d[k] === 'string') f[k] = d[k];
  f.n = Math.max(1, Math.min(E.MAXN, +d.n || 30)); f.rsyl = +d.rsyl === 3 ? 3 : 2; f.ts = +d.ts || 0; f.W = cleanW(d.W);
  for (const k in f.q) if (typeof d.q?.[k] === typeof f.q[k]) f.q[k] = d.q[k];
  return f;
};
let S = fresh(), hist = [], prev = null, last = null, an = null;

// ---------- хранение: база страницы, иначе этот браузер ----------
let ref = null, ready = false, busy = false, wait = 0;
const status = t => $('sync').textContent = t;
const local = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const push = async () => {
  if (!ref || !ready || busy) return; busy = true; const ts = S.ts;
  try { await ref.set({ json: JSON.stringify(S), ts }); status('Сохранено, видно на всех ваших устройствах.'); }
  catch (e) { status('Сохранено только в этом браузере: база не приняла запись.'); busy = false; return; }
  busy = false; if (S.ts !== ts) push();
};
const touch = () => { S.ts = Date.now(); local(); clearTimeout(wait); wait = setTimeout(push, 900); };
const connect = async () => {
  status('Сохраняется в этом браузере. Подключаю общее хранилище…');
  const off = () => { clearTimeout(slow); status('Сохраняется только в этом браузере.'); }, slow = setTimeout(() => off(), 10000);
  try {
    const db = window.claude?.use ? await window.claude.use('db') : null; if (!db) return off();
    ref = db.doc('calc/body');
    ref.onSnapshot(snap => {
      const d = snap.exists ? snap.data() : null;
      if (d && d.ts > S.ts) { try { S = clean(JSON.parse(d.json)); local(); all(); } catch (e) {} }
      if (snap.metadata?.fromCache) return;
      clearTimeout(slow); const first = !ready; ready = true;
      if (first) { status('Сохраняется на всех ваших устройствах.'); if (S.ts && (!d || S.ts > d.ts)) push(); }
    }, off);
  } catch (e) { off(); }
};

// ---------- слово ----------
const copy = async (btn, text) => { const t = btn.textContent; try { await navigator.clipboard.writeText(text); btn.textContent = 'Скопировано'; } catch (e) { btn.textContent = 'Не удалось скопировать'; } setTimeout(() => btn.textContent = t, 1800); };
const opt = (v, t, cur) => `<option value="${esc(v)}"${String(v) === String(cur ?? '') ? ' selected' : ''}>${esc(t)}</option>`;
const lexOpts = (f, cur) => S.lex.filter(f).filter(r => r[0]).map(r => opt(r[0], `${r[0]} – ${r[1]}`, cur)).join('');
const placeOpts = cur => opt('', 'нет', cur) + S.lex.filter(r => r[3]).map(r => opt(r[0], `${r[3]} (${r[0]} ${r[1]})`, cur)).join('');
const NAMES = { loc: 'где', all: 'куда', abl: 'откуда', per: 'через' };
const dirOpts = cur => E.DIR.map(d => opt(d, NAMES[d], cur)).join('');
const change = f => { hist.push(copyOf(S.W)); if (hist.length > 60) hist.shift(); f(S.W); drawWord(); touch(); };
const okChain = c => E.category(c, E.isN(S, S.W.root));
const drawWord = () => {
  const W = S.W, startN = E.isN(S, W.root), b = E.build(S, W), chain = W.chain;
  if (!E.entry(S, W.root)) S.lex.unshift([W.root, '', 'n']);
  $('W-root').innerHTML = `<optgroup label="Глаголы">${lexOpts(r => r[2] !== 'n', W.root)}</optgroup><optgroup label="Имена">${lexOpts(r => r[2] === 'n', W.root)}</optgroup><optgroup label="Точки счёта">${S.digits.map((d, i) => opt(d, `${d} – ${i + 1}, ${E.POINTS[i]}`, W.root)).join('')}</optgroup>`;
  $('W-inc').innerHTML = opt('', 'нет', W.inc) + lexOpts(r => r[2] === 'n', W.inc); $('W-place').innerHTML = placeOpts(W.place); $('W-dir').innerHTML = dirOpts(W.dir);
  $('incl').hidden = $('plal').hidden = startN; $('dirl').hidden = startN || !W.place;
  $('blocks').innerHTML = b.morphs.map(m => { const i = m.chain, sw = d => { const c = [...chain]; if (!(i + d in c)) return false; [c[i], c[i + d]] = [c[i + d], c[i]]; return okChain(c); };
    return `<div class="m${m.root ? ' r' : ''}"><b>${esc(m.f)}</b><span>${esc(m.label)}</span>${i != null ? `<div class="mv">${sw(-1) ? `<button data-mv="${i},-1" aria-label="${esc(m.f)} левее">←</button>` : ''}${okChain(chain.filter((_, k) => k !== i)) ? `<button data-rm="${i}" aria-label="Убрать ${esc(m.f)}">×</button>` : ''}${sw(1) ? `<button data-mv="${i},1" aria-label="${esc(m.f)} правее">→</button>` : ''}</div>` : ''}</div>`; }).join('');
  $('big').textContent = b.accent; $('line').textContent = b.gloss;
  $('wst').innerHTML = [[b.morphs.length, plural(b.morphs.length, 'морфема', 'морфемы', 'морфем')], [b.syl, plural(b.syl, 'слог', 'слога', 'слогов')]].map(([a, t]) => `<div><b>${a}</b>${t}</div>`).join('') + `<div>сейчас это ${b.cat === 'N' ? 'имя' : 'глагол'}</div>`;
  $('back').disabled = !hist.length;
  $('bn').textContent = (b.cat === 'N' ? 'Слово сейчас имя. Сделайте из него глагол или поставьте владельца, число и падеж.' : 'Кусочек встаёт справа и действует на всё, что стоит слева. Порядок меняется стрелками под блоками.');
  const can = g => E.ids(g).filter(i => okChain([...chain, i])), groups = (b.cat === 'N' ? ['size', 'n2v'] : [...E.PIECES, 'v2n']).map(g => [g, can(g)]).filter(x => x[1].length);
  const btn = i => `<button data-add="${i}">${esc(A[i][2])} <i>-${esc(E.form(S, i))}</i></button>`;
  $('picks').innerHTML = groups.map(([g, l]) => `<fieldset><legend>${E.GROUPS[g]}</legend><div class="ch">${l.map(btn).join('')}</div></fieldset>`).join('')
    + (b.cat === 'N' ? E.END_N : E.END_V).map(g => `<fieldset><legend>${E.GROUPS[g]}</legend><div class="ch">${['', ...E.ids(g)].map(i => `<label><input type="radio" name="e-${g}" id="e-${g}-${i || '0'}" data-end="${g}" value="${i}"${(W[g] || '') === i ? ' checked' : ''}><span>${i ? `${esc(A[i][2])} <i>-${esc(E.form(S, i))}</i>` : E.NONE[g]}</span></label>`).join('')}</div></fieldset>`).join('');
};
const loadWord = W => { hist.push(copyOf(S.W)); S.W = cleanW(W); drawWord(); touch(); $('word').scrollIntoView(); };
const drawSaved = () => { $('savedbox').hidden = !S.saved.length; $('saved').innerHTML = S.saved.map((r, i) => `<li><div><b>${esc(r[0])}</b><small>${esc(r[1])}</small></div><button class="x" data-del="${i}" aria-label="Удалить ${esc(r[0])}">×</button></li>`).join(''); };

// ---------- разбор ----------
const card = (b, extra = '') => `<div><div class="w">${esc(b.accent || b.text)}</div><div class="s">${esc(b.split)}</div><div class="gl">${esc(b.gloss)}</div>${extra}</div>`;
const REFS = [['вьетнамский', 1.06], ['английский', 1.68], ['якутский', 2.17], ['суахили', 2.55], ['санскрит', 2.59], ['эскимосский', 3.72]];
const drawText = () => {
  an = E.analyse(S, S.text);
  $('an').innerHTML = an.words.map((x, i) => x.best ? card({ ...x.best, accent: E.accent(x.w) }, x.parses.slice(1, 3).map(W => `<small>или ${esc(E.show(S, W).split)}: ${esc(E.show(S, W).gloss)}</small>`).join('') + (x.parses[0].far ? '' : `<button data-open="${i}">Открыть в сборке</button>`))
    : `<div class="no"><div class="w">${esc(x.w)}</div>${esc(E.badForm(x.w, true) || 'не нашлось корня или нарушен порядок суффиксов')}</div>`).join('');
  const r = an, un = r.words.length - r.known, max = Math.max(4, r.index), rows = [...REFS, ...(r.known ? [['ваш текст', r.index, 1]] : [])].sort((a, b) => a[1] - b[1]);
  $('stt').textContent = r.known ? `${r.morphs} ${plural(r.morphs, 'морфема', 'морфемы', 'морфем')} на ${r.known} ${plural(r.known, 'слово', 'слова', 'слов')}: ${E.synthType(r.index)} тип.` + (un ? ` Не разобрано слов: ${un}, в индекс они не вошли.` : '') + (r.known < 30 ? ' Для надёжной оценки возьмите хотя бы 100 слов.' : '') : 'Пока нечего считать.';
  $('sbar').innerHTML = rows.map(([a, v, me]) => `<div class="${me ? 'me' : ''}"><span>${a}</span><span class="sx"><s style="width:${v / max * 100}%"></s></span><span>${dec(v)}</span></div>`).join('');
};
const addText = t => { S.text = (S.text.trim() + ' ' + t).trim(); $('text').value = S.text; drawText(); touch(); };

// ---------- фраза ----------
const P3 = { p1: 'я', p2: 'ты', p3: 'он, она', p1p: 'мы', p2p: 'вы', p3p: 'они' };
const drawLists = () => {
  const q = S.q, has = f => S.lex.some(r => r[0] === f), nouns = S.lex.filter(r => r[2] === 'n' && r[0]), verbs = S.lex.filter(r => r[2] !== 'n' && r[0]);
  if (!(q.s in P3) && !has(q.s)) q.s = 'p1'; if (q.o && !(q.o in P3) && !has(q.o)) q.o = ''; if (!verbs.some(r => r[0] === q.v)) q.v = verbs[0]?.[0] || ''; for (const k of ['place', 'ground']) if (!has(q[k])) q[k] = '';
  const who = c => Object.entries(P3).map(([k, t]) => opt(k, t, c)).join('') + nouns.map(r => opt(r[0], r[1] || r[0], c)).join(''), cnt = c => opt('', 'один', c) + opt('du', 'два', c) + opt('pl', 'много', c), end = (g, c) => opt('', E.NONE[g], c) + E.ids(g).map(i => opt(i, A[i][2], c)).join('');
  $('q-s').innerHTML = who(q.s); $('q-o').innerHTML = opt('', 'никого, ничего', q.o) + who(q.o); $('q-v').innerHTML = verbs.map(r => opt(r[0], r[1] || r[0], q.v)).join('');
  $('q-sn').innerHTML = cnt(q.sn); $('q-on').innerHTML = cnt(q.on); $('q-piece').innerHTML = opt('', 'нет', q.piece) + E.PIECES.filter(g => g !== 'neg').map(g => `<optgroup label="${E.GROUPS[g]}">${E.ids(g).map(i => opt(i, A[i][2], q.piece)).join('')}</optgroup>`).join('');
  for (const g of ['tense', 'ev', 'link']) $('q-' + g).innerHTML = end(g, q[g]);
  $('q-place').innerHTML = placeOpts(q.place); $('q-ground').innerHTML = opt('', 'не указан', q.ground) + nouns.map(r => opt(r[0], r[1] || r[0], q.ground)).join(''); $('q-dir').innerHTML = dirOpts(q.dir); $('q-how').value = q.how; $('q-neg').checked = q.neg;
};
const drawPhrase = () => {
  const q = S.q; last = E.sentence(S, q); $('ph').innerHTML = last.words.map(w => card(w)).join(''); $('phn').textContent = last.notes.join(' ');
  $('q-sn').disabled = q.s in P3; $('q-on').disabled = !q.o || q.o in P3; $('q-how').disabled = !q.o || q.o in P3; $('q-dir').disabled = !q.place && !q.ground;
};

// ---------- счёт ----------
const PTS = [[34, 214], [42, 206], [52, 201], [62, 202], [72, 208], [66, 184], [92, 158], [120, 122], [146, 84], [174, 76], [200, 98]];
const pos = k => k <= 11 ? PTS[k - 1] : [400 - PTS[21 - k][0], PTS[21 - k][1]];
const drawNum = () => {
  const n = S.n, parts = E.numeral(S, n), on = n % E.LAP || E.LAP, p = E.point(on), laps = Math.floor(n / E.LAP);
  $('num').innerHTML = `<div class="bl" style="margin-top:18px">${parts.map(x => `<div class="m${x.w === 'wira' ? ' r' : ''}"><b>${esc(x.w)}</b><span>${x.w === 'wira' && x.v === E.LAP ? '21, человек' : x.v}</span></div>`).join('')}</div><p>${n} = ${laps ? (laps > 1 ? laps + ' × 21' : '21') + (n % 21 ? ' + ' + n % 21 : '') : n}. Точка ${on}: ${E.POINTS[p.idx]}${p.far ? ', другая сторона' : ''}.</p>`;
  $('body').innerHTML = `<svg viewBox="0 0 400 270" role="group" aria-label="Человек с точками счёта"><g fill="none" stroke="var(--root)" stroke-linecap="round" stroke-linejoin="round"><path d="M66 184L108 142L146 84M334 184L292 142L254 84" stroke-width="26"/><path d="M34 214L62 188M42 206L64 186M52 201L66 186M62 202L68 186M72 208L68 188M366 214L338 188M358 206L336 186M348 201L334 186M338 202L332 186M328 208L332 188" stroke-width="7"/></g><path d="M146 71C170 66 184 64 186 52H214C216 64 230 66 254 71C262 110 246 170 250 270H150C154 170 138 110 146 71Z" fill="var(--root)"/><ellipse cx="200" cy="30" rx="24" ry="29" fill="var(--root)"/><path d="M191 41Q200 48 209 41" fill="none" stroke="var(--rt)" stroke-width="2.5" stroke-linecap="round"/><circle cx="192" cy="27" r="2.6" fill="var(--rt)"/><circle cx="208" cy="27" r="2.6" fill="var(--rt)"/>`
    + Array.from({ length: 21 }, (_, i) => { const k = i + 1, [x, y] = pos(k), hand = Math.min(k, 22 - k) <= 5, me = k === on, lit = me || k < on; return `<g data-p="${k}"><title>${k}: ${E.POINTS[E.point(k).idx]}</title><circle cx="${x}" cy="${y}" r="${hand ? 8 : 15}" fill="transparent"/><circle cx="${x}" cy="${y}" r="${me ? 11 : hand ? 4.5 : 8}" fill="${me ? 'var(--sun)' : lit ? 'var(--aff)' : 'var(--field)'}" stroke="#26143f" stroke-width="1.2"/>${me || !hand ? `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="${me ? 12 : 9.5}" font-weight="700" font-family="Alegreya Sans,sans-serif" fill="${lit ? '#26143f' : 'var(--ink)'}" pointer-events="none">${k}</text>` : ''}</g>`; }).join('') + '</svg><p class="note">Нажмите на точку, чтобы выбрать число от 1 до 21.</p>';
};

// ---------- слоги, корни, история ----------
const drawGrid = () => {
  const g = E.grid(S), free = [];
  $('grid').innerHTML = E.CONS.map(c => `<div>${E.VOW.map(v => { const s = c + v, l = g[s]; if (!l) free.push(s); return `<span class="${!l ? 'free' : l.length > 1 ? 'many' : ''}"><b>${s}</b>${l ? l.map(i => esc(A[i][2])).join(' / ') : 'свободен'}</span>`; }).join('')}</div>`).join('');
  const many = Object.values(g).filter(l => l.length > 1).length;
  $('gridt').textContent = (free.length ? `Свободные слоги: ${free.join(', ')}.` : 'Все 66 слогов вида CV заняты суффиксами, так что новый суффикс должен быть двусложным.') + ` Двойное значение у ${many} ${plural(many, 'слога', 'слогов', 'слогов')}: их различает место в слове.`;
  // совпадения внутри одного места слова действительно неразличимы
  const bad = [], sets = [['size', 'n2v', 'owner', 'num', 'case'], [...E.PIECES, 'v2n', 'tense', 'ev', 'obj', 'subj', 'link']];
  for (const st of sets) { const seen = {}; for (const i of st.flatMap(E.ids)) { const f = E.form(S, i); if (seen[f]) bad.push(`-${f}: «${A[seen[f]][2]}» и «${A[i][2]}»`); else seen[f] = i; } }
  $('clash').hidden = !bad.length; $('clash').textContent = 'Эти суффиксы легко спутать: ' + bad.join('; ') + '.';
  const c = [2, 3].map(k => S.lex.filter(r => E.syl(r[0]).length === k).length);
  $('budt').textContent = `Двусложных корней возможно ${num(E.rootCount(2))}, трёхсложных ${num(E.rootCount(3))}. В словаре их сейчас ${c[0]} и ${c[1]}.`;
};
const drawRoots = () => { const used = new Set([...S.lex.map(r => r[0]), ...S.digits]), out = new Set(); while (out.size < 14) { const r = E.randomRoot(S.rsyl); if (!used.has(r)) out.add(r); } $('roots').innerHTML = [...out].map(r => `<button data-root="${r}">${r}</button>`).join(''); };
const OLD = [['tʰigal', 'живот'], ['kʰeŋas', 'печень'], ['kekat', 'кость'], ['tjowan', 'глаз'], ['senim', 'нос'], ['sjakʰa', 'кожа'], ['tʰigalo', 'голод']];
const drawOld = () => { const r = E.evolve(S.old), known = E.entry(S, r.w); $('evo').innerHTML = r.steps.filter(s => s.w).map((s, i) => `<div><b>${i ? '' : '*'}${esc(s.w)}</b>${s.law}</div>`).join(''); $('evot').textContent = !r.w ? 'Впишите древнюю форму.' : (r.bad ? `Получилось ${r.w}, но это не подходит языку: ${r.bad}. Законы из грамматики такой случай не описывают.` : `Современная форма: ${r.w}.`) + (known ? ` В словаре это «${known[1]}».` : ''); };

// ---------- словарь и правила ----------
const TYPES = [['n', 'имя'], ['t', 'глагол с объектом'], ['v', 'глагол без объекта'], ['s', 'состояние']];
const drawLex = () => { const f = $('find').value.trim().toLowerCase(); $('lex').innerHTML = S.lex.map((r, i) => f && !(r[0] + ' ' + r[1]).toLowerCase().includes(f) ? '' : `<div class="lx"><input class="f${E.badForm(r[0]) ? ' bad' : ''}" title="${esc(E.badForm(r[0]))}" id="L-${i}-0" data-lex="${i},0" value="${esc(r[0])}" aria-label="Корень" placeholder="корень" autocapitalize="off" spellcheck="false"><input id="L-${i}-1" data-lex="${i},1" value="${esc(r[1])}" aria-label="Значение" placeholder="значение"><select id="L-${i}-2" data-lex="${i},2" aria-label="Тип">${TYPES.map(o => opt(...o, r[2])).join('')}</select><button class="x" data-ldel="${i}" aria-label="Удалить ${esc(r[0])}">×</button></div>`).join(''); };
const drawAff = () => {
  $('affs').innerHTML = Object.keys(E.GROUPS).map(g => `<div class="slot"><h4>${E.GROUPS[g]}</h4><div class="g" style="margin-top:8px">${E.ids(g).map(i => `<label>${esc(A[i][2])}<input class="f" id="A-${i}" data-aff="${i}" value="${esc(E.form(S, i))}" autocapitalize="off" spellcheck="false"></label>`).join('')}</div></div>`).join('');
  $('digits').innerHTML = S.digits.map((d, i) => `<label class="l">${i + 1}, ${E.POINTS[i]}<input class="f" id="D-${i}" data-dig="${i}" value="${esc(d)}" autocapitalize="off" spellcheck="false"></label>`).join('');
};
const calc = () => { drawWord(); drawLists(); drawPhrase(); drawText(); drawNum(); drawGrid(); drawOld(); };
const all = () => { $('text').value = S.text; $('n').value = S.n; $('rsyl').value = S.rsyl; $('old').value = S.old; drawAff(); drawLex(); drawSaved(); calc(); drawRoots(); };

// ---------- действия ----------
let focus = $('text');
document.addEventListener('focusin', e => { if (e.target.matches('.f')) focus = e.target; });
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset, v = t.value;
  if (t.id.startsWith('W-')) { const k = t.id.slice(2); return change(W => { if (k === 'root') { const was = E.isN(S, W.root), now = E.isN(S, v); W.root = v; if (was !== now || !okChain(W.chain)) { W.chain = []; delete W.inc; delete W.place; } } else W[k] = v; }); }
  if (d.end) return change(W => { if (v) W[d.end] = v; else delete W[d.end]; });
  if (t.id.startsWith('q-')) { S.q[t.id.slice(2)] = t.type === 'checkbox' ? t.checked : v; drawPhrase(); }
  else if (t.id === 'text') { S.text = v; drawText(); }
  else if (t.id === 'n') { const n = Math.floor(+v); if (!(n >= 1 && n <= E.MAXN)) { $('num').innerHTML = `<p class="warn">Нужно число от 1 до ${E.MAXN}.</p>`; return; } S.n = n; $('nw').value = ''; drawNum(); }
  else if (t.id === 'nw') { const n = E.readNumber(S, v); if (!n) { if (v.trim()) $('num').innerHTML = '<p class="warn">Такого числительного не получается. Пример: cupa wira kinaðu.</p>'; else drawNum(); return; } S.n = n; $('n').value = n; drawNum(); }
  else if (t.id === 'rsyl') { S.rsyl = +v; drawRoots(); }
  else if (t.id === 'old') { S.old = v; drawOld(); }
  else if (t.id === 'find') return drawLex();
  else if (d.aff) { const f = E.clean(v), b = E.badForm(f, true); t.classList.toggle('bad', !!b); t.title = b; if (!f) return; S.aff[d.aff] = f; calc(); }
  else if (d.dig) { const f = E.clean(v); t.classList.toggle('bad', !!E.badForm(f)); if (!f) return; S.digits[d.dig] = f; calc(); }
  else if (d.lex) {
    const [i, j] = d.lex.split(','), r = S.lex[i], old = r[0], x = j === '0' ? E.clean(v) : v;
    if (j === '0') { const b = E.badForm(x) || (S.lex.some((y, k) => k !== +i && y[0] === x) ? 'такой корень уже есть' : ''); t.classList.toggle('bad', !!b); t.title = b; if (old) { for (const k of ['root', 'inc', 'place']) if (S.W[k] === old && x) S.W[k] = x; for (const k of ['s', 'o', 'v', 'place', 'ground']) if (S.q[k] === old) S.q[k] = x; } }
    r[j] = x; if (!okChain(S.W.chain)) S.W.chain = []; calc();
  }
  else return;
  touch();
});
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-p]'); if (!t) return; const d = t.dataset;
  if (d.add) change(W => { W.chain.push(d.add); });
  else if (d.rm) change(W => { W.chain.splice(+d.rm, 1); });
  else if (d.mv) change(W => { const [i, k] = d.mv.split(',').map(Number), c = W.chain;[c[i], c[i + k]] = [c[i + k], c[i]]; });
  else if (d.open) loadWord(an.words[+d.open].parses[0]);
  else if (d.ex) loadWord(E.parse(S, d.ex)[0] || S.W);
  else if (d.key) { const f = focus, a = f.selectionStart ?? f.value.length; f.setRangeText(d.key, a, f.selectionEnd ?? a, 'end'); f.focus(); f.dispatchEvent(new Event('input', { bubbles: true })); }
  else if (d.old) { S.old = d.old; $('old').value = d.old; drawOld(); touch(); }
  else if (d.p) { S.n = +d.p; $('n').value = d.p; $('nw').value = ''; drawNum(); touch(); }
  else if (d.root) { S.lex.unshift([d.root, '', 'n']); $('find').value = ''; drawLex(); calc(); t.remove(); $('setup').querySelector('details').open = true; $('L-0-1').focus(); touch(); }
  else if (d.del) { S.saved.splice(+d.del, 1); drawSaved(); touch(); }
  else if (d.ldel) { const [f] = S.lex.splice(+d.ldel, 1)[0]; if (S.W.inc === f) delete S.W.inc; if (S.W.place === f) delete S.W.place; if (S.W.root === f) S.W = { root: S.lex[0]?.[0] || 'miwu', chain: [] }; hist = []; drawLex(); calc(); touch(); }
});
const on = (id, f) => $(id).addEventListener('click', f), keepUndo = () => { prev = JSON.stringify(S); $('undo').hidden = false; };
on('save', () => { const b = E.build(S, S.W), row = [b.text, b.gloss]; if (!S.saved.some(r => r[0] === row[0] && r[1] === row[1])) S.saved.unshift(row); drawSaved(); touch(); $('save').textContent = 'Сохранено'; setTimeout(() => $('save').textContent = 'Сохранить слово', 1500); });
on('toph', () => { addText(E.build(S, S.W).text); $('toph').textContent = 'Добавлено в разбор'; setTimeout(() => $('toph').textContent = 'Добавить в текст', 1500); });
on('back', () => { if (hist.length) { S.W = hist.pop(); drawWord(); touch(); } });
on('reset', () => change(W => { S.W = { root: W.root, chain: [] }; }));
on('copysaved', e => copy(e.currentTarget, S.saved.map(r => r.join('\t')).join('\n')));
on('sample', () => { S.text = SAMPLE; $('text').value = SAMPLE; drawText(); touch(); });
on('cleart', () => { S.text = ''; $('text').value = ''; drawText(); touch(); $('text').focus(); });
on('copyan', e => copy(e.currentTarget, an.words.map(x => x.best ? `${x.w}\t${x.best.split}\t${x.best.gloss}` : `${x.w}\t?`).join('\n')));
on('phadd', () => { addText(last.text); $('phadd').textContent = 'Добавлено в разбор'; setTimeout(() => $('phadd').textContent = 'Добавить в текст', 1500); });
on('copyph', e => copy(e.currentTarget, [last.text, last.words.map(w => w.split).join(' '), last.words.map(w => w.gloss).join(' ')].join('\n')));
on('gen', drawRoots);
on('l-add', () => { S.lex.unshift(['', '', 'n']); $('find').value = ''; drawLex(); $('L-0-0').focus(); touch(); });
on('d-copy', e => { const t = JSON.stringify(S); $('dump').value = t; copy(e.currentTarget, t); });
on('d-load', () => { try { const d = JSON.parse($('dump').value); if (!d.lex || !d.digits) throw 0; keepUndo(); S = clean(d); hist = []; all(); touch(); $('dmsg').textContent = 'Язык загружен.'; } catch (e) { $('dmsg').textContent = 'Это не похоже на копию этого языка. Текущие данные не изменены.'; } });
on('d-reset', () => { keepUndo(); const s = S.saved; S = fresh(); S.saved = s; hist = []; all(); touch(); $('dmsg').textContent = 'Вернулись словарь и суффиксы из грамматики. Сохранённые слова остались. Можно отменить.'; });
on('undo', () => { S = clean(JSON.parse(prev)); $('undo').hidden = true; hist = []; all(); touch(); $('dmsg').textContent = 'Отменено.'; });

$('ex').innerHTML = EX.map(([w, t]) => `<button data-ex="${w}">${t}</button>`).join('');
$('oldex').innerHTML = OLD.map(([w, t]) => `<button data-old="${w}">*${w} <i>${t}</i></button>`).join('');
$('keys').innerHTML = [...'θðŋšč'].map(c => `<button data-key="${c}">${c}</button>`).join('');
const start = hot => {
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (hot && hot.lex && hot.digits && hot.ts && (!d || hot.ts >= d.ts)) d = hot; // снимок прежней версии страницы не подходит
  if (d) S = clean(d);
  all(); connect();
};
const hot = window.claude?.hot; hot?.snapshot?.(() => S);
if (hot?.ready) hot.ready(start); else start(hot?.data);
}
