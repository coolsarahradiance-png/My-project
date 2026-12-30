import * as E from './engine.js';
import * as store from './store.js';
import { mascot, icon } from './art.js';

const $ = s => document.querySelector(s);
const app = $('#app'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const HUES = ['#ffc928', '#4fd1bd', '#ff94ab', '#7cc0ff', '#ffa55c'];
const TABS = [['path', 'Путь'], ['words', 'Слова'], ['review', 'Повторение'], ['me', 'Профиль']];

let courses = [], course, tab = 'path', find = '', play = null;
const st = () => store.get();
const cs = () => store.courseState(course.id);
const today = () => st().days[E.dayKey()] || 0;

/* ---------- Экраны ---------- */

function render(focus) {
  document.title = 'Глосса';
  if (play) return renderPlay();
  const due = E.dueCount(course, cs().words);
  const streak = E.streak(st().days);
  app.innerHTML = `<div class="shell">
    <nav class="nav" aria-label="Разделы приложения"><div class="brand">${mascot('hi')}Глосса</div>
      ${TABS.map(([id, name]) => `<button data-tab="${id}" ${tab === id ? 'aria-current="page"' : ''}>${icon[id]}${name}${id === 'review' && due ? `<b>${due}</b>` : ''}</button>`).join('')}</nav>
    <main><div class="top">
      <button class="lang" data-do="courses" aria-label="Выбрать язык, сейчас ${esc(course.title)}">${flag(course)}${esc(course.title)}</button>
      <span class="stat" title="Серия дней" aria-label="Серия: ${streak} ${plural(streak, 'день', 'дня', 'дней')}">${icon.fire}${streak}</span>
      <span class="stat" title="Опыт за сегодня и цель" aria-label="Опыт за сегодня: ${today()} из ${st().goal}">${icon.xp}${today()}/${st().goal}</span>
    </div>${{ path: pathView, words: wordsView, review: reviewView, me: meView }[tab]()}</main></div>`;
  if (focus) { scrollTo(0, 0); app.querySelector('main h1, main h2')?.setAttribute('tabindex', '-1'); app.querySelector('main h1, main h2')?.focus({ preventScroll: true }); }
  if (tab === 'path' && focus !== false) app.querySelector('.now')?.scrollIntoView({ block: 'center' });
}
const flag = c => `<span class="flag" aria-hidden="true">${esc(c.badge || [...c.native.replace(/[^\p{L}]/gu, '')].slice(0, 2).join(''))}</span>`;

function currentNode() {
  return E.pathNodes(course).find(n => !cs().done[n.id]);
}

function pathView() {
  const nodes = E.pathNodes(course), now = currentNode();
  const X = [160, 82, 160, 238], GAP = 132;
  let k = 0;
  return course.units.map((u, ui) => {
    const mine = nodes.filter(n => n.unit === u);
    const pts = mine.map((_, i) => [X[(k + i) % 4], 40 + i * GAP]);
    k += mine.length;
    const d = pts.map(([x, y], i) => (i ? `C${pts[i - 1][0]} ${y - GAP / 2} ${x} ${y - GAP / 2} ${x} ${y}` : `M${x} ${y}`)).join('');
    const scene = shuffleless(u.lessons.flatMap(l => l.words || []).map(w => w.w).filter(w => w.length < 8), 6);
    const at = mine.findIndex(n => n === nodes.find(q => q.id === now?.id));
    const mx = at >= 0 && (pts[at][0] <= 160 ? pts[at][0] + 116 : pts[at][0] - 116);
    return `<section class="unit" style="--h:${HUES[ui % HUES.length]}">
      <header><div><h2>${esc(u.title)}</h2><p>${mine.filter(n => cs().done[n.id]).length} из ${mine.length} пройдено${u.level ? `, уровень ${esc(u.level)}` : ''}</p></div>
      ${u.guide?.length ? `<button class="btn dark" data-guide="${esc(u.id)}">Правила</button>` : ''}</header>
      ${scene.map((w, i) => `<span class="scene" aria-hidden="true" style="top:${130 + i * 78}px;${i % 2 ? 'left:calc(50% + 215px)' : 'right:calc(50% + 215px)'}">${esc(w)}</span>`).join('')}
      <div class="trail" style="height:${mine.length * GAP}px"><svg viewBox="0 0 320 ${mine.length * GAP}" aria-hidden="true"><path d="${d}"/></svg>
      ${at >= 0 ? `<div class="guide" style="left:${mx}px;top:${pts[at][1] - 58}px">${mascot('hi')}</div>` : ''}
      ${mine.map((n, i) => {
        const done = cs().done[n.id], cur = n.id === now?.id, open = done || cur || st().openAll;
        const kind = done ? 'done' : cur ? 'now' : open ? '' : 'lock';
        return `<div class="stop ${kind === 'lock' ? 'lock' : ''}" style="left:${pts[i][0]}px;top:${pts[i][1] - 36}px">
          <button class="node ${kind}" data-node="${esc(n.id)}" ${open ? '' : 'disabled'} aria-label="${esc(n.title)}${done ? ', пройдено' : open ? '' : ', закрыто'}">${n.kind === 'check' ? icon.cup : done ? icon.check : open ? icon.star : icon.lock}</button><span>${esc(n.title)}</span></div>`;
      }).join('')}</div></section>`;
  }).join('');
}
const shuffleless = (a, n) => a.filter((_, i) => i % Math.max(1, Math.floor(a.length / n)) === 0).slice(0, n);

function wordsView() {
  const n = Object.keys(cs().words).length, all = E.allWords(course);
  return `<div class="page"><div class="sect"><h1>Словарь</h1><p class="soft">Изучено ${n} из ${all.length}. Полоски показывают, насколько крепко слово держится в памяти.</p>
    <input id="find" class="field" type="search" placeholder="Слово или перевод" aria-label="Поиск по словарю" value="${esc(find)}"></div><ul class="words">${wordRows()}</ul></div>`;
}
function wordRows() {
  const q = E.norm(find);
  const list = E.allWords(course).filter(w => !q || [w.w, w.t, w.root].some(x => x && E.norm(x).includes(q)));
  const shown = new Set();
  return list.map(w => {
    if (w.root && w.cls) { // корень показывается одной строкой со всеми формами
      if (shown.has(w.root)) return '';
      shown.add(w.root);
      const forms = E.allWords(course).filter(x => x.root === w.root && x.cls);
      return `<li class="root"><h3>${esc(w.root)}</h3>${forms.map(f => `<div><b lang="art">${esc(f.w)}</b><span>${esc(f.t)}</span>${power(f)}</div>`).join('')}</li>`;
    }
    return `<li><div><b lang="art">${esc(w.w)}</b>${w.ipa ? `<small>[${esc(w.ipa)}]</small>` : ''}${w.cls ? `<small>${esc(w.cls)}</small>` : ''}</div>
      <div>${esc(w.t)}${w.note ? `<small>${esc(w.note)}</small>` : ''}</div>${power(w)}</li>`;
  }).join('') || '<li><span>Ничего не нашлось. Попробуй другую часть слова.</span></li>';
}
function power(w) {
  const box = cs().words[E.keyOf(w)]?.box ?? -1;
  return box < 0 ? '<small>новое</small>' : `<span class="power" role="img" aria-label="Крепость ${box} из 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= box ? 'on' : ''}"></i>`).join('')}</span>`;
}

function reviewView() {
  const n = Object.keys(cs().words).length, due = E.dueCount(course, cs().words), rooted = E.hasRoots(course);
  const text = !n ? 'Здесь соберутся слова из пройденных уроков. Начни с первого урока.'
    : due ? `Пора повторить: ${due} ${rooted ? plural(due, 'основа', 'основы', 'основ') : plural(due, 'слово', 'слова', 'слов')}.`
      : 'Всё свежо. Можно потренировать самые слабые слова, сердечки здесь не тратятся.';
  return `<div class="page"><div class="panel">${mascot(due ? 'think' : 'joy')}<div><h1>Повторение</h1><p>${text}</p>
    <button class="btn dark" data-do="${n ? 'review' : 'topath'}">${n ? 'Повторить' : 'К урокам'}</button></div></div>
    <p class="soft">Слово, которое ты вспоминаешь верно, возвращается всё реже: через 1, 3, 7, 14 и 30 дней. Ошибка сокращает этот срок.${rooted ? ' Слова одного корня повторяются вместе: сначала сам корень, потом самая слабая его форма.' : ''}</p></div>`;
}

function meView() {
  const s = st(), days = E.lastDays(7), xs = days.map(d => s.days[E.dayKey(d)] || 0), max = Math.max(s.goal, ...xs);
  const total = Object.values(s.days).reduce((a, b) => a + b, 0);
  return `<div class="page"><div class="sect"><h1>Опыт за неделю</h1><p class="soft">Всего набрано ${total}</p>
    <div class="week">${days.map((d, i) => `<div class="${xs[i] ? '' : 'zero'}">${xs[i]}<span style="height:${xs[i] / max * 100}%"></span>${d.toLocaleDateString('ru', { weekday: 'short' })}</div>`).join('')}</div></div>
    <div class="sect"><h2>Цель на день</h2><div class="seg">${[15, 30, 50, 100].map(g => `<button class="opt ${s.goal === g ? 'sel' : ''}" data-goal="${g}" aria-pressed="${s.goal === g}">${g} опыта</button>`).join('')}</div></div>
    <div class="sect"><h2>Уроки</h2><label class="toggle"><input type="checkbox" id="open-all" ${s.openAll ? 'checked' : ''}>Открыть все уроки сразу</label>
    <p class="soft">Удобно, если ты уже знаешь язык или проверяешь свой курс.</p></div>
    <div><button class="btn plain" data-do="ask-reset">Сбросить прогресс</button></div></div>`;
}

/* ---------- Окна ---------- */

const open = (title, html) => {
  sheet.innerHTML = `<div class="sect"><div class="shut"><h2 id="sheet-title">${esc(title)}</h2><button class="icon" data-do="close" aria-label="Закрыть">${icon.close}</button></div>${html}</div>`;
  if (!sheet.open) sheet.showModal();
};
const guideHtml = u => u.guide.map(g => `<div><h3>${esc(g.h)}</h3><p>${esc(g.p)}</p>${(g.ex || []).map(([a, b]) => `<div class="ex"><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join('')}</div>`).join('');
const coursesHtml = () => courses.map(c => {
  const all = E.pathNodes(c).length, done = Object.keys(st().courses[c.id]?.done || {}).length;
  return `<button class="course" data-course="${esc(c.id)}" aria-pressed="${c === course}">${flag(c)}<span><b>${esc(c.title)}</b><small>${esc(c.about)}</small><small>Пройдено ${done} из ${all}</small></span></button>`;
}).join('');

/* ---------- Занятие ---------- */

function start(kind, id) {
  const steps = kind === 'lesson' ? E.lessonSession(course, id, Math.random, cs().words) : kind === 'check' ? E.checkSession(course, id.split(':')[0]) : E.reviewSession(course, cs().words);
  play = { kind, id, steps, at: 0, total: steps.length, good: 0, slips: 0, hearts: kind === 'review' ? null : E.HEARTS, res: {}, hinted: {}, hint: false, ans: null, state: null };
  render();
}
const HEAD = { pick: s => ({ f: 'Что это значит?', r: 'Как это сказать?', root: 'Что значит этот корень?', form: 'Построй слово из корня', find: 'Какой здесь корень?' })[s.dir], match: () => 'Найди пары', build: s => (s.dir === 'root' ? 'Собери корень' : s.dir === 'f' ? 'Переведи фразу' : `Собери фразу: ${course.title.toLowerCase()}`), gap: () => 'Вставь пропущенное слово', type: s => (s.long ? 'Напиши перевод' : 'Напиши это слово') };
const sound = text => (course.voice && 'speechSynthesis' in window ? `<button class="sound" data-say="${esc(text)}" aria-label="Прослушать примерное произношение" title="Примерное произношение">${icon.sound}</button>` : '');

function renderPlay() {
  const p = play, s = p.steps[p.at];
  if (p.end) return renderEnd();
  document.title = 'Глосса: занятие';
  app.innerHTML = `<div class="play"><div class="bar"><button class="icon" data-do="quit" aria-label="Выйти из занятия">${icon.close}</button>
    <div class="prog" role="progressbar" aria-label="Ход занятия" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.good}"><i style="width:${p.good / p.total * 100}%"></i></div>
    ${p.hearts === null ? '' : `<span class="stat" aria-label="Сердечки: ${p.hearts}">${icon.heart}${p.hearts}</span>`}</div>
    <main class="task">${body(s, p)}</main>${foot(s, p)}</div>`;
  const input = $('#answer');
  if (input && !p.state) { input.focus({ preventScroll: true }); input.setSelectionRange(input.value.length, input.value.length); }
  else if (p.state) $('#go')?.focus({ preventScroll: true });
}

function body(s, p) {
  const lock = p.state ? 'disabled' : '';
  if (s.type === 'intro') {
    const w = s.word;
    return `<h1>${w.aff ? (w.cls === 'суффикс' ? 'Новый суффикс' : 'Новая приставка') : 'Новое слово'}</h1><div class="new">${mascot('hi')}<strong lang="art">${esc(w.w)}</strong>${w.ipa ? `<span>[${esc(w.ipa)}]</span>` : ''}${sound(w.w)}<span class="tr">${esc(w.t)}</span>${w.cls ? `<span>${esc(w.cls)}</span>` : ''}${w.root ? `<span>Корень: ${esc(w.root)}</span>` : ''}${w.note ? `<p>${esc(w.note)}</p>` : ''}</div>`;
  }
  if (s.type === 'root') {
    return `<h1>Новый корень</h1><div class="new">${mascot('hi')}<strong lang="art">${esc(s.root)}</strong>
      <div class="forms">${s.forms.map(f => `<div><b lang="art">${esc(f.w)}</b><span>${esc(f.t)}</span><small>${esc(f.cls)}</small></div>`).join('')}</div>${s.forms.filter(f => f.note).map(f => `<p>${esc(f.note)}</p>`).join('')}</div>`;
  }
  const roots = s.type === 'match' ? [] : E.rootHint(course, s);
  const h = `<div class="head"><h1>${esc(HEAD[s.type](s))}</h1>${roots.length && !p.hint && !p.state ? `<button class="tip" data-hint="1" aria-label="Подсказка: показать корень">${icon.bulb}Корень</button>` : ''}</div>`;
  const mood = p.state === 'good' ? 'joy' : p.state === 'bad' ? 'sad' : 'think';
  const ask = (q, extra = '', spoken) => `<div class="ask">${mascot(mood)}<div class="say">${spoken ? sound(q) : ''}${esc(q)}${extra}${p.hint ? `<div class="roots" role="status">${roots.map(r => `<span>${r.of ? `${esc(r.of)}: ` : 'корень '}<b>${esc(r.root).replace(/-/g, '-\u2060')}</b></span>`).join('')}</div>` : ''}</div></div>`;
  const small = x => (x ? `<small>${esc(x.replace(/-/g, '-\u2060'))}</small>` : ''); // корень s-w-l не рвётся на переносе
  const cls = o => (p.state && E.isRight(s, o) ? 'ok' : p.ans === o ? (p.state ? 'no' : 'sel') : '');
  const opts = () => `<div class="opts">${s.options.map((o, i) => `<button class="opt ${cls(o)}" data-opt="${i}" ${lock} aria-pressed="${p.ans === o}"><kbd aria-hidden="true">${i + 1}</kbd>${esc(o)}</button>`).join('')}</div>`;
  if (s.type === 'pick') return h + ask(s.q, (s.ipa ? `<small>[${esc(s.ipa)}]</small>` : '') + small(s.hint) + (s.base ? `<div class="roots"><span>корень <b>${esc(s.base).replace(/-/g, '-\u2060')}</b></span></div>` : ''), s.dir === 'f') + opts();
  if (s.type === 'gap') return `${h}${ask(s.hint, small(s.note))}<p class="gapline">${esc(s.before)} <span>${p.ans ? esc(p.ans) : '&nbsp;'}</span> ${esc(s.after)}</p>${opts()}`;
  if (s.type === 'build') {
    const used = p.ans || [];
    return `${h}${ask(s.q, small(s.note), s.dir === 'f')}<div class="line" aria-label="Твой ответ">${used.map((t, i) => `<button class="tile" data-back="${i}" ${lock}>${esc(s.tiles[t])}</button>`).join('')}</div>
      <div class="bank">${s.tiles.map((t, i) => `<button class="tile ${used.includes(i) ? 'used' : ''}" data-tile="${i}" ${lock}>${esc(t)}</button>`).join('')}</div>`;
  }
  if (s.type === 'type') {
    const keys = E.specialKeys(course);
    const rows = Array.isArray(keys[0]); // полная раскладка языка: системная клавиатура не нужна
    const key = k => {
      const set = k.split(' ');
      return set.length === 1 ? `<button class="tile" data-key="${esc(k)}" ${lock}>${esc(k)}</button>`
        : `<button class="tile multi" data-key="${esc(k)}" ${lock} aria-label="${esc(set.join(', '))}: каждое нажатие даёт следующую букву">${set.map(x => `<span>${esc(x)}</span>`).join('')}</button>`;
    };
    const [left, up, right] = rows ? keys.at(-1) : [];
    const how = rows && !st().flick && keys.flat().some(k => k.includes(' '))
      ? `<p class="soft how">Нажми клавишу ещё раз, чтобы сменить букву. Проведи по ней, чтобы сразу добавить гласную: влево ${esc(left)}, вверх ${esc(up)}, вправо ${esc(right)}.</p>` : '';
    return `${h}${ask(s.q, small(s.hint || s.note))}<input id="answer" class="field" ${rows ? 'inputmode="none"' : ''} ${lock} value="${esc(p.ans)}" aria-label="Ответ" placeholder="${esc(course.title)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
      ${rows ? `<div class="board" role="group" aria-label="Клавиатура языка"><div>${keys.map(r => `<div class="${r.every(k => /^[aeiouy]$/.test(k)) ? 'vowels' : ''}">${r.map(key).join('')}</div>`).join('')}</div>
        <div class="side"><button class="tile" data-erase="1" ${lock} aria-label="Стереть">${icon.erase}</button><button class="tile" data-key=" " ${lock}>пробел</button></div></div>${how}`
        : keys.length ? `<div class="keys" role="group" aria-label="Особые буквы">${keys.map(key).join('')}</div>` : ''}`;
  }
  const m = p.ans ||= { sel: null, done: [], miss: null };
  const col = (side, list) => `<div>${list.map(t => {
    const gone = m.done.some(d => d[side] === t);
    const c = gone ? 'ok gone' : m.miss?.[side] === t ? 'no shake' : m.sel?.side === side && m.sel.t === t ? 'sel' : '';
    return `<button class="opt ${c}" data-side="${side}" data-t="${esc(t)}" ${gone ? 'disabled' : ''}>${esc(t)}</button>`;
  }).join('')}</div>`;
  return `${h}<div class="pairs">${col('w', s.left)}${col('t', s.right)}</div>`;
}

const isCard = s => s.type === 'intro' || s.type === 'root';
const ready = (s, a) => isCard(s) || (s.type === 'match' ? a?.done.length === s.pairs.length : s.type === 'type' ? !!a?.trim() : s.type === 'build' ? a?.length > 0 : !!a);

function foot(s, p) {
  if (!p.state) {
    const label = isCard(s) || s.type === 'match' ? 'Дальше' : 'Проверить';
    return `<div class="foot"><div>${isCard(s) || s.type === 'match' ? '<span></span>' : '<button class="btn plain" data-do="skip">Не знаю</button>'}<button id="go" class="btn" data-do="go" ${ready(s, p.ans) ? '' : 'disabled'}>${label}</button></div></div>`;
  }
  const ok = p.state === 'good';
  return `<div class="foot ${p.state}"><div><p role="status"><strong>${ok ? 'Верно!' : 'Правильный ответ'}</strong>${ok ? '' : esc(E.rightAnswer(s))}</p><button id="go" class="btn ${ok ? 'dark' : ''}" data-do="go">Дальше</button></div></div>`;
}

const value = (s, a) => (s.type === 'build' ? (a || []).map(i => s.tiles[i]).join(' ') : a ?? '');

function go(skip) {
  const p = play, s = p.steps[p.at];
  if (p.end) return;
  if (p.state) return next(p.state === 'good');
  if (!skip && !ready(s, p.ans)) return;
  if (isCard(s)) return next(true);
  if (s.type === 'match') { s.words.forEach(w => { p.res[w] ??= true; }); return next(true); }
  const right = !skip && E.isRight(s, value(s, p.ans));
  if (p.hint) s.words.forEach(w => { (p.hinted ||= {})[w] = true; });
  s.words.forEach(w => { p.res[w] = right && p.res[w] !== false; });
  if (!right) {
    p.slips++;
    if (p.hearts !== null) p.hearts--;
    p.steps.push(s); // ошибка вернётся в конце занятия
  }
  p.state = right ? 'good' : 'bad';
  renderPlay();
}
function next(right) {
  const p = play;
  if (right) p.good++;
  p.at++; p.ans = null; p.state = null; p.hint = false;
  if (p.hearts === 0) p.end = 'lost';
  else if (p.at >= p.steps.length) finish();
  renderPlay();
  scrollTo(0, 0);
}
function finish() {
  const p = play, c = cs(), key = E.dayKey();
  p.end = 'won';
  p.xp = 10 + (p.slips ? 0 : 5) + (p.kind === 'check' ? 10 : 0);
  st().days[key] = today() + p.xp;
  if (p.kind !== 'review') c.done[p.id] = (c.done[p.id] || 0) + 1;
  for (const [w, ok] of Object.entries(p.res)) c.words[w] = E.updateWord(c.words[w], ok, Date.now(), !!p.hinted?.[w]);
  store.save();
}
function renderEnd() {
  const p = play, won = p.end === 'won', n = E.streak(st().days);
  const u = E.pathNodes(course).find(x => x.id === p.id)?.unit;
  app.innerHTML = won ? `<main class="end">${mascot('joy')}<h1 tabindex="-1">${p.kind === 'check' ? 'Раздел пройден' : p.kind === 'review' ? 'Слова повторены' : 'Урок пройден'}</h1>
    <dl><div><dt>Опыт</dt><dd>+${p.xp}</dd></div><div><dt>Ошибки</dt><dd>${p.slips}</dd></div><div><dt>Серия дней</dt><dd>${n}</dd></div></dl>
    <button class="btn dark" data-do="leave">Продолжить</button></main>`
    : `<main class="end sad">${mascot('sad')}<h1 tabindex="-1">Сердечки закончились</h1><p>Загляни в правила раздела и попробуй ещё раз.</p>
    <div class="row"><button class="btn dark" data-do="again">Пройти заново</button>${u?.guide?.length ? `<button class="btn plain" data-guide="${esc(u.id)}">Правила</button>` : ''}<button class="btn plain" data-do="leave">К урокам</button></div></main>`;
  app.querySelector('h1').focus();
}

function speak(text) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = course.voice; u.rate = 0.85;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

/* ---------- События ---------- */

const act = {
  courses: () => open('Языки', coursesHtml()),
  close: () => sheet.close(),
  topath: () => { tab = 'path'; render(true); },
  review: () => start('review'),
  go: () => go(), skip: () => go(true),
  quit: () => { if (play.at === 0) act.leave(); else open('Выйти из занятия?', '<p>Прогресс этого занятия не сохранится.</p><div class="row"><button class="btn" data-do="close">Остаться</button><button class="btn plain" data-do="leave">Выйти</button></div>'); },
  leave: () => { if (sheet.open) sheet.close(); play = null; render(true); },
  again: () => start(play.kind, play.id),
  'ask-reset': () => open('Сбросить прогресс?', '<p>Пройденные уроки, опыт, серия и выученные слова во всех языках обнулятся. Вернуть их нельзя.</p><div class="row"><button class="btn plain" data-do="close">Оставить</button><button class="btn" data-do="reset">Сбросить</button></div>'),
  reset: () => { store.reset(); sheet.close(); render(true); },
};

// Экранная клавиатура: нажатие и свайп по клавише с несколькими буквами.
let last = null, grab = null;
const pressed = (key, vowel) => {
  const i = $('#answer');
  return E.press(key, vowel, { value: i.value, start: i.selectionStart, end: i.selectionEnd }, last);
};
function typeKey(key, vowel) {
  const i = $('#answer');
  last = pressed(key, vowel);
  i.value = last.value;
  i.focus({ preventScroll: true }); i.setSelectionRange(last.at, last.at);
  play.ans = i.value; $('#go').disabled = !ready(play.steps[play.at], play.ans);
}
const swipe = e => {
  const dx = e.clientX - grab.x, dy = e.clientY - grab.y, [left, up, right] = E.specialKeys(course).at(-1);
  if (Math.hypot(dx, dy) < 22) return '';
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? left : right) : dy < 0 ? up : ''; // вниз — просто буква
};
function eraseKey() {
  const i = $('#answer'), to = i.selectionEnd;
  let at = i.selectionStart;
  if (at === to && at > 0) {
    const left = i.value.slice(0, at); // ph, kx, ɭ˔ стираются целиком, как и набираются
    at -= E.letters(course).filter(k => left.endsWith(k)).reduce((m, k) => Math.max(m, k.length), 1);
  }
  i.value = i.value.slice(0, at) + i.value.slice(to);
  last = null;
  i.focus({ preventScroll: true }); i.setSelectionRange(at, at);
  play.ans = i.value; $('#go').disabled = !ready(play.steps[play.at], play.ans);
}
// Клавиши срабатывают, когда палец отпущен, а не по click: после свайпа браузер может его не прислать.
function letGo(e) {
  if (!grab) return;
  const { b } = grab, vowel = e && b.matches('.multi') ? swipe(e) : '';
  b.removeAttribute('data-pre');
  grab = null;
  if (!e || !b.isConnected || b.disabled) return;
  if (b.dataset.erase) return eraseKey();
  typeKey(b.dataset.key, vowel);
  if (vowel && !st().flick) { st().flick = true; store.save(); }
}
document.addEventListener('pointerdown', e => {
  const b = e.target.closest?.('.board .tile');
  if (!b || b.disabled || e.button) return;
  if (grab) letGo({ clientX: grab.nowX, clientY: grab.nowY }); // второй палец нажал раньше, чем отпущен первый
  grab = { b, id: e.pointerId, x: e.clientX, y: e.clientY, nowX: e.clientX, nowY: e.clientY };
  if (b.matches('.multi')) b.dataset.pre = pressed(b.dataset.key, '').text;
});
document.addEventListener('pointermove', e => {
  if (e.pointerId !== grab?.id) return;
  grab.nowX = e.clientX; grab.nowY = e.clientY;
  if (grab.b.matches('.multi') && grab.b.isConnected) grab.b.dataset.pre = pressed(grab.b.dataset.key, swipe(e)).text;
});
document.addEventListener('pointerup', e => { if (e.pointerId === grab?.id) letGo(e); });
document.addEventListener('pointercancel', e => { if (e.pointerId === grab?.id) letGo(); });

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.do) return act[d.do]();
  if (d.say) return speak(d.say);
  if (d.tab) { tab = d.tab; return render(true); }
  if (d.guide) { const u = course.units.find(x => x.id === d.guide); return open(u.title, guideHtml(u)); }
  if (d.course) { course = courses.find(c => c.id === d.course); st().course = course.id; store.save(); sheet.close(); find = ''; tab = 'path'; return render(true); }
  if (d.node) { const n = E.pathNodes(course).find(x => x.id === d.node); return start(n.kind, n.id); }
  if (d.goal) { st().goal = +d.goal; store.save(); return render(false); }
  if (!play || play.state) return;
  const p = play, s = p.steps[p.at];
  if (d.hint) p.hint = true;
  else if (d.opt) p.ans = s.options[+d.opt];
  else if (d.tile) p.ans = [...(p.ans || []), +d.tile];
  else if (d.back) p.ans = p.ans.filter((_, i) => i !== +d.back);
  else if (d.key || d.erase) {
    // В раскладке языка касание уже обработано; click с detail 0 приходит от клавиатуры и экранного диктора.
    if (b.closest('.board') && e.detail) return;
    if (d.erase) eraseKey(); else typeKey(d.key, '');
    return;
  } else if (d.side) {
    const m = p.ans; m.miss = null;
    if (!m.sel || m.sel.side === d.side) m.sel = { side: d.side, t: d.t };
    else {
      const pair = { [m.sel.side]: m.sel.t, [d.side]: d.t };
      if (s.pairs.some(x => x.w === pair.w && x.t === pair.t)) m.done.push(pair);
      else { m.miss = pair; s.pairs.find(x => x.w === pair.w)?.keys.forEach(k => { p.res[k] = false; }); p.slips++; }
      m.sel = null;
    }
  } else return;
  renderPlay();
  if (d.opt) $(`[data-opt="${d.opt}"]`)?.focus({ preventScroll: true });
});
document.addEventListener('input', e => {
  if (e.target.id === 'find') { find = e.target.value; $('.words').innerHTML = wordRows(); }
  if (e.target.id === 'answer') { play.ans = e.target.value; $('#go').disabled = !ready(play.steps[play.at], play.ans); }
  if (e.target.id === 'open-all') { st().openAll = e.target.checked; store.save(); }
});
document.addEventListener('keydown', e => {
  if (!play || sheet.open || play.end || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const typing = e.target.id === 'answer';
  if (e.key === 'Enter' && !e.isComposing && (typing || !e.target.closest('button') || e.target.closest('.opts'))) { e.preventDefault(); go(); }
  else if (!typing && /^[1-9]$/.test(e.key)) $(`[data-opt="${e.key - 1}"]`)?.click();
});
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });

/* ---------- Запуск ---------- */

async function boot(saved) {
  const get = async f => { const r = await fetch(f); if (!r.ok) throw new Error(f); return r.json(); };
  try {
    const ids = await get('courses/index.json');
    courses = await Promise.all(ids.map(id => get(`courses/${id}.json`)));
  } catch (e) {
    console.error(e);
    app.innerHTML = '<p class="wait">Не удалось загрузить курсы. Проверь соединение и обнови страницу.</p>';
    return;
  }
  store.load();
  const choose = () => { course = courses.find(c => c.id === st().course) || courses[0]; };
  choose();
  if (saved?.course && courses.some(c => c.id === saved.course)) {
    course = courses.find(c => c.id === saved.course);
    tab = saved.tab; play = saved.play; find = saved.find;
  }
  render();
  window.claude?.hot?.snapshot(() => ({ course: course.id, tab, play, find }));
  store.connect(() => { if (!play) { choose(); render(false); } });
}
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
