'use strict';
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const F = window.FEATURES, S = window.SECTIONS, LANGS = window.LANGS, COLS = window.COLS;
  const TYPES = window.TYPES, PROCS = window.PROCESSES, PHONES = window.PHONES;
  const typeById = Object.fromEntries(TYPES.map(t => [t.id, t]));
  const byId = Object.fromEntries(F.map(f => [f.id, f]));
  const KEY = 'conlang-grammar-v1';

  // ---------- порядок выбора ----------
  // Ступени: 0 – языкообразующие (для каждого типа свои), 1 – важные, 2 – уточняющие
  const TIER = [['Языкообразующие', 'Задают строй языка. С них лучше начать: от ответов зависят доли у остальных признаков.'], ['Важные', 'Заметны почти в каждом предложении, но опираются на решения выше.'], ['Уточняющие', 'Частности. Можно оставить напоследок или дополнить автоматически.'], ['Переспрашивают то же', 'Вопросы базы Grambank о том, что вы уже решили выше. Обычно они закрываются сами. Отвечать на них отдельно нужно, только если язык ведёт себя необычно.']];
  const twin = id => TWIN[id] != null;
  const tier = f => (window.FIRST[st.type].includes(f.id) ? 0 : TWIN[f.id] ? 3 : f.imp ? 1 : 2);
  const place = {};                                  // место признака внутри раздела
  for (const s of S) F.filter(f => f.sec === s.id).forEach((f, i) => { place[f.id] = i * 100 + S.indexOf(s); });
  // Звуки, слог, тон и письмо не меняют доли других признаков: такие связи в базах – след родства и соседства языков
  const quiet = id => ['fonet', 'fonol', 'pismo'].includes(byId[id].sec);
  const byWeight = (a, b) => tier(a) - tier(b) || (tier(a) ? place[a.id] - place[b.id] : window.FIRST[st.type].indexOf(a.id) - window.FIRST[st.type].indexOf(b.id));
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

  // Группы: языки одного типа. При выбранном типе все доли считаются внутри его группы.
  const setBit = (m, i) => { m[i >> 5] |= 1 << (i & 31); };
  const typeMask = Object.fromEntries(TYPES.map(t => [t.id, new Uint32Array(NW)]));
  for (let i = 0; i < NL; i++) if (typeMask[window.TYPE[i]]) setBit(typeMask[window.TYPE[i]], i);
  const FEW = 10;                                    // меньше языков в группе – доли по группе не показываем
  const cache = {};
  function stat(f, t = st.type) {
    if (quiet(f.id)) t = '';                         // звуки и письмо от типа грамматики не зависят
    return cache[t + f.id] ||= (() => {
      const all = Object.fromEntries(f.vals.map(v => [v.v, v.n]));
      if (!t) return { n: f.n, c: all, few: false, group: false };
      const n = both(typeMask[t], coded[f.id]);
      if (n < FEW) return { n: f.n, c: all, few: true, had: n, group: false };
      return { n, c: Object.fromEntries(f.vals.map(v => [v.v, both(typeMask[t], bits[f.id][v.v])])), few: false, group: true };
    })();
  }
  // Языки выбранного типа, у которых has(i): сначала те, что названы по-русски
  const inType = {};
  function langsOf(has, skip, max) {
    const t = st.type, l = inType[t] ||= [...window.KNOWN.filter(i => window.TYPE[i] === t), ...LANGS.keys().filter(i => window.TYPE[i] === t && !window.KNOWN.includes(i))];
    const out = [];
    for (const i of l) if (has(i) && LANGS[i] !== skip && out.push(LANGS[i]) >= max) break;
    return out;
  }
  const and = (a, b) => { const m = new Uint32Array(NW); for (let i = 0; i < NW; i++) m[i] = a[i] & b[i]; return m; };

  // Звуки: маска языков для каждого и общая маска описанных
  const phMask = PH_LIST.map(() => new Uint32Array(NW)), phAll = new Uint32Array(NW), invOf = {};
  for (const row in window.INV) {
    const i = +row; setBit(phAll, i);
    invOf[i] = [...window.INV[row]].map(c => c.codePointAt(0) - 256);
    for (const n of invOf[i]) setBit(phMask[n], i);
  }
  const phBase = () => phAll;                        // доли звуков одинаковы для всех типов грамматики

  // Письменности: сколько языков пишет каждым письмом
  const scrMask = {}, scrAll = new Uint32Array(NW);
  for (let i = 0; i < NL; i++) if (window.SCR[i] !== '.') { const c = window.SCODES[window.SCR.codePointAt(i) - 256]; setBit(scrMask[c] ||= new Uint32Array(NW), i); setBit(scrAll, i); }
  const VID = { a: 'алфавит', h: 'алфавит, буквы собраны в слоги', c: 'консонантное письмо', b: 'слогоалфавит', s: 'слоговое письмо', x: 'звуки назначаете вы' };
  const DIR = { ltr: 'слева направо', rtl: 'справа налево', ttb: 'сверху вниз' };
  const scriptFacts = id => { const c = scriptById[id]; return c ? { S1: +c.opt.s1 || { a: 1, h: 1, c: 2, b: 3, s: 4, x: 1 }[c.kind], S2: { ltr: 1, rtl: 2, ttb: 3 }[c.dir], S3: c.cased ? 1 : 2 } : {}; };
  // Всё, что следует из набора звуков и выбранного письма
  const derive = s => ({ ...deriveSounds(s.ph), ...scriptFacts(s.scr) });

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
    const s = stat(f), here = s.group ? typeMask[st.type] : null;
    for (const g in st.ch) {
      if (g === f.id || shut(g) || (quiet(f.id) ? !quiet(g) : quiet(g) || !kin(f.id, g))) continue;
      const own = bits[g][st.ch[g]], mask = here ? and(own, here) : own, n = both(mask, coded[f.id]);
      if (n < 25) continue;
      let kl = 0; const p = {};
      for (const v of f.vals) {
        const q = s.c[v.v] / s.n;
        p[v.v] = both(mask, bits[f.id][v.v]) / n;
        if (p[v.v] > 0 && q > 0) kl += p[v.v] * Math.log(p[v.v] / q);
      }
      const score = kl * Math.sqrt(Math.min(n, 400));
      if (kl > 0.05 && (!best || score > best.score)) best = { g, n, p, score };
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
    const ids = Object.keys(st.ch).filter(id => !shut(id)), out = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const s = kin(ids[i], ids[j]) && pairStat(ids[i], st.ch[ids[i]], ids[j], st.ch[ids[j]]);
      if (s && s.exp >= 6 && s.obs / s.exp <= 0.2) out.push({ a: ids[i], b: ids[j], ...s });
    }
    return out.sort((x, y) => (y.exp - y.obs) - (x.exp - x.obs));
  }
  function similar() {
    // Закрытые автоматически ответы не считаем: иначе один ответ «падежей нет» совпал бы десять раз
    const ids = Object.keys(st.ch).filter(id => !shut(id)), k = ids.map(id => [3, 2, 1, 1][tier(byId[id])]), out = [];
    const need = Math.max(8, k.reduce((a, b) => a + b, 0) * 0.4);
    for (let i = 0; i < NL; i++) {
      let n = 0, m = 0, w = 0, g = 0;
      ids.forEach((id, j) => { const c = COLS[id][i]; if (c && c !== '.') { n++; w += k[j]; if (digit(c) === st.ch[id]) { m++; g += k[j]; } } });
      if (w >= need) out.push({ i, n, m, p: g / w, r: (g + 3) / (w + 6) });
    }
    return out.sort((a, b) => b.r - a.r);
  }

  // Заполняет пустые признаки: значение берётся у случайного языка,
  // причём чем больше язык совпадает с уже сделанным выбором, тем выше его шанс.
  // Внутри типа доноры – языки этого типа, и значения, которых там нет, не выпадают.
  function donors(ch, off = 8, k = 1) {
    const w = new Float64Array(NL);
    if (st.type) for (let i = 0; i < NL; i++) if (window.TYPE[i] !== st.type) w[i] = -off;
    for (const id in ch) learn(w, id, ch[id], k);
    return w;
  }
  function learn(w, id, v, k = 1) { const c = COLS[id]; for (let i = 0; i < c.length; i++) if (c[i] !== '.') w[i] += k * (digit(c[i]) === v ? 0.35 : -0.7); }
  // Близкие по смыслу ответы весят полностью, остальные – впятеро меньше: иначе артикль решал бы, как строить вопрос
  const FAR = 0.2;
  function near(base, id, ch) { const w = Float64Array.from(base); for (const g in ch) if (g !== id && kin(g, id)) learn(w, g, ch[g], 1 - FAR); return w; }
  const only = (ch, q) => Object.fromEntries(Object.entries(ch).filter(([id]) => quiet(id) === q));
  function draw1(keys, weight) {
    let top = -Infinity, all = 0;
    for (const k of keys) top = Math.max(top, weight(k));
    const p = keys.map(k => { const x = Math.exp(weight(k) - top); all += x; return x; });
    let r = Math.random() * all;
    for (let i = 0; i < keys.length; i++) if ((r -= p[i]) <= 0) return keys[i];
    return keys[keys.length - 1];
  }
  // Набор звуков: реальный инвентарь близкого языка с небольшими заменами.
  // Уже сделанный выбор о звуках важнее: набор, который ему противоречит, не берём. Грамматика на звуки не влияет, тип – едва заметно.
  function pickSounds(all) {
    const ch = only(all, true), w = donors(ch, 0.5), rows = Object.keys(invOf).map(Number);
    for (let t = 0; t < 150; t++) {
      const list = invOf[draw1(rows, i => w[i])].map(n => PH_LIST[n].s);
      if (t < 60) {
        const odd = list.filter(s => PH_LIST[PH_NUM[s]].n < 1100);
        for (let k = 0; k < 2 && odd.length > 4; k++) list.splice(list.indexOf(odd.splice(Math.floor(Math.random() * odd.length), 1)[0]), 1);
        const more = PH_LIST.filter(p => p.n > 250 && !list.includes(p.s) && !/[ː\u0303\u032a]/.test(p.s));
        if (more.length && list.length > 14) list.push(draw1(more, p => Math.log(p.n)).s);
      }
      const d = deriveSounds(list);
      if (d['1A'] && Object.keys(d).every(id => ch[id] == null || ch[id] === d[id])) return sortSounds(list);
    }
    return [];
  }
  const sortSounds = l => [...new Set(l)].sort((a, b) => PH_NUM[a] - PH_NUM[b]);
  // Необычность случайной грамматики: во сколько раз чаще или реже берутся редкие ответы
  const SPICE = { plain: ['как у большинства', 0.55], '': ['с характером', 1], odd: ['странный', 3] };
  // just – какие вопросы решать; без него решаются все оставшиеся. was – прежние ответы, again – насколько реже их повторять
  function fill(s, just = null, was = {}, again = 1) {
    const part = split(s), ch = part.base;           // ch – ответы вместе с теми, что из них следуют
    const from = scriptById[s.scr] ? scriptSounds(scriptById[s.scr]).list : [];
    if (!just && !s.ph.length) s.ph = from.length > 9 ? sortSounds(from) : pickSounds(ch);
    if (!just && !s.scr && s.ph.length) {
      const fit = rankScripts(s.ph, ch['12A'], s.type === 'r').filter(x => Object.entries(scriptFacts(x.sc.id)).every(([k, v]) => ch[k] == null || ch[k] === v)).slice(0, 5);
      if (fit.length) s.scr = fit[Math.floor(Math.random() * fit.length)].sc.id;
    }
    Object.assign(ch, derive(s));
    const own = { ...ch }, logic = solver(s.op);
    for (const id of Object.keys(ch).sort((a, b) => s.keep.includes(b) - s.keep.includes(a) || byWeight(byId[a], byId[b]))) if (!logic.accept(id, ch[id])) { delete own[id]; delete ch[id]; }
    const follow = () => { const o = logic.closed(), l = []; for (const id in o) if (o[id].v !== NA && ch[id] == null) { ch[id] = o[id].v; l.push(id); } return l; };
    follow();
    // Звуки подбираются только по звукам, грамматика – только по грамматике
    const wSnd = donors(only(ch, true), 0.5), wGram = donors(only(ch, false), 8, FAR);
    const rest = F.filter(f => ch[f.id] == null && (!just || just.has(f.id))).sort(byWeight);   // сначала то, от чего зависит остальное
    for (const f of rest) {
      if (ch[f.id] != null || logic.allows(f.id)[0] === NA) continue;
      const q = quiet(f.id), w = q ? wSnd : near(wGram, f.id, ch), col = COLS[f.id], sum = {}, sf = stat(f); let top = -Infinity, all = 0;
      for (let i = 0; i < col.length; i++) if (col[i] !== '.' && w[i] > top) top = w[i];
      for (let i = 0; i < col.length; i++) if (col[i] !== '.') { const v = digit(col[i]); if (sf.c[v] && logic.allows(f.id).includes(v)) sum[v] = (sum[v] || 0) + Math.exp(w[i] - top) + 1e-6; }
      const by = SPICE[s.sp || ''][1], most = Math.max(...Object.values(sf.c));
      if (!q && by !== 1) for (const v in sum) { const p = sf.c[v] / sf.n; if (p < ODD && sf.c[v] < most * 0.35) sum[v] *= by; }
      if (f.id === '9A' && s.ph.length) delete sum[3];   // ŋ в наборе есть, иначе признак уже определён
      // Правило работает и назад: если следствие уже решено иначе, такое значение не берём («пассива нет», когда его показатель уже выбран)
      const breaks = v => (RULES_BY[f.id] || []).some(([c, [to, good]]) => good[0] !== NA && ch[to] != null && !good.includes(ch[to]) && c.some(([id]) => id === f.id) && c.every(([id, l]) => l.includes(id === f.id ? v : ch[id])));
      if (!Object.keys(sum).some(v => !breaks(+v))) for (const v of logic.allows(f.id)) if (!breaks(v)) sum[v] = 1e-6;
      for (const v of Object.keys(sum)) if (breaks(+v) && Object.keys(sum).length > 1) delete sum[v];
      if (sum[was[f.id]] && Object.keys(sum).length > 1) sum[was[f.id]] *= again;
      const ok = Object.keys(sum).map(Number).filter(v => !Object.keys(ch).some(g => { if (q ? !quiet(g) : !kin(g, f.id)) return false; const x = pairStat(f.id, v, g, ch[g]); return x && x.exp >= 4 && x.obs / x.exp <= 0.2; }));
      const list = ok.length ? ok : Object.keys(sum).map(Number);
      for (const v of list) all += sum[v];
      let r = Math.random() * all, pick = list[list.length - 1];
      for (const v of list) if ((r -= sum[v]) <= 0) { pick = v; break; }
      if (pick == null) pick = logic.allows(f.id)[0];
      if (!logic.accept(f.id, pick)) continue;
      ch[f.id] = own[f.id] = pick;
      for (const id of [f.id, ...follow()]) quiet(id) ? learn(wSnd, id, ch[id]) : learn(wGram, id, ch[id], FAR);
    }
    s.ch = own; s.im = {};
    if (toned(s) && !fitTones(s.tn, s.ch['13A'])) { const real = Object.values(window.TONED).map(x => [...x]).filter(x => fitTones(x, s.ch['13A'])); s.tn = real[Math.floor(Math.random() * real.length)]; }
    for (const id in part.olds) if (own[id] == null) s.im[id] = { v: null, old: part.olds[id] };
  }
  // Новые слова из набора звуков; вписанное вручную не трогаем.
  const DEMO = new Set(Object.values(LEX).flat().map(x => x[0]));
  function newWords(s, hundred = Object.keys(s.lex).some(k => /^sw\d/.test(k) && !DEMO.has(k) && s.lex[k])) {
    const had = new Set(), all = [...Object.entries(LEX).flatMap(([g, l]) => l.map(x => [x[0], g])), ...(hundred ? swRows(s).map(x => [x[0], x[2]]) : [])].filter(([k]) => !had.has(k) && had.add(k));
    const keys = all.filter(([k]) => !s.lex[k] || s.auto.includes(k)), mine = Object.entries(s.lex).filter(([k, v]) => v && !s.auto.includes(k)).map(x => x[1]);
    const w = makeWords(s.ph, s.ch['12A'] || 2, s.ch['9A'] === 2, keys, mine, Math.random, toner(s), s.sy);
    if (!w) return 0;
    if (hundred) {
      const one = s.ch['39A'] === 2 ? [['sw3', 'sw1', 1]] : [];
      for (const [b, a, p] of [...SAME_WORD, ...one]) if (w[b] && Math.random() < p) w[b] = w[a] || s.lex[a];
      // границы значений: «рука» вместе с кистью или без неё, «зелёный» вместе с синим
      s.mean = Object.fromEntries(WIDE.filter(([k, , p]) => (w[k] ? Math.random() < p : s.mean?.[k])).map(([k, t]) => [k, t]));
    }
    Object.assign(s.lex, w); s.auto = Object.keys(w);
    return keys.length;
  }
  // Языку, сохранённому до того, как предложение-образец выросло, придумываем недостающие слова. Готовые не меняются
  function topUp(s) {
    for (const k of ['pos1', 'o3s']) { const a = s.fm.a['1|' + k]; if (a && !s.lex[k]) s.lex[k] = a; delete s.fm.a['1|' + k]; }
    const miss = Object.entries(LEX).flatMap(([g, l]) => l.filter(x => !s.lex[x[0]]).map(x => [x[0], g])); if (!s.auto.length || !miss.length) return;
    let n = 5; for (const c of s.ph.join('') + s.name) n = (n * 31 + c.codePointAt(0)) % 65537;
    const w = makeWords(s.ph, s.ch['12A'] || 2, s.ch['9A'] === 2, miss, Object.values(s.lex), () => (n = (n * 75 + 74) % 65537) / 65537, x => x, s.sy);
    if (w) { Object.assign(s.lex, w); s.auto.push(...Object.keys(w)); }
  }
  // ---------- тоны ----------
  // Набор тонов держится в согласии с ответом 13A: два тона, три и больше или ни одного.
  const toned = s => s.ch['13A'] >= 2, fitTones = (l, v) => (v === 2 ? l.length === 1 || l.length === 2 : l.length > 2);
  const toneLangs = {}; for (const [i, l] of Object.entries(window.TONED)) for (const t of l) (toneLangs[t] ||= []).push(+i);
  const toneWeight = t => Math.sqrt((toneLangs[t] || []).length + 1);
  function tonesOf(s) {
    if (!toned(s)) return [];
    if (!fitTones(s.tn, s.ch['13A'])) s.tn = s.ch['13A'] === 2 ? ['h', 'l'] : ['h', 'm', 'l'];
    return s.tn;
  }
  // Если тон один, он отмечает один слог в слове: иначе различать было бы нечего
  const oneTone = s => s.tw === 'one' || s.tn.length === 1;
  const toner = (s, rnd) => { const set = tonesOf(s), one = oneTone(s); return w => (set.length ? toneWord(w, s.ph, set, one, toneWeight, rnd) : w); };
  // Придуманные приложением слова сразу получают тоны или теряют их. Слова, вписанные человеком, не трогаем
  let tuned = '';
  function tune(s) {
    const set = tonesOf(s), key = JSON.stringify([set, s.tw, s.ph, s.auto.map(k => s.lex[k])]);
    if (key === tuned) return;
    const to = toner(s), was = {}, seen = new Set(Object.keys(s.lex).filter(k => !s.auto.includes(k)).map(k => s.lex[k]));
    for (const k of s.auto) {
      const w = s.lex[k]; if (!set.length && !hasTone(w)) continue;
      if (!was[w]) { let n = set.length ? to(w) : dropTones(w); for (let t = 0; set.length && n !== w && seen.has(n) && t < 8; t++) n = to(w); seen.add(n); was[w] = n; }
      s.lex[k] = was[w];
    }
    tuned = JSON.stringify([set, s.tw, s.ph, s.auto.map(k => s.lex[k])]);
  }
  // Формы-образцы тоже показываем с тонами, причём всегда с одними и теми же
  let demo = {}, demoFor = '';
  function lexNow() {
    const set = tonesOf(st); if (!set.length) return st.lex;
    const key = JSON.stringify([set, st.tw, st.ph]);
    if (key !== demoFor) {
      demoFor = key; demo = {};
      for (const [k, , d] of Object.values(LEX).flat()) { let n = 7; for (const c of k) n = (n * 31 + c.codePointAt(0)) % 9973; demo[k] = toner(st, () => (n = (n * 75 + 74) % 65537) / 65537)(d); }
    }
    return { ...demo, ...Object.fromEntries(Object.entries(st.lex).filter(x => x[1])) };
  }
  const form = (k, d) => lexNow()[k] || d;
  // Записать слово выбранным письмом вместе с тонами. Знаки, вписанные вручную, относятся только к своему письму
  const put = (w, sc, map, own = st.wl) => writeWord(w.replace(/∅/g, ''), sc, map, st.ph, own, toned(st) ? toneSigns(sc, tonesOf(st), own === st.wl ? st.tm : '', own === st.wl ? st.ts : {}) : null);
  const toneName = t => `${TONE[t].title} a${TONE[t].mark} ${pitchOf(t, st.tn)}`;
  const tonesText = () => tonesOf(st).map(toneName).join(', ') + (st.tn.length === 1 ? ', остальные слоги без тона' : oneTone(st) ? '; один тон на слово' : '; у каждого слога свой тон');
  const bare = () => Object.keys(st.lex).filter(k => st.lex[k] && !st.auto.includes(k) && (oneTone(st) ? !hasTone(st.lex[k]) && lacksTone(st.lex[k], st.ph) : lacksTone(st.lex[k], st.ph)));
  function tonePart() {
    if (!toned(st)) return '';
    const set = tonesOf(st), key = l => sortTones([...l]).join(''), mine = key(set);
    const all = Object.entries(window.TONED), base = all;
    const has = t => base.filter(([, l]) => l.includes(t)).length, count = {};
    for (const [, l] of base) count[l] = (count[l] || 0) + 1;
    const known = l => window.KNOWN.filter(i => window.TONED[i] === l).slice(0, 3).map(i => LANGS[i]);
    const sys = Object.keys(count).filter(l => l.length > 1).sort((a, b) => count[b] - count[a]).slice(0, 6);
    const like = window.KNOWN.filter(i => window.TONED[i]?.length > 1).sort((a, b) => LANGS[a].localeCompare(LANGS[b], 'ru'));
    const n = bare().length, sample = LEX.words.slice(0, 6).map(([k, t, d]) => `<li><b class="ipa">${esc(form(k, d))}</b><small>${esc(t)}</small></li>`).join('');
    return `<div class="tones" id="tones"><h4>Какие тоны в вашем языке</h4>
      <p class="about">Отметьте тоны, и они сразу появятся в словах. Процент – доля тоновых языков, где такой тон есть (PHOIBLE, ${plural(base.length, 'язык', 'языка', 'языков')}).</p>
      <div class="tns">${TONES.map(t => `<button data-tone="${t.id}" aria-pressed="${set.includes(t.id)}"><b>a${t.mark}</b><i aria-hidden="true">${pitchOf(t.id, set)}</i><span>${t.title}</span><small>${pct(has(t.id), base.length)}</small></button>`).join('')}</div>
      <h4>Готовые системы</h4><div class="tsy">${sys.map(l => `<button data-tset="${l}" aria-pressed="${l === mine}"><b>${[...l].map(t => 'a' + TONE[t].mark).join(' ')}</b><span>${[...l].map(t => TONE[t].title).join(', ')}</span><small>${pct(count[l], base.length)}${known(l).length ? `, например ${known(l).map(esc).join(', ')}` : ''}</small></button>`).join('')}</div>
      <div class="row"><label>Взять тоны языка <select id="tlike"><option value="">выберите</option>${like.map(i => `<option value="${window.TONED[i]}">${esc(LANGS[i])}: ${window.TONED[i].length}</option>`).join('')}</select></label>
      <label>Где стоит тон <select id="tw"${set.length === 1 ? ' disabled' : ''}><option value="syl">у каждого слога</option><option value="one"${oneTone(st) ? ' selected' : ''}>один на слово</option></select></label></div>
      <ul class="tex">${sample}</ul>
      <div class="row">${st.auto.length ? '<button id="tagain">Раздать тоны заново</button>' : ''}${n ? `<button id="tmine">Добавить тоны в мои слова: ${n}</button>` : ''}<a href="#svodesh">Тоны в списке слов</a></div></div>`;
  }
  // Кнопки, которые ставят тон в слово под курсором
  let lastLex = null;
  const toneBar = () => (toned(st) ? `<div class="tbar" role="group" aria-label="Тон для гласного у курсора"><p>Поставьте курсор после гласного и нажмите тон:</p><div>${tonesOf(st).map(t => `<button data-put="${t}" aria-label="Тон: ${TONE[t].title}">a${TONE[t].mark}</button>`).join('')}<button data-put="" aria-label="Снять тон">a</button></div></div>` : '');

  // Сто понятий; если в грамматике есть отдельное «мы с тобой», слов будет 101
  const swRows = s => swBase(s).map(x => (s.mean?.[x[0]] && s.auto.includes(x[0]) ? [x[0], `${x[1]} (и ещё: ${s.mean[x[0]]})`, x[2]] : x));
  const swBase = s => (s.ch['39A'] === 4 || s.ch['39A'] === 5 ? [...SWADESH.slice(0, 3), ['sw101', 'мы с тобой (вместе с собеседником)', 'small'], ...SWADESH.slice(3)] : SWADESH);

  // ---------- какие вопросы закрыты ответами ----------
  // st.ch – все ответы, в том числе следующие из других. st.im – что закрылось само: { v, why, old – прежний ответ человека }.
  // st.op – вопросы, которые человек открыл и ведёт сам.
  let logic = solver();
  const shut = id => st.im[id] && st.im[id].v != null;
  function split(s) {
    const base = {}, olds = {};
    for (const id in s.ch) { const m = s.im[id]; if (m && m.v === s.ch[id]) { if (m.old != null) olds[id] = m.old; } else base[id] = s.ch[id]; }
    for (const id in s.im) if (s.ch[id] == null && s.im[id].old != null) olds[id] = s.im[id].old;
    return { base, olds };
  }
  // Новый ответ (lead) важнее прежних, прежние – по важности, отложенные раньше – в последнюю очередь
  function settle(s, lead) {
    const { base, olds } = split(s), was = s.im, ch = {}, im = {}, lost = [];
    logic = solver(s.op);
    const leads = [].concat(lead || []);
    const go = (id, v) => { if (logic.accept(id, v)) ch[id] = v; else { im[id] = { v: null, old: v }; if (base[id] != null) lost.push(id); } };
    for (const l of leads) if (base[l] != null) go(l, base[l]);
    // Новый ответ закрывает и те вопросы, на которые уже отвечали: прежний ответ запоминается и вернётся, если его причина исчезнет
    if (leads.some(l => ch[l] != null)) { const now = logic.closed(); for (const id in now) if (base[id] != null && !leads.includes(id) && !s.op.includes(id)) { olds[id] = base[id]; delete base[id]; } }
    for (const id of Object.keys(base).sort((a, b) => byWeight(byId[a], byId[b]))) if (!leads.includes(id)) go(id, base[id]);
    const auto = logic.closed();
    for (const id of Object.keys(olds)) if (!auto[id] || s.op.includes(id)) go(id, olds[id]); else im[id] = { v: null, old: olds[id] };
    const all = logic.closed();
    for (const id in all) { im[id] = { ...im[id], ...all[id] }; if (all[id].v !== NA) ch[id] = all[id].v; }
    s.ch = ch; s.im = im;
    return { lost, more: Object.keys(all).filter(id => !(was[id]?.v != null)).length };
  }
  // Новые ответы в копии языка (история грамматики): они важнее прежних. Расчёт открытого языка не трогаем
  function putIn(s, to) { const keep = logic; for (const id in to) { delete s.im[id]; s.ch[id] = to[id]; } s.op = s.op.filter(id => to[id] == null); const r = settle(s, Object.keys(to)); logic = keep; return r; }
  const MAIN = F.filter(f => !twin(f.id)), decided = () => MAIN.filter(f => st.ch[f.id] != null || shut(f.id)).length;
  // Исходные ответы, из-за которых закрыт вопрос
  function roots(id, deep = 0) {
    const w = st.im[id]?.why || logic.why(id);
    return [...new Set(w.flatMap(x => (shut(x) && deep < 6 ? roots(x, deep + 1) : [x])))].filter(x => x !== id && st.ch[x] != null).slice(0, 3);
  }
  const because = id => roots(id).map(x => `<a href="#${byId[x].sec}" data-go="${x}">${named(x)}</a>`).join('; ');
  let shutOpen = false;
  function shutRow(f) {
    const m = st.im[f.id], v = m.v === NA ? null : valOf(f, m.v);
    return `<li id="f-${f.id}"><b>${esc(f.title)}${/\?$/.test(f.title) ? '' : ':'}</b> ${v ? esc(v.label) : 'вопрос не нужен'}<small>Следует из ответа ${because(f.id)}${m.old != null && m.old !== m.v ? `. Ваш прежний ответ: ${esc(valOf(f, m.old).label)}` : ''} <button class="link" data-free="${f.id}">Ответить самому</button></small></li>`;
  }

  // ---------- состояние ----------
  const SAMPLE = { ch: { '20A': 1, '26A': 2, '30A': 1, '33A': 2, '37A': 3, '49A': 6, '51A': 1, '66A': 1, '69A': 2, '81A': 1, '83A': 1, '85A': 1, '86A': 1, '87A': 1, '88A': 1, '89A': 1, '98A': 2, '102A': 2, '112A': 1, '143A': 4, '92A': 2, '116A': 1, '12A': 2, '13A': 1, '14A': 6 }, name: 'Тавори', notes: {}, lex: {}, sample: true, type: 'a', ph: 'p b t d k ɡ m n ŋ v s l r j w i u e o a'.split(' '), proc: ['nasal'], scr: 'geor' };
  const natives = nativeList(), VOC = { new: ['придуманы с нуля', 1], half: ['частью знакомы', 0.5], known: ['почти все знакомы', 0.1] };
  const clean = o => {
    const s = { ch: {}, notes: {}, lex: {}, name: '', sample: false, sy: null, sh: [], fm: { n: 1, v: 1, s: 0, a: {}, t: {}, w: {} }, wf: { c: {}, w: {} }, hi: '', hp: '', gi: [], gp: [], pn: '', par: '', type: '', tn: [], tw: 'syl', tm: '', ts: {}, ph: [], proc: [], auto: [], mean: {}, scr: '', wl: {}, im: {}, op: [], keep: [], nat: 'Русский', voc: 'new', lvl: 'C1', size: 0 };
    if (!o || typeof o !== 'object') return s;
    for (const [k, v] of Object.entries(o.ch || {})) if (byId[k] && valOf(byId[k], v)) s.ch[k] = v;
    for (const [k, v] of Object.entries(o.notes || {})) if (byId[k] && typeof v === 'string') s.notes[k] = v.slice(0, 400);
    for (const [k, v] of Object.entries(o.lex || {})) if (typeof v === 'string' && /^\w{1,8}$/.test(k)) s.lex[k] = v.slice(0, 40);
    if (typeof o.name === 'string') s.name = o.name.slice(0, 60);
    s.sample = !!o.sample;
    if (typeById[o.type]) s.type = o.type;
    const arr = x => (Array.isArray(x) ? x : []);
    s.ph = sortSounds(arr(o.ph).filter(x => PH_NUM[x] != null));
    s.proc = PROCS.map(x => x.id).filter(x => arr(o.proc).includes(x));
    s.auto = arr(o.auto).filter(k => s.lex[k]);
    if (scriptById[o.scr] || o.scr === 'own') s.scr = o.scr;
    for (const [k, v] of Object.entries(o.wl || {})) if (PH_NUM[k] != null && typeof v === 'string' && v) s.wl[k] = v.slice(0, 12);
    s.op = arr(o.op).filter(id => byId[id]);
    s.tn = sortTones(arr(o.tn));
    if (o.tw === 'one') s.tw = 'one';
    if (['none', 'num'].includes(o.tm)) s.tm = o.tm;
    for (const [k, v] of Object.entries(o.ts || {})) if (TONE[k] && typeof v === 'string' && v) s.ts[k] = v.slice(0, 8);
    s.keep = arr(o.keep).filter(id => byId[id]);
    if (SPICE[o.sp]) s.sp = o.sp;
    if (natives.some(i => LANGS[i] === o.nat)) s.nat = o.nat;
    if (VOC[o.voc]) s.voc = o.voc;
    if (CEFR[o.lvl]) s.lvl = o.lvl;
    if (Object.values(CEFR).some(l => l.words === o.size)) s.size = o.size;
    for (const [k, m] of Object.entries(o.im || {})) if (byId[k] && m && typeof m === 'object') s.im[k] = { v: Number.isInteger(m.v) ? m.v : null, old: valOf(byId[k], m.old) ? m.old : null };
    Object.assign(s.ch, derive(s));
    cleanMore(o, s);
    for (const [k, t] of WIDE) if (o.mean?.[k]) s.mean[k] = t;
    topUp(s);
    settle(s);
    tune(s);
    return s;
  };
  let st = { ch: {}, im: {}, op: [], type: '' }, hist = [], mode = 'pos', query = '', filter = 'all', view = 'tip', seen = null, more = { C: false, V: false };
  // Открытый язык лежит под KEY, как и раньше, а список всех языков – под ALL: { cur, list: [{ id, at, st }] }
  const ALL = 'conlang-projects-v1', store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let kept = store.get(KEY), projects = { cur: '', list: [] }, full = false;
  st = clean(kept || SAMPLE);
  function loadProjects(o) {
    const l = Array.isArray(o?.list) ? o.list.filter(x => x && typeof x.id === 'string' && x.st).map(x => ({ id: x.id, at: +x.at || 0, st: clean(x.st) })) : [];
    projects = { cur: l.some(x => x.id === o.cur) ? o.cur : '', list: l };
    if (!projects.cur) { projects.cur = newId(); projects.list.unshift({ id: projects.cur, at: Date.now(), st }); }
    else projects.list.find(x => x.id === projects.cur).st = st;
  }
  loadProjects(store.get(ALL));
  const save = () => { const me = projects.list.find(x => x.id === projects.cur); me.st = st; me.at = Date.now(); const ok = store.set(KEY, st) & store.set(ALL, projects); if (!ok && !full) { full = true; if (projects.list.length > 1) toast('Память браузера заполнена или закрыта. Сохраните языки в файл на странице «Мои языки».'); } };
  function openProject(id) { const x = projects.list.find(y => y.id === id); if (!x) return; projects.cur = id; st = x.st = clean(JSON.parse(JSON.stringify(x.st))); hist = []; seen = null; tuned = ''; const at = x.at; save(); x.at = at; store.set(ALL, projects); }
  // Номера из файла могут совпасть с уже занятыми: тогда даём новые и поправляем ссылки на предка
  function addProjects(l, go) {
    const map = {}; for (const x of l) if (x.id) map[x.id] = projects.list.some(y => y.id === x.id) ? newId() : x.id;
    const add = l.map(x => ({ id: x.id ? map[x.id] : newId(), at: Date.now(), st: { ...x.st, par: map[x.st.par] || x.st.par } }));
    projects.list.push(...add); if (go) openProject(add[0].id); else save();
  }
  function dropProject(id) { const x = projects.list.find(y => y.id === id); if (projects.list.length < 2 || !x) return; projects.list = projects.list.filter(y => y !== x); if (projects.cur === id) openProject(projects.list.toSorted((a, b) => b.at - a.at)[0].id); else save(); }
  const change = (fn, lead) => { hist.push(JSON.stringify(st)); if (hist.length > 60) hist.shift(); fn(); const r = settle(st, lead); tune(st); save(); return r; };
  let tt;
  const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 3200); };
  const copy = async (text, ok) => {
    try { if (window.Phone) window.Phone.copy(text); else await navigator.clipboard.writeText(text); toast(ok); }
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
  // Буквы шрифтов Noto грузим, только когда они нужны. В приложении для Android шрифты лежат рядом (android/fonts.js)
  const loaded = new Set();
  const loadFont = (f, text) => { if (!f || loaded.has(f)) return; loaded.add(f); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = window.OFFLINE || f.startsWith('Z ') ? `fonts/${f.replace(/ /g, '-')}.css` : `https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}&display=swap${text ? '&text=' + encodeURIComponent(text) : ''}`; document.head.append(l); };
  // Буква и знак над ней должны прийти в одном файле шрифта, иначе на телефоне вместо пары будут квадраты.
  // Google делит шрифт по алфавитам, поэтому просим один файл со всеми знаками МФА, латиницы, кириллицы и греческого.
  const GENT = [...new Set(PH_LIST.map(p => p.s).join('') + window.SCRIPTS.filter(x => !x.font).map(x => { const t = x.map.map(m => m[1]).join('') + Object.values(x.opt).join(''); return t + t.toUpperCase(); }).join('') + MARKS.join('') + TONES.map(t => 'a' + t.mark + t.pitch).join('') + 'ʼʻˇˆ˜¹²³⁴⁵⁶⁷⁸⁹⁰ˊˋ◌ˈ∅→ ')].sort().join('');
  loadFont('Gentium Plus', GENT);
  const curFit = () => (scriptById[st.scr] ? fitScript(st.ph, scriptById[st.scr], st.ch['12A'], st.type === 'r', st.wl) : { map: {}, unused: [] });
  // Перечисляем только нужные шрифты: длинный список на каждой строке подвешивает браузер.
  // Для букв, вписанных вручную, шрифт находим по самим буквам.
  const fontOf = {};
  for (const x of window.SCRIPTS) if (x.font) for (const m of x.map) for (const c of m[1]) if (c > '\u036f' && c !== '◌') fontOf[c] ??= x;
  for (const x of window.SIGNS) for (const [t] of x.signs) for (const c of t) fontOf[c] ??= x;
  const charsOf = sc => sc.chars ??= new Set([...sc.map.map(m => m[1]), ...(sc.signs || []).map(x => x[0])].join(''));
  const face = sc => {
    const own = [...new Set([...Object.values(st.wl || {}).join('')].filter(c => !sc?.signs || !charsOf(sc).has(c)).map(c => fontOf[c]).filter(Boolean))].slice(0, 6);
    own.forEach(scriptFont);
    const f = [...new Set([sc?.font, ...own.map(x => x.font)].filter(Boolean))];
    return f.length ? ` style="font-family:'Gentium Plus',${f.map(x => `'${x}'`).join(',')},serif"` : '';
  };
  const wr = (html, sc) => `<bdi class="scr ${sc?.dir || 'ltr'}"${face(sc)} dir="${sc?.dir === 'rtl' ? 'rtl' : 'ltr'}">${html}</bdi>`;
  function sentenceIn(sc, map, own, m) {
    const w = buildSentence(st.ch, lexNow(), m).words.map(x => put(x.m.map(y => y[0]).join(''), sc, map, own));
    return (w.length ? capital(w[0], sc) + (w.length > 1 ? ' ' + w.slice(1).join(' ') : '') : '');
  }
  const written = m => (st.scr ? sentenceIn(scriptById[st.scr], curFit().map, st.wl, m) : '');
  // У монгольского и японского шрифтов знаки тоже лежат отдельно от букв, а китайский весит мегабайты
  const scriptFont = sc => { if (sc) loadFont(sc.font, sc.id === 'mong' || sc.id === 'hira' || sc.opt.sub ? [...new Set(window.SCRIPTS.filter(x => x.font === sc.font).map(x => x.map.map(m => m[1]).join('') + Object.values(x.opt).join('')).join('') + sc.opt.marks.join('') + sc.ex[1].replace(/[^ぁ-ゟ]/g, '') + ' ')].sort().join('') : ''); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function drawSentence() {
    const { words, used } = buildSentence(st.ch, lexNow(), mode), box = $('sentence');
    const old = new Map([...box.querySelectorAll('.w')].map(e => [e.dataset.k, e.getBoundingClientRect()]));
    box.innerHTML = words.map(w => `<div class="w" data-k="${esc(w.key)}" data-r="${w.role}"><b lang="art">${w.m.map(([f, , root]) => root ? esc(f) : `<i>${esc(f)}</i>`).join('-')}</b><svg aria-hidden="true"></svg><small>${w.m.map(m => esc(m[1])).join('-')}</small></div>`).join('') + `<span class="end">${mode === 'q' ? '?' : '.'}</span>`;
    for (const e of box.querySelectorAll('.w')) {
      const svg = e.querySelector('svg'); svg.innerHTML = underline(e.dataset.r, Math.floor(svg.clientWidth));
      const a = old.get(e.dataset.k), b = e.getBoundingClientRect();
      if (a && !calm.matches && (Math.abs(a.left - b.left) > 1 || Math.abs(a.top - b.top) > 1))
        e.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    const sc = scriptById[st.scr], t = written(mode);
    scriptFont(sc);
    $('inscript').hidden = !t || (st.scr === 'own' && !Object.keys(st.wl).length);
    $('inscript').innerHTML = t ? wr(esc(t), sc) : '';
    const say = more2.said(); $('said').hidden = !say; $('said').textContent = say ? `Произносится: ${say}` : '';
    $('trans').textContent = { pos: '«Большая собака старика увидела этих двух кошек в доме, который построил мой брат»', neg: '«Большая собака старика не увидела этих двух кошек в доме, который построил мой брат»', q: '«Большая собака старика увидела этих двух кошек в доме, который построил мой брат?»' }[mode];
    $('why').textContent = used.length
      ? `Схему сейчас определяют ${plural(used.length, 'признак', 'признака', 'признаков')}. Где выбора ещё нет, взят порядок SVO и определения впереди. Подчёркивания – как в школьном разборе.`
      : 'Выбора пока нет: показаны голые корни в порядке SVO. Выбирайте признаки ниже, и предложение перестроится.';
    document.querySelectorAll('.modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  }

  // ---------- разделы ----------
  const rich = window.KNOWN.map(i => [i, F.reduce((n, f) => n + (COLS[f.id][i] && COLS[f.id][i] !== '.' ? 1 : 0), 0)]).filter(x => x[1] >= 40)
    .sort((a, b) => LANGS[a[0]].localeCompare(LANGS[b[0]], 'ru'));
  let baseFor = null;
  function drawBase() {
    if (baseFor === st.type) return;
    baseFor = st.type;
    $('base').innerHTML = '<option value="">выбрать…</option>' + rich.filter(([i]) => !st.type || window.TYPE[i] === st.type).map(([i, n]) => `<option value="${i}">${esc(LANGS[i])} (${n})</option>`).join('');
  }
  // Четыре группы: что решить, какие вышли слова, как язык менялся и что получилось
  const START = [['start', 'Быстрый старт'], ['yazyki', 'Мои языки'], ['tip', 'Тип языка'], ['ochered', 'Очередь выбора']], EXTRA = [['slova', 'Слова и аффиксы'], ['formy', 'Таблицы форм'], ['slovotest', 'Тест словообразования'], ['istoria', 'История звуков'], ['istgram', 'История грамматики'], ['ocherk', 'Очерк грамматики'], ['svodesh', 'Список Сводеша: 100 слов'], ['itog', 'Оценка: сложность и сходство'], ['dannye', 'Откуда данные']];
  const SOUND = ['fonet', 'fonol', 'pismo'], GROUPS = [['Выбор', [['', START.map(x => x[0])], ['Звуки и письмо', SOUND], ['Грамматика', S.map(s => s.id).filter(id => !SOUND.includes(id))]]], ['Слова', [['', ['slova', 'svodesh', 'formy', 'slovotest']]]], ['История', [['', ['istoria', 'istgram']]]], ['Результат', [['', ['ocherk', 'itog', 'dannye']]]]].map(([t, parts]) => ({ t, parts, ids: parts.flatMap(p => p[1]) }));
  const PAGE = Object.fromEntries([...START, ...EXTRA, ...S.map(s => [s.id, s.title])]), lastIn = {}, narrow = matchMedia('(max-width:900px)'); let navOpen = false;
  function drawNav() {
    const cnt = {}, all = {};
    for (const f of MAIN) { all[f.sec] = (all[f.sec] || 0) + 1; if (st.ch[f.id] != null || shut(f.id)) cnt[f.sec] = (cnt[f.sec] || 0) + 1; }
    const num = id => (all[id] ? `<span>${cnt[id] || 0}/${all[id]}</span>` : ''), a = id => `<a href="#${id}"${view === id ? ' aria-current="page"' : ''}>${PAGE[id]}${num(id)}</a>`;
    const at = GROUPS.find(g => g.ids.includes(view)), y = $('nav').querySelector('.np')?.scrollTop || 0; lastIn[at.t] = view;
    // На широком экране список группы открыт под её названием, на телефоне прячется под строку с названием страницы
    $('nav').innerHTML = GROUPS.map(g => `<a class="ng${g === at ? ' on' : ''}" href="#${lastIn[g.t] || (g.t === 'Выбор' ? 'tip' : g.ids[0])}">${g.t}</a>${g === at ? `<details class="np"${!narrow.matches || navOpen ? ' open' : ''}><summary><span>${PAGE[view]}</span>${num(view)}</summary>${g.parts.map(([t, l]) => (t ? `<p>${t}</p>` : '') + l.map(a).join('')).join('')}</details>` : ''}`).join('');
    $('nav').querySelector('.np').scrollTop = y;
    const n = decided(), self = Object.keys(st.im).filter(id => shut(id) && !twin(id)).length;
    $('progress').textContent = (st.sample ? 'Открыт пример. ' : '') + `Решено ${n} из ${MAIN.length} вопросов` + (self ? `, из них ${self} закрыто автоматически` : '') + (st.ph.length ? `, ${plural(st.ph.length, 'звук', 'звука', 'звуков')}` : '');
    $('type').value = st.type; $('spice').value = st.sp || ''; drawBase();
    $('undo').disabled = !hist.length;
    if (document.activeElement !== $('langname')) $('langname').value = st.name;
  }

  function option(f, v, c, s, lock) {
    const on = st.ch[f.id] === v.v, n = s.c[v.v], share = n / s.n * 100;
    const ex = v.ex ? `<span class="e">${v.ex[0] ? `<em>${esc(v.ex[0])}:</em> ` : ''}${esc(v.ex[1])}</span>` : '';
    const near = s.group ? langsOf(i => COLS[f.id][i] && digit(COLS[f.id][i]) === v.v, v.ex && v.ex[0], 5) : v.langs;
    const langs = near.length ? `<span class="g">${s.group ? 'В этом типе' : ex ? 'Также' : 'Языки'}: ${near.map(esc).join(', ')}</span>` : '';
    return `<label class="o${on ? ' on' : ''}"><input type="radio" name="${f.id}" id="${f.id}-${v.v}" value="${v.v}"${on ? ' checked' : ''}${lock ? ' disabled' : ''}>
      <span class="l">${esc(v.label)}</span>${ex}${langs}${st.ch[f.id] == null && !logic.allows(f.id).includes(v.v) ? `<span class="g no">Обычно не сочетается с ответом: ${logic.why(f.id).filter(x => st.ch[x] != null).map(named).join('; ')}</span>` : ''}
      <span class="p"><strong>${pct(n, s.n)}</strong> ${plural(n, 'язык', 'языка', 'языков')}<span class="t"><u style="width:${share}%"></u>${c ? `<s style="left:${c.p[v.v] * 100}%"></s>` : ''}</span>${s.group ? `<span class="w0">${pct(v.n, f.n)} во всех языках</span>` : ''}${c ? `<span class="c">${pct(c.p[v.v], 1)} при вашем выборе</span>` : ''}</span></label>`;
  }
  // Слово фразы: форма с показателями и пометки под ней
  const fword = w => (w.stop ? `<span class="fs">${w.stop}</span>` : `<span class="fw"><b lang="art">${w.m.map(([x, , r]) => (r ? esc(x) : `<i>${esc(x)}</i>`)).join('-')}</b><small>${w.m.map(x => esc(x[1])).filter(Boolean).join('-')}</small></span>`);
  function phraseBox(id) {
    const l = more2.phrases(id);
    return l?.length ? `<div class="fz" role="group" aria-label="Пример на вашем языке">${l.map(([ru, ws, note]) => `<div><p>${esc(ru[0].toUpperCase() + ru.slice(1))}${note ? `<small>${esc(note)}</small>` : ''}</p><div>${ws.map(fword).join(' ')}</div></div>`).join('')}</div>` : '';
  }
  function card(f) {
    const s = stat(f), lock = locked[f.id] != null, sys = f.src === 'S', c = lock ? null : condition(f);
    const [src, base] = { W: ['https://wals.info/feature/' + f.id, 'WALS ' + f.id], G: ['https://grambank.clld.org/parameters/' + f.id, 'Grambank ' + f.id], P: ['https://phoible.org', 'PHOIBLE'], S: ['https://github.com/silnrsi/langtags', 'langtags'] }[f.src];
    const shown = f.vals.filter(v => s.c[v.v] || st.ch[f.id] === v.v), none = f.vals.filter(v => !shown.includes(v));
    const opts = l => l.map(v => option(f, v, c, s, lock)).join('');
    const hint = lock && sys ? '<p class="cond">Определено выбранной письменностью. Измените её в списке выше.</p>' : lock ? `<p class="cond">Определено вашим набором звуков. ${view === 'fonet' ? 'Измените набор в таблице выше.' : '<a href="#fonet">Изменить набор</a>'}</p>`
      : s.few ? `<p class="cond">Для этого типа данных почти нет (${plural(s.had, 'язык', 'языка', 'языков')}), поэтому показаны доли по всем языкам.</p>` : '';
    const cond = c ? `<p class="cond"><b>При вашем выборе</b> (${named(c.g)}) доли другие: красная метка на полосе, ${plural(c.n, 'язык', 'языка', 'языков')} в сравнении.</p>` : '';
    const chosen = st.ch[f.id] != null;
    const ties = f.to.filter(id => kin(f.id, id)), sway = !quiet(f.id) && f.inf >= 10 && ties.length && tier(f) < 2 ? `<p class="sway">Связан с: ${ties.map(id => `<a href="#${byId[id].sec}" data-go="${id}">${esc(byId[id].title.replace(/[?:].*$/, ''))}</a>`).join(', ')}.</p>` : '';
    return `<article class="f" id="f-${f.id}"><h3>${esc(f.title)}</h3>${f.about ? `<p class="about">${esc(f.about)}</p>` : ''}${sway}
      <fieldset aria-label="${esc(f.title)}">${opts(shown)}${none.length ? `<details class="none"><summary>${plural(none.length, 'вариант не встретился', 'варианта не встретились', 'вариантов не встретились')} у языков этого типа</summary>${opts(none)}</details>` : ''}</fieldset>${phraseBox(f.id)}${hint}${cond}${f.id === '13A' ? tonePart() : ''}
      <div class="fx">${chosen ? `<label>Как это выглядит в вашем языке <input id="n-${f.id}" data-note="${f.id}" maxlength="400" value="${esc(st.notes[f.id] || '')}" autocomplete="off"></label>${lock ? '' : `<button class="link" data-reset="${f.id}">Снять выбор</button>${canPin(f) ? `<button class="link pin" data-pin="${f.id}" aria-pressed="${st.keep.includes(f.id)}">${st.keep.includes(f.id) ? 'Закреплён. Открепить' : 'Закрепить ответ'}</button>` : ''}`}` : ''}${st.op.includes(f.id) ? `<button class="link" data-shut="${f.id}">Снова определять автоматически</button>` : ''}
      <a href="${src}">${base}, ${plural(s.n, 'язык', 'языка', 'языков')}${s.group ? ' этого типа' : ''}</a></div></article>`;
  }
  const pass = f => (filter === 'all' || (filter === 'key' ? tier(f) < 2 : filter === 'open' ? st.ch[f.id] == null && !shut(f.id) : st.ch[f.id] != null));
  const hay = new Map(F.map(f => [f, (f.title + ' ' + f.about + ' ' + f.id + ' ' + f.vals.map(v => v.label + ' ' + (v.ex ? v.ex.join(' ') : '')).join(' ')).toLowerCase().replace(/ё/g, 'е')]));

  let locked = {}; const folds = new Set();
  function drawList() {
    locked = derive(st);
    const q = query.trim().toLowerCase().replace(/ё/g, 'е');
    const list = F.filter(f => (q ? q.split(/\s+/).every(w => hay.get(f).includes(w)) : f.sec === view) && pass(f)).sort(byWeight);
    const auto = list.filter(f => shut(f.id)), live = list.filter(f => !shut(f.id)), limit = q ? live.slice(0, 40) : live;
    let html = '';
    // Важное открыто сразу, частности и повторы свёрнуты: иначе раздел пугает длиной
    for (const g of [0, 1, 2, 3]) {
      const l = limit.filter(f => tier(f) === g); if (!l.length) continue;
      const fold = g > 1 && !q && filter === 'all' && l.length < limit.length, inside = `<p class="about tn">${TIER[g][1]}</p>${l.map(card).join('')}`;
      html += fold ? `<details class="fold" data-fold="${g}"${folds.has(view + g) ? ' open' : ''}><summary>${TIER[g][0]}: ${l.length}</summary>${inside}</details>` : `<h3 class="sub">${TIER[g][0]}</h3>${inside}`;
    }
    if (!list.length) html = `<p class="empty">${q ? 'Ничего не нашлось. Попробуйте короче: «падеж», «вежлив», «эргатив».' : 'Здесь таких признаков нет. Выберите «Все признаки».'}</p>`;
    if (auto.length) html += `<details class="shut"${shutOpen || q ? ' open' : ''}><summary>Закрыто вашими ответами: ${auto.length}</summary><ul>${auto.map(shutRow).join('')}</ul></details>`;
    if (limit.length < live.length) html += `<p class="empty">Показаны первые 40 из ${live.length}. Уточните запрос.</p>`;
    if ($('again')) {
      const pins = F.filter(f => f.sec === view && st.keep.includes(f.id) && st.ch[f.id] != null).length;
      $('again').textContent = F.some(f => f.sec === view && st.ch[f.id] != null && locked[f.id] == null) ? 'Другой вариант раздела' : 'Заполнить раздел';
      $('pins').textContent = pins ? `Закреплено: ${plural(pins, 'ответ', 'ответа', 'ответов')}, остальные сменятся.` : 'Чтобы ответ не менялся, закрепите его под вопросом.';
    }
    const to = !q && S[S.findIndex(s => s.id === view) + 1];
    $('list').innerHTML = html + (to ? `<p class="onward"><a href="#${to.id}">Следующий раздел: ${to.title}</a></p>` : '');
  }
  // ---------- очередь выбора ----------
  // Показанная порция не меняется, пока человек не попросит следующую: выбранная карточка не должна исчезать из-под руки
  let batch = [], batchFor = null, passed = new Set();
  const STEP = 6, queue = () => MAIN.filter(f => !['fonet', 'pismo'].includes(f.sec)).sort(byWeight);
  function nextBatch() {
    if (batchFor !== st.type) passed.clear();
    locked = derive(st); batchFor = st.type;
    const open = queue().filter(f => st.ch[f.id] == null && locked[f.id] == null && !shut(f.id));
    if (open.every(f => passed.has(f.id))) passed.clear();      // круг пройден: возвращаемся к пропущенным
    batch = open.filter(f => !passed.has(f.id)).slice(0, STEP).map(f => f.id);
    batch.forEach(id => passed.add(id));
  }
  function drawQueue() {
    if (batchFor !== st.type || !batch.length) nextBatch();
    locked = derive(st);
    const all = queue(), num = Object.fromEntries(all.map((f, i) => [f.id, i + 1])), left = all.filter(f => st.ch[f.id] == null && !shut(f.id) && !batch.includes(f.id)).length;
    const bars = TIER.slice(0, 3).map(([t], g) => { const l = all.filter(f => tier(f) === g), n = l.filter(f => st.ch[f.id] != null || shut(f.id)).length; return `<div><span>${t}</span><i><u style="width:${n / l.length * 100}%"></u></i><b>${n} из ${l.length}</b></div>`; }).join('');
    let html = '', last = null;
    for (const f of batch.map(id => byId[id])) {
      const g = tier(f);
      if (g !== last) html += `<h3 class="sub">${TIER[g][0]}</h3><p class="about tn">${TIER[g][1]}</p>`;
      last = g; html += `<p class="qn">${num[f.id]} из ${all.length}, раздел «<a href="#${f.sec}" data-go="${f.id}">${S.find(s => s.id === f.sec).title}</a>»</p>` + (shut(f.id) ? `<ul class="shut">${shutRow(f)}</ul>` : card(f));
    }
    $('view').innerHTML = `<h2>Очередь выбора</h2><p class="lead">Решения из всех разделов грамматики по убыванию важности. ${st.type ? `Порядок составлен для типа «${typeById[st.type].title.toLowerCase()}».` : 'Если выбрать <a href="#tip">тип языка</a>, порядок подстроится под него.'} ${st.ph.length ? '' : 'Звуки выбираются отдельно, в разделе <a href="#fonet">«Фонетика»</a>.'}</p>
      <div class="tiers">${bars}</div><div id="queue">${html || '<p class="empty">Все решения приняты. Посмотрите <a href="#itog">итог: сложность, уникальность и сходство</a>.</p>'}</div>
      ${batch.length ? `<div class="row"><button id="qnext"${left ? '' : ' disabled'}>Дальше по очереди</button><span>${left ? `Останется без выбора: ${left}` : 'Это последние признаки'}</span></div><p class="about">Карточку можно пропустить: очередь вернётся к ней, когда дойдёт до конца.</p>` : ''}`;
  }
  // ---------- тип языка ----------
  const alien = () => (st.type ? Object.keys(st.ch).filter(id => { if (shut(id)) return false; const s = stat(byId[id]); return s.group && !s.c[st.ch[id]]; }) : []);
  function traits() {
    const out = [];
    for (const f of F) {
      const s = stat(f); if (!s.group || s.n < 25) continue;
      let best = null;
      for (const v of f.vals) {
        if (f.src !== 'W' && v.label === 'нет') continue;
        const a = s.c[v.v] / s.n, b = v.n / f.n;
        if (a >= 0.5 && a - b > 0.12 && (!best || a - b > best.d)) best = { f, v, a, b, d: a - b };
      }
      if (best) out.push(best);
    }
    return out.sort((x, y) => y.d - x.d).slice(0, 10);
  }
  // ---------- коротко о языках ----------
  const lands = new Intl.DisplayNames(['ru'], { type: 'region' }), at = (id, i) => { const c = COLS[id]?.[i]; return c && c !== '.' ? digit(c) : null; };
  const world = {}, scrName = c => ({ Latn: 'латиница', Cyrl: 'кириллица', Hans: 'китайское', Hant: 'китайское', Jpan: 'японское', Kana: 'катакана', Arab: 'арабское' }[c] || (t => t && t[0].toLowerCase() + t.slice(1))(window.SCRIPTS.find(x => x.code === c)?.title));
  // Редкие ответы языка: не больше чем у 8% языков мира
  function oddities(i) {
    const l = [];
    for (const f of F) {
      const v = at(f.id, i); if (v == null || quiet(f.id)) continue;
      const w = world[f.id] ??= (() => { const n = f.vals.reduce((a, x) => a + both(bits[f.id][x.v], bits[f.id][x.v]), 0); return Object.fromEntries(f.vals.map(x => [x.v, [both(bits[f.id][x.v], bits[f.id][x.v]) / n, n]])); })();
      if (w[v][1] >= 150 && w[v][0] <= 0.08) l.push([w[v][0], f, v]);
    }
    return l.sort((a, b) => a[0] - b[0]).slice(0, 2);
  }
  function langCard([i, n]) {
    const [fam, genus, cc] = window.INFO[i], w = at('81A', i), c = at('49A', i), g = at('30A', i), t = at('13A', i), lab = (id, v) => valOf(byId[id], v).label;
    const code = window.SCR[i] !== '.' && window.SCODES[window.SCR.codePointAt(i) - 256], ty = typeById[window.TYPE[i]], snd = invOf[i]?.length;
    // Чего нет в WALS, узнаём из Grambank: там только «да» и «нет»
    const verb = [['GB131', 'в начале'], ['GB132', 'в середине'], ['GB133', 'в конце']].filter(([id]) => at(id, i) === 1).map(x => x[1]), any = (ids, yes, no) => { const v = ids.map(id => at(id, i)); return v.includes(1) ? yes : v.every(x => x === 0) ? no : ''; };
    const facts = [w ? (w === 7 ? 'основного порядка слов нет' : `порядок слов ${lab('81A', w)}`) : verb.length === 1 && `глагол ${verb[0]}`, c && c < 9 ? (c === 1 ? 'падежей нет' : `падежей: ${lab('49A', c)}`) : any(['GB070', 'GB071', 'GB072'], 'есть падежи', 'падежей нет'), g ? (g === 1 ? 'рода нет' : `родов: ${lab('30A', g)}`) : any(['GB051', 'GB052', 'GB053', 'GB054', 'GB192'], 'есть род или именные классы', 'рода нет'), t && ['', 'тонов нет', 'есть тоны', 'много тонов'][t], snd && `звуков: ${snd}`, code && scrName(code) && `письмо: ${scrName(code)}`].filter(Boolean).join(', ');
    const odd = oddities(i);
    return `<li><div><b>${esc(LANGS[i])}</b><small>${fam.startsWith('изолят') ? 'Изолят: родственных языков нет' : `Семья: ${fam}${genus ? `, ветвь: ${genus}` : ''}`}${cc ? `. ${cc.split(' ').map(x => lands.of(x)).join(', ')}` : ''}</small><p>${ty ? `${ty.title}: ` : ''}${facts || 'основных сведений в базах нет'}.</p>${odd.length ? `<small>Необычное: ${odd.map(([p, f, v]) => `${esc(f.title)} – ${esc(valOf(f, v).label)} (${pct(p, 1)} языков)`).join('; ')}</small>` : ''}</div><button data-base="${i}" aria-label="Взять за основу: ${esc(LANGS[i])}">Взять за основу<small>${plural(n, 'признак', 'признака', 'признаков')}</small></button></li>`;
  }
  let langQ = '', langF = '', langN = 20;
  const low = s => s.trim().toLowerCase().replace(/ё/g, 'е');
  function drawLangs() {
    const q = low(langQ), l = rich.filter(([i]) => (!st.type || window.TYPE[i] === st.type) && (!langF || window.INFO[i][0] === langF) && (!q || low([LANGS[i], ...window.INFO[i].slice(0, 2), ...window.INFO[i][2].split(' ').filter(Boolean).map(x => lands.of(x))].join(' ')).includes(q)));
    $('langn').textContent = l.length ? `Языков: ${l.length}${st.type ? ', только выбранного типа' : ''}` : `Ничего не нашлось${st.type ? ' среди языков выбранного типа' : ''}. Измените запрос.`;
    $('langs').innerHTML = l.slice(0, langN).map(langCard).join('');
    $('langmore').hidden = l.length <= langN;
  }
  const langBlock = () => {
    const n = {}; for (const [i] of rich) if (!st.type || window.TYPE[i] === st.type) n[window.INFO[i][0]] = (n[window.INFO[i][0]] || 0) + 1;
    if (!n[langF]) langF = '';
    return `<h3 class="sub" id="langhead">Сделать похожим на настоящий язык</h3><p class="lead">Коротко о каждом языке, который можно взять за основу. Его грамматика, звуки и письмо заменят нынешние ответы, а дальше меняйте что угодно. Шаг можно отменить.</p>
      <div class="filters"><input type="search" id="langq" placeholder="Язык, семья, страна" aria-label="Поиск языка" value="${esc(langQ)}"><select id="langf" aria-label="Семья языков"><option value="">Любая семья</option>${Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b, 'ru')).map(f => `<option value="${esc(f)}"${f === langF ? ' selected' : ''}>${esc(f.startsWith('изолят') ? 'изоляты' : f)} (${n[f]})</option>`).join('')}</select></div>
      <p class="about" id="langn" role="status"></p><ul class="lgs" id="langs"></ul><button id="langmore" hidden>Показать ещё</button>`;
  };
  function drawType() {
    const all = TYPES.reduce((n, t) => n + t.n, 0), t = typeById[st.type], bad = alien();
    const row = (id, title, short, body, right) => `<label class="o ty${st.type === id ? ' on' : ''}"><input type="radio" name="type" id="type-${id || 'any'}" value="${id}"${st.type === id ? ' checked' : ''}><span class="l">${title}<small>${short}</small></span>${body}${right}</label>`;
    $('view').innerHTML = `<h2>Тип языка</h2><p class="lead">Нужен готовый язык за несколько минут? Есть <a href="#start">быстрый старт</a>. Чтобы решать всё по порядку, начните отсюда или <a href="#tip" data-to="langhead">возьмите за основу настоящий язык</a>. Когда тип выбран, проценты, списки языков, случайная грамматика и список основ берутся только из языков этого типа, а варианты, которые у него не встречаются, спрятаны. Пример фразы может быть из языка другого типа: он поясняет само явление.</p>
      <fieldset aria-label="Тип языка">${TYPES.map(t => row(t.id, t.title, t.short, `<span class="g">${esc(t.about)}</span><span class="e"><em>${esc(t.ex[0])}:</em> ${esc(t.ex[1])}</span><span class="g">Также: ${t.langs.filter(l => l !== t.ex[0]).slice(0, 8).map(esc).join(', ')}</span>`,
        `<span class="p"><strong>${pct(t.n, all)}</strong> ${plural(t.n, 'язык', 'языка', 'языков')}<span class="t"><u style="width:${t.n / all * 100}%"></u></span></span>`)).join('')}
      ${row('', 'Любой тип', 'без ограничений', '<span class="g">Доли считаются по всем языкам мира, доступны все варианты.</span>', '')}</fieldset>
      ${bad.length ? `<section class="bad"><h3 class="g">Не подходит к этому типу</h3><p>Эти ваши решения не встретились ни в одном языке группы. Их можно оставить: язык станет необычным.</p><ul>${bad.map(id => `<li>${named(id)} <a href="#${byId[id].sec}" data-go="${id}">Изменить</a></li>`).join('')}</ul><button id="dropbad">Снять эти решения</button></section>` : ''}
      ${t ? `<h3 class="g">Чем этот тип отличается</h3><p class="lead">Признаки, которые у языков этой группы встречаются намного чаще, чем в мире в целом.</p><ul class="traits">${traits().map(x => `<li><span>${esc(x.f.title)}${/\?$/.test(x.f.title) ? '' : ':'} <b>${esc(x.v.label)}</b><small>${pct(x.a, 1)} в группе, ${pct(x.b, 1)} во всех языках</small></span>${st.ch[x.f.id] === x.v.v ? '<em>выбрано</em>' : `<button data-take="${x.f.id}-${x.v.v}" aria-label="Выбрать: ${esc(x.f.title)} ${esc(x.v.label)}">Выбрать</button>`}</li>`).join('')}</ul>` : ''}
      <p class="lead">Дальше: <a href="#fonet">звуки</a> или <a href="#ochered">очередь выбора</a>, где решения идут от главных к частным.</p>
      <p class="lead">Чистых типов почти не бывает. Как языки распределены по группам, написано в разделе <a href="#dannye">«Откуда данные»</a>.</p>${langBlock()}`;
    drawLangs();
  }

  // ---------- звуки ----------
  const chip = (s, base, on) => { const n = PH_NUM[s], k = both(phMask[n], base), all = both(base, base); return `<button class="ph${k ? '' : ' zero'}" data-ph="${esc(s)}" aria-pressed="${on}" aria-label="${esc(s)}: ${esc(PH_LIST[n].d)}, ${pct(k, all)} языков"><b>${esc(s)}</b><small>${pct(k, all)}</small></button>`; };
  // Чего нет в наборе, хотя языки с такими же звуками почти всегда это имеют
  function lacking(base) {
    const mine = st.ph.map(s => PH_NUM[s]), out = [];
    if (mine.length < 5) return out;
    PH_LIST.forEach((p, y) => {
      if (st.ph.includes(p.s)) return;
      let best = null;
      for (const x of mine) { const m = and(phMask[x], base), n = both(m, m); if (n < 25) continue; const r = both(m, phMask[y]) / n; if (r >= 0.85 && (!best || r > best.r)) best = { s: p.s, r, x: PH_LIST[x].s }; }
      if (best) out.push(best);
    });
    return out.sort((a, b) => b.r - a.r).slice(0, 6);
  }
  function soundInfo() {
    const p = PH_LIST[PH_NUM[seen]]; if (!p) return '<p>Наведите на звук или нажмите на него: здесь появятся описание, пример и языки. Нажатие добавляет звук в набор или убирает его.</p>';
    const base = phBase(), m = phMask[PH_NUM[seen]], all = both(base, base), k = both(m, base);
    const near = p.langs;
    return `<b class="big">${esc(p.s)}</b><div><p>${esc(p.d[0].toUpperCase() + p.d.slice(1))}. <strong>${pct(k, all)}</strong> языков.</p>${p.ex ? `<p class="e"><em>${esc(p.ex[0])}:</em> ${esc(p.ex[1])}</p>` : ''}${near.length ? `<p class="g">${p.ex ? 'Также' : 'Языки'}: ${near.map(esc).join(', ')}</p>` : ''}</div>`;
  }
  function soundsHead() {
    const c = st.ph.filter(s => PH_LIST[PH_NUM[s]].k === 'C'), v = st.ph.filter(s => PH_LIST[PH_NUM[s]].k === 'V'), base = phBase(), lack = lacking(base);
    return `<p class="set">${st.ph.length ? `<span>Согласные (${c.length}): <b>${c.map(esc).join(' ') || '–'}</b></span><span>Гласные (${v.length}): <b>${v.map(esc).join(' ') || '–'}</b></span>` : 'Набор пуст. Отмечайте звуки в таблице или возьмите случайный набор.'}</p>
      ${toned(st) ? `<p class="about">Тоны: ${tonesText()}. <a href="#fonol" data-go="13A">Изменить тоны</a></p>` : ''}
      ${st.ph.length > 5 ? (p => `<p class="about">Фонетическая сложность: <b>${dec(p.score)} из 10</b>, ${level(p.score)}. <a href="#itog">Из чего она складывается</a></p>`)(phonNow()) : ''}
      <p class="about">Можно начать и с письма: <a href="#pismo">выберите письменность</a>, и приложение возьмёт звуки из неё.</p>
      <div class="row"><button id="phrand">Случайный набор</button><button id="phwords"${c.length && v.length ? '' : ' disabled'}>Придумать слова из этих звуков</button><button id="phclear"${st.ph.length ? '' : ' disabled'}>Очистить набор</button></div>
      ${lack.length ? `<div class="lack"><p>Чего обычно не хватает в таком наборе:</p><ul>${lack.map(x => `<li>${chip(x.s, base, false)}<small>есть в ${pct(x.r, 1)} языков со звуком ${esc(x.x)}</small></li>`).join('')}</ul></div>` : ''}`;
  }
  function drawSounds() {
    const base = phBase();
    const rows = (k, m) => PHONES.filter(g => g.k === k && !!g.more === m).map(g => `<div class="pr"><h4>${g.title}</h4><div>${g.ph.map(p => chip(p.s, base, st.ph.includes(p.s))).join('')}</div></div>`).join('');
    const part = (k, t, m) => `<h3 class="g">${t}</h3>${rows(k, false)}<details class="mph" data-more="${k}"${more[k] ? ' open' : ''}><summary>${m}</summary>${rows(k, true)}</details>`;
    $('sounds').innerHTML = `<div id="phhead">${soundsHead()}</div><div id="phinfo">${soundInfo()}</div>
      <p class="about">Процент под звуком: в какой доле языков он есть. Описано ${plural(both(base, base), 'язык', 'языка', 'языков')}.</p>
      ${part('C', 'Согласные', 'Ещё согласные: абруптивные, придыхательные, мягкие, огублённые, долгие и другие')}${part('V', 'Гласные', 'Ещё гласные: долгие, носовые, дифтонги, с особым голосом')}<h3 class="sub">Признаки звуковой системы</h3>`;
  }
  // ---------- звуки и фонология по образцу настоящего языка ----------
  const PHONO = F.filter(f => f.sec === 'fonol').map(f => f.id), sounding = window.KNOWN.filter(i => invOf[i]).sort((a, b) => LANGS[a].localeCompare(LANGS[b], 'ru'));
  const LIKE0 = ['Русский', 'Английский', 'Французский', 'Испанский', 'Немецкий', 'Финский', 'Турецкий', 'Грузинский', 'Арабский (египетский)', 'Хинди', 'Китайский', 'Японский', 'Вьетнамский', 'Гавайский', 'Суахили', 'Зулу', 'Навахо', 'Кечуа (Куско)'];
  let likeQ = '', like = null, likeN = 24, likeOpen = false;
  // Чего в базе нет, берём у большинства родственных языков: сначала по ветви, потом по семье
  function phonoOf(i) {
    const own = {}, kin = {}, [fam, genus] = window.INFO[i] || [], solo = !fam || fam.startsWith('изолят');
    for (const id of PHONO) { const v = at(id, i); if (v) own[id] = v; }
    if (!own['13A'] && window.TONED[i]?.length > 1) own['13A'] = window.TONED[i].length > 2 ? 3 : 2;
    for (const id of PHONO) if (!own[id]) for (const [k, x] of solo ? [] : [[1, genus], [0, fam]]) {
      if (!x || kin[id]) continue;
      const n = {}; let all = 0; for (const j of window.KNOWN) if (j !== i && window.INFO[j]?.[k] === x && at(id, j)) { n[at(id, j)] = (n[at(id, j)] || 0) + 1; all++; }
      const best = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; if (all > 1 && n[best] * 2 > all) kin[id] = +best;
    }
    return { own, kin };
  }
  function likeCard() {
    const list = sortSounds(invOf[like].map(n => PH_LIST[n].s)), { own, kin } = phonoOf(like), fam = window.INFO[like], tn = sortTones([...(window.TONED[like] || '')]), lost = PHONO.filter(id => !own[id]);
    const part = k => list.filter(s => PH_LIST[PH_NUM[s]].k === k), C = part('C'), V = part('V'), same = list.join(' ') === st.ph.join(' ');
    return `<div class="likec"><h4>${esc(LANGS[like])}</h4><p class="set"><span>Согласные (${C.length}): <b>${C.map(esc).join(' ')}</b></span><span>Гласные (${V.length}): <b>${V.map(esc).join(' ')}</b></span></p>
      <dl>${PHONO.filter(id => own[id]).map(id => `<div><dt>${esc(byId[id].title)}</dt><dd>${esc(valOf(byId[id], own[id]).label)}${id === '13A' && tn.length && own[id] > 1 ? `: ${tn.map(t => TONE[t].title).join(', ')}` : ''}</dd></div>`).join('')}</dl>
      ${lost.length ? `<p class="about">${lost.length === PHONO.length ? 'Слог, тон и ударение в базе не описаны' : `В базе не описано: ${lost.map(id => byId[id].title.toLowerCase()).join(', ')}`}. ${lost.every(id => kin[id]) ? 'Возьмём то, что обычно у родственных языков.' : 'Подберём правдоподобный ответ, где можно – по родственным языкам.'}</p>` : ''}
      <div class="row"><button data-like="all">Взять звуки и фонологию</button><button data-like="near">Похоже, но не копия</button><button data-like="snd"${same ? ' disabled' : ''}>Только звуки</button></div>
      <p class="about">«Похоже, но не копия» заменит несколько звуков${fam && !fam[0].startsWith('изолят') ? ', по возможности на звуки родственных языков' : ''}. Грамматика и письмо не изменятся.</p></div>`;
  }
  function drawLike() {
    const box = $('like'); if (!box) return;
    const q = low(likeQ), all = q ? sounding.filter(i => low([LANGS[i], ...(window.INFO[i] || []).slice(0, 2), ...(window.INFO[i]?.[2] || '').split(' ').filter(Boolean).map(x => lands.of(x))].join(' ')).includes(q)) : [...LIKE0.map(n => sounding.find(i => LANGS[i] === n)).filter(i => i != null), ...sounding.filter(i => !LIKE0.includes(LANGS[i]))];
    $('likelist').innerHTML = all.slice(0, likeN).map(i => `<button data-lang="${i}" aria-pressed="${i === like}">${esc(LANGS[i])}</button>`).join('') + (all.length > likeN ? `<button class="link" id="likemore">Ещё языки: ${all.length - likeN}</button>` : '');
    $('liken').textContent = q ? (all.length ? `Нашлось языков: ${all.length}` : 'Такого языка с описанными звуками нет. Попробуйте название семьи или страны.') : `Языков с описанными звуками: ${sounding.length}. Сначала самые известные.`;
    $('likecard').innerHTML = like == null ? '' : likeCard();
  }
  const likeBlock = () => `<details class="mph" id="like"${likeOpen || !st.ph.length ? ' open' : ''}><summary>Сделать как в настоящем языке</summary><p class="about">Выберите язык-образец: от него можно взять набор звуков, строение слога, тоны и ударение.</p>
    <input type="search" id="likeq" placeholder="Язык, семья или страна" aria-label="Найти язык-образец" value="${esc(likeQ)}"><p class="about" id="liken" role="status"></p><div class="row" id="likelist"></div><div id="likecard"></div></details>`;
  // Несколько звуков меняем на звуки родственников, а если их нет – на частые в мире
  function similarSet(list, i) {
    const [fam, genus] = window.INFO[i] || [], near = {}, l = [...list], n = Math.min(4, Math.max(2, Math.round(list.length / 10)));
    if (fam && !fam.startsWith('изолят')) for (const j of sounding) if (j !== i && window.INFO[j]?.[0] === fam) for (const x of invOf[j]) near[PH_LIST[x].s] = (near[PH_LIST[x].s] || 0) + (genus && window.INFO[j][1] === genus ? 4 : 1);
    const kind = s => PH_LIST[PH_NUM[s]].k, pool = PH_LIST.filter(p => !list.includes(p.s) && (near[p.s] || p.n > 250)), share = s => PH_LIST[PH_NUM[s]].n;
    for (let t = 0; t < n; t++) {
      const out = draw1(l.filter(s => list.includes(s) && share(s) < 1500 && l.filter(x => kind(x) === kind(s)).length > (kind(s) === 'V' ? 3 : 6)), s => -Math.log(share(s)) / 2), can = out && pool.filter(p => p.k === kind(out) && !l.includes(p.s));
      if (can?.length) l.splice(l.indexOf(out), 1, draw1(can, p => Math.log((near[p.s] || 0.2) * p.n)).s);
    }
    return l;
  }
  function takeLike(how) {
    const i = like, list = invOf[i].map(n => PH_LIST[n].s), pin = id => st.keep.includes(id) && st.ch[id] != null; let n = 0;
    change(() => {
      for (const f of F) if (f.sec === 'fonet') delete st.ch[f.id];
      st.op = st.op.filter(id => byId[id].sec !== 'fonet');
      setSounds(how === 'near' ? similarSet(list, i) : list); st.wl = {};
      if (how !== 'snd') {
        const { own, kin } = phonoOf(i), ids = PHONO.filter(id => !pin(id));
        for (const id of ids) { delete st.ch[id]; delete st.im[id]; const v = own[id] || kin[id]; if (v) st.ch[id] = v; }
        st.op = st.op.filter(id => !ids.includes(id)); st.sy = null;
        if (!pin('13A')) { st.tn = own['13A'] > 1 ? sortTones([...(window.TONED[i] || '')]) : []; st.tm = ''; st.ts = {}; }
        settle(st);
        const rest = new Set(ids.filter(id => st.ch[id] == null && !shut(id))); if (rest.size) fill(st, rest);
      }
      if (st.auto.length || !Object.keys(st.lex).length) n = newWords(st);
    });
    likeOpen = true; draw(true); document.querySelector(`[data-like="${how}"]:not(:disabled), #like summary`)?.focus({ preventScroll: true });
    toast(`${LANGS[i]}: ${count(st.ph)}${how === 'snd' ? '' : ', фонология тоже взята'}.${n ? ' Слова придуманы из этих звуков.' : ''} Вернуть можно кнопкой «Отменить».`);
  }
  // Обновить набор на месте, чтобы не терять фокус и прокрутку
  function syncSounds() {
    if (!$('sounds')) return;
    const top = $('phinfo').getBoundingClientRect().top, f = document.activeElement, inHead = $('phhead').contains(f);
    $('phhead').innerHTML = soundsHead(); $('phinfo').innerHTML = soundInfo();
    $('sounds').querySelectorAll('.pr [data-ph]').forEach(b => b.setAttribute('aria-pressed', st.ph.includes(b.dataset.ph)));
    if (!inHead) scrollBy({ top: $('phinfo').getBoundingClientRect().top - top, behavior: 'instant' });
    else $(f.id)?.focus({ preventScroll: true });
    drawList();
  }
  // ---------- письменность ----------
  let moreScr = false, moreSgn = false;
  const listOf = (l, n = 8) => l.slice(0, n).map(esc).join(', ') + (l.length > n ? ` и ещё ${l.length - n}` : '');
  function fitText(x) {
    const by = q => st.ph.filter(s => q.includes(x.map[s]?.q)), own = by(['exact', 'same', 'rule']), o = [];
    o.push(`Своя буква есть у ${own.length} из ${plural(st.ph.length, 'звука', 'звуков', 'звуков')}`);
    if (by(['near']).length) o.push(`буквы близких звуков возьмут ${listOf(by(['near']))}`);
    if (by(['seq']).length) o.push(`сочетанием букв пишутся ${listOf(by(['seq']))}`);
    if (by(['skip']).length) o.push(`не пишутся ${listOf(by(['skip']))}`);
    if (by(['mark']).length) o.push(x.sc.kind === 'h' ? `не различаются на письме ${listOf(by(['mark']))}` : `добавочный знак нужен для ${listOf(by(['mark']))}`);
    if (x.unused.length) o.push(`без дела останется ${plural(x.unused.length, 'буква', 'буквы', 'букв')}`);
    let t = o.join('; ') + '.';
    if (x.sc.kind === 's') t += { 1: ' Простой слог вашего языка хорошо ложится на слоговое письмо.', 3: ' Группы согласных писать неудобно: появятся лишние гласные.' }[st.ch['12A']] || '';
    if (x.sc.kind === 'c') t += st.type === 'r' ? ' Для корневого языка запись одних согласных удобна.' : x.sc.opt.mute ? ' Читатель восстанавливает гласные сам.' : ' Гласные обозначены необязательными значками.';
    return t;
  }
  function scriptRow(x) {
    const sc = x.sc, on = st.scr === sc.id, g = st.type ? and(typeMask[st.type], scrAll) : scrAll, all = both(g, g), few = all < FEW;
    const base = few ? scrAll : g, tot = both(base, base), k = codesOf(sc).reduce((a, c) => a + (scrMask[c] ? both(scrMask[c], base) : 0), 0);
    return `<label class="o${on ? ' on' : ''}" data-sc="${sc.id}"><input type="radio" name="scr" id="scr-${sc.id}" value="${sc.id}"${on ? ' checked' : ''}>
      <span class="l">${esc(sc.title)}<small>${vid(sc)}, ${DIR[sc.dir]}</small></span>
      <span class="smp">${wr(esc(x.map ? sentenceIn(sc, x.map, {}, 'pos') : letters(sc)), sc)}</span>
      <span class="g">${sc.kind === 'x' ? signText(sc) : x.map ? fitText(x) : `Звуки письма: ${count(scriptSounds(sc).list)}.`}</span>${scrS.length && hasLetters(sc, scrS) ? (m => `<span class="g">Выбранные звуки: ${scrS.map(s => `<b class="ipa">${esc(s)}</b> – ${wr(esc(letterOf(sc, m, s)), sc)}`).join(', ')}</span>`)(fitScript(scrS, sc).map) : ''}<span class="g">${esc(sc.about)}</span><span class="e"${sc.ex[1] ? '' : ' hidden'}>${sc.ex[0] ? `<em>${esc(sc.ex[0])}:</em> ` : ''}<bdi class="scr"${face(sc)} dir="ltr">${esc(sc.ex[1])}</bdi></span>
      <span class="p">${x.map && sc.kind !== 'x' ? `<strong>${Math.round(x.score * 100)}%</strong> подходит<span class="t"><u style="width:${x.score * 100}%"></u></span>` : ''}<span class="w0">${sc.kind === 'x' ? ERA[sc.g] : k ? `Этим письмом пользуются ${pct(k, tot)} языков${st.type && !few ? ' этого типа' : ''}` : 'В выборке нет языков с этим основным письмом'}</span></span></label>${on ? takeRow(sc) : ''}`;
  }
  const ERA = { o: 'Древнее письмо', n: 'Живое или недавнее письмо', f: 'Вымышленное или искусственное письмо' };
  const signText = sc => `${sc.map.length > 7 ? `Известно чтение ${plural(sc.map.length, 'знака', 'знаков', 'знаков')}, остальные звуки вы раздаёте сами.` : 'Звуки знакам назначаете вы: приложение предложит раскладку, её можно изменить.'} Знаков на выбор: ${sc.signs.length}.`;
  // ---------- звуки из письменности ----------
  const codesOf = sc => [sc.code, ...(sc.code === 'Hans' ? ['Hant', 'Hani'] : [])];
  const count = l => { const v = l.filter(s => PH_LIST[PH_NUM[s]].k === 'V').length; return `${plural(l.length - v, 'согласный', 'согласных', 'согласных')}, ${plural(v, 'гласный', 'гласных', 'гласных')}`; };
  // Умеренный набор: звуки письма, которые есть хотя бы у каждого пятого языка, но не меньше 10 согласных и 3 гласных
  // Зубные t̪ и d̪ считаем обычными t и d: в описаниях языков их часто не различают
  function commonSounds(list) {
    list = [...new Set(list.map(s => PH_NUM[s.replace('\u032a', '')] != null ? s.replace('\u032a', '') : s))];
    const base = phBase(), all = both(base, base), share = s => both(phMask[PH_NUM[s]], base) / all;
    return sortSounds(['C', 'V'].flatMap(k => list.filter(s => PH_LIST[PH_NUM[s]].k === k).sort((a, b) => share(b) - share(a)).filter((s, i) => i < (k === 'C' ? 10 : 3) || share(s) >= 0.2)));
  }
  function takeRow(sc) {
    if (sc.kind === 'x' && sc.map.length < 8) return `<p class="about take">${st.ph.length < 3 ? 'Своих звуков у этого письма здесь нет. <a href="#fonet">Выберите звуки</a>, и под списком письменностей появится таблица, где их можно раздать знакам.' : 'Какой знак какой звук обозначает, решаете вы: таблица ниже, <a href="#pismo" data-to="alphabet">перейти к ней</a>.'}</p>`;
    const { list, bare } = scriptSounds(sc), all = sortSounds(list), some = commonSounds(all), now = sortSounds(st.ph).join(' ');
    const opt = (id, l, t, d) => `<div class="tk"><button data-snd="${id}"${l.join(' ') === now ? ' disabled' : ''}>${t}</button><p><b>${count(l)}</b>${l.join(' ') === now ? ', уже взяты' : ''}. ${d}</p><p class="ipa">${l.map(esc).join(' ')}</p></div>`;
    const codes = codesOf(sc), who = [];
    for (const i in invOf) { const c = window.SCR[i] !== '.' && window.SCODES[window.SCR.codePointAt(i) - 256]; if (codes.includes(c) && (!st.type || window.TYPE[i] === st.type)) who.push(+i); }
    who.sort((a, b) => LANGS[a].localeCompare(LANGS[b], 'ru'));
    return `<details class="take"${takeOpen ? ' open' : ''}><summary>Взять звуки из этой письменности</summary>
      ${st.ph.length ? '<p class="about">Нынешний набор звуков заменится. Шаг можно отменить.</p>' : ''}${bare ? '<p class="about">Гласных это письмо не показывает, поэтому добавлены a, i, u: они встречаются чаще всего.</p>' : ''}
      ${opt('all', all, 'Все звуки письма', 'По одному звуку на букву.')}
      ${all.length - some.length > 2 ? opt('some', some, 'Только частые', 'Без звуков, которые в языках мира редки.') : ''}
      ${who.length ? `<div class="tk"><select id="takelang" aria-label="Взять звуки языка, который пользуется этим письмом"><option value="">Как в живом языке…</option>${who.map(i => `<option value="${i}">${esc(LANGS[i])} (${invOf[i].length})</option>`).join('')}</select><p>Настоящий набор звуков языка${st.type ? ' вашего типа' : ''} с этим письмом. В скобках число звуков.</p></div>` : ''}</details>`;
  }
  let takeOpen = true;
  function takeSounds(list, from) {
    let n = 0;
    change(() => { setSounds(list); st.wl = {}; if (st.auto.length || !Object.keys(st.lex).length) n = newWords(st); });
    const y = $('scr-' + st.scr)?.getBoundingClientRect().top;
    drawNav(); drawSentence(); drawWriting(); drawList();
    const r = $('scr-' + st.scr); if (r && y != null) { scrollBy({ top: r.getBoundingClientRect().top - y, behavior: 'instant' }); r.focus({ preventScroll: true }); }
    toast(`${from}: ${count(st.ph)}. Изменить набор можно в разделе «Фонетика».${n ? ' Слова придуманы из этих звуков.' : ''}`);
  }
  // Пока звуков нет, вместо фразы показываем буквы
  const letters = sc => (sc.signs ? sc.signs.map(x => [[''], x[0]]) : sc.map).filter(([k]) => k[0][0] !== '^').map(([, v]) => v.split(/[\/,]/).find(Boolean)?.replace('+', '')).filter(Boolean).slice(0, 14).join(' ');
  // Без звуков оценивать нечего: сначала по одному образцу каждой письменности, от частых к редким, потом варианты
  function plainRank() {
    const seen = {}, use = c => scrMask[c] ? both(scrMask[c], scrAll) : 0;
    return window.SCRIPTS.map(sc => ({ sc, turn: seen[sc.code] = (seen[sc.code] || 0) + 1, use: use(sc.code) })).sort((a, b) => Math.min(a.turn, 2) - Math.min(b.turn, 2) || b.use - a.use);
  }
  const allRanked = () => [...(st.ph.length < 3 ? plainRank() : rankScripts(st.ph, st.ch['12A'], st.type === 'r')), ...window.SIGNS.map(sc => (st.ph.length < 3 ? { sc } : { sc, ...fitScript(st.ph, sc) }))];
  const vid = sc => sc.kind === 'x' ? VID.x : ({ 5: 'иероглифы, взяты по звучанию', 6: 'смешанное, показаны звуковые знаки' }[sc.opt.s1] || VID[sc.kind]);
  const GROUP = [['', 'Любой вид'], ['a', 'Алфавиты'], ['c', 'Консонантные'], ['b', 'Слогоалфавиты'], ['s', 'Слоговые'], ['i', 'Иероглифические'], ['rtl', 'Справа налево'], ['ttb', 'Сверху вниз'], ['live', 'Есть в выборке языков'], ['x', 'Без чтения: звуки назначаете вы'], ['go', 'Древние без чтения'], ['gf', 'Вымышленные и искусственные']];
  const inGroup = (sc, g) => !g || sc.dir === g || (g[0] === 'g' ? sc.g === g[1] : g === 'live' ? !!scrMask[sc.code] : g === 'i' ? !!sc.opt.s1 : g === 'a' ? 'ah'.includes(sc.kind) : sc.kind === g);
  let scrQ = '', scrG = '', scrS = [], sndOpen = false, sndMore = false;
  // Выбор по звукам: у кнопки стоит, сколько письменностей останется, если её нажать, поэтому пустого списка не бывает
  const fits = ({ sc }, q, want) => inGroup(sc, scrG) && (!q || [sc.title, ...sc.ex, sc.about].join(' ').toLowerCase().replace(/ё/g, 'е').includes(q)) && hasLetters(sc, want);
  const scrText = () => scrQ.trim().toLowerCase().replace(/ё/g, 'е');
  let lettered = null; const canWrite = p => (lettered ??= new Set(allRanked().flatMap(({ sc }) => (hasLetters(sc, []), sc.soundKeys.flat())))).has(p.s);
  function soundSift(rank) {
    const box = $('scrsnd'); if (!box) return;
    const q = scrText(), left = rank.filter(x => fits(x, q, scrS));
    const btn = p => { const on = scrS.includes(p.s), n = on ? left.length : left.filter(x => hasLetters(x.sc, [...scrS, p.s])).length; return { n, on, html: `<button data-ssnd="${esc(p.s)}" aria-pressed="${on}"${n || on ? '' : ' disabled'} aria-label="${esc(p.s)}: ${esc(p.d)}, письменностей: ${n}"><b>${esc(p.s)}</b><small>${n}</small></button>` }; };
    const part = (k, m) => PHONES.filter(g => g.k === k && !!g.more === m).flatMap(g => g.ph.filter(canWrite).map(btn)).filter(x => !m || x.n || x.on).map(x => x.html).join('');
    const C = part('C', true), V = part('V', true);
    box.innerHTML = `<summary>Выбор по звукам${scrS.length ? `: <b class="ipa">${scrS.map(esc).join(' ')}</b>` : ''}</summary>
      <p class="about">Отметьте звуки, для которых в письме должна быть своя буква. Под звуком – сколько письменностей останется. Набор звуков вашего языка от этого не меняется.</p>
      <h4>Согласные</h4><div class="chips snd">${part('C', false)}</div><h4>Гласные</h4><div class="chips snd">${part('V', false)}</div>
      ${C || V ? `<details class="mph" data-sndmore${sndMore ? ' open' : ''}><summary>Ещё звуки: придыхательные, долгие, носовые и другие</summary><div class="chips snd">${C}${V}</div></details>` : ''}
      <div class="row"><button id="sndgo"${scrS.length ? '' : ' disabled'}>Показать письменности: ${left.length}</button><button id="sndno"${scrS.length ? '' : ' disabled'}>Снять отметки</button></div>`;
    box.open = sndOpen;
  }
  // Без отбора – пять лучших и свёрнутые остальные, с отбором – всё, что ему отвечает, одним списком
  function sift() {
    const box = $('scrlist'); if (!box) return;
    const q = scrText(), rank = allRanked(), none = st.ph.length < 3, cur = rank.find(x => x.sc.id === st.scr);
    const mine = list => cur && !list.includes(cur) ? `<p class="sub">Ваш выбор</p>${scriptRow(cur)}` : '';
    const own = `<details class="mph" data-sgn${moreSgn ? ' open' : ''}><summary>Письма, которым звуки назначаете вы: ${window.SIGNS.length}, древние и вымышленные</summary><div>${rank.filter(x => x.sc.signs && x !== cur).map(scriptRow).join('')}</div></details>`;
    soundSift(rank);
    if (q || scrG || scrS.length) {
      const l = rank.filter(x => fits(x, q, scrS));
      $('scrn').textContent = l.length ? `Найдено: ${l.length} из ${rank.length}, ${none ? 'сначала распространённые' : 'от подходящих к неудобным'}` : `Ничего не нашлось. Измените запрос или вид письма${scrS.length ? ' либо снимите отметки со звуков' : ''}.`;
      box.innerHTML = l.map(scriptRow).join('') + mine(l);
    } else if (none) {
      const l = rank.filter(x => !x.sc.signs);
      $('scrn').textContent = `Письменностей с чтением: ${l.length}, сначала распространённые`;
      box.innerHTML = l.map(scriptRow).join('') + (cur?.sc.signs ? mine(l) : '') + own;
    } else {
      const top = rank.slice(0, 5), rest = rank.slice(5).filter(x => x !== cur && !x.sc.signs);
      $('scrn').textContent = '';
      box.innerHTML = `${top.map(scriptRow).join('')}${mine(top)}<details class="mph" data-scr${moreScr ? ' open' : ''}><summary>Остальные письменности: ${rest.length}, от подходящих к неудобным</summary><div>${rest.map(scriptRow).join('')}</div></details>${own}`;
    }
    box.querySelectorAll('[data-sc]').forEach(e => onView.observe(e));
  }
  // Шрифт письменности просим, когда её строка появляется на экране: сразу грузить полторы сотни шрифтов слишком долго
  const onView = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { onView.unobserve(e.target); const d = e.target.dataset; if (d.sc) scriptFont(scriptById[d.sc]); else loadFont(d.font, d.text); } }), { rootMargin: '600px' });
  const HOW = { exact: '', free: 'звук назначен', skip: 'не пишется', same: '', rule: 'по правилу этого письма', near: 'буква близкого звука', seq: 'сочетание', mark: 'с добавочным знаком' };
  function drawAlphabet() {
    const sc = scriptById[st.scr], { map, unused } = curFit();
    if (!st.scr || !st.ph.length) return '';
    const cell = s => {
      const m = map[s], sample = !sc ? '' : m?.q === 'skip' ? '–' : letterOf(sc, map, s), fixed = sc && 'sh'.includes(sc.kind);
      const how = !m ? '' : st.wl[s] ? 'ваша буква' : m.q === 'mark' && sc.kind === 'h' ? 'та же буква, что у близкого звука' : HOW[m.q];
      return `<div class="al"><b>${esc(s)}</b>${fixed ? wr(esc(sample), sc) : `<input class="scr"${face(sc)} id="wl-${PH_NUM[s]}" data-wl="${esc(s)}" maxlength="12" dir="${sc?.dir === 'rtl' ? 'rtl' : 'ltr'}" aria-label="Буква для звука ${esc(s)}" value="${esc(st.wl[s] || '')}" placeholder="${esc(sample || '?')}" autocomplete="off" autocapitalize="off" spellcheck="false">`}<small>${how}</small></div>`;
    };
    const part = (k, t) => { const l = st.ph.filter(s => PH_LIST[PH_NUM[s]].k === k); return l.length ? `<h4>${t}</h4><div class="als">${l.map(cell).join('')}</div>` : ''; };
    const mute = sc?.kind === 'c' && st.ph.filter(s => isV(s) && map[s]?.q === 'skip');
    const words = LEX.words.map(([k, t, d]) => [put(form(k, d), sc, map), form(k, d), t]);
    const left = unused.filter(l => l.col == null).map(l => l.v.split(/[\/,]/)[0]);
    return `<h3 class="sub">Алфавит вашего языка</h3><p class="lead">${!sc ? 'Впишите свою букву для каждого звука. Можно взять знаки из любой письменности, сочетания и даже эмодзи.' : 'sh'.includes(sc.kind) ? 'Знаки этого письма обозначают слоги, поэтому они распределены автоматически.' : 'Серым показана буква, которую предлагает приложение. Впишите свою, если хотите заменить.'}</p>
      ${part('C', 'Согласные')}${part('V', 'Гласные')}
      ${mute?.length ? `<p class="about">Это письмо гласных не показывает. Можно оставить так, а можно их записывать.</p><div class="row"><button data-vow="mat">Писать буквами согласных, как в иврите</button><button data-vow="own">Дать каждому гласному свой знак</button>${mute.some(s => st.wl[s]) ? '<button data-vow="">Снова не писать</button>' : ''}</div>` : ''}
      ${toneWriting(sc)}
      ${signTable(sc, map)}
      ${sc?.kind !== 'x' && left.length ? `<p class="about">Не понадобились: ${wr(left.map(esc).join(' '), sc)}</p>` : ''}
      <h4>Слова</h4><div class="als wd" id="alwords">${wordCells(words, sc)}</div>`;
  }
  function toneWriting(sc) {
    const set = tonesOf(st); if (!set.length) return '';
    const signs = toneSigns(sc, set, st.tm, st.ts), auto = toneSigns(sc, set, st.tm), real = Object.values(toneSigns(sc, set)).some(Boolean);
    const modes = [...(real ? [['', TONE_SIGNS[sc?.id] ? 'Знаками этого письма' : 'Значками над гласными']] : []), ['num', 'Цифрой после слога'], [real ? 'none' : '', 'Не писать']], cur = !real && st.tm === 'none' ? '' : st.tm;
    return `<h4>Тоны на письме</h4><p class="about">${real ? '' : 'В этом письме своих знаков для тонов приложение не знает. '}Можно вписать для каждого тона свой знак. Значок встанет над гласным, а буква или цифра – после слога.</p>
      <div class="row">${modes.map(([m, t]) => `<button data-tmode="${m}" aria-pressed="${m === cur}">${t}</button>`).join('')}</div>
      <div class="als">${set.map(t => `<div class="al"><b>a${TONE[t].mark} ${pitchOf(t, set)}</b><input class="scr"${face(sc)} id="ts-${t}" data-ts="${t}" maxlength="8" aria-label="Знак для тона: ${TONE[t].title}" value="${esc(st.ts[t] || '')}" placeholder="${esc(/^\p{M}/u.test(auto[t]) ? '◌' + auto[t] : auto[t] || '–')}" autocomplete="off" autocapitalize="off" spellcheck="false"><small>${TONE[t].title}</small></div>`).join('')}</div>`;
  }
  const wordsNow = () => { const sc = scriptById[st.scr], { map } = curFit(); return wordCells(LEX.words.map(([k, t, d]) => [put(form(k, d), sc, map), form(k, d), t]), sc); };
  // Таблица знаков: нажать знак и отметить, какие звуки он передаёт. Знаку можно дать несколько звуков
  const signsOf = sc => (sc.signs || sc.map.filter(([k]) => k[0][0] !== '^').map(([k, v]) => [v.split('/')[0], k.join(', ')]));
  const signNow = (sc, map, s) => st.wl[s] || (map[s]?.l && !map[s].mark ? (map[s].l.v || '').split('/')[0] : '');
  let sign = null;
  function signPanel(sc, map) {
    const x = signsOf(sc).find(x => x[0] === sign); if (!x) return '';
    return `<div class="sgp" role="group" aria-label="Звуки знака"><div>${wr(esc(sign), sc)}<p>${x[1] ? `${sc.signs && !sc.map.some(m => m[1] === sign) ? 'Название' : 'Обычное чтение'}: ${esc(x[1])}. ` : ''}Какие звуки передаёт этот знак?</p><button class="link" data-sign="">Закрыть</button></div><div class="sgs">${st.ph.map(s => `<button data-give="${esc(s)}" aria-pressed="${signNow(sc, map, s) === sign}">${esc(s)}</button>`).join('')}</div></div>`;
  }
  function signTable(sc, map) {
    if (!sc || !'acbx'.includes(sc.kind)) return '';
    const by = {}; for (const s of st.ph) (by[signNow(sc, map, s)] ||= []).push(s);
    const l = signsOf(sc), far = sc.signs ? l.filter(x => by[x[0]]).concat(l.filter(x => !by[x[0]])) : l;
    return `<h4>Звучание знаков</h4><p class="about">Нажмите знак и отметьте звуки, которые он передаёт. Один знак может читаться по-разному: дайте ему несколько звуков.${Object.keys(st.wl).length ? ' <button class="link" id="wlback">Вернуть предложенную раскладку</button>' : ''}</p>
      <div class="sg">${far.map(([c, h]) => `<button data-sign="${esc(c)}" aria-pressed="${c === sign}"${by[c] ? ' class="on"' : ''}><bdi class="scr"${face(sc)}>${esc(c)}</bdi><small>${by[c] ? by[c].map(esc).join(' ') : sc.signs ? esc(h) : '–'}</small></button>`).join('')}</div>${signPanel(sc, map)}`;
  }
  // Перерисовать только таблицы букв, не сдвигая страницу
  function redoAlphabet(focus) {
    const e = document.querySelector('.sg'), y = e?.getBoundingClientRect().top;
    drawNav(); drawSentence(); $('alphabet').innerHTML = drawAlphabet();
    const n = document.querySelector('.sg'); if (n && y != null) scrollBy({ top: n.getBoundingClientRect().top - y, behavior: 'instant' });
    if (focus) [...document.querySelectorAll('#alphabet button')].find(focus)?.focus({ preventScroll: true });
  }
  const wordCells = (l, sc) => l.map(([w, ipa, t]) => `<div class="al">${wr(esc(w), sc)}<b>${esc(ipa)}</b><small>${esc(t)}</small></div>`).join('');
  // Как показать одну букву в таблице: у слогового письма – весь ряд, у значков гласных – с кружком вместо согласного
  function letterOf(sc, map, s) {
    const m = map[s]; if (!m || m.q === 'skip') return '';
    if (m.seq) return m.seq.map(x => letterOf(sc, map, x)).join('');
    const mk = m.mark || '';
    if (sc.kind === 's') return m.l.col != null ? sc.map.find(([k]) => k[0] === '0')[1].split(',')[m.l.col] + mk : m.l.v.split(',').filter(Boolean).map(x => x + mk).join(' ');
    if (sc.opt.orders && m.l.col != null) return writeWord(s, sc, map, st.ph);
    if (sc.kind === 'h') return m.l.v.replace('+', '') + mk;
    const [a, b] = m.l.v.split('/');
    if (b == null) return a + mk;
    return !b ? a + mk : (b.includes('◌') ? b : (sc.code === 'Arab' ? 'ـ' : '◌') + b) + mk;
  }
  const PICG = [['o', 'Древние'], ['n', 'Живые и недавние'], ['f', 'Искусственные']];
  const hasPic = x => !!x.pic;
  const picCard = x => !hasPic(x) ? `<li><b>${esc(x.title)}</b><br><small>${esc(x.about)} <a href="${esc(x.page)}" target="_blank" rel="noopener">Картинка на Викискладе</a></small></li>` : `<figure><a href="pics/${x.pic}.webp" target="_blank" rel="noopener"><img src="pics/${x.pic}.webp" width="${x.w}" height="${x.h}" loading="lazy" alt="${esc(x.title)}: образец письма"></a><figcaption><b>${esc(x.title)}</b><span>${esc(x.about)}</span><small>${esc(x.by || 'Автор не указан')}, <a href="${esc(x.page)}" target="_blank" rel="noopener">${esc(x.lic)}, Викисклад</a></small></figcaption></figure>`;
  function drawWriting() {
    if (!$('writing')) return;
    const plain = (id, t, d) => `<label class="o${st.scr === id ? ' on' : ''}"><input type="radio" name="scr" id="scr-${id || 'none'}" value="${id}"${st.scr === id ? ' checked' : ''}><span class="l">${t}</span><span class="g">${d}</span></label>`;
    const tail = plain('own', 'Своя письменность', 'Придумайте буквы сами: ниже появится таблица звуков, куда их можно вписать.') + plain('', 'Без письменности', 'Язык остаётся устным или вы решите позже.');
    $('writing').innerHTML = st.ph.length < 3 ? `<h3 class="g">Начните с письменности</h3><p class="lead">Выберите письмо, которое вам нравится, и под ним появятся наборы звуков, которые можно из него взять. Можно и наоборот: сначала <a href="#fonet">выбрать звуки</a>, тогда приложение посоветует письменности под них.</p>` : `<h3 class="g">Что подходит вашим звукам</h3><p class="lead">Лучшие из ${window.SCRIPTS.length} образцов существующих письменностей. Фраза записана на вашем языке каждой из них. Ещё ${window.SIGNS.length} писем без чтения и вымышленных лежат ниже: их знакам звуки назначаете вы. Процент показывает, насколько легко записать ваши ${plural(st.ph.length, 'звук', 'звука', 'звуков')}. Если важнее письмо, выберите его: под ним можно взять подходящий набор звуков.</p>`;
    $('writing').innerHTML += `
      <div class="filters"><input type="search" id="scrq" placeholder="Название, язык, страна" aria-label="Поиск письменности" value="${esc(scrQ)}"><select id="scrg" aria-label="Вид письма">${GROUP.map(([v, t]) => `<option value="${v}"${v === scrG ? ' selected' : ''}>${t}</option>`).join('')}</select></div><details class="mph" id="scrsnd" data-bysnd></details><p class="about" id="scrn" role="status"></p>
      <fieldset aria-label="Письменность"><div id="scrlist"></div>
      <details class="mph" data-ref><summary>Письменности картинками: ${window.SCRIPTS_MORE.length}, шрифтов для них нет</summary><p class="about">Набрать текст таким письмом нельзя. Если оно вам нравится, выберите «Своя письменность» и подберите похожие знаки из других писем.</p>${PICG.map(([g, t]) => `<h4>${t}</h4><div class="pics">${window.SCRIPTS_MORE.filter(x => x.g === g && hasPic(x)).map(picCard).join('')}</div><ul class="near">${window.SCRIPTS_MORE.filter(x => x.g === g && !hasPic(x)).map(picCard).join('')}</ul>`).join('')}</details>${tail}</fieldset>
      <div id="alphabet">${drawAlphabet()}</div><h3 class="sub">Признаки письма</h3>`;
    document.querySelectorAll('#writing [data-font]').forEach(e => onView.observe(e));
    sift();
  }
  function setSounds(list) {
    st.ph = sortSounds(list); st.sample = false;
    Object.assign(st.ch, deriveSounds(st.ph));
    if (st.ph.some(s => /^ŋ($|ʷ|ː)/.test(s)) && st.ch['9A'] === 3) delete st.ch['9A'];
  }

  function drawSection() {
    const s = S.find(x => x.id === view);
    $('view').innerHTML = `<h2>${s.title}</h2><p class="lead">${s.about}</p>${['fonet', 'pismo'].includes(view) ? '' : '<div class="row again"><button id="again"></button><span id="pins"></span></div>'}
      <div class="filters"><input type="search" id="q" placeholder="Искать по всем разделам" aria-label="Поиск по признакам" value="${esc(query)}">
      <select id="filter" aria-label="Какие признаки показать">${[['all', 'Все признаки'], ['key', 'Языкообразующие и важные'], ['open', 'Без выбора'], ['done', 'Уже выбранные']].map(([v, t]) => `<option value="${v}"${v === filter ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div id="list"></div>${view === 'fonol' ? more2.phonology() : ''}`;
    if (view === 'fonet') { $('view').querySelector('.filters').insertAdjacentHTML('beforebegin', `${likeBlock()}<div id="sounds"></div>`); drawSounds(); drawLike(); }
    if (view === 'fonol') { $('view').querySelector('.again').insertAdjacentHTML('beforebegin', likeBlock()); drawLike(); }
    if (view === 'pismo') { $('view').querySelector('.filters').insertAdjacentHTML('beforebegin', '<div id="writing"></div>'); drawWriting(); }
    drawList();
  }

  function drawLex() {
    const T = { words: 'Корни', small: 'Служебные слова', affixes: 'Приставки и суффиксы' };
    $('view').innerHTML = `<h2>Слова и аффиксы</h2><p class="lead">Впишите формы своего языка: они сразу появятся в предложении наверху. Пока поле пустое, работает форма-образец, она видна серым.</p>` +
      Object.entries(LEX).map(([g, l]) => `<h3 class="g">${T[g]}</h3><div class="lex">${l.map(([k, t, d]) => `<label>${t}<input id="x-${k}" data-lex="${k}" maxlength="40" placeholder="${esc(form(k, d))}" value="${esc(st.lex[k] || '')}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`).join('')}</div>`).join('') +
      '<p class="lead">Стоять аффикс будет там, где велит грамматика: перед корнем или после него.</p>' + toneBar();
  }

  // ---------- список Сводеша ----------
  const swWrite = (w, sc, map) => (w && st.scr ? wr(esc(put(w, sc, map)), sc) : '');
  // Слово целиком раскладывается на звуки набора?
  const swStray = () => { const re = new RegExp(`^(?:${[...st.ph].sort((a, b) => b.length - a.length).join('|')})*$`, 'u'); return swRows(st).filter(([k]) => st.lex[k] && !re.test(dropTones(st.lex[k]).normalize('NFD').replace(/c\u0327/g, 'ç').replace(/g/g, 'ɡ'))).length; };
  function drawSwadesh() {
    const rows = swRows(st), done = rows.filter(([k]) => st.lex[k]).length, ok = st.ph.some(s => PH_LIST[PH_NUM[s]].k === 'C') && st.ph.some(s => PH_LIST[PH_NUM[s]].k === 'V');
    const sc = scriptById[st.scr], { map } = curFit(), stray = ok ? swStray() : 0, first = {};
    const twin = k => { const w = st.lex[k]; if (!w) return ''; if (first[w]) return `то же слово, что «${esc(first[w])}»`; first[w] = rows.find(r => r[0] === k)[1]; return ''; };
    $('view').innerHTML = `<h2>Список Сводеша: 100 слов</h2>
      <p class="lead">Сто самых устойчивых понятий, для которых слово есть почти в любом языке. С такого списка удобно начинать словарь, по нему же лингвисты сравнивают языки. Слова складываются из ваших звуков и подчиняются выбранной сложности слога.</p>
      ${ok ? '' : '<p class="cond">Чтобы придумать слова, нужны согласные и гласные. <a href="#fonet">Выбрать звуки</a></p>'}
      <div class="row"><button id="swmake"${ok ? '' : ' disabled'}>${done > 20 ? 'Придумать заново' : 'Придумать 100 слов'}</button><button id="swcopy"${done ? '' : ' disabled'}>Скопировать список</button><button id="dxsw"${done ? '' : ' disabled'}>Список в Word</button></div>
      <p class="about" role="status">${done ? `Заполнено: ${done} из ${rows.length}. Любое слово можно исправить, при новой генерации ваши слова останутся.` : 'Список пока пуст.'}${stray ? ` <b>В ${plural(stray, 'слове', 'словах', 'словах')} есть звуки, которых нет в наборе.</b>` : ''}</p>
      <ol class="sw">${rows.map(([k, t], i) => `<li><label for="x-${k}"><i>${i + 1}</i> ${t}</label><input id="x-${k}" data-lex="${k}" maxlength="40" value="${esc(st.lex[k] || '')}" placeholder="–" autocomplete="off" autocapitalize="off" spellcheck="false"><span data-sw="${k}">${swWrite(st.lex[k], sc, map)}</span><small>${twin(k)}</small></li>`).join('')}</ol>${toneBar()}
      <p class="about">Одинаковые слова у пар вроде «кора» и «кожа» не ошибка: во многих языках это одно слово. Пометка «и ещё» значит, что слово шире русского: например, «зелёный» охватывает и синий, как примерно в половине языков. Такие совпадения появляются случайно, только когда слова придумывает приложение. Здесь показаны корни, а приставки и суффиксы добавит грамматика.</p>`;
  }
  const swText = () => { const sc = scriptById[st.scr], { map } = curFit(); return swRows(st).map(([k, t], i) => [i + 1, t, st.lex[k] || '', ...(st.scr && st.lex[k] ? [put(st.lex[k], sc, map)] : [])].join('\t')).join('\n'); };

  const gloss = () => ['pos', 'neg', 'q'].map(m => { const w = buildSentence(st.ch, lexNow(), m).words; return [w.map(x => x.m.map(y => y[0]).join('-')).join(' '), w.map(x => x.m.map(y => y[1]).join('-')).join(' ')]; });
  function markdown() {
    const o = [`# ${st.name || 'Без названия'}: очерк грамматики`, ''];
    const tr = ['Большая собака старика увидела этих двух кошек в доме.', 'Большая собака старика не увидела этих двух кошек в доме.', 'Большая собака старика увидела этих двух кошек в доме?'];
    gloss().forEach(([a, b], i) => o.push(`> **${a}**  `, `> ${b}  `, `> ${tr[i]}`, ''));
    if (st.type) o.push(`**Тип:** ${typeById[st.type].title.toLowerCase()}`, '');
    if (st.ph.length) o.push('## Звуки', '', ...['C', 'V'].map(k => `- ${k === 'C' ? 'Согласные' : 'Гласные'}: ${st.ph.filter(x => PH_LIST[PH_NUM[x]].k === k).join(' ') || '–'}`), ...(toned(st) ? [`- Тоны: ${tonesText()}`] : []), '');
    for (const s of S) {
      const l = F.filter(f => f.sec === s.id && st.ch[f.id] != null);
      const pr = s.id === 'fonol' ? PROCS.filter(p => st.proc.includes(p.id)) : [];
      if (!l.length && !pr.length) continue;
      o.push(`## ${s.title}`, '');
      for (const f of l) { const v = valOf(f, st.ch[f.id]), x = stat(f); o.push(`- ${f.title}${/\?$/.test(f.title) ? '' : ':'} **${v.label}** (${pct(x.c[v.v], x.n)} языков${x.group ? ' этого типа' : ''})${st.notes[f.id] ? '. ' + st.notes[f.id] : ''}`); }
      for (const p of pr) o.push(`- ${p.title}: ${p.about}`);
      o.push('');
    }
    if (st.scr) {
      const sc = scriptById[st.scr], { map } = curFit();
      o.push('## Алфавит', '', `Письмо: ${sc ? sc.title : 'своё'}${rareFont(sc)}`, '', ...['pos', 'neg', 'q'].map(m => `> ${written(m)}  `), '', ...st.ph.map(x => `- ${x}: ${st.wl[x] || (sc ? letterOf(sc, map, x) : '?')}`), '');
    }
    o.push(...more2.mdMore());
    const c = complexity(st.ch), near = similar()[0];
    if (c.n >= 5) o.push('## Итог', '', `- Сложность: ${dec(c.score)} из 10 (${level(c.score)})`, ...(near ? [`- Больше всего похож на: ${LANGS[near.i]} (${Math.round(near.p * 100)}%)`] : []), `- Уникальность: ${dec(unique().score)} из 10 (${oddLevel(unique().score)})`, '');
    if (st.ph.length > 5) { const p = phonNow(); o.push(`Фонетическая сложность: ${dec(p.score)} из 10 (${level(p.score)})`, ''); }
    const lc = learnNow(); if (enoughToLearn(lc)) o.push(`Сложность изучения для тех, чей родной язык ${st.nat.toLowerCase()}: ${dec(lc.score)} из 10, примерно ${learnHours(lc.hours)} часов ${learnGoal()}`, '');
    if (swRows(st).filter(([k]) => st.lex[k]).length > 20) o.push('## Список Сводеша', '', ...swRows(st).map(([k, t], i) => `${i + 1}. ${t}: ${st.lex[k] || '–'}`), '');
    o.push('Доли языков: WALS Online, Grambank и PHOIBLE (CC BY 4.0); письменности: langtags (SIL, MIT).');
    return o.join('\n');
  }
  const rareFont = sc => (sc?.font?.startsWith('Z ') ? '. Обычные шрифты этих знаков не содержат, поэтому вне приложения вместо них могут быть пустые места' : '');
  // ---------- файлы Word ----------
  const swDone = () => swRows(st).some(([k]) => st.lex[k]);
  const ipa = t => ({ t, ipa: 1 }), inWord = (t, sc) => ({ t, font: sc?.font || 'Times New Roman', rtl: sc?.dir === 'rtl' });
  function docWords() {
    const sc = scriptById[st.scr], { map } = curFit(), all = swRows(st), n = all.filter(([k]) => st.lex[k]).length;
    return [['p', `Самые устойчивые понятия языка, по списку Морриса Сводеша.${n < all.length ? ` Заполнено ${n} из ${all.length}.` : ''}`],
      ['table', st.scr ? [8, 36, 28, 28] : [8, 50, 42], ['№', 'Значение', 'Слово (МФА)', ...(st.scr ? ['Запись'] : [])],
        all.map(([k, t], i) => [String(i + 1), t, ipa(st.lex[k] || '–'), ...(st.scr ? [st.lex[k] ? inWord(put(st.lex[k], sc, map), sc) : '–'] : [])])]];
  }
  function docGrammar() {
    const o = [], sc = scriptById[st.scr], { map } = curFit(), row = f => { const v = valOf(f, st.ch[f.id]), x = stat(f), s = (t, more) => ({ t, soft: 1, br: 1, ...more }); return [f.title, [{ t: v.label, b: 1 }, ...(v.ex ? [s(`${v.ex[0]}: ${v.ex[1]}`)] : []), ...(st.notes[f.id] ? [s(`Заметка: ${st.notes[f.id]}`, { i: 1 })] : [])], `${pct(x.c[v.v], x.n)}${st.type && !x.group ? ' всех' : ''}`]; };
    if (st.type) o.push(['p', [{ t: 'Тип языка: ', b: 1 }, typeById[st.type].title.toLowerCase()]]);
    const tr = ['Большая собака старика увидела этих двух кошек в доме.', 'Большая собака старика не увидела этих двух кошек в доме.', 'Большая собака старика увидела этих двух кошек в доме?'];
    const said = ['pos', 'neg', 'q'].map(m => buildSentence(st.ch, lexNow(), m).words.map(x => x.m));
    o.push(['h1', 'Образец предложения']);
    said.forEach((w, i) => { o.push(['h2', ['Утверждение', 'Отрицание', 'Вопрос'][i]]); if (st.scr) o.push(['p', inWord(written(['pos', 'neg', 'q'][i]), sc)]); o.push(['gloss', w.map(m => [m.map(y => y[0]).join('-'), m.map(y => y[1]).join('-')])], ['p', `«${tr[i]}»`]); });
    // Только те служебные слова и аффиксы, которые нужны этой грамматике
    const forms = new Set(said.flat().flatMap(m => m.map(y => y[0]))), need = [...LEX.small.map(x => [...x, 'слово']), ...LEX.affixes.map(x => [...x, 'аффикс'])].map(([k, t, d, kind]) => [form(k, d), t, kind]).filter(x => forms.has(x[0]));
    if (need.length) o.push(['h1', 'Служебные слова и аффиксы'], ['table', [25, 50, 25], ['Форма', 'Значение', 'Вид'], need.map(([w, t, kind]) => [ipa(w), t, kind])]);
    if (st.ph.length) o.push(['h1', 'Звуки'], ...['C', 'V'].map(k => ['p', [{ t: k === 'C' ? 'Согласные: ' : 'Гласные: ', b: 1 }, ipa(st.ph.filter(x => PH_LIST[PH_NUM[x]].k === k).join(', ') || '–')]]));
    if (toned(st)) o.push(['p', [{ t: 'Тоны: ', b: 1 }, ipa(tonesText())]]);
    if (st.scr) o.push(['h1', 'Алфавит'], ['p', `Письмо: ${sc ? sc.title : 'своё'}${rareFont(sc)}`], ['table', [50, 50], ['Звук', 'Буква'], st.ph.map(x => [ipa(x), inWord(st.wl[x] || (sc && letterOf(sc, map, x)) || '–', sc)])]);
    for (const s of S) {
      // Звуки уже перечислены выше, поэтому из ответов о них берём только те, к которым есть заметка
      const l = F.filter(f => f.sec === s.id && st.ch[f.id] != null && (s.id !== 'fonet' || st.notes[f.id])), pr = s.id === 'fonol' ? PROCS.filter(p => st.proc.includes(p.id)) : [];
      if (l.length || pr.length) o.push(['h1', s.title]);
      if (l.length) o.push(['table', [42, 42, 16], ['Признак', 'Решение', st.type ? 'Доля языков этого типа' : 'Доля языков'], l.map(row)]);
      for (const p of pr) o.push(['p', [{ t: `${p.title}: `, b: 1 }, p.about]]);
    }
    o.push(...more2.docMore());
    const c = complexity(st.ch), near = similar()[0], sum = [];
    if (c.n >= 5) { sum.push(['Общая сложность', `${dec(c.score)} из 10, ${level(c.score)}`]); const u = unique(); if (u.n >= 15) sum.push(['Уникальность', `${dec(u.score)} из 10, ${oddLevel(u.score)}`]); }
    if (st.ph.length > 5) { const p = phonNow(); sum.push(['Фонетическая сложность', `${dec(p.score)} из 10, ${level(p.score)}`]); }
    const lc = learnNow(); if (enoughToLearn(lc)) sum.push([`Сложность изучения (родной язык: ${st.nat.toLowerCase()})`, `${dec(lc.score)} из 10, ${learnLevel(lc.score)}, примерно ${learnHours(lc.hours)} часов ${learnGoal()}`]);
    if (c.n >= 5 && near) sum.push(['Больше всего похож на', `${LANGS[near.i]}, ${Math.round(near.p * 100)}%`]);
    if (sum.length) o.push(['h1', 'Итог'], ['table', [40, 60], ['Показатель', 'Значение'], sum]);
    return [...o, ['small', 'Доли языков и примеры: WALS Online, Grambank и PHOIBLE (CC BY 4.0); письменности: langtags (SIL, MIT).']];
  }
  const saver = () => (window.claude?.use ? window.claude.use('downloads') : null); saver();   // на странице Claude файл сохраняется только через него
  window.fileSaved = ok => toast(ok ? 'Файл сохранён' : 'Файл не сохранён');  // ответ приложения Android
  const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  async function saveDoc(what) {
    const name = st.name.trim() || 'Без названия', sub = { sw: 'список Сводеша', gr: 'основы грамматики', all: 'грамматика и словарь' }[what], title = `${name}: ${sub}`;
    const data = makeDocx(title, [['title', title], ...(what === 'sw' ? docWords() : docGrammar()), ...(what === 'all' ? [['h1', 'Список Сводеша'], ...docWords()] : [])]);
    const filename = `${name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/^[. ]+/, '').trim() || 'Конланг'} – ${sub}.docx`;
    saveFile(filename, data, DOCX);
  }
  async function saveFile(filename, data, mime) {
    if (window.Phone?.save) { let s = ''; for (let i = 0; i < data.length; i += 8192) s += String.fromCharCode(...data.subarray(i, i + 8192)); window.Phone.save(filename, btoa(s)); return; }
    if (saver()) {
      toast('Готовлю файл…');
      const no = 'Здесь сохранить файл нельзя. Откройте страницу в браузере или возьмите приложение для Android.';
      const d = await saver(); if (!d) return toast(no);
      try { await d.save({ filename, data }); toast('Файл сохранён'); }
      catch (e) { toast(e?.code === 'declined' ? 'Сохранение отменено' : e?.code === 'rate_limited' ? 'Окно сохранения уже открыто или запросов было много. Попробуйте чуть позже.' : no); }
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: mime })); a.download = filename;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('Файл сохраняется в загрузки');
  }
  function drawSketch() {
    const n = Object.keys(st.ch).length;
    if (!n && !st.ph.length) { $('view').innerHTML = '<h2>Очерк грамматики</h2><p class="lead">Пока выбирать не из чего. Начните с раздела «Тип языка» или возьмите за основу существующий язык.</p>'; return; }
    const bad = rare();
    const name = id => `<b>${named(id)}</b>`;
    $('view').innerHTML = `<h2>${esc(st.name || 'Без названия')}: очерк грамматики</h2>
      <p class="lead">Всё, что вы решили, по разделам. Текст копируется в формате Markdown, а код сохраняет работу целиком, чтобы открыть её на другом устройстве.</p>
      <div class="row"><button id="cpmd">Скопировать очерк</button><button id="cpjs">Скопировать код языка</button></div>
      <h3 class="g">Сохранить файлом Word</h3>
      <div class="row"><button id="dxgr">Основы грамматики</button><button id="dxall"${swDone() ? '' : ' disabled'}>Грамматика и список Сводеша</button></div>
      <p class="about">${swDone() ? 'Один список слов можно сохранить на странице <a href="#svodesh">«Список Сводеша»</a>.' : 'Чтобы добавить в файл слова, сначала придумайте их на странице <a href="#svodesh">«Список Сводеша»</a>.'}</p>
      <section><h3 class="g">Редкие сочетания</h3>${bad.length ? `<ul>${bad.slice(0, 8).map(b => `<li>${name(b.a)} и ${name(b.b)}<small>${b.obs ? 'Вместе только в ' + b.obs : 'Вместе ни разу'} из ${b.n}; при независимых признаках было бы около ${Math.round(b.exp)}. <a href="#${byId[b.b].sec}" data-go="${b.b}">Изменить</a></small></li>`).join('')}</ul>${bad.length > 8 ? `<p>И ещё ${bad.length - 8}.</p>` : ''}<p class="about">Это не запрет: редкое сочетание делает язык необычным. Но «ни разу» часто значит, что ответы противоречат друг другу.</p>` : '<p>Их нет: все выбранные пары обычны для языков мира.</p>'}</section>
      <p>Насколько язык сложен, своеобразен и на какие языки похож: <a href="#itog">итог</a>.</p>
      <div class="sk"><h3>Основа</h3><dl><div><dt>Тип языка</dt><dd>${st.type ? `${typeById[st.type].title}; проценты ниже – внутри этого типа` : 'любой'}</dd></div>${st.ph.length ? ['C', 'V'].map(k => `<div><dt>${k === 'C' ? 'Согласные' : 'Гласные'}</dt><dd class="ipa">${st.ph.filter(x => PH_LIST[PH_NUM[x]].k === k).map(esc).join(' ') || '–'}</dd></div>`).join('') : ''}${toned(st) ? `<div><dt>Тоны</dt><dd>${tonesText()}</dd></div>` : ''}${st.proc.length ? `<div><dt>Звуковые процессы</dt><dd>${PROCS.filter(p => st.proc.includes(p.id)).map(p => p.title.toLowerCase()).join(', ')}</dd></div>` : ''}${st.scr ? `<div><dt>Письменность</dt><dd>${scriptById[st.scr]?.title || 'своя'}${wr(esc(written('pos')), scriptById[st.scr])}</dd></div>` : ''}</dl>${S.map(s => { const l = F.filter(f => f.sec === s.id && st.ch[f.id] != null); return l.length ? `<h3>${s.title}</h3><dl>${l.map(f => { const v = valOf(f, st.ch[f.id]), x = stat(f); return `<div><dt>${esc(f.title)}</dt><dd>${esc(v.label)}, ${pct(x.c[v.v], x.n)}${st.notes[f.id] ? `<q>${esc(st.notes[f.id])}</q>` : ''}</dd></div>`; }).join('')}</dl>` : ''; }).join('')}</div>
      <h3 class="g">Открыть сохранённый код</h3><label>Вставьте код языка<textarea id="code" spellcheck="false"></textarea></label><p><button id="load">Открыть</button></p>`;
  }
  // ---------- итог ----------
  const signed = d => (d < 0 ? '−' : '+') + Math.abs(d).toFixed(Math.abs(d) < 0.095 ? 2 : 1).replace('.', ',');
  const dec = x => x.toFixed(1).replace('.', ',');
  const LEVEL = [[2, 'очень простой'], [4, 'простой'], [6, 'средний'], [8, 'сложный'], [11, 'очень сложный']];
  const MARKS_ON = ['Вьетнамский', 'Турецкий', 'Русский'];
  const level = x => LEVEL.find(l => Math.round(x * 10) / 10 < l[0])[1];
  function sides(i) {                                // что общего с языком i и чем он отличается
    const same = [], diff = [];
    for (const id in st.ch) { if (shut(id)) continue; const c = COLS[id][i]; if (!c || c === '.') continue; const f = byId[id], v = digit(c); if (v === st.ch[id]) same.push([f, valOf(f, v).n / f.n]); else diff.push([f, v]); }
    return { same: same.sort((a, b) => a[1] - b[1]).slice(0, 5), diff: diff.sort((a, b) => byWeight(a[0], b[0])).slice(0, 5) };
  }
  const scaleBar = (v, refs, name) => `<div class="scale" role="img" aria-label="${name} ${dec(v)} из 10"><div class="bar"><u style="width:${v * 10}%"></u><s style="left:${v * 10}%"></s></div>
        <div class="nums">${[...Array(11).keys()].map(x => `<span style="left:${x * 10}%">${x}</span>`).join('')}</div>
        <div class="refs">${refs.map(([n, x]) => `<span style="left:${x * 10}%"${x > 8 ? ' class="r"' : x < 2 ? ' class="s"' : ''}>${n} <i>${dec(x)}</i></span>`).join('')}</div></div>`;
  const under = (l, v) => Math.round(l.filter(x => x[1] < v).length / l.length * 100);
  // ---------- фонетическая сложность ----------
  const phonNow = () => phonComplexity(st.ph, st.ch['12A'], st.ch['13A']);
  const PH_ON = ['Гавайский', 'Русский', 'Абхазский'];
  function phonText({ k, info }) {
    const some = l => l.slice(0, 6).map(esc).join(', ') + (l.length > 6 ? ` и ещё ${l.length - 6}` : '');
    return { c: () => plural(info, 'согласный', 'согласных', 'согласных'), v: () => plural(info, 'гласный', 'гласных', 'гласных'),
      art: () => (info.length ? `особые группы звуков: ${some(info)}` : 'нет особых групп звуков'), near: () => (info ? `${plural(info, 'пара', 'пары', 'пар')} почти одинаковых звуков, которые надо различать на слух` : 'все звуки хорошо различимы'),
      rare: () => (info.length ? `звуки, редкие в языках мира: ${some(info)}` : 'нет редких звуков'), syl: () => 'слог ' + valOf(byId['12A'], info).label, tone: () => valOf(byId['13A'], info).label }[k]();
  }
  function phonPart() {
    if (st.ph.length < 6) return '<h3 class="g">Фонетическая сложность</h3><p>Выберите хотя бы шесть звуков в разделе <a href="#fonet">«Фонетика»</a>, и здесь появится шкала.</p>';
    const p = phonNow(), l = phonScale().langs, big = Math.max(...p.parts.map(x => Math.abs(x.d)), 0.01), to = { syl: 'fonol', tone: 'fonol' };
    const item = x => `<li><span><a href="#${to[x.k] || 'fonet'}"${x.k === 'syl' ? ' data-go="12A"' : x.k === 'tone' ? ' data-go="13A"' : ''}>${phonText(x)}</a></span><i><u class="${x.d > 0 ? 'up' : ''}" style="width:${Math.abs(x.d) / big * 100}%"></u></i><b>${signed(x.d)}</b></li>`;
    const list = a => (a.length ? `<ul class="hard">${a.map(item).join('')}</ul>` : '<p>Таких нет.</p>');
    const miss = ['12A', '13A'].filter(id => st.ch[id] == null).map(id => ({ '12A': 'слог', '13A': 'тон' }[id]));
    return `<h3 class="g">Фонетическая сложность: ${dec(p.score)} из 10, звучание ${level(p.score).replace(/(ый|ой)$/, 'ое').replace(/ий$/, 'ее')}</h3>
      ${scaleBar(p.score, PH_ON.map(n => [n, l.find(x => LANGS[x[0]] === n)?.[1]]).filter(x => x[1] != null), 'Фонетическая сложность')}
      <p>Сложнее, чем ${under(l, p.score)}% из ${l.length} языков с описанными звуками. 5 – средний из них. Считается, сколько звуков надо различать, насколько они близки и какие движения для них нужны.${miss.length ? ` Не учтены: ${miss.join(' и ')}, вы их ещё не выбрали.` : ''}</p>
      <div class="two"><section><h4>Усложняют звучание</h4>${list(p.parts.filter(x => x.d >= 0.05))}</section><section><h4>Упрощают звучание</h4>${list(p.parts.filter(x => x.d <= -0.05).reverse())}</section></div>`;
  }
  // ---------- сложность изучения ----------
  const LEARN = [[2, 'очень легко'], [4, 'легко'], [6, 'средне'], [8, 'трудно'], [11, 'очень трудно']], learnLevel = x => LEARN.find(l => Math.round(x * 10) / 10 < l[0])[1];
  const natId = () => LANGS.indexOf(st.nat), enoughToLearn = c => c.n >= 15 && c.w >= 5;
  const learnNow = (lvl = st.lvl) => learnCost({ get: id => st.ch[id] ?? null, ph: st.ph, code: scriptById[st.scr]?.code, skip: shut }, natId(), VOC[st.voc][1], lvl, st.size);
  const learnHours = h => { const r = h < 100 ? 5 : h < 400 ? 10 : 50; return [0.85, 1.15].map(k => Math.round(h * k / r) * r).join('–'); };
  const num = n => String(n).replace(/(?=(\d{3})+$)(?<=\d)/g, '\u00a0');
  // Для подписи: «до уровня B1, словарь около 1000 слов»
  const learnGoal = () => `до уровня ${st.lvl}${st.size ? `, в языке около ${num(st.size)} слов` : ''}`;
  function learnPart() {
    const c = learnNow(), nat = natId();
    const pick = `<div class="row learn"><label>Родной язык <select id="nat">${natives.map(i => [LANGS[i], i]).sort((a, b) => a[0].localeCompare(b[0], 'ru')).map(([n]) => `<option${n === st.nat ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <label>Слова конланга <select id="voc">${Object.entries(VOC).map(([k, [t]]) => `<option value="${k}"${k === st.voc ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Цель <select id="lvl">${Object.entries(CEFR).map(([k, l]) => `<option value="${k}"${k === st.lvl ? ' selected' : ''}>${k}: ${l.can}</option>`).join('')}</select></label>
      <label>Словарь конланга <select id="size"><option value="0">большой, как у живого языка</option>${Object.entries(CEFR).map(([k, l]) => `<option value="${l.words}"${l.words === st.size ? ' selected' : ''}>${k}: около ${num(l.words)} слов</option>`).join('')}</select></label></div>`;
    if (!enoughToLearn(c)) return `<h3 class="g">Сложность изучения</h3>${pick}<p>Для оценки нужно хотя бы 15 решений по грамматике.</p>`;
    const parts = [['Общая практика: понимать, говорить, читать', c.h.base, 1], ['Новые слова', c.h.words], ['Непривычная грамматика', c.h.gram], ['Звуки, слог и тон', c.h.sounds], ['Письмо', c.h.script]], big = Math.max(...parts.map(p => p[1]));
    const refs = ['Английский', 'Русский', 'Китайский'].filter(n => n !== st.nat).map(n => [n, learnCost(realLang(LANGS.indexOf(n)), nat, newWordsShare(LANGS.indexOf(n), nat), st.lvl).score]).sort((a, b) => a[1] - b[1]).filter(([, x], i, a) => !i || x - a[i - 1][1] > 2);
    const row = up => ({ id, was }) => `<li><a href="#${byId[id].sec}" data-go="${id}">${named(id)}</a><small>${up ? 'В родном' : 'В родном языке сложнее'}: ${esc(valOf(byId[id], was).label)}</small></li>`;
    const up = c.hard.filter(x => x.d >= 0.15).slice(0, 6), down = c.hard.filter(x => x.d <= -0.15).reverse().slice(0, 6), far = c.sounds.slice(0, 8);
    const ways = Object.keys(CEFR).map(k => [k, learnNow(k)]), top = ways[5][1].hours, short = st.size && st.size < CEFR[st.lvl].words, full = Object.keys(CEFR).find(k => CEFR[k].words === st.size);
    const miss = [st.ph.length ? '' : 'звуки', st.ch.S1 == null ? 'письмо' : ''].filter(Boolean);
    return `<h3 class="g">Сложность изучения: ${dec(c.score)} из 10, ${learnLevel(c.score)}</h3>
      ${pick}
      ${scaleBar(c.score, refs, 'Сложность изучения')}
      <p><b>Примерно ${learnHours(c.hours)} часов занятий</b> с нуля до уровня ${st.lvl}: ${CEFR[st.lvl].can}. ${short ? `Для этого уровня обычно знают около ${num(CEFR[st.lvl].words)} слов, а в вашем языке их около ${num(st.size)}, то есть примерно на уровень ${full}. Поэтому практики нужно меньше, но и говорить можно будет не обо всём.` : `Понадобится около ${num(c.vocab)} слов.`} Шкала сравнивает конланг с живыми языками на том же уровне. Оценка грубая: она зависит от человека и от учителя.${miss.length ? ` Не учтены: ${miss.join(' и ')}, вы их ещё не выбрали.` : ''}</p>
      ${c.w < FULL * 0.5 ? '<p class="cond">Оценка предварительная: решений по грамматике пока мало.</p>' : ''}
      <h4>Часы до каждого уровня</h4><ul class="hard lv">${ways.map(([k, x]) => `<li${k === st.lvl ? ' aria-current="true"' : ''}><span>${k}<small>${x.vocab < CEFR[k].words ? `слов не хватит: нужно около ${num(CEFR[k].words)}` : `${CEFR[k].can}, около ${num(x.vocab)} слов`}</small></span><i><u style="width:${x.hours / top * 100}%"></u></i><b>${learnHours(x.hours)} ч</b></li>`).join('')}</ul>
      <h4>На что уйдёт время до ${st.lvl}</h4><ul class="hard">${parts.map(([t, h, base]) => `<li><span>${t}</span><i><u class="${base ? '' : 'up'}" style="width:${h / big * 100}%"></u></i><b>${Math.round(h / 10) * 10} ч</b></li>`).join('')}</ul>
      <div class="two"><section><h4>Что будет трудно</h4><ul>${up.map(row(true)).join('')}${far.length ? `<li>Непривычные звуки: <span class="ipa">${far.map(x => esc(x.s)).join(', ')}</span>${c.sounds.length > far.length ? ` и ещё ${c.sounds.length - far.length}` : ''}</li>` : ''}${c.h.script > 0 ? `<li>Новое письмо: ${esc(scriptById[st.scr]?.title || valOf(byId.S1, st.ch.S1).label)}</li>` : ''}</ul>${up.length || far.length || c.h.script ? '' : '<p>Ничего особенного.</p>'}</section>
      <section><h4>Что проще, чем в родном языке</h4>${down.length ? `<ul>${down.map(row(false)).join('')}</ul>` : '<p>Таких черт нет.</p>'}</section></div>`;
  }
  // ---------- уникальность ----------
  const meter = oddMeter({ stat, pair: (a, va, b, vb) => ({ na: both(bits[a][va], coded[b]), obs: both(bits[a][va], bits[b][vb]) }) });
  const ODD_LEVEL = [[2, 'слишком гладкий'], [6.5, 'естественный'], [8.3, 'своеобразный'], [9.5, 'перегружен изюминками'], [11, 'список изюминок']], oddLevel = x => ODD_LEVEL.find(l => Math.round(x * 10) / 10 < l[0])[1];
  const ENOUGH = 6.5;
  // Два ответа почти исключают друг друга: вместе их меньше десятой части от ожидаемого. Звуки с грамматикой не сравниваем.
  const clash = (a, va, b, vb) => { if (!kin(a, b)) return null; const s = pairStat(a, va, b, vb); return s && s.exp >= 6 && s.obs / s.exp <= 0.1 ? { a, b, ...s } : null; };
  // Доля языков с ответом vb среди тех, у кого есть ответ va
  const given = (a, va, b, vb) => { const na = both(bits[a][va], coded[b]); return na >= 10 ? both(bits[a][va], bits[b][vb]) / na : 0; };
  // Обычно ли ответ для языков с одной из оставленных изюминок
  const follows = (id, v, ch, kept) => !quiet(id) && kept.some(g => g !== id && kin(g, id) && given(g, ch[g], id, v) >= 0.4);
  // Самый обычный ответ, который не спорит с остальными. Оставленные изюминки (kept) важнее прочих ответов, и закрыть их вопрос он не может
  // Другой вариант одного раздела: закреплённое и остальные разделы не трогаем
  const canPin = f => !['fonet', 'pismo'].includes(f.sec);
  function reroll(sec) {
    const was = { ...st.ch }, open = id => st.ch[id] == null && !shut(id), blank = new Set(F.filter(f => open(f.id)).map(f => f.id)), fixed = derive(st);
    const ids = new Set(F.filter(f => f.sec === sec && !st.keep.includes(f.id) && fixed[f.id] == null).map(f => f.id)), from = JSON.stringify(st);
    const had = [...ids].filter(id => was[id] != null).length;
    for (let t = 0; t < 6; t++) {
      Object.assign(st, JSON.parse(from));
      for (const id of ids) { delete st.ch[id]; if (st.im[id]) st.im[id].old = null; }
      st.op = st.op.filter(id => !ids.has(id));
      fill(st, ids, was, 0.4 ** (t + 1)); settle(st);
      // Новый вариант мог открыть вопросы, которые прежний закрывал: отвечаем и на них
      const more = new Set(F.filter(f => open(f.id) && !blank.has(f.id)).map(f => f.id));
      if (more.size) { fill(st, more); settle(st); }
      if ([...ids].filter(id => st.ch[id] !== was[id]).length >= Math.min(ids.size, Math.max(2, had / 4))) break;
    }
    st.sample = false;
    return F.filter(f => f.sec === sec && st.ch[f.id] !== was[f.id]).length;
  }
  function calmer(id, ch, kept = []) {
    const l = solver(st.op), f = byId[id], s = stat(f), first = new Set(kept), rest = kept.filter(g => g !== id);
    for (const g of Object.keys(ch).filter(g => g !== id).sort((a, b) => first.has(b) - first.has(a) || byWeight(byId[a], byId[b]))) l.accept(g, ch[g]);
    const can = l.allows(id); let best = null;
    for (const v of f.vals) {
      if (v.v === ch[id] || !can.includes(v.v) || (s.c[v.v] / s.n < ODD && !follows(id, v.v, ch, rest))) continue;
      const t = solver(st.op); if (!t.accept(id, v.v) || !rest.every(g => t.accept(g, ch[g]))) continue;
      let r = Math.log(Math.max(s.c[v.v], 0.5) / s.n);
      for (const g in ch) if (g !== id && kin(g, id)) { const x = pairStat(id, v.v, g, ch[g]); if (x && x.exp >= 4) r += (first.has(g) ? 1 : 0.3) * Math.log(Math.min(3, Math.max(0.1, (x.obs + 0.5) / (x.exp + 0.5)))); }
      if (!best || r > best.r) best = { v: v.v, r };
    }
    return best ? best.v : null;
  }
  // Подстроить изюминки под отмеченные: редкие ответы без отметки и всё, что спорит с отмеченными, меняются на подходящие
  function harmony() {
    const ch = Object.fromEntries(Object.entries(st.ch).filter(([id]) => !shut(id))), now = { ...ch }, odd = meter.weigh(ch, st.type).odd;
    const kept = st.keep.filter(id => ch[id] != null), rare = new Set(odd.map(o => o.id)), mine = kept.filter(id => rare.has(id)), list = [], stay = [];
    if (!mine.length) return { mine, list, stay, after: null };
    const bad = id => kept.some(g => g !== id && clash(g, ch[g], id, now[id]));
    const todo = [...odd.map(o => o.id), ...Object.keys(ch).filter(id => !rare.has(id) && bad(id))].filter(id => !kept.includes(id)).sort((a, b) => byWeight(byId[a], byId[b]));
    for (const id of todo) {
      if (!bad(id) && follows(id, now[id], ch, mine)) { stay.push(id); continue; }
      const to = calmer(id, now, kept); list.push({ id, from: now[id], to });
      if (to == null) delete now[id]; else now[id] = to;
    }
    return { mine, list, stay, after: meter.weigh(now, st.type).score };
  }
  // Замена может вернуть прежний ответ на связанный вопрос, поэтому повторяем, пока есть что менять
  function harmonize() {
    const done = new Set();
    for (let k = 0; k < 5; k++) { const { list } = harmony(); if (!list.length) break; list.forEach(x => done.add(x.id)); putFix(list); settle(st); }
    return done.size;
  }
  let uniq = { key: '' };
  function unique() {
    const key = JSON.stringify([st.ch, st.type, st.keep, st.op, Object.keys(st.im)]);
    if (uniq.key === key) return uniq;
    const ch = Object.fromEntries(Object.entries(st.ch).filter(([id]) => !shut(id))), now = { ...ch }, keep = new Set(st.keep);
    const base = meter.weigh(ch, st.type), ids = Object.keys(ch);
    let bad = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const c = clash(ids[i], ch[ids[i]], ids[j], ch[ids[j]]); if (c) bad.push(c); }
    const clashes = bad, fix = [], done = new Set(); let cur = base;
    const loose = id => !keep.has(id) && !done.has(id);
    while (fix.length < 40) {
      const cost = {};
      for (const b of bad) for (const id of [b.a, b.b]) if (loose(id)) cost[id] = (cost[id] || 0) + 2;
      if (cur.score >= ENOUGH - 0.05) for (const o of cur.odd) if (loose(o.id)) cost[o.id] = (cost[o.id] || 0) + o.w;
      for (const id in cost) { const o = cur.odd.find(x => x.id === id); cost[id] += (o && cur.score <= ENOUGH ? o.w / 4 : 0) + tier(byId[id]) * 0.4; }
      const id = Object.keys(cost).sort((a, b) => cost[b] - cost[a])[0]; if (!id) break;
      const why = bad.filter(b => b.a === id || b.b === id).map(b => (b.a === id ? b.b : b.a)), to = calmer(id, now, st.keep.filter(g => now[g] != null)), o = cur.odd.find(x => x.id === id);
      fix.push({ id, to, why: why.map(g => ({ g, v: now[g] })), p: o?.p }); done.add(id);
      if (to == null) delete now[id]; else now[id] = to;
      bad = bad.filter(b => b.a !== id && b.b !== id);
      if (to != null) for (const g in now) if (g !== id) { const c = clash(id, to, g, now[g]); if (c) bad.push(c); }
      cur = meter.weigh(now, st.type);
    }
    return uniq = { key, ...base, clashes, fix, after: cur.score, left: bad };
  }
  function putFix(l) { for (const x of l) { if (x.to == null) delete st.ch[x.id]; else st.ch[x.id] = x.to; st.op = st.op.filter(o => o !== x.id); } st.sample = false; }
  function uniqPart() {
    const u = unique(), l = meter.scale(st.type).langs, lead = u.odd.filter(o => !o.from);
    const refs = [2.5, 5, 7.5].map(t => l.filter(x => window.KNOWN.includes(x[0]) && LANGS[x[0]].length < 14).sort((a, b) => Math.abs(a[1] - t) - Math.abs(b[1] - t))[0]).filter((x, i, a) => x && a.indexOf(x) === i).map(([i, x]) => [LANGS[i], x]).filter(([, x], i, a) => !i || x - a[i - 1][1] > 1.6);
    if (u.n < 15) return `<h3 class="g">Уникальность</h3><p>Шкала покажет, не превращается ли язык в список изюминок. Для неё нужно хотя бы 15 решений, сейчас ${u.n}.</p>`;
    const head = u.score < 2 ? 'Все ответы самые обычные. У настоящих языков почти всегда есть несколько странностей, поэтому можно добавить одну-две редкие черты.'
      : u.score < ENOUGH ? 'Редких черт столько, сколько бывает у настоящих языков.' : u.score < 8.3 ? 'Редких черт больше, чем у обычного языка, но такие языки существуют.'
      : 'Редких черт больше, чем почти у любого настоящего языка. Каждая из них где-то встречается, но вместе они выглядят как коллекция, а не как язык.';
    const label = (id, v) => esc(valOf(byId[id], v).label);
    const why = x => [x.why.length ? `Почти не встречается вместе с ответом: ${x.why.slice(0, 2).map(({ g, v }) => `«${esc(byId[g].title)}: ${label(g, v)}»`).join(' и ')}${x.why.length > 2 ? ` и ещё ${x.why.length - 2}` : ''}.` : '', x.p != null ? `Само по себе есть у ${pct(x.p, 1)} языков.` : ''].filter(Boolean).join(' ');
    const fixRow = x => `<li>${`<a href="#${byId[x.id].sec}" data-go="${x.id}">${named(x.id)}</a>`}<small>${why(x)}</small><button data-fix="${x.id}=${x.to ?? ''}">${x.to == null ? 'Снять ответ' : `Заменить на: ${label(x.id, x.to)}`}</button></li>`;
    const oddRow = o => `<li><label class="kp"><input type="checkbox" id="keep-${o.id}" data-keep="${o.id}"${st.keep.includes(o.id) ? ' checked' : ''}><span>${named(o.id)}<small>${pct(o.p, 1)} языков${st.type && stat(byId[o.id]).group ? ' этого типа' : ''}${o.from ? `; обычно идёт вместе с ответом «${esc(byId[o.from].title)}», поэтому почти не считается` : ''}</small></span></label></li>`;
    return `<h3 class="g">Уникальность: ${dec(u.score)} из 10, язык ${oddLevel(u.score)}</h3>
      ${scaleBar(u.score, refs, 'Уникальность')}
      <p>${head} Своеобразнее, чем ${under(l, u.score)}% из ${l.length} настоящих языков${st.type ? ' этого типа' : ''}. 5 – обычный язык, 8 – самые необычные из настоящих, выше бывает почти только у выдуманных. Письменность и звуки сюда не входят.</p>
      <h4>Что стоит убрать${u.fix.length ? `: ${u.fix.length}` : ''}</h4>
      ${u.fix.length ? `<p class="about">После этих замен будет ${dec(u.after)} из 10${u.clashes.length ? `, а противоречий ${u.left.length ? `останется ${u.left.length}` : 'не останется'}` : ''}. Если изюминка вам дорога, отметьте её ниже, и совет подстроится.</p>
        ${u.fix.length > 1 ? `<p><button id="fixall">Заменить всё (${u.fix.length})</button></p>` : ''}
        <ul class="fix">${u.fix.slice(0, 8).map(fixRow).join('')}</ul>${u.fix.length > 8 ? `<details><summary>Ещё ${u.fix.length - 8}</summary><ul class="fix">${u.fix.slice(8).map(fixRow).join('')}</ul></details>` : ''}`
      : `<p>${u.score > ENOUGH || u.left.length ? 'Всё, что можно было бы заменить, вы решили оставить.' : 'Ничего: ответы не спорят друг с другом, а редких черт в меру.'}</p>`}
      <h4>Ваши изюминки${lead.length ? `: ${lead.length}` : ''}</h4>
      ${u.odd.length ? `<p class="about">Ответы, которые есть меньше чем у десятой части языков. Отметьте те, которые точно хотите оставить, остальные можно подстроить под них кнопкой под списком.</p><ul class="fix">${lead.slice(0, 10).map(oddRow).join('')}</ul>${u.odd.length > Math.min(lead.length, 10) ? `<details${oddOpen ? ' open' : ''} class="odds"><summary>Ещё ${u.odd.length - Math.min(lead.length, 10)}</summary><ul class="fix">${[...lead.slice(10), ...u.odd.filter(o => o.from)].map(oddRow).join('')}</ul></details>` : ''}${harmonyBox(harmony(), label)}` : '<p>Редких ответов нет.</p>'}`;
  }
  function harmonyBox({ mine, list, stay, after }, label) {
    const same = stay.length ? ` Ещё ${plural(stay.length, 'изюминка', 'изюминки', 'изюминок')} и так часто ${stay.length % 10 === 1 && stay.length % 100 !== 11 ? 'бывает' : 'бывают'} рядом с отмеченными, поэтому ${stay.length === 1 ? 'останется' : 'останутся'}.` : '';
    const text = !mine.length ? 'Отметьте хотя бы одну изюминку, и остальные можно будет подстроить под неё.'
      : list.length ? `Отмеченное (${mine.length}) останется. Остальное получит ответы, которые чаще всего бывают рядом с отмеченным. Уникальность станет ${dec(after)} из 10.${same}`
      : `Подстраивать нечего: всё уже сочетается с отмеченным.${same}`;
    return `<div class="harm"><button id="harmony"${list.length ? '' : ' disabled'}>Гармонизировать${list.length ? ` (${list.length})` : ''}</button><p class="about">${text}</p>
      ${list.length ? `<details><summary>Что изменится</summary><ul class="fix">${list.map(x => `<li>${esc(byId[x.id].title)}<small>${label(x.id, x.from)} → <b>${x.to == null ? 'без ответа' : label(x.id, x.to)}</b></small></li>`).join('')}</ul></details>` : ''}</div>`;
  }
  let oddOpen = false;
  function drawResult() {
    const c = complexity(st.ch), h = hardScale(), sim = similar(), own = Object.keys(st.ch).filter(id => !shut(id)).length;
    const head = '<h2>Итог: сложность, изучение, уникальность, сходство</h2>';
    if (c.n < 5) { $('view').innerHTML = `${head}<p class="lead">Пока ответов мало. Примите хотя бы несколько решений в <a href="#ochered">очереди выбора</a>, и здесь появится оценка.</p>${phonPart()}`; return; }
    const biggest = Math.max(...c.parts.map(p => Math.abs(p[1])));
    const item = ([id, d]) => `<li><span><a href="#${byId[id].sec}" data-go="${id}">${named(id)}</a></span><i><u class="${d > 0 ? 'up' : ''}" style="width:${Math.abs(d) / biggest * 100}%"></u></i><b>${signed(d)}</b></li>`;
    const list = l => (l.length ? `<ul class="hard">${l.slice(0, 8).map(item).join('')}</ul>${l.length > 8 ? `<details><summary>Ещё ${l.length - 8}</summary><ul class="hard">${l.slice(8).map(item).join('')}</ul></details>` : ''}` : '<p>Таких нет.</p>');
    const up = c.parts.filter(p => p[1] >= 0.005), down = c.parts.filter(p => p[1] <= -0.005).reverse();
    const at = n => h.langs.find(x => LANGS[x[0]] === n)?.[1];
    const best = sim[0], known = sim.find(x => window.KNOWN.includes(x.i)), pc = x => Math.round(x.p * 100) + '%';
    const s = best && sides(best.i);
    $('view').innerHTML = `${head}
      <h3 class="g">Общая сложность: ${dec(c.score)} из 10, язык ${level(c.score)}</h3>
      <div class="scale" role="img" aria-label="Сложность ${dec(c.score)} из 10"><div class="bar"><u style="width:${c.score * 10}%"></u><s style="left:${c.score * 10}%"></s></div>
        <div class="nums">${[...Array(11).keys()].map(x => `<span style="left:${x * 10}%">${x}</span>`).join('')}</div>
        <div class="refs">${MARKS_ON.map(n => [n, at(n)]).filter(x => x[1] != null).map(([n, x]) => `<span style="left:${x * 10}%"${x > 8 ? ' class="r"' : x < 2 ? ' class="s"' : ''}>${n} <i>${dec(x)}</i></span>`).join('')}</div></div>
      <p>Сложнее, чем ${under(h.langs, c.score)}% из ${h.langs.length} хорошо описанных языков. 5 – средний из них. Считаются формы, различия и исключения, которые надо помнить, а не трудность изучения.</p>
      ${c.share < 0.6 ? `<p class="cond">Оценка предварительная: учтено ${c.n} из ${Object.keys(window.HARD).length} признаков сложности. Чем больше решений, тем она точнее.</p>` : ''}
      <div class="two"><section><h3 class="g">Повышают сложность</h3>${list(up)}</section><section><h3 class="g">Понижают сложность</h3>${list(down)}</section></div>
      ${phonPart()}
      ${learnPart()}
      ${uniqPart()}
      <h3 class="g">На кого больше всего похож язык</h3>
      ${!best || own < 8 ? '<p>Примите хотя бы восемь решений, и здесь появятся самые близкие языки.</p>' : `<p class="lead"><b>${esc(LANGS[best.i])}</b>: совпадение ${pc(best)}, ${best.m} из ${best.n} признаков, по которым есть данные.${known && known.i !== best.i ? ` Из более известных языков ближе всего <b>${esc(LANGS[known.i])}</b>, ${pc(known)}.` : ''}</p>
      <div class="two"><section><h4>Самое необычное из общего</h4><ul>${s.same.map(([f]) => `<li>${named(f.id)}</li>`).join('') || '<li>Нет совпадений</li>'}</ul></section>
      <section><h4>Главные отличия</h4><ul>${s.diff.map(([f, v]) => `<li>${named(f.id)}<small>там: ${esc(valOf(f, v).label)}</small></li>`).join('') || '<li>Отличий нет</li>'}</ul></section></div>
      <h4>Самые близкие языки</h4><ol class="near">${sim.slice(0, 8).map(x => `<li class="sim"><span>${esc(LANGS[x.i])}</span><i><u style="width:${x.p * 100}%"></u></i><b>${pc(x)}</b><small>${x.m} из ${x.n} признаков</small></li>`).join('')}</ol>
      <p class="about">Языкообразующие признаки весят втрое больше уточняющих. Ответы, закрытые автоматически, не учитываются, чтобы одно решение не совпало много раз.</p>`}`;
  }
  function drawAbout() {
    const by = k => F.filter(f => f.src === k).length, lo = Math.min(...F.map(f => f.n)), hi = Math.max(...F.map(f => f.n)), all = TYPES.reduce((n, t) => n + t.n, 0);
    $('view').innerHTML = `<div class="about"><h2>Откуда данные</h2>
      <p>Проценты посчитаны по открытым базам. Главные признаки (${by('W')}) взяты из атласа <a href="https://wals.info">WALS Online</a> под редакцией М. Драйера и М. Хаспельмата, уточняющие вопросы по грамматике (${by('G')}) – из базы <a href="https://grambank.clld.org">Grambank</a> (Skirgård и др., 2023). Звуки (${PH_LIST.length}) и ${by('P')} вопросов о них посчитаны по базе <a href="https://phoible.org">PHOIBLE 2.0</a> под редакцией С. Морана и Д. Макклоя. Все три набора данных распространяются по лицензии CC BY 4.0. Русские названия, пояснения и подбор примеров сделаны для этого приложения.</p>
      <h3 class="g">Как читать процент</h3><p>Это доля среди языков, описанных по данному признаку, а не среди всех языков Земли. Выборка у каждого признака своя, от ${lo} до ${hi} языков; её размер указан внизу карточки. Случаи, где источник ставит «неизвестно», не учтены. Родственные языки похожи друг на друга, поэтому процент показывает распространённость, а не «естественность».</p>
      <h3 class="g">Как устроена очередь</h3><p>Признаки в каждом разделе стоят по важности. Первые две ступени составлены вручную по типологии языков: сначала то, что задаёт строй, причём для каждого типа языка порядок свой. Уточняющие признаки расставлены по данным: чем сильнее ответ меняет доли у других признаков, тем он выше. Доверить данным весь порядок нельзя, потому что на них влияют родство и соседство языков.</p>
      <p>«Связан с» под главными признаками называет те вопросы из других разделов, у которых ответ сильнее всего меняет доли. Учтены только пары, для которых описано не меньше 100 общих языков.</p>
      <h3 class="g">Какие ответы влияют друг на друга</h3><p>В базах есть и случайные совпадения: соседние и родственные языки похожи во всём сразу, и по одним числам выходит, будто артикль влияет на вопрос. Поэтому приложение сравнивает ответы, только если они об одном и том же: порядок с порядком, падежи с падежами, лицо глагола с местоимениями. Список таких тем составлен вручную. Он действует везде: в красной метке, в противоречиях и советах, а случайная грамматика подбирается по близким ответам, остальные весят впятеро меньше.</p><p>Звуки, слог, тон и письмо от грамматики не зависят совсем. Их доли считаются по всем языкам, а тип языка на них почти не влияет.</p>
      <h3 class="g">Откуда фразы под вопросами</h3><p>Под выбранным ответом стоит короткая фраза на вашем языке. Она собрана из ваших слов и показателей по вашим же ответам о порядке слов, падежах и согласовании. Слова, которых нет в списке («иметь», «чтобы», «друг друга»), придуманы из ваших звуков только для примера. Если фразы нет, ответ виден в предложении наверху страницы или в «Таблицах форм» либо показать его одной фразой нельзя.</p>
      <h3 class="g">Что значит необычность</h3><p>Она меняет только случайный подбор грамматики: насколько охотно берутся редкие ответы. Правила и почти невозможные сочетания учитываются на любом уровне, звуки от неё не зависят. Обычный настоящий язык получает на шкале уникальности около 5, «как у большинства» даёт примерно 4, «странный» примерно 7.</p>
      <h3 class="g">Вопросы, которые переспрашивают</h3><p>WALS и Grambank нередко спрашивают об одном и том же разными словами. Главным оставлен вопрос WALS, а ${Object.keys(TWIN).length} вопроса Grambank собраны внизу разделов и в счёт решённых не идут. Обычно они закрываются сами.</p>
      <h3 class="g">Почему часть вопросов закрывается сама</h3><p>Если падежей нет, спрашивать, какие они, незачем. Такие связи заданы правилами, а каждое правило сверено с базами. Большинство правил – ожидания, а не законы: у части языков без падежей у существительных они есть у местоимений. Поэтому у закрытого вопроса есть кнопка «Ответить самому». На реальных языках закрытые ответы совпадают с Grambank в 88% случаев.</p>
      <h3 class="g">Как считается сложность</h3><p>Каждому ответу по ${Object.keys(window.HARD).length} признакам приписана сложность от 0 до 1, у главных признаков вес больше. Веса заданы вручную, это оценка, а не измерение. Ответ сравнивается со средним по миру, поэтому пропущенные вопросы не сдвигают результат. Шкала выставлена по ${hardScale().langs.length} хорошо описанным языкам: 5 – средний из них, 0 и 10 – самые простые и самые сложные 2%.</p>
      <h3 class="g">Как считается фонетическая сложность</h3><p>Учитываются число согласных и гласных, особые группы звуков (абруптивные, щёлкающие, глоточные и другие), пары почти одинаковых звуков, звуки, которые есть меньше чем у 5% языков, сложность слога и тон. Веса заданы вручную, а шкала выставлена по ${phonScale().langs.length} языкам PHOIBLE: 5 – средний, 0 и 10 – края. Трудность для конкретного человека зависит от его родного языка, здесь она не учтена.</p>
      <h3 class="g">Как считается сложность изучения</h3><p>За основу взяты ${HOURS.base} часов общей практики для уровня C1; это число подобрано, а не измерено. К ним добавляется время на новые слова, на грамматику, которой нет в родном языке, на непривычные звуки и на новое письмо. Больше всего весят слова и иероглифы. Веса подобраны вручную и сверены со <a href="https://www.state.gov/foreign-language-training">сроками Института дипломатической службы США</a> для англоговорящих: оценка попадает в ту же группу у 39 языков из 48. Для арабского и корейского она заметно занижена. Для других родных языков таких сроков нет, поэтому там расчёт никто не проверял. Латиница считается знакомой всем.</p>
      <p>Сроки FSI отнесены к уровню C1. На низких уровнях та же непривычная письменность или звуки весят больше, потому что их учат в самом начале. Для других уровней часы пересчитаны по <a href="https://support.cambridgeenglish.org/hc/en-gb/articles/202838506-Guided-learning-hours">таблице Cambridge English</a>. Размеры словаря по уровням – округлённая прикидка: единой нормы нет. Как малый словарь сокращает практику, тоже предположение, сверить его не с чем.</p>
      <h3 class="g">Как считается уникальность</h3><p>Изюминка – ответ, который есть меньше чем у десятой части языков${st.type ? ' выбранного типа' : ''} и заметно реже обычного. Чем он реже, тем больше весит. Если одна редкость обычно влечёт другую, вторая почти не считается. Сумма сравнивается с тем, что набирают настоящие языки. Письменность и набор звуков не учитываются: звуки оценивает отдельная шкала. Противоречием считается пара ответов, которая встречается вместе в десять с лишним раз реже, чем можно ожидать. Это статистика, а не запрет: редкое сочетание может быть и просто неоткрытым.</p>
      <h3 class="g">Как языки разделены на типы</h3><p>Готового списка «какой язык к какому типу относится» нет, и лингвисты нередко спорят об отдельных языках. Здесь типы определены по правилу, и это приближение. Правило смотрит на признаки Grambank:</p>
      <ul><li>аналитический: аффиксами выражено меньше 28% из 36 проверяемых категорий;</li><li>полисинтетический: глагол согласуется и с деятелем, и с объектом, несёт много глагольных категорий и часто включает в себя дополнение;</li><li>флективный: аффиксов много, и не меньше трети признаков говорят о чередованиях и особых формах;</li><li>агглютинативный: аффиксов много, а чередований мало. Сюда попали и языки, которые не подошли к другим группам;</li><li>корневой: все семитские языки.</li></ul>
      <p>Для хорошо описанных семей (тюркских, индоевропейских, эскимосско-алеутских, ирокезских и других) и нескольких отдельных языков тип задан вручную, по традиционному описанию. Тип известен у ${all} языков из ${NL}. Остальные видны только в режиме «Любой тип». Часть отличий между группами следует из самого правила.</p>
      <h3 class="g">Звуки</h3><p>Для каждого языка взято одно описание из PHOIBLE: если их несколько, то самое похожее на остальные. Мелкие различия транскрипции сглажены: например, зубное t̪ показано отдельно, только если язык отличает его от t. В таблицу вошли звуки, известные хотя бы в 10 языках. Австралийские и африканские языки в базе представлены подробнее прочих, и это влияет на проценты.</p>
      <p>Признаки, которые следуют из вашего набора, приложение определяет само. На реальных языках его ответ совпадает с WALS в 69–97% случаев, смотря по признаку: описания в двух базах иногда расходятся.</p>
      <h3 class="g">Таблицы форм и словообразование</h3><p>Таблицы строятся по вашим ответам о числе, падежах, времени, лице и роде. Падежи добавляются в том порядке, в каком они обычно появляются в языках: сначала роли в предложении, потом принадлежность, место и орудие; это приближение по иерархии Б. Блейка. Местоимения собираются по ответам о лицах, числе, вежливости и падежах местоимений, числительные – по основе счёта. Для «другой основы» взята двенадцатеричная, для счёта по частям тела – порядок частей, как в языке кобон (Папуа – Новая Гвинея). Показатели, которых вы не вписали, придуманы из ваших звуков. Задания теста словообразования составлены для этого приложения, примеры взяты из настоящих языков, а оценка теста условная.</p>
      <h3 class="g">Звуковые процессы и история</h3><p>Процессы работают по упрощённым правилам и только на вашем наборе звуков. Наборы исторических изменений составлены по обычным учебным описаниям (закон Гримма, закон Вернера, Великий сдвиг гласных и другие). Они неполные: в настоящей истории изменений было намного больше, а у слов встречались и свои особенности. Каждая пара настоящих слов в наборе проверена: программа действительно получает второе слово из первого этими правилами. Запись слов упрощена.</p>
      <h3 class="g">История грамматики</h3><p>Изменения и цепочки составлены по обычным учебным описаниям: как послелоги становятся падежами, указательные слова – артиклями, «иметь» и «прийти» – временами (книги Б. Хайне и Т. Кутевой, П. Хоппера и Э. Траугот), как меняется отрицание (О. Есперсен). Порядок шагов внутри пути приблизительный: многие изменения шли одновременно. Некоторые объяснения спорны, тогда об этом сказано. Как часто происходят сами изменения, никто не подсчитал, поэтому проценты показывают только, у скольких языков сейчас такой же результат.</p>
      <h3 class="g">Откуда тоны</h3><p>Какие тоны есть в языках, взято из PHOIBLE. Высоту там записывают по-разному, поэтому тоны сведены к ${TONES.length} видам по их месту среди остальных тонов языка. Например, верхний ровный тон считается высоким, если над ним нет другого. В словах тоны расставляются случайно, частые в мире попадаются чаще.</p>
      <h3 class="g">Коротко о языках</h3><p>Карточки на главной странице собраны из тех же баз: семья из Glottolog и WALS, страна из WALS, порядок слов, падежи, род и тоны из WALS, а где их там нет – из Grambank. «Необычное» – ответы, которые есть не больше чем у 8% языков мира. Чем больше признаков описано, тем полнее будет основа.</p>
      <h3 class="g">Письменность</h3><p>Какой язык чем пишется, взято из <a href="https://github.com/silnrsi/langtags">langtags</a>, открытой базы SIL International (лицензия MIT). Учтены только записи, которые подтвердили её редакторы: ${plural(both(scrAll, scrAll), 'язык', 'языка', 'языков')}. Указано основное современное письмо, поэтому древние и вторые письменности в доли не попали.</p>
      <p>Подбор сравнивает ваши звуки с ${window.SCRIPTS.length} образцами письма. Больше всего ценится своя буква для каждого звука. Дальше идут буква близкого звука, сочетание букв и буква с добавочным знаком. Близость звуков посчитана по признакам PHOIBLE. Лишние буквы немного снижают оценку, слоговое письмо проигрывает при сложных слогах, консонантное – там, где гласные важны. Это оценка удобства, а не единственно верный ответ.</p>
      <p>Ещё ${window.SIGNS.length} писем в подборе не участвуют: их чтение неизвестно, знак значит слово или письмо вымышлено. Звуки их знакам раздаёте вы, а приложение предлагает начальную раскладку. Она не историческая. Буквы вымышленных писем взяты из реестра UCSUR. Шрифты этих писем – вырезки из свободных шрифтов: Noto, GNU Unifont, Fairfax HD, Alcarin Tengwar, Byblos Syllabary, CW Jiaguwen, шрифты Джорджа Дуроса и другие. <a href="fonts/LICENSES.txt">Авторы и лицензии</a>.</p>
      <p>Письменности, для которых шрифта нет, показаны картинками с Викисклада. Автор и лицензия подписаны под каждой, картинки уменьшены. Где картинки в приложении нет, стоит ссылка на неё.</p>
      <p>Значения букв упрощены до основного чтения, а запись слов идёт по прямым правилам, без исторической орфографии.</p>
      <h3 class="g">Что значит красная метка</h3><p>Приложение находит среди ваших выборов тот, который сильнее всего меняет картину, и показывает долю только среди языков с таким же значением. Это совпадение в данных, а не закон. Сравниваются только ответы, близкие по смыслу. Звуки и письменность на доли грамматики не влияют, и наоборот.</p>
      <h3 class="g">Насколько список полон</h3><p>Из Grambank вошли все 195 признаков. Из WALS вошли главы о звуках (1–19) и грамматике: морфология, имя, глагол, порядок слов, простое и сложное предложение. Не вошли цвета и другая лексика, жестовые языки, а также подробные разбивки тех же признаков (главы 90B–90G, 95–97, 143B–143G, 144A и 144C–144Y). Полного перечня всех мыслимых признаков в лингвистике не существует: это самый широкий набор, для которого есть сопоставимые подсчёты.</p>
      <h3 class="g">Примеры</h3><p>Язык каждого примера сверен с базой: он действительно отнесён к этому значению или имеет этот звук. Сами фразы подобраны вручную и частью взяты из примеров WALS; транскрипция упрощена. Для редких языков иногда дано описание вместо фразы. Примеры к типам и звуковым процессам с базами не сверялись: таких данных там нет. Перед научным использованием сверяйтесь с грамматиками.</p>
      <h3 class="g">Где хранится работа</h3><p>Только в этом ${window.OFFLINE ? "приложении. Если удалить его, она пропадёт" : "браузере"}. Чтобы перенести её или не потерять, сохраните языки в файл на странице <a href="#yazyki">«Мои языки»</a>.</p></div>`;
  }
  function draw(keep) {
    if (!keep) { batch = []; passed.clear(); }
    drawNav(); drawSentence();
    if (more2.views[view]) more2.views[view](); else if (view === 'tip') drawType(); else if (view === 'ochered') drawQueue(); else if (view === 'slova') drawLex(); else if (view === 'svodesh') drawSwadesh(); else if (view === 'ocherk') drawSketch(); else if (view === 'itog') drawResult(); else if (view === 'dannye') drawAbout(); else drawSection();
  }
  // Перерисовать, не сдвигая карточку, на которой стоит пользователь
  function refresh(anchor, focus) {
    const top = anchor && $(anchor) ? $(anchor).getBoundingClientRect().top : null;
    drawNav(); drawSentence();
    if ($('list')) drawList(); else draw(true);
    if (top != null && $(anchor)) scrollBy({ top: $(anchor).getBoundingClientRect().top - top, behavior: 'instant' });
    if (focus && $(focus)) $(focus).focus({ preventScroll: true });
  }
  function route(jump) {
    const h = location.hash.slice(1);
    view = S.some(s => s.id === h) || START.some(e => e[0] === h) || EXTRA.some(e => e[0] === h) ? h : 'tip';
    query = ''; navOpen = false; draw();
    const cur = $('nav').querySelector('[aria-current]');
    if (!narrow.matches && cur) { const n = cur.closest('.np'), a = cur.getBoundingClientRect(), b = n.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) n.scrollTop += a.top - b.top - 80; }
    if (jump) { const y = document.querySelector('.main').getBoundingClientRect().top; if (y < 0) scrollBy({ top: y, behavior: 'instant' }); }
  }

  // ---------- события ----------
  let goTo = null;
  function setScript(v) { change(() => { for (const k in scriptFacts(st.scr)) delete st.ch[k]; if (v !== st.scr) { st.wl = {}; st.tm = ''; st.ts = {}; sign = null; } st.scr = v; Object.assign(st.ch, scriptFacts(st.scr)); st.sample = false; }); }
  function setTones(l) { change(() => { st.tn = sortTones(l); st.ch['13A'] = st.tn.length > 2 ? 3 : 2; st.sample = false; }, '13A'); refresh('f-13A'); }
  const more2 = morePages({
    $, esc, plural, toast, byId, LANGS, change, pct, stat, wr, form, lexNow, toner, toned, tonesOf, swRows, swDone, invOf, newWords, fill, clean, save, draw, drawNav, drawSentence, setSounds, setScript, putCh: putIn, quiet, valOf, sortSounds, scriptFont, saveFile, openProject, addProjects, dropProject, shut,
    get st() { return st; }, mode: () => mode, projects: () => projects, locked: () => derive(st), allows: id => logic.allows(id), go: id => { if (location.hash === '#' + id) route(true); else location.hash = id; },
    write: (w, sc) => put(w, sc, curFit().map), script: () => scriptById[st.scr], putIn: (w, sc, map) => put(w, sc, map, {})
  });
  function takeBase(i) {
    const ch = {};
    for (const f of F) { const c = COLS[f.id][i]; if (c && c !== '.') ch[f.id] = digit(c); }
    if (!ch['13A'] && window.TONED[i]?.length > 1) ch['13A'] = window.TONED[i].length > 2 ? 3 : 2;
    const ph = (invOf[i] || []).map(n => PH_LIST[n].s);
    change(() => { st = { ...st, ch, tn: sortTones([...(window.TONED[i] || '')]), tm: '', ts: {}, ph: [], scr: '', wl: {}, im: {}, op: [], keep: [], notes: {}, sample: false }; if (ph.length) { setSounds(ph); if (st.auto.length) newWords(st); }
      const code = window.SCR[i] !== '.' && window.SCODES[window.SCR.codePointAt(i) - 256], own = code && st.ph.length && rankScripts(st.ph, st.ch['12A'], st.type === 'r').find(x => x.sc.code === code);
      if (own) { st.scr = own.sc.id; Object.assign(st.ch, scriptFacts(st.scr)); } });
    draw(); toast(`${LANGS[i]}: взято ${plural(Object.keys(st.ch).length, 'признак', 'признака', 'признаков')}` + (ph.length ? ` и ${plural(ph.length, 'звук', 'звука', 'звуков')}` : ''));
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button,a'); if (!b || more2.click(b)) return;
    if (b.dataset.mode) { mode = b.dataset.mode; drawSentence(); }
    else if (b.dataset.reset) { const id = b.dataset.reset; change(() => { delete st.ch[id]; }); refresh('f-' + id, `${id}-${byId[id].vals[0].v}`); }
    else if (b.dataset.free) { const id = b.dataset.free; change(() => { st.op.push(id); }); refresh('f-' + id); $('f-' + id)?.scrollIntoView({ block: 'center' }); $('f-' + id)?.querySelector('input')?.focus({ preventScroll: true }); }
    else if (b.dataset.shut) { const id = b.dataset.shut; change(() => { st.op = st.op.filter(x => x !== id); delete st.ch[id]; }); refresh(); toast('Вопрос снова определяется вашими ответами'); }
    else if (b.dataset.tone || b.dataset.tset) {
      const t = b.dataset.tone, l = t ? (st.tn.includes(t) ? st.tn.filter(x => x !== t) : [...st.tn, t]) : [...b.dataset.tset];
      if (!l.length) return toast('Хотя бы один тон должен остаться. Если тонов нет, выберите «тонов нет» выше.');
      setTones(l); document.querySelector(t ? `[data-tone="${t}"]` : `[data-tset="${b.dataset.tset}"]`)?.focus({ preventScroll: true });
    }
    else if (b.dataset.tmode != null) { const m = b.dataset.tmode; change(() => { st.tm = m; st.ts = {}; }); redoAlphabet(x => x.dataset.tmode === m); }
    else if (b.id === 'tagain') { change(() => { for (const k of st.auto) st.lex[k] = dropTones(st.lex[k]); }); refresh('f-13A', 'tagain'); toast('Тоны в придуманных словах расставлены заново. Ваши слова не изменены.'); }
    else if (b.id === 'tmine') { const l = bare(), to = toner(st); change(() => l.forEach(k => { st.lex[k] = to(st.lex[k]); })); refresh('f-13A', 'tw'); toast(`Тоны добавлены: ${plural(l.length, 'слово', 'слова', 'слов')}. Вернуть можно кнопкой «Отменить».`); }
    else if (b.dataset.put != null) {
      const e = lastLex && $(lastLex); if (!e || !e.value) return toast('Сначала нажмите на слово, где нужно поставить тон. Пустое поле надо заполнить.');
      const r = toneAt(e.value, e.selectionStart ?? e.value.length, st.ph, b.dataset.put); if (!r) return toast('В этом слове нет гласного для тона.');
      e.focus({ preventScroll: true }); e.value = r[0]; e.setSelectionRange(r[1], r[1]); e.dispatchEvent(new Event('input', { bubbles: true }));
    }
    else if (b.dataset.go) goTo = b.dataset.go;
    else if (b.dataset.ph) { const s = b.dataset.ph, on = !st.ph.includes(s); seen = s; change(() => setSounds(on ? [...st.ph, s] : st.ph.filter(x => x !== s))); drawNav(); drawSentence(); syncSounds(); }
    else if (b.dataset.sign != null) { const c = b.dataset.sign, old = sign; sign = c && c !== sign ? c : null; redoAlphabet(x => x.dataset.sign === (c || old)); }
    else if (b.dataset.give) {
      const s = b.dataset.give, sc = scriptById[st.scr], { map } = curFit();
      if (signNow(sc, map, s) === sign && !st.wl[s]) return toast(`Этот знак предложен для звука ${s}. Чтобы сменить его, отдайте звук другому знаку.`);
      change(() => { if (st.wl[s] === sign) delete st.wl[s]; else st.wl[s] = sign; }); redoAlphabet(x => x.dataset.give === s);
    }
    else if (b.dataset.vow != null) { const h = b.dataset.vow, sc = scriptById[st.scr]; change(() => { for (const s of st.ph) if (isV(s)) delete st.wl[s]; if (h) Object.assign(st.wl, vowelSigns(st.ph, sc, curFit().map, h)); }); redoAlphabet(x => x.dataset.vow === (h || 'mat')); toast(h ? 'Гласные теперь пишутся. Заменить знак можно в таблице.' : 'Гласные снова не пишутся.'); }
    else if (b.id === 'wlback') { change(() => { st.wl = {}; }); redoAlphabet(x => x.dataset.sign); toast('Вернулась предложенная раскладка.'); }
    else if (b.dataset.to) { e.preventDefault(); $(b.dataset.to).scrollIntoView({ block: 'start' }); }
    else if (b.dataset.base) takeBase(+b.dataset.base);
    else if (b.id === 'langmore') { const n = langN; langN += 60; drawLangs(); $('langs').querySelectorAll('button')[n]?.focus({ preventScroll: true }); }
    else if (b.dataset.take) { const [id, v] = b.dataset.take.split('-'); change(() => { st.ch[id] = +v; st.sample = false; }, id); drawNav(); drawSentence(); drawType(); }
    else if (b.id === 'dropbad') { const l = alien().filter(id => derive(st)[id] == null); if (!l.length) return toast('Эти решения следуют из набора звуков или письма. Измените их в разделах «Фонетика» и «Письменность».'); change(() => l.forEach(id => delete st.ch[id])); draw(); toast(`Снято: ${plural(l.length, 'решение', 'решения', 'решений')}`); }
    else if (b.dataset.snd) { const sc = scriptById[st.scr], l = scriptSounds(sc).list; takeSounds(b.dataset.snd === 'all' ? l : commonSounds(l), sc.title); }
    else if (b.dataset.lang) { const y = b.getBoundingClientRect().top; like = +b.dataset.lang; drawLike(); const x = document.querySelector(`[data-lang="${like}"]`); x.focus({ preventScroll: true }); scrollBy({ top: x.getBoundingClientRect().top - y, behavior: 'instant' }); $('likecard').scrollIntoView({ block: 'nearest' }); }
    else if (b.id === 'likemore') { const n = likeN; likeN += 72; drawLike(); $('likelist').querySelectorAll('button')[n]?.focus({ preventScroll: true }); }
    else if (b.dataset.like) takeLike(b.dataset.like);
    else if (b.id === 'phrand') { const l = pickSounds({}); change(() => setSounds(l)); drawNav(); drawSentence(); syncSounds(); }
    else if (b.id === 'phclear') { change(() => { for (const id in deriveSounds(st.ph)) delete st.ch[id]; st.ph = []; }); drawNav(); drawSentence(); syncSounds(); }
    else if (b.dataset.ssnd) { const s = b.dataset.ssnd; scrS = scrS.includes(s) ? scrS.filter(x => x !== s) : [...scrS, s]; sift(); [...document.querySelectorAll('[data-ssnd]')].find(x => x.dataset.ssnd === s)?.focus({ preventScroll: true }); }
    else if (b.id === 'sndno') { scrS = []; sift(); document.querySelector('#scrsnd summary').focus({ preventScroll: true }); }
    else if (b.id === 'sndgo') { $('scrn').scrollIntoView({ block: 'center' }); document.querySelector('#scrlist input')?.focus({ preventScroll: true }); }
    else if (b.id === 'phwords') { let n; change(() => { n = newWords(st); }); drawSentence(); toast(n ? 'Слова придуманы, они в предложении наверху. Свои слова не изменены.' : 'Все слова уже вписаны вами, менять нечего.'); }
    else if (b.id === 'swmake') { let n; change(() => { n = newWords(st, true); st.sample = false; }); draw(true); toast(n ? 'Слова придуманы. Те, что вписали вы, остались.' : 'Все слова уже вписаны вами, менять нечего.'); }
    else if (b.id === 'swcopy') copy(swText(), 'Список скопирован, его можно вставить в таблицу');
    else if (b.dataset.fix) { const [id, v] = b.dataset.fix.split('='); change(() => putFix([{ id, to: v === '' ? null : +v }]), id); draw(true); toast('Ответ заменён. Вернуть можно кнопкой «Отменить».'); }
    else if (b.id === 'harmony') { let n; change(() => { n = harmonize(); }); draw(true); toast(`Подстроено: ${plural(n, 'ответ', 'ответа', 'ответов')}. Отмеченное осталось. Вернуть можно кнопкой «Отменить».`); }
    else if (b.id === 'fixall') { const l = unique().fix; change(() => putFix(l)); draw(true); toast(`Исправлено: ${plural(l.length, 'ответ', 'ответа', 'ответов')}. Вернуть можно кнопкой «Отменить».`); }
    else if (b.id === 'undo') { st = clean(JSON.parse(hist.pop())); save(); draw(true); }
    else if (b.id === 'clear') { change(() => { st = clean({}); }); seen = null; draw(); toast('Всё очищено. Вернуть можно кнопкой «Отменить».'); }
    else if (b.id === 'fill') { const n = F.filter(f => st.ch[f.id] == null && !shut(f.id)).length; if (!n) return toast('Все признаки уже выбраны.'); change(() => { fill(st); st.sample = false; }); draw(); toast(`Дополнено: ${plural(n, 'признак', 'признака', 'признаков')}`); }
    else if (b.id === 'again') { let n; change(() => { n = reroll(view); }); draw(true); $('again').focus({ preventScroll: true }); toast(n ? `Сменилось: ${plural(n, 'ответ', 'ответа', 'ответов')}. Вернуть можно кнопкой «Отменить».` : 'Другого варианта нет: всё закреплено или следует из других ответов.'); }
    else if (b.dataset.pin) { const id = b.dataset.pin; change(() => { st.keep = st.keep.includes(id) ? st.keep.filter(x => x !== id) : [...st.keep, id]; }); refresh('f-' + id); document.querySelector(`[data-pin="${id}"]`)?.focus({ preventScroll: true }); }
    else if (b.id === 'random') { const pin = st.keep.filter(id => canPin(byId[id]) && st.ch[id] != null && !shut(id)), some = o => Object.fromEntries(pin.filter(id => o[id] != null).map(id => [id, o[id]])); change(() => { st = { ...st, ch: some(st.ch), tn: [], tm: '', ts: {}, ph: [], scr: '', wl: {}, im: {}, op: [], keep: pin, notes: some(st.notes), sample: false }; fill(st); newWords(st); }); draw(); toast(pin.length ? `Готова случайная грамматика. Закреплённое осталось: ${plural(pin.length, 'ответ', 'ответа', 'ответов')}.` : st.type ? `Готова случайная грамматика, тип: ${typeById[st.type].title.toLowerCase()}` : 'Готова случайная грамматика'); }
    else if (b.id === 'qnext') { nextBatch(); draw(true); document.querySelector('.tiers').scrollIntoView({ block: 'start', behavior: 'instant' }); const i = $('queue').querySelector('input'); if (i) i.focus({ preventScroll: true }); }
    else if (['dxsw', 'dxgr', 'dxall'].includes(b.id)) saveDoc(b.id.slice(2));
    else if (b.id === 'cpmd') copy(markdown(), 'Очерк скопирован');
    else if (b.id === 'cpjs') copy(JSON.stringify({ sy: st.sy, sh: st.sh, fm: st.fm, wf: st.wf, hi: st.hi, hp: st.hp, gi: st.gi, gp: st.gp, pn: st.pn, name: st.name, ch: st.ch, notes: st.notes, lex: st.lex, type: st.type, ph: st.ph, proc: st.proc, auto: st.auto, mean: st.mean, scr: st.scr, wl: st.wl, tn: st.tn, tw: st.tw, tm: st.tm, ts: st.ts, im: st.im, op: st.op, keep: st.keep, nat: st.nat, voc: st.voc, lvl: st.lvl, size: st.size }), 'Код языка скопирован');
    else if (b.id === 'load') {
      let o; try { o = clean(JSON.parse($('code').value)); } catch { o = null; }
      if (!o || !(Object.keys(o.ch).length || Object.keys(o.lex).length || o.ph.length)) return toast('Код не распознан. Вставьте его целиком, от { до }.');
      change(() => { st = o; }); draw(); toast('Язык открыт');
    }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (more2.change(t)) return;
    if (t.name === 'type' || t.id === 'type') {
      const v = t.value, id = t.id; change(() => { st.type = v; st.sample = false; }); draw(); $(id)?.focus({ preventScroll: true });
      const n = alien().length;
      toast((v ? `Доли считаются внутри типа: ${typeById[v].title.toLowerCase()}.` : 'Доли считаются по всем языкам.') + (n ? ` ${plural(n, 'ваше решение', 'ваших решения', 'ваших решений')} у него не встречается: список в разделе «Тип языка».` : ''));
    }
    else if (t.name === 'scr') {
      const id = t.id;
      setScript(t.value);
      const y = t.getBoundingClientRect().top;
      drawNav(); drawSentence(); drawWriting(); drawList();
      const n = $(id); if (n) { scrollBy({ top: n.getBoundingClientRect().top - y, behavior: 'instant' }); n.focus({ preventScroll: true }); }
      toast(scriptById[t.value] && st.ph.length < 3 ? 'Письменность выбрана. Теперь возьмите из неё звуки: варианты под ней.' : t.value ? 'Письменность выбрана. Алфавит ниже, запись фразы наверху.' : 'Письменность снята');
    }
    else if (t.type === 'radio') { const r = change(() => { st.ch[t.name] = +t.value; if (t.name === '12A') st.sy = null; st.sample = false; }, t.name); refresh('f-' + t.name, t.id);
      const m = [r.more && `Закрыто автоматически: ${plural(r.more, 'вопрос', 'вопроса', 'вопросов')}.`, r.lost.length && `Снято, потому что противоречит: ${r.lost.slice(0, 3).map(id => byId[id].title).join('; ')}.`].filter(Boolean).join(' '); if (m) toast(m); }
    else if (['nat', 'voc', 'lvl', 'size'].includes(t.id)) { const id = t.id; change(() => { st[id] = id === 'size' ? +t.value : t.value; }); draw(true); $(id)?.focus({ preventScroll: true }); }
    else if (t.dataset.keep) { const id = t.dataset.keep; change(() => { st.keep = t.checked ? [...st.keep, id] : st.keep.filter(x => x !== id); }); draw(true); $('keep-' + id)?.focus({ preventScroll: true }); }
    else if (t.id === 'takelang' && t.value) takeSounds(invOf[+t.value].map(n => PH_LIST[n].s), LANGS[+t.value]);
    else if (t.id === 'tlike' && t.value) { setTones([...t.value]); $('tlike')?.focus({ preventScroll: true }); }
    else if (t.id === 'tw') { change(() => { st.tw = t.value; }); refresh('f-13A', 'tw'); }
    else if (t.id === 'spice') { change(() => { st.sp = t.value; }); $('undo').disabled = false; }
    else if (t.id === 'filter') { filter = t.value; drawList(); }
    else if (t.id === 'base' && t.value) { takeBase(+t.value); t.value = ''; }
    else if (t.id === 'langf') { langF = t.value; langN = 20; drawLangs(); }
  });
  for (const ev of ['mouseover', 'focusin']) document.addEventListener(ev, e => {
    const b = e.target.closest?.('[data-ph]');
    if (b && seen !== b.dataset.ph && $('phinfo')) { seen = b.dataset.ph; $('phinfo').innerHTML = soundInfo(); }
  });
  document.addEventListener('input', e => { if (e.target.id === 'likeq') { likeQ = e.target.value; likeN = 24; drawLike(); } else if (e.target.id === 'scrq') { scrQ = e.target.value; sift(); } else if (e.target.id === 'langq') { langQ = e.target.value; langN = 20; drawLangs(); } });
  document.addEventListener('change', e => { if (e.target.id === 'scrg') { scrG = e.target.value; sift(); } });
  narrow.addEventListener('change', () => drawNav());
  document.addEventListener('toggle', e => { if (e.target.id === 'like') likeOpen = e.target.open; if (e.target.dataset?.bysnd != null) sndOpen = e.target.open; if (e.target.dataset?.sndmore != null) sndMore = e.target.open; if (e.target.matches?.('details.np')) navOpen = narrow.matches && e.target.open; if (e.target.dataset?.fold) { const k = view + e.target.dataset.fold; if (e.target.open) folds.add(k); else folds.delete(k); } if (e.target.matches?.('details.shut')) shutOpen = e.target.open; if (e.target.dataset?.scr != null) moreScr = e.target.open; if (e.target.dataset?.sgn != null) moreSgn = e.target.open; if (e.target.matches?.('details.odds')) oddOpen = e.target.open; if (e.target.matches?.('details.take')) takeOpen = e.target.open; if (e.target.dataset?.more) more[e.target.dataset.more] = e.target.open; }, true);
  let ty = null;   // одна отмена на одно редактирование поля
  document.addEventListener('focusin', e => { if (e.target.matches('[data-note],[data-lex],[data-wl],[data-ts],#langname')) ty = JSON.stringify(st); if (e.target.dataset?.lex) lastLex = e.target.id; });
  // Кнопка тона не должна отбирать курсор у слова
  document.addEventListener('pointerdown', e => { if (e.target.closest?.('[data-put]')) e.preventDefault(); });
  document.addEventListener('mousedown', e => { if (e.target.closest?.('[data-put]')) e.preventDefault(); });
  document.addEventListener('input', e => {
    const t = e.target;
    if (more2.input(t)) return;
    if (t.id === 'q') { query = t.value; drawList(); return; }
    const own = t.id === 'langname' || t.dataset.note || t.dataset.lex || t.dataset.wl || t.dataset.ts; if (!own) return;
    if (ty) { hist.push(ty); ty = null; $('undo').disabled = false; }
    if (t.id === 'langname') st.name = t.value;
    else if (t.dataset.wl) { const k = t.dataset.wl, v = t.value.trim(); if (v) st.wl[k] = v; else delete st.wl[k]; drawSentence(); const sc = scriptById[st.scr], { map } = curFit(); $('alwords').innerHTML = wordCells(LEX.words.map(([k, n, d]) => [put(form(k, d), sc, map), form(k, d), n]), sc); }
    else if (t.dataset.ts) { const k = t.dataset.ts, v = t.value.trim().replace('◌', ''); if (v) st.ts[k] = v; else delete st.ts[k]; drawSentence(); $('alwords').innerHTML = wordsNow(); }
    else if (t.dataset.note) st.notes[t.dataset.note] = t.value;
    else { const k = t.dataset.lex; st.lex[k] = t.value.trim(); st.auto = st.auto.filter(x => x !== k); drawSentence(); const o = document.querySelector(`[data-sw="${k}"]`); if (o) o.innerHTML = swWrite(st.lex[k], scriptById[st.scr], curFit().map); }
    save();
  });
  addEventListener('hashchange', () => {
    if (goTo) { filter = 'all'; folds.add(byId[goTo]?.sec + tier(byId[goTo] || F[0])); shutOpen = shutOpen || !!shut(goTo); }
    route(!goTo);
    if (goTo) { const el = $('f-' + goTo); goTo = null; if (el) { el.scrollIntoView({ block: 'center' }); (el.querySelector('input') || el.querySelector('button'))?.focus({ preventScroll: true }); } }
  });
  let rt; const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => document.querySelectorAll('.w').forEach(w => { const s = w.querySelector('svg'); s.innerHTML = underline(w.dataset.r, Math.floor(s.clientWidth)); }), 60); });
  ro.observe($('sentence'));
  document.fonts?.ready.then(() => drawSentence());

  $('type').innerHTML = `<option value="">любой</option>` + TYPES.map(t => `<option value="${t.id}">${t.title.toLowerCase()}</option>`).join('');

  const hot = window.claude?.hot;
  hot?.snapshot(() => ({ st, mode, filter, projects }));
  const start = d => { if (d?.st) { st = clean(d.st); loadProjects(d.projects || projects); } mode = d?.mode || mode; filter = d?.filter || filter; route(false); };
  hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
