// Страницы: быстрый старт, мои языки, таблицы форм, тест словообразования, история языка, живая фонология.
// Общее с app.js состояние и функции приходят через A.
'use strict';

function morePages(A) {
  const { $, esc, plural, toast, byId, LANGS } = A, st = () => A.st, NFC = w => w.normalize('NFC');
  const BASIC = 'p t k m n s l r j a e i o u'.split(' '), listOf = s => (s.ph.length > 4 ? s.ph : BASIC);
  const clean1 = t => esc(String(t));

  // ---------- звучание ----------
  const shapeOf = s => s.sy || null, level = s => s.ch['12A'] || 2;
  const env = (s, procs = s.proc) => ({ list: listOf(s), ch: s.ch, procs, sandhi: s.sh, shape: s.sy || shapeFor(level(s), listOf(s)) });
  // Части, перед или после которых стоит пробел, – отдельные слова
  function cut(m) { const out = [[]]; for (const [f, g, r] of m) { if (f.startsWith(' ')) out.push([]); if (f.trim()) out[out.length - 1].push([f.trim(), g, r]); if (f.endsWith(' ')) out.push([]); } return out.filter(x => x.length); }
  const SMALL = ['the', 'in', 'not', 'this', 'two', 'rel'];
  function speak(words, s = st(), procs = s.proc) {
    const e = env(s, procs), all = []; let prev = null, soft = false;
    for (const w of words) { const z = pronounce(w.m, e, soft, prev); all.push(z); if (z.length) prev = z[z.length - 1]; soft = SMALL.some(k => (w.key || '').split('-').pop() === k); }
    if (procs.includes('sandhi')) toneFlow(all, s.sh);
    return all;
  }
  const sayM = (m, s = st(), procs) => speak(cut(m).map(x => ({ m: x })), s, procs).map(z => sayWord(z, s.ch)).join(' ');
  const plain = m => NFC(m.map(x => x[0]).join('').replace(/∅/g, '').trim());
  const hasStress = s => stressOf(soundsOf('tata', BASIC), s.ch) != null;
  function said() {
    const s = st(); if (!s.proc.length && !hasStress(s)) return '';
    return speak(buildSentence(s.ch, A.lexNow(), A.mode()).words, s).map(z => sayWord(z, s.ch)).join(' ');
  }

  // ---------- аффиксы и слова ----------
  const seeded = n => () => (n = (n * 75 + 74) % 65537) / 65537, NUMS2 = ['pl', 'du'];
  const auto = {};
  const BASE = LEX.affixes.map(x => x[0]), DEF = Object.fromEntries(Object.values(LEX).flat().map(x => [x[0], x[2]]));
  const KEYS = [...MORE_AFFIXES.map(x => x[0]), ...Object.keys(CASES).flatMap(c => NUMS2.map(n => `${c === 'dir' ? 'dir1' : c}.${n}`)), ...DGROUPS.map(g => 'w_' + g.id)];
  function made(s, type) {
    const l = listOf(s), key = JSON.stringify([l, s.sy, level(s), s.fm.s, type, s.tn, s.ch['13A']]);
    if (!auto[key]) {
      for (const k in auto) if (Object.keys(auto).length > 12) delete auto[k];
      const keys = (type > 1 ? [...BASE.filter(k => !KEYS.includes(k)), ...KEYS] : KEYS).map(k => [k, 'affixes']), rnd = seeded(11 + type * 977 + s.fm.s * 131);
      auto[key] = { ...makeWords(l, level(s), false, keys, LEX.affixes.map(x => s.lex[x[0]] || x[2]), rnd, A.toner(s, rnd), shapeOf(s)), ...makeWords(l, level(s), false, [['alt', 'words'], ['alt2', 'words'], ['w1', 'small'], ['w2', 'small'], ...STEMS.map(x => [x[0], 'small']), ...PRON_AFFIXES.map(x => [x[0], 'affixes'])], [], rnd, A.toner(s, rnd), shapeOf(s)) };
      // Слова для фраз под вопросами придумываем последними, чтобы от них не менялись остальные
      if (type === 1) Object.assign(auto[key], Object.fromEntries(Object.entries(makeWords(l, level(s), false, [...PHRASE_WORDS.map(x => ['f_' + x[0], 'small']), ...PHRASE_AFFIXES.map(x => ['x_' + x[0], 'affixes'])], Object.values(auto[key]), rnd, A.toner(s, rnd), shapeOf(s)) || {})));
    }
    return auto[key];
  }
  const affix = (s, type) => k => s.fm.a[`${type}|${k}`] || (type === 1 && BASE.includes(k) ? (s === st() ? A.lexNow() : s.lex)[k] || DEF[k] : made(s, type)[k]) || '';
  const WORDS = () => [...new Map([...LEX.words.map(x => [x[0], x[1]]), ...SWADESH.filter(x => x[2] === 'words').map(x => [x[0], x[1]])])];
  const word = (s, k) => (s === st() ? A.lexNow() : s.lex)[k] || s.lex[k] || DEF[k] || makeDemo(s, k);
  const demo = {};
  // Образцы придумываются все сразу, чтобы не совпадали
  const makeDemo = (s, k) => { const l = listOf(s), key = JSON.stringify([l, s.sy, level(s), s.ch['13A'], s.tn]), rnd = seeded(5); return (demo[key] ??= makeWords(l, level(s), false, SWADESH.map(x => [x[0], 'words']), LEX.words.map(x => x[2]), rnd, A.toner(s, rnd), shapeOf(s)))[k]; };
  const typesOf = (s, kind) => (kind === 'n' ? s.fm.n : kind === 'v' ? s.fm.v : 1);
  // Тип склонения: если человек не выбрал сам, решает последний звук слова
  function typeFor(s, k) {
    const n = typesOf(s, kindOf(k)), own = s.fm.t[k]; if (n < 2) return 1; if (own && own <= n) return own;
    const z = soundsOf(word(s, k), listOf(s)), e = z[z.length - 1]; if (!e) return 1;
    return e.v ? (n > 2 && FRONT.test(e.s) ? 3 : 1) : 2;
  }
  function tables(s, k) {
    const kind = kindOf(k), root = kind === 'p' || kind === 'm' ? '' : word(s, k), a = affix(s, typeFor(s, k)), W = x => (s === st() ? A.lexNow() : s.lex)[x] || DEF[x], o = { list: listOf(s), tones: A.tonesOf(s) };
    const V = x => word(s, x);
    if (kind === 'p') return pronForms(s.ch, a, x => (x === 'sw101' ? s.lex.sw101 : V(x)), a);
    if (kind === 'm') return numForms(s.ch, a, V, a, n => own(s, 'num', 'c.' + n) || '');
    // Другой корень в прошедшем: по-английски go – went, по-русски идти – шёл
    if (kind === 'v') return verbForms(s.ch, root, a, W, { ...o, alt: k === 'sw65' ? made(s, 1).alt : k === 'sw71' ? made(s, 1).alt2 : null });
    return kind === 'a' ? adjForms(s.ch, root, a) : nounForms(s.ch, root, a, W, o);
  }
  // Фразы под вопросом: те же слова, показатели и свои формы, что в таблицах
  const NAME = Object.fromEntries([...SWADESH, ...Object.values(LEX).flat()].map(x => [x[0], x[1].replace(/ \(.*|,.*/, '')])), FW = new Set(PHRASE_WORDS.map(x => x[0])), FX = new Set(PHRASE_AFFIXES.map(x => x[0]));
  function phrases(id) {
    const s = st(), v = s.ch[id]; if (v == null || !PHRASE[id]) return null;
    const lex = A.lexNow(), a = affix(s, 1), W = k => lex[k] || word(s, k);
    const cellIn = ch => { const z = { ...s, ch, lex }, memo = {}; return (k, c) => { const x = (memo[k] ??= Object.fromEntries(cells(tables(z, k)).map(y => [y.id, y.m])))[c], o = x && own(s, k, c); return o ? [[o, x.filter(y => y[1]).map(y => y[1]).join('.'), true]] : x; }; };
    const env = { W, N: k => (FW.has(k) ? a('f_' + k) : a(k)), A: k => (FX.has(k) ? a('x_' + k) : a(k)), name: k => NAME[k] || k, with: cellIn, cell: cellIn(s.ch), shift: w => shiftVowel(w, listOf(s)), syl: w => { const z = soundsOf(w, listOf(s)), i = z.findIndex(x => x.v); return i < 0 ? '' : wordOf(z.slice(0, i + 1)); } };
    return PHRASE[id](v, phraseKit(s.ch, env));
  }
  const cells = t => t.flatMap(x => x.rows.flatMap(r => r.cells.filter(Boolean)));

  // ---------- таблицы форм ----------
  let cur = 'dog', open = null;
  const own = (s, k, id) => s.fm.w[k]?.[id];
  function cellText(k, c) { const s = st(), o = own(s, k, c.id); return o ? sayM([[o, '', true]], s) : sayM(c.m, s); }
  function cellPanel(k, t) {
    const c = cells(t).find(x => x.id === open); if (!c) return '';
    const s = st(), o = own(s, k, c.id), reg = plain(c.m), sound = NFC(sayM(c.m, s).replace(/ˈ/g, '')), diff = sound !== reg, sc = A.script(), x = o || reg;
    return `<div class="cellbox" id="cellbox"><p class="ipa">${c.m.map(p => esc(p[0].trim() || '∅')).join('-')}</p><p class="about">${c.m.map((p, i) => esc(p[1] || (i === c.m.findIndex(y => y[2]) ? 'корень' : ''))).filter(Boolean).join(' + ')}</p>
      ${diff && !o ? `<p>Произносится <b class="ipa">${esc(sayM(c.m, s))}</b>: сработали ваши звуковые процессы.</p>` : ''}${s.scr ? `<p>На письме: ${A.wr(esc(A.write(x, sc)), sc)}</p>` : ''}
      <label>Своя форма, если здесь исключение <input id="cellown" maxlength="40" value="${esc(o || '')}" placeholder="${esc(reg)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="row"><button data-cellsave="1">Записать</button>${o ? '<button data-cellsave="">Вернуть форму по правилу</button>' : ''}<button data-cellclose="1">Закрыть</button></div></div>`;
  }
  const tableHtml = (k, t) => t.map(x => `<h3 class="g">${x.title}</h3><div class="scrollx"><table class="forms"><thead><tr><td></td>${x.cols.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${x.rows.map(r => `<tr><th scope="row">${r.name}${r.hint ? `<small>${r.hint}</small>` : ''}</th>${r.cells.map(c => (c ? `<td><button data-cell="${c.id}"${own(st(), k, c.id) ? ' class="odd"' : ''}${open === c.id ? ' aria-expanded="true"' : ''}>${esc(cellText(k, c))}</button></td>` : '<td>–</td>')).join('')}</tr>`).join('')}</tbody></table></div>${x.rows.some(r => r.cells.some(c => c && c.id === open)) ? cellPanel(k, t) : ''}`).join('');
  const oddCount = s => Object.values(s.fm.w).reduce((n, x) => n + Object.keys(x).length, 0);
  function wordSelect(id, k) {
    const g = { n: 'Существительные', v: 'Глаголы', a: 'Прилагательные' }, all = WORDS();
    return `<select id="${id}"><optgroup label="Закрытые списки"><option value="pron"${k === 'pron' ? ' selected' : ''}>местоимения</option><option value="num"${k === 'num' ? ' selected' : ''}>числительные</option></optgroup>${Object.entries(g).map(([kind, t]) => `<optgroup label="${t}">${all.filter(x => kindOf(x[0]) === kind).map(([x, n]) => `<option value="${x}"${x === k ? ' selected' : ''}>${esc(n)}: ${esc(word(st(), x))}</option>`).join('')}</optgroup>`).join('')}</select>`;
  }
  function used(t) { const f = new Map(); for (const c of cells(t)) for (const [x, g, r] of c.m) if (!r) f.set(x.trim(), g); return f; }
  function drawForms() {
    const s = st(), kind = kindOf(cur), t = tables(s, cur), n = typesOf(s, kind), type = typeFor(s, cur), nm = { n: 'склонения', v: 'спряжения' }[kind];
    const need = { n: [['33A', 'число'], ['49A', 'падежи']], v: [['66A', 'прошедшее время'], ['102A', 'лицо в глаголе']], a: [['30A', 'роды']], p: [['39A', '«мы с тобой»'], ['35A', 'число'], ['99A', 'падежи местоимений'], ['45A', 'вежливость']], m: [['131A', 'основа счёта'], ['53A', '«первый, второй»'], ['54A', '«по два»']] }[kind].filter(([id]) => s.ch[id] == null);
    const keys = affixKeys(s, cur);
    $('view').innerHTML = `<h2>Таблицы форм</h2><p class="lead">Все формы слова по вашей грамматике, а ещё местоимения и числительные. Нажмите на форму, чтобы увидеть, из чего она сложена, или вписать исключение. Исключения отмечены красным.</p>
      <div class="tabs" role="group" aria-label="Что показать">${[['n', 'dog', 'Имя'], ['v', 'see', 'Глагол'], ['a', 'big', 'Прилагательное'], ['p', 'pron', 'Местоимения'], ['m', 'num', 'Числительные']].map(([x, w, t]) => `<button data-fkind="${w}" aria-pressed="${x === kind}">${t}</button>`).join('')}</div>
      <div class="row"><label>Слово ${wordSelect('fword', cur)}</label>${kind !== 'n' && kind !== 'v' ? '' : `<label>Типов ${nm} <select id="ftypes">${[1, 2, 3].map(i => `<option${i === n ? ' selected' : ''}>${i}</option>`).join('')}</select></label>${n > 1 ? `<label>Тип этого слова <select id="ftype">${Array.from({ length: n }, (_, i) => `<option${i + 1 === type ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label>` : ''}`}</div>
      ${need.length ? `<p class="cond">Пока не решено: ${need.map(([id, t]) => `<a href="#${byId[id].sec}" data-go="${id}">${t}</a>`).join(', ')}. После ответа таблица вырастет.</p>` : ''}
      ${tableHtml(cur, t)}
      ${keys.length ? `<details class="none"${affOpen ? ' open' : ''} data-aff><summary>${kind === 'm' || kind === 'p' ? 'Основы и показатели' : 'Окончания и приставки'} этой таблицы: ${keys.length}</summary><div class="lex">${keys.map(([k, g]) => `<label>${esc(g)}<input data-aff="${type}|${k}" maxlength="20" value="${esc(affix(s, type)(k))}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`).join('')}</div><p class="about">${kind === 'm' || kind === 'p' ? 'Составные формы строятся из этих частей. Слова «я», «ты», «мы», «один» и «два» меняются в списке Сводеша. ' : ''}Знак ∅ значит, что показателя нет.</p><div class="row"><button id="fagain">Придумать другие</button></div></details>` : ''}
      ${kind === 'p' || kind === 'm' ? '' : n > 1 ? `<p class="about">Тип слова по умолчанию определяет последний звук, но любое слово можно перевести в другой тип. Так устроены латынь (пять склонений) и испанский (три спряжения: -ar, -er, -ir).</p>` : `<p class="about">Один тип – как в турецком: все слова изменяются одинаково. В русском у существительных три склонения, в испанском у глаголов три спряжения.</p>`}
      ${s.ch['79A'] < 4 && kind === 'v' ? '<p class="about">Вы выбрали супплетивизм: у «идти» и «сказать» в этих формах другой корень. Так в английском go – went, в русском идти – шёл.</p>' : ''}
      <p class="about">Своих форм во всём языке: ${oddCount(s)}. Таблицы для образцов войдут в очерк и в файл Word.</p>`;
  }
  let affOpen = false;
  function affixKeys(s, k) {
    const seen = new Map(), t = typeFor(s, k), spy = { ...s }, a = affix(s, t), root = word(s, k), W = x => DEF[x], o = { list: listOf(s), tones: A.tonesOf(s) }, A2 = x => '\u0001' + x;
    const kind = kindOf(k), tb = kind === 'p' ? pronForms(spy.ch, A2, () => 'x', A2) : kind === 'm' ? numForms(spy.ch, A2, () => 'x', A2) : kind === 'v' ? verbForms(spy.ch, root, A2, W, o) : kind === 'a' ? adjForms(spy.ch, root, A2) : nounForms(spy.ch, root, A2, W, o);
    for (const c of cells(tb)) for (const [f0, g] of c.m) { const f = f0.trim(); if (f[0] === '\u0001' && !seen.has(f.slice(1))) seen.set(f.slice(1), g); }
    const name = Object.fromEntries([...LEX.affixes, ...MORE_AFFIXES, ...STEMS, ...PRON_AFFIXES].map(x => [x[0], x[1]]));
    return [...seen].map(([x, g]) => [x, name[x] || g]);
  }

  // ---------- словообразование ----------
  const wayOf = (s, g) => s.wf.c[g.id] || wayFor(g, s.ch), wAff = (s, id) => s.fm.a['1|w_' + id] || made(s, 1)['w_' + id] || '';
  const headLast = s => s.ch['86A'] !== 2;
  function derived(s = st()) {
    return DTASKS.map(t => {
      const g = DGROUPS.find(x => x.id === t[1]), way = wayOf(s, g), m = deriveWord(t, way, wAff(s, g.id), k => word(s, k), headLast(s), listOf(s)), mine = s.wf.w[t[0]];
      const reg = m ? NFC(cut(m).map(x => x.map(y => y[0]).join('')).join(' ')) : '';
      return { t, g, m, reg, own: mine, w: mine || reg };
    });
  }
  let testAll = true;
  function drawTest() {
    const s = st(), rows = derived(s), words = Object.fromEntries(WORDS().filter(([k]) => s.lex[k]).map(([k, n]) => [NFC(s.lex[k]), [k, n]])), sc = A.script();
    const r = deriveCheck(rows, words, w => syllables(soundsOf(w, listOf(s))).length), lack = [...new Set(DTASKS.flatMap(t => [].concat(t[3])))].filter(k => !s.lex[k]).length;
    const share = g => { if (!g.feat) return ''; const f = byId[g.feat], x = A.stat(f); return `<small>Есть у ${A.pct(x.c[1], x.n)} языков${x.group ? ' этого типа' : ''}</small>`; };
    $('view').innerHTML = `<h2>Тест словообразования</h2><p class="lead">Сорок понятий, которые языки обычно не заучивают отдельно, а строят из других слов: убить – убийца, пить – напиток. Выберите способ для каждой группы, и тест покажет, что получилось и где слова мешают друг другу.</p>
      ${lack ? `<p class="cond">Для ${plural(lack, 'основы', 'основ', 'основ')} пока взяты формы-образцы. <button id="swmake2">Придумать 100 слов</button></p>` : ''}
      <div class="tests"><div><b>${r.done} из ${r.all}</b><span>понятий со словом</span></div><div><b>${r.odd}</b><span>исключений</span></div><div><b>${r.score} из 100</b><span>${r.score > 84 ? 'система работает' : r.score > 60 ? 'есть что поправить' : 'слова путаются'}</span></div></div>
      ${r.notes.length ? `<ul class="notes">${r.notes.map(x => `<li><b>${esc(x[1])}</b><small>${esc(x[2])}</small></li>`).join('')}</ul>` : '<p>Замечаний нет: все слова различаются и не слишком длинные.</p>'}
      ${DGROUPS.map(g => { const way = wayOf(s, g); return `<section class="dg"><h3 class="g">${g.title}</h3><p class="about">${g.about}. ${share(g)}</p>
        <div class="row">${g.id === 'comp' ? `<span>Сначала стоит ${headLast(s) ? 'определение, потом главное слово' : 'главное слово, потом определение'}: по ответу о порядке <a href="#${byId['86A'].sec}" data-go="86A">обладателя и предмета</a>.</span>` : `<label>Способ <select data-way="${g.id}">${Object.entries(DWAYS).filter(([k]) => k !== 'comp').map(([k, t]) => `<option value="${k}"${k === way ? ' selected' : ''}>${t}</option>`).join('')}</select></label>${['suf', 'pre', 'word'].includes(way) ? `<label>${way === 'word' ? 'Слово' : 'Аффикс'} <input data-aff="1|w_${g.id}" id="wa-${g.id}" maxlength="20" value="${esc(wAff(s, g.id))}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>` : ''}`}</div>
        <ul class="dt">${rows.filter(x => x.g === g).map(x => `<li><div><b>${esc(x.t[2])}</b><small>${[].concat(x.t[3]).map(k => `${esc((SWADESH.find(y => y[0] === k) || LEX.words.find(y => y[0] === k))[1])}: <i class="ipa">${esc(word(s, k))}</i>`).join(' + ')}</small></div><input data-dw="${x.t[0]}" id="dw-${x.t[0]}" aria-label="${esc(x.t[2])}" maxlength="40" value="${esc(x.w)}" class="${x.own ? 'odd' : ''}" placeholder="–" autocomplete="off" autocapitalize="off" spellcheck="false">${s.scr && x.w ? A.wr(esc(A.write(x.w, sc)), sc) : '<span></span>'}<small class="ex"><em>${esc(x.t[4])}:</em> ${esc(x.t[5])}</small></li>`).join('')}</ul></section>`; }).join('')}
      <p class="about">Впишите свою форму, если здесь исключение, она станет красной. Пустое поле вернёт форму по правилу. Оценка условная: она снижается за совпавшие и слишком длинные слова и за понятия, которые никак не назвать.</p>`;
  }

  // ---------- живая фонология ----------
  // Все формы, на которых можно показать процесс: предложение, таблицы нескольких слов и производные
  function samples(s) {
    const out = [], add = (m, k) => { for (const x of cut(m)) out.push(x); };
    for (const k of ['dog', 'see', 'big', 'cat', 'house', 'man', 'sw54', 'sw77', 'sw65', 'sw20', 'sw75']) { for (const c of cells(tables(s, k)).slice(0, 24)) add(c.m); }
    for (const d of derived(s)) if (d.m) add(d.m);
    for (const [k] of WORDS()) add([[word(s, k), '', true]]);
    return out;
  }
  let sampleFor = '', sampleList = [];
  function effect(id) {
    const s = st(), key = JSON.stringify([s.ch, s.lex, s.fm, s.wf, s.ph, s.sy, s.tn, s.sh]); if (key !== sampleFor) { sampleFor = key; sampleList = samples(s); }
    const seen = new Set(), out = []; let n = 0;
    if (id === 'sandhi' || id === 'liais' || id === 'mutat') {
      const w = buildSentence(s.ch, A.lexNow(), 'pos').words, a = speak(w, s, []), b = speak(w, s, [id]);
      a.forEach((z, i) => { const x = wordOf(z), y = wordOf(b[i]); if (x !== y && !seen.has(x)) { seen.add(x); n++; if (out.length < 3) out.push([x, y]); } });
    }
    for (const m of sampleList) {
      const e = env(s, []), a = wordOf(pronounce(m, e)), b = wordOf(pronounce(m, { ...e, procs: [id] }));
      if (a !== b && !seen.has(a)) { seen.add(a); n++; if (out.length < 3) out.push([m.map(x => x[0]).join('-'), b]); }
    }
    return { n, out };
  }
  const WHY = { harm: 'Нужны аффиксы и гласные обоих рядов: например, a и e, u и y.', umlaut: 'Нужен аффикс с i и гласный вроде e или ø в наборе.', reduc: 'Нужно ударение: выберите его место выше.', devoic: 'Нужны слова на звонкий согласный: b, d, ɡ, z.', assim: 'Нужно, чтобы рядом встретились глухой и звонкий.', nasal: 'Нужно, чтобы n или m стояли перед другим согласным.', palat: 'Нужны k, t, s или другой согласный перед i и e.', lenit: 'Нужны взрывные между гласными.', mutat: 'Нужны приставки, предлоги или артикли перед словом.', grad: 'Нужны закрытые слоги после p, t, k.', epen: 'Нужны скопления согласных, которых слог не допускает.', elis: 'Нужно, чтобы на стыке частей встретились два гласных.', sandhi: 'Нужны тоны и хотя бы одно правило ниже.', liais: 'Нужно, чтобы слово на гласный шло после слова на гласный.' };
  const effectHtml = id => { const e = effect(id); return e.n ? `<span class="fxs">В вашем языке: ${e.out.map(([a, b]) => `<b class="ipa">${esc(a)}</b> → <b class="ipa">${esc(b)}</b>`).join(', ')}${e.n > 3 ? ` и ещё ${e.n - 3}` : ''}</span>` : `<span class="fxs no">В ваших словах пока не проявится. ${WHY[id]}</span>`; };
  const procList = () => window.PROCESSES.map(p => { const s = st(), on = s.proc.includes(p.id); return `<label class="o${on ? ' on' : ''}"><input type="checkbox" data-proc="${p.id}" id="proc-${p.id}"${on ? ' checked' : ''}><span class="l">${p.title}</span><span class="g">${esc(p.about)}</span><span class="e"><em>${esc(p.ex[0])}:</em> ${esc(p.ex[1])}</span>${effectHtml(p.id)}</label>${p.id === 'sandhi' && on ? `<div class="sub2" role="group" aria-label="Правила тонов">${SANDHI.map(r => `<label class="o${s.sh.includes(r.id) ? ' on' : ''}"><input type="checkbox" data-sandhi="${r.id}" id="sh-${r.id}"${s.sh.includes(r.id) ? ' checked' : ''}><span class="l">${r.title}</span><span class="g">${r.about}</span><span class="e">${r.ex[0] ? `<em>${r.ex[0]}:</em> ` : ''}${r.ex[1]}</span></label>`).join('')}</div>` : ''}`; }).join('');
  function stressPart() {
    const s = st(), l = ['dog', 'man', 'cat', 'house', 'sw20', 'sw77'].map(k => word(s, k)), ok = hasStress(s);
    return `<h3 class="sub" id="stress">Ударение в словах</h3>${ok ? `<p class="about">Знак ˈ стоит перед ударным слогом. ${s.ch['14A'] === 1 && !(s.ch['15A'] < 7) ? 'Место непредсказуемо, поэтому у каждого слова оно своё.' : 'Место определяют ваши ответы об ударении.'} С аффиксами оно может сдвинуться.</p><ul class="tex">${l.map(w => { const z = soundsOf(w, listOf(s)), e = z.length && affix(s, 1)('pl') ? [...z, ...soundsOf(affix(s, 1)('pl'), listOf(s))] : z; return `<li><b class="ipa">${esc(sayWord(z, s.ch))}</b><small class="ipa">${esc(sayWord(e, s.ch))}</small></li>`; }).join('')}</ul>` : '<p class="about">Ответьте выше, где стоит ударение, и оно появится в словах и под предложением.</p>'}`;
  }
  function shapePart() {
    const s = st(), l = listOf(s), C = consonants(l), p = s.sy || shapeFor(level(s), l), bad = Object.entries(s.lex).filter(([k, w]) => w && w !== '∅' && !BASE.includes(k)).map(([k, w]) => [w, badShape(w, l, p)]).filter(x => x[1].length);
    if (s.ph.length < 5) return '<h3 class="sub" id="shape">Какие звуки где стоят</h3><p class="about">Сначала выберите звуки в разделе <a href="#fonet">«Фонетика»</a>.</p>';
    const btns = (k, f) => `<div class="chips">${C.map(c => `<button data-${k}="${c}" aria-pressed="${f(c)}">${c}</button>`).join('')}</div>`;
    return `<h3 class="sub" id="shape">Какие звуки где стоят</h3><p class="about">Уточняет ответ о сложности слога. По этим правилам придумываются слова.</p>
      <h4>Может начинать слог</h4>${btns('ons', c => !p.s.includes(c))}<h4>Может заканчивать слог</h4>${btns('cod', c => p.e.includes(c))}<p class="about">В японском закрывает слог почти только n, в финском слова кончаются на n, s, t, l, r, а в гавайском закрытых слогов нет совсем.</p>
      <h4>Группы согласных</h4><div class="chips wide">${CLUSTERS.map(([id, t]) => `<button data-clu="${id}" aria-pressed="${p.cl.includes(id)}">${t}</button>`).join('')}<button data-need="1" aria-pressed="${p.need}">слово не может начинаться с гласного</button></div>
      <p class="${bad.length ? 'cond' : 'about'}" role="status">${bad.length ? `Не подходят под правила: ${plural(bad.length, 'слово', 'слова', 'слов')}, например <b class="ipa">${esc(bad[0][0])}</b> (${esc(bad[0][1][0])}).` : 'Все слова подходят под эти правила.'}</p>
      <div class="row"><button id="phwords">Придумать слова заново</button>${s.sy ? '<button id="shback">Вернуть обычные правила</button>' : ''}</div>`;
  }
  const phonology = () => `<div id="live">${stressPart()}${shapePart()}<h3 class="sub">Звуковые процессы</h3><p class="lead">Отметьте процесс, и он начнёт менять слова: под предложением наверху появится произношение, а в таблицах форм – чередования. Процентов здесь нет: сопоставимых подсчётов по языкам мира для этих явлений не существует.</p><fieldset aria-label="Звуковые процессы">${procList()}</fieldset></div>`;
  function redoLive(sel) { const b = $('live'), e = document.activeElement?.closest?.('#live') ? sel : null, y = sel && document.querySelector(sel)?.getBoundingClientRect().top; if (!b) return A.draw(true); b.outerHTML = phonology(); const n = sel && document.querySelector(sel); if (n) { if (y != null) scrollBy({ top: n.getBoundingClientRect().top - y, behavior: 'instant' }); if (e) n.focus({ preventScroll: true }); } A.drawNav(); A.drawSentence(); }

  // ---------- история ----------
  let histShow = 'all';
  const COMMON = ['dog', 'man', 'cat', 'house', 'see', 'sw48', 'sw40', 'sw38', 'sw55', 'sw54', 'sw61', 'sw65', 'sw70', 'sw71', 'sw75', 'sw92', 'sw100', 'big', 'sw97'];
  const haveWords = s => A.swRows(s).filter(([k]) => s.lex[k]);
  function histData(s) {
    const lines = ruleLines(s.hi), errs = checkRules(lines), l = listOf(s), hits = lines.map(() => []), src = haveWords(s).length > 20 ? haveWords(s) : A.swRows(s);
    const rows = src.map(([k, t]) => { const w = word(s, k), e = evolve(w, lines, l, s.ch); e.steps.forEach(([i, x], n) => hits[i].push([n ? e.steps[n - 1][1] : NFC(w), x])); return { k, t, w: NFC(w), n: NFC(e.w), e }; });
    return { lines, errs, hits, rows };
  }
  const realOf = c => c.real.map(([a, b, note]) => `<li><b class="ipa">${esc(a)}</b> → <b class="ipa">${esc(b)}</b><small>${esc(note)}</small></li>`).join('');
  function resultHtml(s) {
    const d = histData(s); if (!d.lines.length) return '<p class="empty">Добавьте набор выше или впишите правило, и здесь появится новый вид слов.</p>';
    const ch = d.rows.filter(r => r.w !== r.n), by = {}; for (const r of d.rows) if (r.n) (by[r.n] ||= []).push(r);
    const old = {}; for (const r of d.rows) (old[r.w] ||= []).push(r);
    const homo = Object.entries(by).filter(([, l]) => new Set(l.map(r => r.w)).size > 1), gone = d.rows.filter(r => !r.n);
    return `<ol class="rules">${d.lines.map((x, i) => (/[>→]/.test(x) ? `<li${d.errs[i] ? ' class="err"' : ''}><code>${esc(x)}</code><small>${d.errs[i] ? esc(d.errs[i]) : d.hits[i].length ? `${plural(d.hits[i].length, 'слово', 'слова', 'слов')}: ${d.hits[i].slice(0, 3).map(([a, b]) => `<span class="ipa">${esc(a)} → ${esc(b)}</span>`).join(', ')}` : 'ни одного слова: в ваших словах нет таких звуков или такого места'}</small></li>` : `<li class="note">${esc(x)}</li>`)).join('')}</ol>
      ${needStress(d.lines) && !hasStress(s) ? `<p class="cond">Эти правила зависят от ударения, а его место не выбрано, поэтому все гласные считаются безударными. <a href="#${byId['14A'].sec}" data-go="14A">Выбрать ударение</a></p>` : ''}
      <h3 class="g">Слова до и после</h3><p>Изменилось ${ch.length} из ${d.rows.length}.${homo.length ? ` Стали одинаковыми: ${homo.slice(0, 4).map(([w, l]) => `<b class="ipa">${esc(w)}</b> (${l.map(r => esc(r.t)).join(', ')})`).join('; ')}${homo.length > 4 ? ` и ещё ${homo.length - 4}` : ''}.` : ''}${gone.length ? ` <b>Исчезли целиком: ${gone.map(r => esc(r.t)).join(', ')}.</b>` : ''}</p>
      <div class="row"><label>Показать <select id="hshow"><option value="all">все слова</option><option value="ch"${histShow === 'ch' ? ' selected' : ''}>только изменившиеся</option></select></label></div>
      <ol class="hw">${(histShow === 'ch' ? ch : d.rows).map(r => `<li><small>${esc(r.t)}</small><span class="ipa">${esc(r.w)}</span> → <b class="ipa${r.w !== r.n ? ' new' : ''}">${esc(r.n || '∅')}</b></li>`).join('')}</ol>`;
  }
  function family() {
    const all = A.projects(), id = all.cur, up = x => { const seen = []; while (x && !seen.includes(x.id)) { seen.push(x.id); const p = all.list.find(y => y.id === x.st.par); if (!p) break; x = p; } return x; };
    const me = all.list.find(x => x.id === id), root = me && up(me); return root ? all.list.filter(x => up(x) === root) : [];
  }
  function familyHtml() {
    const l = family(); if (l.length < 2) return '';
    const S0 = l.slice(0, 6), st2 = x => (x.id === A.projects().cur ? st() : x.st), rows = A.swRows(st()).filter(([k]) => S0.every(x => st2(x).lex[k]));
    if (!rows.length) return '';
    // Соответствия первых согласных между первыми двумя языками семьи
    const a = st2(S0[0]), b = st2(S0.find(x => x.id === A.projects().cur && x !== S0[0]) || S0[1]), cnt = {};
    for (const [k] of rows) { const p = soundsOf(a.lex[k], listOf(a))[0], q = soundsOf(b.lex[k], listOf(b))[0]; if (p && q && !p.v) (cnt[`${p.s} : ${q.v ? '∅' : q.s}`] ||= []).push(k); }
    const top = Object.entries(cnt).filter(([k]) => k.split(' : ')[0] !== k.split(' : ')[1]).sort((x, y) => y[1].length - x[1].length).slice(0, 8);
    return `<h3 class="g">Сравнить языки семьи</h3><p class="about">По таким таблицам лингвисты доказывают родство: важны не похожие слова, а соответствия, которые повторяются.</p>
      ${top.length ? `<p>Соответствия в начале слова, ${esc(S0[0].st.name || 'без названия')} : ${esc(b.name || 'без названия')}: ${top.map(([k, v]) => `<b class="ipa">${esc(k)}</b> (${plural(v.length, 'слово', 'слова', 'слов')})`).join(', ')}.</p>` : ''}
      <details class="none"><summary>Таблица: ${plural(rows.length, 'слово', 'слова', 'слов')}, ${plural(S0.length, 'язык', 'языка', 'языков')}</summary><div class="scrollx"><table class="forms"><thead><tr><td></td>${S0.map(x => `<th scope="col">${esc(st2(x).name || 'Без названия')}</th>`).join('')}</tr></thead><tbody>${rows.map(([k, t]) => `<tr><th scope="row">${esc(t)}</th>${S0.map(x => `<td class="ipa">${esc(st2(x).lex[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  }
  function drawHist() {
    const s = st();
    $('view').innerHTML = `<h2>История звуков</h2><p class="lead">Со временем звуки меняются сразу во всех словах, где для этого есть условия. Соберите цепочку таких изменений, и из вашего языка получится его потомок. Один предок с разными цепочками даёт целую семью.</p>
      ${parentHtml(false)}
      ${haveWords(s).length > 20 ? '' : '<p class="cond">Слов в языке пока нет, правила показаны на образцах. <button id="swmake2">Придумать 100 слов</button></p>'}
      <h3 class="g">Как это было на самом деле</h3><p class="about">Каждый набор взят из истории настоящих языков, и настоящие слова рядом выведены этими же правилами. Запись упрощена: показано только то, что меняет набор.</p>
      ${CHANGES.map(c => `<details class="chg"><summary><b>${c.title}</b><small>${c.when}</small></summary><p>${c.about}</p><ul class="real">${realOf(c)}</ul><p class="rl">${c.rules.map(r => `<code>${esc(r)}</code>`).join('')}</p><div class="row"><button data-addch="${c.id}">Применить к моему языку</button></div></details>`).join('')}
      <details class="chg"><summary><b>Отдельные изменения</b><small>можно добавить по одному</small></summary><ul class="single">${SINGLE.map(([r, t, ex], i) => `<li><div><b>${t}</b><small>${esc(ex)}</small><code>${esc(r)}</code></div><button data-addone="${i}">Добавить</button></li>`).join('')}</ul></details>
      <h3 class="g">Правила вашего языка</h3><label>По одному в строке, сверху вниз от древних к новым<textarea id="rules" spellcheck="false" autocapitalize="off" rows="8" placeholder="p > b / V_V">${esc(s.hi)}</textarea></label>
      <div class="row"><button id="hclear"${s.hi ? '' : ' disabled'}>Убрать все правила</button></div>
      <details class="none"><summary>Как писать правила</summary><div class="about"><p><code>p &gt; b / V_V</code> читается так: p становится b между гласными. После знака / стоит место звука: _ – сам звук, # – край слова. После ! можно указать исключение: <code>t &gt; s / _i ! s_</code>.</p>
        <ul><li>V – любой гласный, C – согласный, N – носовой, P – взрывной, F – щелевой, L – плавный, E – передний гласный или j, A – непередний гласный, B – звонкий шумный, T – глухой шумный</li><li><code>[p t k] &gt; [b d ɡ]</code> меняет каждый звук на соответствующий</li><li><code>h &gt; ∅</code> – звук исчезает, вместо ∅ можно написать 0</li><li><code>V &gt; +ː</code> удлиняет, <code>Vː &gt; -ː</code> сокращает</li><li><code>'a</code> – ударный a, <code>~a</code> – безударный</li><li>строка без знака &gt; считается заметкой</li></ul></div></details>
      <div id="hres">${resultHtml(s)}</div>
      ${makePart()}
      ${familyHtml()}`;
  }
  // ---------- история грамматики ----------
  const NAMES = Object.fromEntries([...Object.values(LEX).flat(), ...MORE_AFFIXES, ...SWADESH, ...STEMS, ...PRON_AFFIXES].map(x => [x[0], x[1]]));
  // Доступ к словам копии языка o; log – какие слова и показатели появились: [что, форма, откуда]
  const words2 = (o, log) => {
    let src = null;
    const used = () => new Set([...log.map(x => x[1]), ...['this', 'the', 'not', 'in', 'pl', 'acc', 'gen', 'loc', 'pst', 'pfv', 's3', 'o3'].map(k => o.lex[k])].map(x => NFC(x || '')));
    const H = {
      get: k => word(o, k), aff: k => { src = `бывший ${NAMES[k]} падеж`; return affix(o, 1)(k); },
      // Служебное слово произносят слабее, и от него остаётся слог
      short: k => {
        const w = word(o, k), z = soundsOf(w, listOf(o)), v = z.map((p, i) => (p.v && !p.u ? i : -1)).filter(i => i >= 0), n = v.length, cons = i => (i > 0 && !z[i - 1].v ? i - 1 : i);
        src = `из «${NAMES[k] || k}» ${NFC(w)}`; if (!n) return w;
        const opt = n > 1 ? [z.slice(cons(v[n - 1])), z.slice(cons(v[n - 1]), v[n - 1] + 1), z.slice(0, v[0] + 1), z] : [z.slice(0, v[0] + 1), z], u = used();
        return wordOf(opt.find(x => !u.has(NFC(wordOf(x)))) || opt[0]);
      },
      setLex: (k, w) => { log.push([NAMES[k], NFC(w), src]); o.lex[k] = w; o.auto = o.auto.filter(x => x !== k); src = null; },
      setAff: (k, w) => { log.push([NAMES[k], NFC(w), src]); if (BASE.includes(k)) o.lex[k] = w; for (let t = BASE.includes(k) ? 2 : 1; t <= 3; t++) o.fm.a[`${t}|${k}`] = w; for (const n of NUMS2) for (let t = 1; t <= 3; t++) delete o.fm.a[`${t}|${k}.${n}`]; src = null; },
      tell: (id, t, w, from) => { log.push([t, NFC(w), from]); if (id === '39A') o.lex.sw101 = w; if (!o.notes[id]) o.notes[id] = `${t}: ${NFC(w)}`; },
      settle: A.putCh
    };
    return H;
  };
  // Проходит цепочку изменений на копии языка
  function grow(s = st(), ids = s.gi) {
    const o = JSON.parse(JSON.stringify(s)), steps = []; o.sample = false;
    for (const [k] of Object.values(LEX).flat()) o.lex[k] = NFC(word(s, k));
    for (const id of ids) { const lex = { ...o.lex }, r = gramStep(o, id, words2); if (!r) continue; if (!r.why) Object.assign(r, { a: buildSentence(r.was, lex, r.c.show || 'pos').words, b: buildSentence(r.now, o.lex, r.c.show || 'pos').words }); steps.push({ ...r, id }); }
    return { o, steps };
  }
  const label = (id, v) => (v == null ? 'не решено' : A.valOf(byId[id], v)?.label || 'вопрос не нужен');
  const phrase = l => l.map(w => plain(w.m)).join(' '), glossed = l => l.map(w => w.m.map(x => x[1]).filter(Boolean).join('-')).join(' ');
  const diffs = (a, b, skip = {}) => Object.keys(byId).filter(id => a[id] !== b[id] && !(id in skip));
  const diffLi = (id, a, b) => `<li><b>${esc(byId[id].title)}</b><small>${esc(label(id, a[id]))} → ${esc(label(id, b[id]))}</small></li>`;
  function gramResult(g) {
    if (!g.steps.length) return '<p class="empty">Добавьте путь или отдельное изменение выше, и здесь появится, что с ним станет с вашим языком.</p>';
    return `<ol class="gsteps">${g.steps.map((r, i) => {
      const head = `<div class="ghead"><b>${i + 1}. ${esc(r.c.title)}</b><button data-gdel="${i}" aria-label="Убрать: ${esc(r.c.title)}">Убрать</button></div>`;
      if (r.why) return `<li>${head}<p class="cond">Не сработает: ${esc(r.why[0].toLowerCase() + r.why.slice(1))}</p></li>`;
      const main = Object.keys(r.to).filter(id => r.was[id] !== r.now[id]), rest = diffs(r.was, r.now, r.to), pa = phrase(r.a), pb = phrase(r.b);
      return `<li>${head}<ul class="real">${main.map(id => diffLi(id, r.was, r.now)).join('')}</ul>
        ${r.log.length ? `<p>${r.log.map(([t, w, f]) => `${esc(t)}: <b class="ipa">${esc(w)}</b>${f ? ` <small>${esc(f)}</small>` : ''}`).join('<br>')}</p>` : ''}
        ${pa === pb ? '<p class="about">В предложении-образце этого не видно: в нём нет подходящей формы.</p>' : `<p class="gph"><span class="ipa">${esc(pa)}</span><b class="ipa">${esc(pb)}</b><small>${esc(glossed(r.b))}</small></p>`}
        ${rest.length ? `<details class="none"><summary>Заодно изменилось: ${plural(rest.length, 'ответ', 'ответа', 'ответов')}</summary><ul class="real">${rest.map(id => diffLi(id, r.was, r.now)).join('')}</ul></details>` : ''}</li>`;
    }).join('')}</ol>`;
  }
  const share = (id, v) => { const x = A.stat(byId[id]); return x.n && x.c[v] != null ? `${byId[id].title}: ${label(id, v)} – ${A.pct(x.c[v], x.n)} ${x.group ? 'языков вашего типа' : 'языков'}` : ''; };
  let gopen = '';
  function makePart() {
    const s = st(), n = ruleLines(s.hi).filter(x => /[>→]/.test(x)).length, m = grow().steps.filter(r => !r.why).length, w = [m && plural(m, 'изменение грамматики', 'изменения грамматики', 'изменений грамматики'), n && plural(n, 'звуковое правило', 'звуковых правила', 'звуковых правил')].filter(Boolean);
    return `<div id="hchild"><h3 class="g">Сделать потомка</h3><p>${w.length ? `В потомка войдут ${w.join(' и ')}.` : 'Пока нечего менять: добавьте звуковые правила или изменения грамматики.'} Сначала меняется грамматика, потом звуки, поэтому новые окончания тоже успеют измениться. Нынешний язык останется в списке <a href="#yazyki">«Мои языки»</a>.</p>
      <p>${n ? `У ${COMMON.length} самых частых слов сохранятся чередования, которые дали звуковые изменения: так в языках и появляются исключения. ` : ''}Звуки меняются на странице <a href="#istoria">«История звуков»</a>, грамматика – на странице <a href="#istgram">«История грамматики»</a>.</p>
      <div class="row"><label>Название потомка <input id="hname" maxlength="60" value="${esc((s.name || 'Язык') + ' II')}" autocomplete="off"></label><button id="hmake"${w.length ? '' : ' disabled'}>Создать потомка</button></div></div>`;
  }
  function parentHtml(more) {
    const s = st(), par = A.projects().list.find(x => x.id === s.par); if (!s.par && !s.pn) return '';
    const d = more && par ? diffs(par.st.ch, s.ch).filter(id => !A.quiet(id)) : [];
    return `<p>Предок этого языка: ${par ? `<button class="link" data-popen="${par.id}">${esc(par.st.name || 'Без названия')}</button>` : esc(s.pn || 'не сохранён')}.</p>
      ${more && s.gp.length ? `<p>Пройдено: ${s.gp.map(id => esc(gChange(id).title.toLowerCase())).join('; ')}.</p>` : ''}
      ${d.length ? `<details class="none"><summary>Чем грамматика отличается от предка: ${plural(d.length, 'ответ', 'ответа', 'ответов')}</summary><ul class="real">${d.map(id => diffLi(id, par.st.ch, s.ch)).join('')}</ul></details>` : ''}`;
  }
  function drawGram() {
    const s = st(), g = grow(), now = g.o.ch, sounds = id => CHANGES.find(c => c.id === id);
    $('view').innerHTML = `<h2>История грамматики</h2><p class="lead">Окончания стираются, отдельные слова превращаются в новые окончания, порядок слов закрепляется или меняется. Соберите цепочку таких изменений, и ваш язык пройдёт дорогу настоящих языков.</p>
      ${parentHtml(true)}
      <h3 class="g">Пути настоящих языков</h3><p class="about">Каждый путь – готовая цепочка. Шаги, для которых в вашем языке нет условий, пропускаются.</p>
      ${GPATHS.map(p => `<details class="chg" data-gc="p-${p.id}"${gopen === 'p-' + p.id ? ' open' : ''}><summary><b>${p.title}</b><small>${plural(p.steps.length, 'шаг', 'шага', 'шагов')}</small></summary><p>${p.about}</p><ol class="gway">${p.steps.map(id => `<li>${gChange(id).title}</li>`).join('')}</ol>
        <div class="row"><button data-gpath="${p.id}">Пройти этот путь</button>${p.snd.length ? `<button data-gpath="${p.id}" data-snd="1">Пройти вместе со звуками</button>` : ''}</div>${p.snd.length ? `<p class="about">Вместе со звуками добавятся правила: ${p.snd.map(id => sounds(id).title).join(', ')}.</p>` : ''}</details>`).join('')}
      <h3 class="g">Отдельные изменения</h3><p class="about">Примеры взяты из истории настоящих языков. Доступность считается с учётом уже собранной цепочки.</p>
      ${GGROUPS.map(([k, t]) => `<h4>${t}</h4>${GCHANGES.filter(c => c.g === k).map(c => { const why = c.need(now), to = why ? {} : c.to(now);
        return `<details class="chg${why ? ' shut' : ''}" data-gc="${c.id}"${gopen === c.id ? ' open' : ''}><summary><b>${c.title}</b><small>${c.when}${why ? `. ${why}` : ''}</small></summary><p>${c.about}</p><ul class="real">${realOf(c)}</ul>
          ${why ? '' : `<p class="about">Станет: ${Object.entries(to).slice(0, 2).map(([id, v]) => share(id, v)).filter(Boolean).map(esc).join('; ')}.</p>`}
          <div class="row"><button data-gadd="${c.id}"${why ? ' disabled' : ''}>Добавить в цепочку</button></div></details>`; }).join('')}`).join('')}
      <h3 class="g" id="gchain">Цепочка вашего языка</h3><p class="about">Сверху вниз, от древних изменений к новым. Сам язык не меняется, пока вы не создадите потомка.</p>
      ${gramResult(g)}
      <div class="row"><button id="gclear"${s.gi.length ? '' : ' disabled'}>Убрать все изменения</button></div>
      ${makePart()}`;
  }
  function gramAdd(ids, snd = []) {
    const s = st(), list = [...s.gi]; let skip = 0;
    const { o } = grow();
    for (const id of ids) { const r = list.length < 40 ? gramStep(o, id, words2) : null; if (r && !r.why) list.push(id); else skip++; }
    const n = list.length - s.gi.length, sets = snd.map(id => CHANGES.find(c => c.id === id)).filter(c => !ruleLines(s.hi).includes(c.title));
    if (n || sets.length) A.change(() => { const x = st(); x.gi = list; if (sets.length) x.hi = [x.hi.trim(), ...sets.flatMap(c => [c.title, ...c.rules])].filter(Boolean).join('\n').slice(0, 4000); x.sample = false; });
    drawGram(); A.drawNav(); if (n) $('gchain').scrollIntoView({ block: 'start' });
    toast(n || sets.length ? `Добавлено шагов: ${n}.${skip ? ` Пропущено: ${skip}, для них нет условий.` : ''}${sets.length ? ' Звуковые правила тоже добавлены.' : ''}` : 'Ни один шаг не подходит к вашему языку: для них нет условий.');
  }
  const sideOf = (s, k) => { const c = s.ch, cs = k.split('.')[0].replace('dir1', 'dir'); return k === 'pl' || k === 'du' ? c['33A'] === 1 && k === 'pl' : CASES[cs] ? c['51A'] === 2 || c['51A'] === 7 : /^(pst|pfv|fut)/.test(k) ? c['69A'] === 1 : /^pos/.test(k) ? c['57A'] === 1 : k.startsWith('w_') ? wayOf(s, DGROUPS.find(g => 'w_' + g.id === k)) === 'pre' : k === 'qa' || k === 'cmp' ? false : c['26A'] >= 5; };
  function makeChild(name) {
    const cur0 = st(), grown = grow(cur0), s = cur0.gi.length ? grown.o : cur0, lines = ruleLines(s.hi), snd = lines.some(x => /[>→]/.test(x)), l = listOf(s), o = JSON.parse(JSON.stringify(s)), ev = w => evolve(w, lines, l, s.ch).w, info = { gone: [], odd: 0, gram: grown.steps.filter(x => !x.why).map(x => x.id) };
    // Аффикс живёт только вместе со словом, поэтому меняем его в составе слова и потом отделяем
    const stems = COMMON.slice(0, 11).map(k => word(s, k)), part = (k, a) => {
      if (!a || a === '∅') return a;
      const pre = sideOf(s, k), n = {};                  // после разных корней аффикс может измениться по-разному: берём самый частый вид
      for (const stem of stems) { const r = wordOf(evolve(pre ? [[a], [stem]] : [[stem], [a]], lines, l, s.ch).z.filter(p => p.m === (pre ? 0 : 1))); n[r] = (n[r] || 0) + 1; }
      const r = Object.entries(n).sort((x, y) => y[1] - x[1])[0][0]; if (!r) info.gone.push(k); return r || '∅';
    };
    for (const [k] of [...LEX.words, ...LEX.small]) o.lex[k] = ev(word(s, k)) || word(s, k);
    for (const [k] of haveWords(s)) o.lex[k] = ev(s.lex[k]) || s.lex[k];
    for (const k of BASE) o.lex[k] = part(k, affix(s, 1)(k));
    o.fm.a = {}; for (let t = 1; t <= Math.max(s.fm.n, s.fm.v); t++) for (const k of t > 1 ? [...new Set([...BASE, ...KEYS])] : KEYS.filter(k => !BASE.includes(k))) o.fm.a[`${t}|${k}`] = part(k, affix(s, t)(k));
    for (const [k] of PRON_AFFIXES) o.fm.a['1|' + k] = part(k, affix(s, 1)(k));
    for (const [k] of STEMS) o.fm.a['1|' + k] = ev(affix(s, 1)(k)) || affix(s, 1)(k);
    for (const k in s.wf.w) o.wf.w[k] = ev(s.wf.w[k]) || s.wf.w[k];
    for (const g of DGROUPS) o.wf.c[g.id] = wayOf(s, g);
    for (const [k] of WORDS()) o.fm.t[k] = typeFor(s, k);
    o.auto = []; o.name = name; o.par = A.projects().cur; o.pn = s.name; o.hi = ''; o.hp = lines.join('\n'); o.gi = []; o.gp = info.gram; o.sample = false;
    if (!snd) return { child: A.clean(o), info };
    o.sy = null; o.fm.w = {};
    // Набор звуков: всё, что осталось в словах, и то, что в словах не встречалось
    const was = new Set(), now = new Set(), see = (w, set) => { for (const p of soundsOf(w, [...l, ...PLAIN])) set.add(p.s); };
    for (const [k, w] of Object.entries(o.lex)) { see(w, now); see(word(s, k) || '', was); }
    for (const w of Object.values(o.fm.a)) see(w, now);
    const known = PH_LIST.map(p => p.s); o.ph = [...new Set([...now, ...l.filter(x => !was.has(x) && lines.every(r => !r.includes(x)))])].filter(x => known.includes(x));
    if (!s.ph.length) o.ph = [...now].filter(x => known.includes(x));
    for (const id in deriveSounds(l)) delete o.ch[id];
    // Тоны могли появиться или измениться
    const T = new Set(Object.values(o.lex).flatMap(w => parseTones(w, []).map(p => p.t).filter(Boolean)));
    if (T.size && !A.toned(s)) { o.tn = [...T]; o.ch['13A'] = T.size > 2 ? 3 : 2; delete o.im['13A']; o.tw = 'syl'; } else if (T.size) { o.tn = [...new Set([...s.tn, ...T])]; o.ch['13A'] = o.tn.length > 2 ? 3 : 2; }
    const roots = Object.entries(o.lex).filter(([k]) => !BASE.includes(k)).map(x => x[1]), lv = [1, 2, 3].find(v => roots.filter(w => badShape(w, o.ph, shapeFor(v, o.ph)).length).length < roots.length * 0.1) || 3;
    o.ch['12A'] = lv; delete o.im['12A'];
    const child = A.clean(o);
    // Чередования у частых слов: форму целиком меняем по правилам и сравниваем с той, что дают новый корень и новый аффикс
    for (const k of COMMON) {
      const old = Object.fromEntries(cells(tables(s, k)).map(c => [c.id, c])), odd = {};
      for (const c of cells(tables(child, k))) { const p = old[c.id]; if (!p) continue; const full = own(s, k, c.id) || null, w = NFC(cut(full ? [[full, '', true]] : p.m).map(x => evolve(x.map(y => [y[0]]), lines, l, s.ch).w).join(' ')); if (w && w !== plain(c.m)) { odd[c.id] = w; info.odd++; } }
      if (Object.keys(odd).length) child.fm.w[k] = odd;
    }
    return { child, info };
  }

  // ---------- мои языки ----------
  let kill = null;
  function drawProjects() {
    const all = A.projects(), kids = id => all.list.filter(x => (x.st.par || '') === id), ids = new Set(all.list.map(x => x.id)), done = new Set();
    const line = (x, deep) => { if (done.has(x.id)) return ''; done.add(x.id); const s = x.id === all.cur ? st() : x.st, n = Object.keys(s.ch).length, w = Object.keys(s.lex).filter(k => s.lex[k]).length, on = x.id === all.cur;
      return `<li class="pj${on ? ' on' : ''}" style="--d:${Math.min(deep, 4)}"><div><b>${esc(s.name || 'Без названия')}</b><small>${on ? 'открыт сейчас; ' : ''}${deep ? 'потомок; ' : ''}${plural(n, 'признак', 'признака', 'признаков')}, ${plural(s.ph.length, 'звук', 'звука', 'звуков')}, ${plural(w, 'слово', 'слова', 'слов')}${x.at ? `; изменён ${new Date(x.at).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}</small></div>
        <div class="acts2">${on ? '' : `<button data-popen="${x.id}">Открыть</button>`}<button data-pcopy="${x.id}">Копия</button><button data-psave="${x.id}">Сохранить файл</button>${all.list.length > 1 ? `<button data-pkill="${x.id}"${kill === x.id ? ' class="sure"' : ''}>${kill === x.id ? 'Точно удалить?' : 'Удалить'}</button>` : ''}</div></li>` + kids(x.id).map(y => line(y, deep + 1)).join(''); };
    $('view').innerHTML = `<h2>Мои языки</h2><p class="lead">Каждый язык хранится отдельно, переключайтесь между ними сколько угодно. Потомки стоят под своим предком.</p>
      <div class="row"><button id="pnew">Новый язык</button><a class="btn" href="#start">Быстрый старт</a></div>
      <ul class="pjs">${all.list.filter(x => !ids.has(x.st.par)).map(x => line(x, 0)).join('')}${all.list.map(x => line(x, 0)).join('')}</ul>
      <h3 class="g">Файлы</h3><p>Языки хранятся только ${window.OFFLINE ? 'в этом приложении' : 'в этом браузере'}. Файл пригодится, чтобы не потерять работу или открыть её на другом устройстве.</p>
      <div class="row"><button data-psave="all">Сохранить все языки в файл</button><label class="btn file">Открыть файл<input type="file" id="pfile" accept=".json,application/json,text/plain"></label></div>`;
  }
  const fileName = t => (t.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/^[. ]+/, '').trim() || 'Конланг');
  function saveJson(id) {
    const all = A.projects(), l = id === 'all' ? all.list : all.list.filter(x => x.id === id);
    const data = JSON.stringify({ conlang: 1, langs: l.map(x => ({ id: x.id, st: { ...(x.id === all.cur ? st() : x.st), sample: false } })) });
    A.saveFile(fileName(id === 'all' ? 'Мои языки' : l[0].st.name || 'Без названия') + '.json', new TextEncoder().encode(data), 'application/json');
  }
  async function readFile(f) {
    let o; try { if (f.size > 2e7) throw 0; o = JSON.parse(await f.text()); } catch { return toast('Файл не открылся. Нужен файл, сохранённый этим приложением.'); }
    const l = Array.isArray(o?.langs) ? o.langs : o && o.ch ? [{ st: o }] : [], good = l.slice(0, 100).map(x => ({ id: String(x?.id || ''), st: A.clean(x?.st) })).filter(x => Object.keys(x.st.ch).length || Object.keys(x.st.lex).length || x.st.ph.length);
    if (!good.length) return toast('В файле нет языков.');
    A.addProjects(good); drawProjects(); A.drawNav(); A.drawSentence(); toast(`Добавлено: ${plural(good.length, 'язык', 'языка', 'языков')}. Прежние остались на месте.`);
  }

  // ---------- быстрый старт ----------
  const QUICK = ['type', 'sounds', '12A', '13A', '14A', '81A', '26A', '49A', '98A', '33A', '30A', '37A', '87A', '85A', '102A', '66A', '65A', '112A', 'script', 'end'];
  const LIKE = [['Гавайский', 'мало звуков, одни открытые слоги'], ['Японский', 'пять гласных, простые согласные'], ['Финский', 'долгие гласные, ä, ö, y'], ['Испанский', 'пять гласных, звонкие и глухие пары'], ['Русский', 'твёрдые и мягкие согласные'], ['Арабский (литературный)', 'гортанные и глоточные согласные'], ['Грузинский', 'абруптивные согласные'], ['Хинди', 'придыхательные и ретрофлексные'], ['Суахили', 'преназализованные согласные'], ['Вьетнамский', 'много гласных']];
  const PHONS = { '12A': ['ma, tali', 'mat, pran', 'strat, valks'], '13A': ['ma', 'má – mà', 'má – mā – mà'] };
  let qi = -1, took = [];
  const byName = n => { const i = LANGS.indexOf(n); return A.invOf[i] ? i : -1; };
  const skipQ = q => { if (!byId[q]) return false; return A.shut(q) || A.locked()[q] != null; };
  const answered = q => (q === 'type' ? took.includes('type') : q === 'sounds' ? st().ph.length > 4 : q === 'script' ? !!st().scr : st().ch[q] != null);
  function step(d) { let i = qi + d; while (QUICK[i] && QUICK[i] !== 'end' && skipQ(QUICK[i])) i += d; qi = Math.max(0, Math.min(QUICK.length - 1, i)); drawQuick(); const h = $('view').querySelector('h3'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } const y = $('view').getBoundingClientRect().top; if (y < 0) scrollBy({ top: y - 60, behavior: 'instant' }); }
  const big = (attr, on, title, sub, right = '') => `<button class="qo" ${attr} aria-pressed="${on}"><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${right ? `<i>${right}</i>` : ''}</button>`;
  function drawQuick() {
    const s = st(), head = '<h2>Быстрый старт</h2>';
    if (qi < 0) {
      $('view').innerHTML = `${head}<p class="lead">До двадцати главных вопросов, это несколько минут. Остальное приложение дополнит так, как бывает в настоящих языках, и придумает сто слов. Потом любое решение можно изменить.</p>
        <div class="row"><button id="qnew">Начать новый язык</button>${s.sample ? '' : '<button id="qcur">Продолжить нынешний</button>'}</div><p class="about">${s.sample ? 'Сейчас открыт пример. Он останется в списке «Мои языки».' : `Нынешний язык${s.name ? ` «${esc(s.name)}»` : ''} останется в списке <a href="#yazyki">«Мои языки»</a>.`}</p>`; return;
    }
    const q = QUICK[qi], live = QUICK.filter(x => !skipQ(x)), at = live.indexOf(q) + 1; let title, about = '', body = '';
    if (q === 'type') { title = 'Каким будет язык в целом?'; about = 'Тип задаёт, сколько смысла помещается в одно слово. От него зависят доли в следующих вопросах.'; body = window.TYPES.map(t => big(`data-qv="${t.id}"`, answered(q) && s.type === t.id, t.title, esc(t.short || ''), '')).join('') + big('data-qv=""', answered(q) && !s.type, 'Любой', 'не ограничивать, сравнивать со всеми языками'); }
    else if (q === 'sounds') { title = 'Как он звучит?'; about = 'Возьмите набор звуков похожего языка. Отдельные звуки можно добавить или убрать потом.'; const key = s.ph.join(' '); body = LIKE.map(([n, t]) => [byName(n), n, t]).filter(x => x[0] >= 0).map(([i, n, t]) => { const l = A.sortSounds(A.invOf[i].map(k => PH_LIST[k].s)); return big(`data-qv="${i}"`, l.join(' ') === key, 'Как ' + n.replace(/ \(.*/, '').toLowerCase(), t, plural(l.length, 'звук', 'звука', 'звуков')); }).join('') + `<label class="qsel">Другой язык <select id="qlang"><option value="">выберите</option>${window.KNOWN.filter(i => A.invOf[i]).sort((a, b) => LANGS[a].localeCompare(LANGS[b], 'ru')).map(i => `<option value="${i}">${esc(LANGS[i])}</option>`).join('')}</select></label>`; }
    else if (q === 'script') { title = 'Чем писать?'; about = 'Письменности, которые лучше других подходят к вашим звукам.'; const r = rankScripts(s.ph, s.ch['12A'], s.type === 'r'), w = A.form('dog', 'tavo'), top = r.slice(0, 7), latin = r.find(x => x.sc.code === 'Latn'); if (latin && !top.includes(latin)) top.push(latin); body = top.map(x => { A.scriptFont(x.sc); return big(`data-qv="${x.sc.id}"`, s.scr === x.sc.id, esc(x.sc.title), `«собака»: ${A.wr(esc(A.putIn(w, x.sc, x.map)), x.sc)}`, `${Math.round(x.score <= 1 ? x.score * 100 : x.score)}%`); }).join(''); }
    else if (q === 'end') {
      const n = Object.keys(s.ch).length; title = 'Последнее: имя';
      about = `Решено ${n} признаков. Кнопка ниже дополнит остальные, придумает слова и откроет готовый язык.`;
      body = `<div class="row"><label>Название языка <input id="qname" maxlength="60" value="${esc(s.name)}" autocomplete="off"></label><button id="qnamer">Придумать имя</button></div><div class="row"><button id="qdone" class="main1">Собрать язык</button></div>`;
    } else {
      const f = byId[q], x = A.stat(f), ok = A.allows(q); title = f.title; about = f.about;
      body = f.vals.filter(v => x.c[v.v] && (ok.includes(v.v) || s.ch[q] === v.v)).map(v => big(`data-qv="${v.v}"`, s.ch[q] === v.v, esc(v.label), PHONS[q] ? `например: <span class="ipa">${PHONS[q][v.v - 1] || ''}</span>` : v.ex ? `${v.ex[0] ? `${esc(v.ex[0])}: ` : ''}${esc(v.ex[1])}` : '', A.pct(x.c[v.v], x.n))).join('');
    }
    $('view').innerHTML = `${head}<div class="qbar" role="progressbar" aria-valuemin="1" aria-valuemax="${live.length}" aria-valuenow="${at}"><u style="width:${at / live.length * 100}%"></u></div><p class="qn">Вопрос ${at} из ${live.length}</p>
      <h3 class="qt">${esc(title)}</h3>${about ? `<p class="about">${esc(about)}</p>` : ''}<div class="qos">${body}</div>
      <div class="row qnav"><button id="qback"${qi ? '' : ' disabled'}>Назад</button>${q === 'end' ? '' : `<button id="qany">Решите за меня</button>${answered(q) ? '<button id="qskip">Дальше</button>' : ''}`}</div>${byId[q] && A.stat(byId[q]).group ? '<p class="about">Процент – доля среди языков выбранного типа.</p>' : ''}`;
  }
  function answer(v) {
    const q = QUICK[qi];
    if (q === 'type') { if (!took.includes('type')) took.push('type'); A.change(() => { st().type = v; }); }
    else if (q === 'sounds') A.change(() => A.setSounds(A.invOf[+v].map(k => PH_LIST[k].s)));
    else if (q === 'script') A.setScript(v);
    else { const r = A.change(() => { st().ch[q] = +v; if (q === '12A') st().sy = null; }, q); if (r.more) toast(`Закрыто автоматически: ${plural(r.more, 'вопрос', 'вопроса', 'вопросов')}`); }
    A.drawNav(); A.drawSentence(); step(1);
  }
  function anyAnswer() {
    const q = QUICK[qi], roll = l => { let r = Math.random() * l.reduce((n, x) => n + x[1], 0); for (const [v, w] of l) if ((r -= w) <= 0) return v; return l[0][0]; };
    if (q === 'type') return roll(window.TYPES.map(t => [t.id, t.n]));
    if (q === 'sounds') { const l = window.KNOWN.filter(i => A.invOf[i]); return String(l[Math.floor(Math.random() * l.length)]); }
    if (q === 'script') return rankScripts(st().ph, st().ch['12A'], st().type === 'r')[Math.floor(Math.random() * 4)].sc.id;
    const x = A.stat(byId[q]), ok = A.allows(q); return String(roll(byId[q].vals.filter(v => x.c[v.v] && ok.includes(v.v)).map(v => [v.v, x.c[v.v]])));
  }
  // Имя: слово из звуков языка, записанное русскими буквами
  function namer() {
    const s = st(), w = makeWords(listOf(s), Math.min(2, level(s)), true, [['n', 'words']], [], Math.random, x => x, shapeOf(s)).n, cy = window.SCRIPTS.find(x => x.id === 'cyrl-ru') || window.SCRIPTS.find(x => x.code === 'Cyrl');
    const t = dropTones(writeWord(dropTones(w), cy, fitScript(listOf(s), cy, 2, false, {}).map, listOf(s), {}, null)).replace(/[^а-яё]/gi, ''); return t ? t[0].toUpperCase() + t.slice(1) : 'Новый';
  }

  // ---------- в очерк и Word ----------
  function docForms(big = ['dog', 'see', 'big', 'pron', 'num']) { const s = st(), out = []; for (const k of [...new Set([...big, ...Object.keys(s.fm.w)])].slice(0, 12)) { const t = tables(s, k); if (cells(t).length < 2 && !s.fm.w[k]) continue; out.push([{ pron: 'Местоимения', num: 'Числительные' }[k] || `${WORDS().find(x => x[0] === k)?.[1] || k} (${NFC(word(s, k))})`, t.map(x => ({ title: x.title, cols: x.cols, rows: x.rows.map(r => [r.name, ...r.cells.map(c => (c ? NFC(cellText(k, c)) + (own(s, k, c.id) ? ' *' : '') : '–'))]) }))]); } return out; }
  const docDerived = () => (A.swDone() ? derived().filter(x => x.w).map(x => [x.t[2], [].concat(x.t[3]).map(k => word(st(), k)).join(' + '), x.w]) : []);
  function mdMore() {
    const s = st(), o = [], f = docForms(), d = docDerived();
    if (f.length) { o.push('## Таблицы форм', ''); for (const [t, l] of f) { o.push(`### ${t}`, ''); for (const x of l) o.push(`**${x.title}**`, '', `| | ${x.cols.join(' | ')} |`, `|${' --- |'.repeat(x.cols.length + 1)}`, ...x.rows.map(r => `| ${r.join(' | ')} |`), ''); } if (oddCount(s)) o.push('Звёздочкой отмечены исключения.', ''); }
    if (d.length) o.push('## Производные слова', '', ...d.map(x => `- ${x[0]}: ${x[2]} (от ${x[1]})`), '');
    if (s.pn || s.hp || s.gp.length) o.push('## История', '', `Предок: ${s.pn || 'не назван'}.`, '');
    if (s.gp.length) o.push('Изменения грамматики:', '', ...s.gp.map(id => `- ${gChange(id).title}`), '');
    if (s.hp) o.push('Звуковые изменения:', '', ...ruleLines(s.hp).map(x => `- \`${x}\``), '');
    return o;
  }
  function docMore() {
    const s = st(), o = [], f = docForms(), d = docDerived(), I = t => ({ t, ipa: 1 });
    if (f.length) { o.push(['h1', 'Таблицы форм']); for (const [t, l] of f) { o.push(['h2', t]); for (const x of l) for (let i = 0; i < x.cols.length; i += 4) { const n = x.cols.slice(i, i + 4).length; o.push(['p', [{ t: x.title + (i ? ' (продолжение)' : ''), b: 1 }]], ['table', [28, ...Array(n).fill(72 / n)], ['', ...x.cols.slice(i, i + 4)], x.rows.map(r => [r[0], ...r.slice(1 + i, 1 + i + n).map(I)])]); } } if (oddCount(s)) o.push(['small', 'Звёздочкой отмечены исключения.']); }
    if (d.length) o.push(['h1', 'Производные слова'], ['table', [36, 32, 32], ['Значение', 'Основа', 'Слово'], d.map(x => [x[0], I(x[1]), I(x[2])])]);
    if (s.pn || s.hp || s.gp.length) o.push(['h1', 'История'], ['p', `Предок: ${s.pn || 'не назван'}.`]);
    if (s.gp.length) o.push(['p', 'Изменения грамматики от древних к новым:'], ...s.gp.map((id, i) => ['p', `${i + 1}. ${gChange(id).title}`]));
    if (s.hp) o.push(['p', 'Звуковые изменения от древних к новым:'], ...ruleLines(s.hp).map(x => ['p', I(x)]));
    return o;
  }

  // ---------- события ----------
  function toggle(list, x) { return list.includes(x) ? list.filter(y => y !== x) : [...list, x]; }
  function editShape(fn, sel) { A.change(() => { const s = st(), p = JSON.parse(JSON.stringify(s.sy || shapeFor(level(s), listOf(s)))); fn(p); s.sy = p; s.ch['12A'] = shapeLevel(p); }, '12A'); redoLive(sel); }
  const delBtn = i => document.querySelector(`[data-gdel="${i}"]`);
  function click(b) {
    const d = b.dataset, s = st();
    if (d.fkind) { cur = d.fkind; open = null; drawForms(); document.querySelector(`[data-fkind="${cur}"]`)?.focus({ preventScroll: true }); }
    else if (d.cell) { open = open === d.cell ? null : d.cell; drawForms(); document.querySelector(`[data-cell="${d.cell}"]`)?.focus({ preventScroll: true }); $('cellbox')?.scrollIntoView({ block: 'nearest' }); }
    else if (d.cellsave != null) { const v = d.cellsave ? $('cellown').value.trim() : ''; A.change(() => { const w = { ...s.fm.w[cur] }; if (v) w[open] = v; else delete w[open]; if (Object.keys(w).length) st().fm.w[cur] = w; else delete st().fm.w[cur]; }); const at = open; open = null; drawForms(); A.drawNav(); document.querySelector(`[data-cell="${at}"]`)?.focus({ preventScroll: true }); toast(v ? 'Исключение записано' : 'Форма снова по правилу'); }
    else if (d.cellclose) { const at = open; open = null; drawForms(); document.querySelector(`[data-cell="${at}"]`)?.focus({ preventScroll: true }); }
    else if (b.id === 'fagain') { const t = typeFor(s, cur), ks = affixKeys(s, cur).map(x => x[0]); A.change(() => { const x = st(); x.fm.s = (x.fm.s + 1) % 500; for (const k of ks) delete x.fm.a[`${t}|${k}`]; if (t === 1) { const w = made(x, 2); for (const k of ks) if (BASE.includes(k) && (!x.lex[k] || x.auto.includes(k))) { x.lex[k] = w[k]; if (!x.auto.includes(k)) x.auto.push(k); } } }); A.draw(true); toast('Показатели заменены. Те, что вписали вы в «Словах и аффиксах», остались.'); }
    else if (b.id === 'swmake2') { let n; A.change(() => { n = A.newWords(st(), true); st().sample = false; }); A.draw(true); toast(n ? 'Слова придуманы. Те, что вписали вы, остались.' : 'Чтобы придумать слова, сначала выберите звуки в разделе «Фонетика».'); }
    else if (d.ons) editShape(p => { p.s = toggle(p.s, d.ons); }, `[data-ons="${d.ons}"]`);
    else if (d.cod) editShape(p => { p.e = toggle(p.e, d.cod); }, `[data-cod="${d.cod}"]`);
    else if (d.clu) editShape(p => { p.cl = toggle(p.cl, d.clu); }, `[data-clu="${d.clu}"]`);
    else if (d.need) editShape(p => { p.need = !p.need; }, '[data-need]');
    else if (b.id === 'shback') { A.change(() => { st().sy = null; }); redoLive('#shape'); }
    else if (d.addch || d.addone) { const c = d.addch ? CHANGES.find(x => x.id === d.addch) : null, add = c ? [c.title, ...c.rules] : [SINGLE[+d.addone][0]]; A.change(() => { st().hi = [st().hi.trim(), ...add].filter(Boolean).join('\n').slice(0, 4000); st().sample = false; }); drawHist(); A.drawNav(); $('rules').scrollIntoView({ block: 'start' }); toast(c ? `Добавлено правил: ${c.rules.length}` : 'Правило добавлено'); }
    else if (d.gadd) gramAdd([d.gadd]);
    else if (d.gpath) { const p = GPATHS.find(x => x.id === d.gpath); gramAdd(p.steps, d.snd ? p.snd : []); }
    else if (d.gdel != null) { A.change(() => { st().gi = st().gi.filter((x, i) => i !== +d.gdel); }); const y = scrollY; drawGram(); scrollTo({ top: y, behavior: 'instant' }); A.drawNav(); (delBtn(Math.min(+d.gdel, st().gi.length - 1)) || $('gclear')).focus({ preventScroll: true }); }
    else if (b.id === 'gclear') { A.change(() => { st().gi = []; }); drawGram(); A.drawNav(); $('gchain').scrollIntoView({ block: 'start' }); }
    else if (b.id === 'hclear') { A.change(() => { st().hi = ''; }); drawHist(); A.drawNav(); }
    else if (b.id === 'hmake') { const { child, info } = makeChild($('hname').value.trim() || 'Без названия'); A.save(); A.addProjects([{ id: '', st: child }], true); A.draw(); A.go(info.gram.length ? 'istgram' : 'istoria'); const names = Object.fromEntries([...LEX.affixes, ...MORE_AFFIXES].map(x => [x[0], x[1]])); const g = info.gone.filter(k => names[k]); toast(`Потомок открыт.${info.gram.length ? ` Изменений грамматики: ${info.gram.length}.` : ''}${info.odd ? ` Исключений в формах: ${info.odd}.` : ''}${g.length ? ` Стёрлись показатели: ${g.length}.` : ''}`); }
    else if (d.popen) { A.openProject(d.popen); kill = null; open = null; qi = -1; A.draw(); toast(`Открыт язык: ${st().name || 'Без названия'}`); }
    else if (d.pcopy) { const all = A.projects(), x = all.list.find(y => y.id === d.pcopy), c = A.clean(JSON.parse(JSON.stringify(x.id === all.cur ? s : x.st))); c.name = `${c.name || 'Без названия'} (копия)`.slice(0, 60); A.addProjects([{ id: '', st: c }]); drawProjects(); toast('Копия добавлена в список'); }
    else if (d.pkill) { if (kill !== d.pkill) { kill = d.pkill; drawProjects(); document.querySelector(`[data-pkill="${d.pkill}"]`).focus({ preventScroll: true }); } else { kill = null; A.dropProject(d.pkill); A.draw(true); toast('Язык удалён'); } }
    else if (d.psave) saveJson(d.psave);
    else if (b.id === 'pnew') { A.addProjects([{ id: '', st: A.clean({}) }], true); A.draw(true); toast('Новый язык открыт. Прежний остался в списке.'); }
    else if (b.id === 'qnew') { A.addProjects([{ id: '', st: A.clean({}) }], true); took = []; qi = 0; A.draw(true); }
    else if (b.id === 'qcur') { took = ['type']; qi = 0; drawQuick(); }
    else if (d.qv != null) answer(d.qv);
    else if (b.id === 'qany') answer(anyAnswer());
    else if (b.id === 'qskip') step(1);
    else if (b.id === 'qback') step(-1);
    else if (b.id === 'qnamer') { $('qname').value = namer(); }
    else if (b.id === 'qdone') { const n = $('qname').value.trim() || namer(); A.change(() => { const x = st(); A.fill(x); x.name = n; x.sample = false; A.newWords(x, true); }); qi = -1; A.go('ocherk'); toast(`Язык «${n}» готов. Это его очерк, любое решение можно изменить.`); }
    else return false;
    return true;
  }
  function change(t) {
    const d = t.dataset, s = st();
    if (t.id === 'fword') { cur = t.value; open = null; drawForms(); $('fword').focus({ preventScroll: true }); }
    else if (t.id === 'ftypes') { A.change(() => { st().fm[kindOf(cur)] = +t.value; }); drawForms(); A.drawNav(); $('ftypes').focus({ preventScroll: true }); }
    else if (t.id === 'ftype') { A.change(() => { st().fm.t[cur] = +t.value; }); drawForms(); A.drawNav(); $('ftype').focus({ preventScroll: true }); }
    else if (d.aff) { const [ty, k] = d.aff.split('|'), v = t.value.trim(); A.change(() => { const x = st(); if (ty === '1' && BASE.includes(k)) { x.lex[k] = v; x.auto = x.auto.filter(y => y !== k); } else if (v) x.fm.a[d.aff] = v; else delete x.fm.a[d.aff]; }); if (k.startsWith('w_')) drawTest(); else { affOpen = true; drawForms(); } A.drawNav(); A.drawSentence(); }
    else if (d.way) { A.change(() => { st().wf.c[d.way] = t.value; }); drawTest(); A.drawNav(); document.querySelector(`[data-way="${d.way}"]`)?.focus({ preventScroll: true }); }
    else if (d.dw) { const v = NFC(t.value.trim()), r = derived(s).find(x => x.t[0] === d.dw); A.change(() => { if (v && v !== r.reg) st().wf.w[d.dw] = v; else delete st().wf.w[d.dw]; }); const y = scrollY; drawTest(); scrollTo({ top: y, behavior: 'instant' }); A.drawNav(); }
    else if (d.proc) { A.change(() => { const x = st(); x.proc = toggle(x.proc, d.proc); if (d.proc === 'sandhi' && x.proc.includes('sandhi') && !x.sh.length) x.sh = ['third', 'glide']; }); redoLive('#proc-' + d.proc); }
    else if (d.sandhi) { A.change(() => { st().sh = toggle(st().sh, d.sandhi); }); redoLive('#sh-' + d.sandhi); }
    else if (t.id === 'hshow') { histShow = t.value; $('hres').innerHTML = resultHtml(s); }
    else if (t.id === 'rules') { const v = t.value.slice(0, 4000); if (v !== s.hi) A.change(() => { st().hi = v; st().sample = false; }); drawRes(); }
    else if (t.id === 'pfile') { const f = t.files[0]; t.value = ''; if (f) readFile(f); }
    else if (t.id === 'qlang' && t.value) answer(t.value);
    else return false;
    return true;
  }
  function drawRes() { const s = st(); $('hres').innerHTML = resultHtml(s); { const n = $('hname').value; $('hchild').outerHTML = makePart(); $('hname').value = n; } $('hclear').disabled = !s.hi; A.drawNav(); }
  let rt;
  function input(t) { if (t.id !== 'rules') return false; const v = t.value; clearTimeout(rt); rt = setTimeout(() => { if (!$('rules') || $('rules').value !== v) return; if (v.slice(0, 4000) !== st().hi) { A.change(() => { st().hi = v.slice(0, 4000); st().sample = false; }); drawRes(); } }, 500); return true; }
  document.addEventListener('toggle', e => { const gc = e.target.dataset?.gc; if (gc) { if (e.target.open) gopen = gc; else if (gopen === gc) gopen = ''; } if (e.target.dataset?.aff != null && e.target.tagName === 'DETAILS') affOpen = e.target.open; }, true);
  return { views: { start: drawQuick, yazyki: drawProjects, formy: drawForms, slovotest: drawTest, istoria: drawHist, istgram: drawGram }, click, change, input, phonology, said, phrases, mdMore, docMore, makeChild, grow, reset: () => { open = null; } };
}
const cleanMore = (o, s) => {
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), int = (x, a, b, d) => (Number.isInteger(x) && x >= a && x <= b ? x : d);
  const f = obj(o.fm), w = obj(o.wf), y = o.sy;
  s.fm = { n: int(f.n, 1, 3, 1), v: int(f.v, 1, 3, 1), s: int(f.s, 0, 500, 0), a: {}, t: {}, w: {} };
  for (const [k, v] of Object.entries(obj(f.a))) if (/^[1-3]\|[\w.]{1,12}$/.test(k) && str(v, 20)) s.fm.a[k] = str(v, 20);
  for (const [k, v] of Object.entries(obj(f.t))) if (/^\w{1,8}$/.test(k) && int(v, 1, 3, 0)) s.fm.t[k] = v;
  for (const [k, v] of Object.entries(obj(f.w))) if (/^\w{1,8}$/.test(k)) { const c = {}; for (const [i, x] of Object.entries(obj(v))) if (/^[\w.-]{1,16}$/.test(i) && str(x, 40)) c[i] = str(x, 40); if (Object.keys(c).length) s.fm.w[k] = c; }
  s.wf = { c: {}, w: {} };
  for (const g of DGROUPS) if (DWAYS[obj(w.c)[g.id]]) s.wf.c[g.id] = w.c[g.id];
  for (const t of DTASKS) if (str(obj(w.w)[t[0]], 40)) s.wf.w[t[0]] = str(w.w[t[0]], 40);
  const arr = x => (Array.isArray(x) ? x : []);
  s.sy = y && typeof y === 'object' ? { s: arr(y.s).filter(x => PH_NUM[x] != null), e: arr(y.e).filter(x => PH_NUM[x] != null), cl: CLUSTERS.map(c => c[0]).filter(c => arr(y.cl).includes(c)), need: !!y.need } : null;
  s.sh = SANDHI.map(x => x.id).filter(x => arr(o.sh).includes(x));
  if (!Array.isArray(o.sh) && arr(o.proc).includes('sandhi')) s.sh = ['third', 'glide'];
  for (const k of ['gi', 'gp']) s[k] = arr(o[k]).filter(id => gChange(id)).slice(0, 40);
  s.hi = str(o.hi, 4000); s.hp = str(o.hp, 4000); s.pn = str(o.pn, 60); s.par = str(o.par, 24);
};
