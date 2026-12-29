'use strict';
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const F = window.FEATURES, S = window.SECTIONS, LANGS = window.LANGS, COLS = window.COLS;
  const byId = Object.fromEntries(F.map(f => [f.id, f]));
  const KEY = 'conlang-grammar-v1';
  const NL = LANGS.length, NW = Math.ceil(NL / 32);

  // ---------- статистика по языкам ----------
  // Для каждого признака и значения – битовая маска языков.
  const digit = c => parseInt(c, 36);
  const bits = {}, coded = {};
  for (const f of F) {
    const m = {}, all = new Uint32Array(NW), col = COLS[f.id];
    for (const v of f.vals) m[v.v] = new Uint32Array(NW);
    for (let i = 0; i < col.length; i++) if (col[i] !== '.') {
      m[digit(col[i])][i >> 5] |= 1 << (i & 31);
      all[i >> 5] |= 1 << (i & 31);
    }
    bits[f.id] = m; coded[f.id] = all;
  }
  const pop = n => { n -= (n >>> 1) & 0x55555555; n = (n & 0x33333333) + ((n >>> 2) & 0x33333333); return Math.imul((n + (n >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };
  const both = (a, b) => { let n = 0; for (let i = 0; i < NW; i++) n += pop(a[i] & b[i]); return n; };

  const pct = (n, d) => {
    if (!d) return '–';
    const p = n / d * 100;
    return !n ? '0%' : p < 0.1 ? '<0,1%' : (p < 10 ? p.toFixed(1).replace('.', ',').replace(',0', '') : Math.round(p)) + '%';
  };
  const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return n + ' ' + (d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c); };
  const valOf = (f, v) => f.vals.find(x => x.v === v);

  const named = id => esc(byId[id].title + (/\?$/.test(byId[id].title) ? ' ' : ': ') + valOf(byId[id], st.ch[id]).label);

  // Какой из уже сделанных выборов сильнее всего меняет ожидания по признаку f.
  function condition(f) {
    let best = null;
    for (const g in st.ch) {
      if (g === f.id) continue;
      const mask = bits[g][st.ch[g]], n = both(mask, coded[f.id]);
      if (n < 25) continue;
      const base = coded[f.id];
      let kl = 0; const p = {};
      for (const v of f.vals) {
        const q = v.n / f.n;
        p[v.v] = both(mask, bits[f.id][v.v]) / n;
        if (p[v.v] > 0 && q > 0) kl += p[v.v] * Math.log(p[v.v] / q);
      }
      const score = kl * Math.sqrt(Math.min(n, 400));
      if (kl > 0.05 && base && (!best || score > best.score)) best = { g, n, p, score };
    }
    return best;
  }

  // Пары выборов, которые в языках мира почти не встречаются вместе.
  function pairStat(a, va, b, vb) {
    const n = both(coded[a], coded[b]);
    if (n < 40) return null;
    const na = both(bits[a][va], coded[b]), nb = both(bits[b][vb], coded[a]);
    return { n, obs: both(bits[a][va], bits[b][vb]), exp: na * nb / n };
  }
  function rare() {
    const ids = Object.keys(st.ch), out = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const s = pairStat(ids[i], st.ch[ids[i]], ids[j], st.ch[ids[j]]);
      if (s && s.exp >= 6 && s.obs / s.exp <= 0.2) out.push({ a: ids[i], b: ids[j], ...s });
    }
    return out.sort((x, y) => (y.exp - y.obs) - (x.exp - x.obs));
  }
  function similar() {
    const ids = Object.keys(st.ch), need = Math.max(5, ids.length * 0.4), out = [];
    for (let i = 0; i < NL; i++) {
      let n = 0, m = 0;
      for (const id of ids) { const c = COLS[id][i]; if (c && c !== '.') { n++; if (digit(c) === st.ch[id]) m++; } }
      if (n >= need) out.push({ i, n, m, r: (m + 1) / (n + 2) });
    }
    return out.sort((a, b) => b.r - a.r).slice(0, 8);
  }

  // Заполняет пустые признаки: значение берётся у случайного языка,
  // причём чем больше язык совпадает с уже сделанным выбором, тем выше его шанс.
  function fill(ch) {
    const w = new Float64Array(NL);
    const learn = (id, v) => { const c = COLS[id]; for (let i = 0; i < c.length; i++) if (c[i] !== '.') w[i] += digit(c[i]) === v ? 0.35 : -0.7; };
    for (const id in ch) learn(id, ch[id]);
    const rest = F.filter(f => ch[f.id] == null).sort((a, b) => b.key - a.key || Math.random() - 0.5);
    for (const f of rest) {
      const col = COLS[f.id], sum = {}; let top = -Infinity, all = 0;
      for (let i = 0; i < col.length; i++) if (col[i] !== '.' && w[i] > top) top = w[i];
      for (let i = 0; i < col.length; i++) if (col[i] !== '.') { const v = digit(col[i]); sum[v] = (sum[v] || 0) + Math.exp(w[i] - top) + 1e-6; }
      const ok = Object.keys(sum).map(Number).filter(v => !Object.keys(ch).some(g => { const s = pairStat(f.id, v, g, ch[g]); return s && s.exp >= 4 && s.obs / s.exp <= 0.2; }));
      const list = ok.length ? ok : Object.keys(sum).map(Number);
      for (const v of list) all += sum[v];
      let r = Math.random() * all, pick = list[list.length - 1];
      for (const v of list) if ((r -= sum[v]) <= 0) { pick = v; break; }
      ch[f.id] = pick; learn(f.id, pick);
    }
    return ch;
  }

  // ---------- состояние ----------
  const SAMPLE = { ch: { '20A': 1, '26A': 2, '30A': 1, '33A': 2, '37A': 3, '49A': 6, '51A': 1, '66A': 1, '69A': 2, '81A': 1, '83A': 1, '85A': 1, '86A': 1, '87A': 1, '88A': 1, '89A': 1, '98A': 2, '102A': 2, '112A': 1, '143A': 4, '92A': 2, '116A': 1 }, name: 'Тавори', notes: {}, lex: {}, sample: true };
  const clean = o => {
    const s = { ch: {}, notes: {}, lex: {}, name: '', sample: false };
    if (!o || typeof o !== 'object') return s;
    for (const [k, v] of Object.entries(o.ch || {})) if (byId[k] && valOf(byId[k], v)) s.ch[k] = v;
    for (const [k, v] of Object.entries(o.notes || {})) if (byId[k] && typeof v === 'string') s.notes[k] = v.slice(0, 400);
    for (const [k, v] of Object.entries(o.lex || {})) if (typeof v === 'string' && /^\w{1,8}$/.test(k)) s.lex[k] = v.slice(0, 40);
    if (typeof o.name === 'string') s.name = o.name.slice(0, 60);
    s.sample = !!o.sample;
    return s;
  };
  let st, hist = [], mode = 'pos', query = '', filter = 'all', view = S[0].id;
  try { st = JSON.parse(localStorage.getItem(KEY)); } catch { st = null; }
  st = clean(st || SAMPLE);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* хранилище недоступно */ } };
  const change = fn => { hist.push(JSON.stringify(st)); if (hist.length > 60) hist.shift(); fn(); save(); };
  let tt;
  const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 3200); };
  const copy = async (text, ok) => {
    try { await navigator.clipboard.writeText(text); toast(ok); }
    catch { toast('Браузер не дал скопировать. Выделите текст и скопируйте вручную.'); }
  };

  // ---------- предложение ----------
  // Подчёркивания по школьному разбору
  const LINE = {
    S: ['M0 5H100'], V: ['M0 3H100', 'M0 8H100'], O: ['M0 5H100', '9 6'], X: ['M0 5H100', '10 5 2 5'], A: null, D: null
  };
  function underline(role, w) {
    if (role === '-') return '';
    if (role === 'A' || role === 'D') {
      let d = 'M0 5'; for (let x = 0; x < w; x += 12) d += ` q3 -6 6 0 t6 0`;
      return `<path d="${d}"/>`;
    }
    const l = LINE[role];
    if (role === 'V') return l.map(d => `<path d="${d.replace('100', w)}"/>`).join('');
    return `<path d="${l[0].replace('100', w)}"${l[1] ? ` stroke-dasharray="${l[1]}"` : ''}/>`;
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function drawSentence() {
    const { words, used } = buildSentence(st.ch, st.lex, mode), box = $('sentence');
    const old = new Map([...box.querySelectorAll('.w')].map(e => [e.dataset.k, e.getBoundingClientRect()]));
    box.innerHTML = words.map(w => `<div class="w" data-k="${esc(w.key)}" data-r="${w.role}"><b lang="art">${w.m.map(([f, , root]) => root ? esc(f) : `<i>${esc(f)}</i>`).join('-')}</b><svg aria-hidden="true"></svg><small>${w.m.map(m => esc(m[1])).join('-')}</small></div>`).join('') + `<span class="end">${mode === 'q' ? '?' : '.'}</span>`;
    for (const e of box.querySelectorAll('.w')) {
      const svg = e.querySelector('svg'); svg.innerHTML = underline(e.dataset.r, Math.floor(svg.clientWidth));
      const a = old.get(e.dataset.k), b = e.getBoundingClientRect();
      if (a && !calm.matches && (Math.abs(a.left - b.left) > 1 || Math.abs(a.top - b.top) > 1))
        e.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    $('trans').textContent = { pos: '«Большая собака старика увидела этих двух кошек в доме»', neg: '«Большая собака старика не увидела этих двух кошек в доме»', q: '«Большая собака старика увидела этих двух кошек в доме?»' }[mode];
    $('why').textContent = used.length
      ? `Схему сейчас определяют ${plural(used.length, 'признак', 'признака', 'признаков')}. Где выбора ещё нет, взят порядок SVO и определения впереди. Подчёркивания – как в школьном разборе.`
      : 'Выбора пока нет: показаны голые корни в порядке SVO. Выбирайте признаки ниже, и предложение перестроится.';
    document.querySelectorAll('.modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  }

  // ---------- разделы ----------
  const EXTRA = [['slova', 'Слова и аффиксы'], ['ocherk', 'Очерк грамматики'], ['dannye', 'Откуда данные']];
  function drawNav() {
    const cnt = {}, all = {};
    for (const f of F) { all[f.sec] = (all[f.sec] || 0) + 1; if (st.ch[f.id] != null) cnt[f.sec] = (cnt[f.sec] || 0) + 1; }
    const a = (id, t, n) => `<a href="#${id}"${view === id ? ' aria-current="page"' : ''}>${t}${n ? `<span>${n}</span>` : ''}</a>`;
    $('nav').innerHTML = S.map(s => a(s.id, s.title, `${cnt[s.id] || 0}/${all[s.id]}`)).join('') + '<hr>' + EXTRA.map(([i, t]) => a(i, t)).join('');
    const n = Object.keys(st.ch).length;
    $('progress').textContent = (st.sample ? 'Открыт пример. ' : '') + `Выбрано ${n} из ${F.length} признаков`;
    $('undo').disabled = !hist.length;
    if (document.activeElement !== $('langname')) $('langname').value = st.name;
  }

  function option(f, v, c) {
    const on = st.ch[f.id] === v.v, share = f.n ? v.n / f.n * 100 : 0;
    const ex = v.ex ? `<span class="e">${v.ex[0] ? `<em>${esc(v.ex[0])}:</em> ` : ''}${esc(v.ex[1])}</span>` : '';
    const langs = v.langs.length ? `<span class="g">${ex ? 'Также' : 'Языки'}: ${v.langs.map(esc).join(', ')}</span>` : '';
    return `<label class="o${on ? ' on' : ''}"><input type="radio" name="${f.id}" id="${f.id}-${v.v}" value="${v.v}"${on ? ' checked' : ''}>
      <span class="l">${esc(v.label)}</span>${ex}${langs}
      <span class="p"><strong>${pct(v.n, f.n)}</strong> ${plural(v.n, 'язык', 'языка', 'языков')}<span class="t"><u style="width:${share}%"></u>${c ? `<s style="left:${c.p[v.v] * 100}%"></s>` : ''}</span>${c ? `<span class="c">${pct(c.p[v.v], 1)} при вашем выборе</span>` : ''}</span></label>`;
  }
  function card(f) {
    const c = condition(f), src = f.src === 'W' ? `https://wals.info/feature/${f.id}` : `https://grambank.clld.org/parameters/${f.id}`;
    const cond = c ? `<p class="cond"><b>При вашем выборе</b> (${named(c.g)}) доли другие: красная метка на полосе, ${plural(c.n, 'язык', 'языка', 'языков')} в сравнении.</p>` : '';
    const chosen = st.ch[f.id] != null;
    return `<article class="f" id="f-${f.id}"><h3>${esc(f.title)}</h3>${f.about ? `<p class="about">${esc(f.about)}</p>` : ''}
      <fieldset aria-label="${esc(f.title)}">${f.vals.map(v => option(f, v, c)).join('')}</fieldset>${cond}
      <div class="fx">${chosen ? `<label>Как это выглядит в вашем языке <input id="n-${f.id}" data-note="${f.id}" maxlength="400" value="${esc(st.notes[f.id] || '')}" autocomplete="off"></label><button class="link" data-reset="${f.id}">Снять выбор</button>` : ''}
      <a href="${src}">${f.src === 'W' ? 'WALS' : 'Grambank'} ${f.id}, ${plural(f.n, 'язык', 'языка', 'языков')}</a></div></article>`;
  }
  const pass = f => (filter === 'all' || (filter === 'key' ? f.key : filter === 'open' ? st.ch[f.id] == null : st.ch[f.id] != null));
  const hay = new Map(F.map(f => [f, (f.title + ' ' + f.about + ' ' + f.id + ' ' + f.vals.map(v => v.label + ' ' + (v.ex ? v.ex.join(' ') : '')).join(' ')).toLowerCase().replace(/ё/g, 'е')]));

  function drawList() {
    const q = query.trim().toLowerCase().replace(/ё/g, 'е');
    const list = F.filter(f => (q ? q.split(/\s+/).every(w => hay.get(f).includes(w)) : f.sec === view) && pass(f));
    const limit = q ? list.slice(0, 40) : list;
    let html = '', last = null;
    for (const f of limit) {
      const g = q ? S.find(s => s.id === f.sec).title : f.src === 'G' ? 'Уточняющие вопросы' : null;
      if (g && g !== last) html += `<p class="sub">${g}</p>`;
      last = g; html += card(f);
    }
    if (!list.length) html = `<p class="empty">${q ? 'Ничего не нашлось. Попробуйте короче: «падеж», «вежлив», «эргатив».' : 'Здесь таких признаков нет. Выберите «Все признаки».'}</p>`;
    if (limit.length < list.length) html += `<p class="empty">Показаны первые 40 из ${list.length}. Уточните запрос.</p>`;
    $('list').innerHTML = html;
  }
  function drawSection() {
    const s = S.find(x => x.id === view);
    $('view').innerHTML = `<h2>${s.title}</h2><p class="lead">${s.about}</p>
      <div class="filters"><input type="search" id="q" placeholder="Искать по всем разделам" aria-label="Поиск по признакам" value="${esc(query)}">
      <select id="filter" aria-label="Какие признаки показать">${[['all', 'Все признаки'], ['key', 'Только главные'], ['open', 'Без выбора'], ['done', 'Уже выбранные']].map(([v, t]) => `<option value="${v}"${v === filter ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div id="list"></div>`;
    drawList();
  }

  function drawLex() {
    const T = { words: 'Корни', small: 'Служебные слова', affixes: 'Приставки и суффиксы' };
    $('view').innerHTML = `<h2>Слова и аффиксы</h2><p class="lead">Впишите формы своего языка: они сразу появятся в предложении наверху. Пока поле пустое, работает форма-образец, она видна серым.</p>` +
      Object.entries(LEX).map(([g, l]) => `<h3 class="g">${T[g]}</h3><div class="lex">${l.map(([k, t, d]) => `<label>${t}<input id="x-${k}" data-lex="${k}" maxlength="40" placeholder="${d}" value="${esc(st.lex[k] || '')}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`).join('')}</div>`).join('') +
      '<p class="lead">Стоять аффикс будет там, где велит грамматика: перед корнем или после него.</p>';
  }

  const gloss = () => ['pos', 'neg', 'q'].map(m => { const w = buildSentence(st.ch, st.lex, m).words; return [w.map(x => x.m.map(y => y[0]).join('-')).join(' '), w.map(x => x.m.map(y => y[1]).join('-')).join(' ')]; });
  function markdown() {
    const o = [`# ${st.name || 'Без названия'}: очерк грамматики`, ''];
    const tr = ['Большая собака старика увидела этих двух кошек в доме.', 'Большая собака старика не увидела этих двух кошек в доме.', 'Большая собака старика увидела этих двух кошек в доме?'];
    gloss().forEach(([a, b], i) => o.push(`> **${a}**  `, `> ${b}  `, `> ${tr[i]}`, ''));
    for (const s of S) {
      const l = F.filter(f => f.sec === s.id && st.ch[f.id] != null);
      if (!l.length) continue;
      o.push(`## ${s.title}`, '');
      for (const f of l) { const v = valOf(f, st.ch[f.id]); o.push(`- ${f.title}${/\?$/.test(f.title) ? '' : ':'} **${v.label}** (${pct(v.n, f.n)} языков)${st.notes[f.id] ? '. ' + st.notes[f.id] : ''}`); }
      o.push('');
    }
    o.push('Доли языков: WALS Online и Grambank (CC BY 4.0).');
    return o.join('\n');
  }
  function drawSketch() {
    const n = Object.keys(st.ch).length;
    if (!n) { $('view').innerHTML = '<h2>Очерк грамматики</h2><p class="lead">Пока выбирать не из чего. Начните с раздела «Порядок слов» или возьмите за основу существующий язык.</p>'; return; }
    const bad = rare(), sim = n >= 5 ? similar() : [];
    const name = id => `<b>${named(id)}</b>`;
    $('view').innerHTML = `<h2>${esc(st.name || 'Без названия')}: очерк грамматики</h2>
      <p class="lead">Всё, что вы решили, по разделам. Текст копируется в формате Markdown, а код сохраняет работу целиком, чтобы открыть её на другом устройстве.</p>
      <div class="row"><button id="cpmd">Скопировать очерк</button><button id="cpjs">Скопировать код языка</button></div>
      <div class="two"><section><h3 class="g">Редкие сочетания</h3>${bad.length ? `<ul>${bad.slice(0, 8).map(b => `<li>${name(b.a)} и ${name(b.b)}<small>${b.obs ? 'Вместе только в ' + b.obs : 'Вместе ни разу'} из ${b.n}; при независимых признаках было бы около ${Math.round(b.exp)}. <a href="#${byId[b.b].sec}" data-go="${b.b}">Изменить</a></small></li>`).join('')}</ul>${bad.length > 8 ? `<p>И ещё ${bad.length - 8}.</p>` : ''}<p class="about">Это не запрет: редкое сочетание делает язык необычным. Но «ни разу» часто значит, что ответы противоречат друг другу.</p>` : '<p>Их нет: все выбранные пары обычны для языков мира.</p>'}</section>
      <section><h3 class="g">На что похоже</h3>${sim.length ? `<ol>${sim.map(x => `<li class="sim"><span>${esc(LANGS[x.i])}</span><i><u style="width:${x.m / x.n * 100}%"></u></i><b>${Math.round(x.m / x.n * 100)}%</b><small>${x.m} из ${x.n} признаков, по которым есть данные</small></li>`).join('')}</ol>` : '<p>Выберите хотя бы пять признаков, и здесь появятся самые близкие языки.</p>'}</section></div>
      <div class="sk">${S.map(s => { const l = F.filter(f => f.sec === s.id && st.ch[f.id] != null); return l.length ? `<h3>${s.title}</h3><dl>${l.map(f => { const v = valOf(f, st.ch[f.id]); return `<div><dt>${esc(f.title)}</dt><dd>${esc(v.label)}, ${pct(v.n, f.n)}${st.notes[f.id] ? `<q>${esc(st.notes[f.id])}</q>` : ''}</dd></div>`; }).join('')}</dl>` : ''; }).join('')}</div>
      <h3 class="g">Открыть сохранённый код</h3><label>Вставьте код языка<textarea id="code" spellcheck="false"></textarea></label><p><button id="load">Открыть</button></p>`;
  }
  function drawAbout() {
    const nw = F.filter(f => f.src === 'W').length;
    $('view').innerHTML = `<div class="about"><h2>Откуда данные</h2>
      <p>Проценты посчитаны по двум открытым базам. Главные признаки (${nw}) взяты из атласа <a href="https://wals.info">WALS Online</a> под редакцией М. Драйера и М. Хаспельмата, уточняющие вопросы (${F.length - nw}) – из базы <a href="https://grambank.clld.org">Grambank</a> (Skirgård и др., 2023). Обе распространяются по лицензии CC BY 4.0. Русские названия, пояснения и подбор примеров сделаны для этого приложения.</p>
      <h3 class="g">Как читать процент</h3><p>Это доля среди языков, описанных по данному признаку, а не среди всех языков Земли. Выборка у каждого признака своя, от сотни до двух с лишним тысяч языков; её размер указан внизу карточки. Случаи, где источник ставит «неизвестно», не учтены. Родственные языки похожи друг на друга, поэтому процент показывает распространённость, а не «естественность».</p>
      <h3 class="g">Что значит красная метка</h3><p>Приложение находит среди ваших выборов тот, который сильнее всего меняет картину, и показывает долю только среди языков с таким же значением. Это совпадение в данных, а не закон.</p>
      <h3 class="g">Насколько список полон</h3><p>Из Grambank вошли все 195 признаков. Из WALS вошли грамматические главы: морфология, имя, глагол, порядок слов, простое и сложное предложение. Не вошли звуки, цвета и другая лексика, жестовые языки, а также подробные разбивки тех же признаков (главы 90B–90G, 95–97, 143B–143G, 144A и 144C–144Y). Полного перечня всех мыслимых признаков в лингвистике не существует: это самый широкий набор, для которого есть сопоставимые подсчёты.</p>
      <h3 class="g">Примеры</h3><p>Язык каждого примера сверен с базой: он действительно отнесён к этому значению. Сами фразы подобраны вручную и частью взяты из примеров WALS; транскрипция упрощена. Для редких языков иногда дано описание вместо фразы. Перед научным использованием сверяйтесь с грамматиками.</p>
      <h3 class="g">Где хранится работа</h3><p>Только в этом браузере. Чтобы перенести её или не потерять, скопируйте код языка в разделе «Очерк грамматики».</p></div>`;
  }
  function draw() {
    drawNav(); drawSentence();
    if (view === 'slova') drawLex(); else if (view === 'ocherk') drawSketch(); else if (view === 'dannye') drawAbout(); else drawSection();
  }
  // Перерисовать, не сдвигая карточку, на которой стоит пользователь
  function refresh(anchor, focus) {
    const top = anchor && $(anchor) ? $(anchor).getBoundingClientRect().top : null;
    drawNav(); drawSentence();
    if ($('list')) drawList(); else draw();
    if (top != null && $(anchor)) scrollBy({ top: $(anchor).getBoundingClientRect().top - top, behavior: 'instant' });
    if (focus && $(focus)) $(focus).focus({ preventScroll: true });
  }
  function route(jump) {
    const h = location.hash.slice(1);
    view = S.some(s => s.id === h) || EXTRA.some(e => e[0] === h) ? h : S[0].id;
    query = ''; draw();
    const cur = $('nav').querySelector('[aria-current]');
    if (innerWidth <= 900 && cur) $('nav').scrollTo({ left: cur.offsetLeft - 16 });
    if (jump) { const y = document.querySelector('.main').getBoundingClientRect().top; if (y < 0) scrollBy({ top: y, behavior: 'instant' }); }
  }

  // ---------- события ----------
  let goTo = null;
  document.addEventListener('click', e => {
    const b = e.target.closest('button,a'); if (!b) return;
    if (b.dataset.mode) { mode = b.dataset.mode; drawSentence(); }
    else if (b.dataset.reset) { const id = b.dataset.reset; change(() => { delete st.ch[id]; }); refresh('f-' + id, `${id}-${byId[id].vals[0].v}`); }
    else if (b.dataset.go) goTo = b.dataset.go;
    else if (b.id === 'undo') { st = clean(JSON.parse(hist.pop())); save(); draw(); }
    else if (b.id === 'clear') { change(() => { st = clean({}); }); draw(); toast('Всё очищено. Вернуть можно кнопкой «Отменить».'); }
    else if (b.id === 'fill') { const n = F.length - Object.keys(st.ch).length; if (!n) return toast('Все признаки уже выбраны.'); change(() => { fill(st.ch); st.sample = false; }); draw(); toast(`Дополнено: ${plural(n, 'признак', 'признака', 'признаков')}`); }
    else if (b.id === 'random') { change(() => { st = { ...st, ch: fill({}), notes: {}, sample: false }; }); draw(); toast('Готова случайная грамматика'); }
    else if (b.id === 'cpmd') copy(markdown(), 'Очерк скопирован');
    else if (b.id === 'cpjs') copy(JSON.stringify({ name: st.name, ch: st.ch, notes: st.notes, lex: st.lex }), 'Код языка скопирован');
    else if (b.id === 'load') {
      let o; try { o = clean(JSON.parse($('code').value)); } catch { o = null; }
      if (!o || !(Object.keys(o.ch).length || Object.keys(o.lex).length)) return toast('Код не распознан. Вставьте его целиком, от { до }.');
      change(() => { st = o; }); draw(); toast('Язык открыт');
    }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.type === 'radio') { change(() => { st.ch[t.name] = +t.value; st.sample = false; }); refresh('f-' + t.name, t.id); }
    else if (t.id === 'filter') { filter = t.value; drawList(); }
    else if (t.id === 'base' && t.value) {
      const i = +t.value, ch = {};
      for (const f of F) { const c = COLS[f.id][i]; if (c && c !== '.') ch[f.id] = digit(c); }
      change(() => { st = { ...st, ch, notes: {}, sample: false }; });
      draw(); toast(`${LANGS[i]}: взято ${plural(Object.keys(ch).length, 'признак', 'признака', 'признаков')}`); t.value = '';
    }
  });
  let ty = null;   // одна отмена на одно редактирование поля
  document.addEventListener('focusin', e => { if (e.target.matches('[data-note],[data-lex],#langname')) ty = JSON.stringify(st); });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'q') { query = t.value; drawList(); return; }
    const own = t.id === 'langname' || t.dataset.note || t.dataset.lex; if (!own) return;
    if (ty) { hist.push(ty); ty = null; $('undo').disabled = false; }
    if (t.id === 'langname') st.name = t.value;
    else if (t.dataset.note) st.notes[t.dataset.note] = t.value;
    else { st.lex[t.dataset.lex] = t.value.trim(); drawSentence(); }
    save();
  });
  addEventListener('hashchange', () => {
    if (goTo) { filter = 'all'; }
    route(!goTo);
    if (goTo) { const el = $('f-' + goTo); goTo = null; if (el) { el.scrollIntoView({ block: 'center' }); el.querySelector('input').focus({ preventScroll: true }); } }
  });
  let rt; const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => document.querySelectorAll('.w').forEach(w => { const s = w.querySelector('svg'); s.innerHTML = underline(w.dataset.r, Math.floor(s.clientWidth)); }), 60); });
  ro.observe($('sentence'));
  document.fonts?.ready.then(() => drawSentence());

  $('base').innerHTML = '<option value="">выбрать…</option>' + window.KNOWN.map(i => [i, F.reduce((n, f) => n + (COLS[f.id][i] && COLS[f.id][i] !== '.' ? 1 : 0), 0)]).filter(x => x[1] >= 100)
    .sort((a, b) => LANGS[a[0]].localeCompare(LANGS[b[0]], 'ru')).map(([i, n]) => `<option value="${i}">${esc(LANGS[i])} (${n})</option>`).join('');

  const hot = window.claude?.hot;
  hot?.snapshot(() => ({ st, mode, filter }));
  const start = d => { if (d?.st) st = clean(d.st); mode = d?.mode || mode; filter = d?.filter || filter; route(false); };
  hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
