/* Лён — интерфейс, дела и их последствия. */
(function () {
  var G = window.G, I = G.icon, esc = G.esc;
  var view = 'yard';
  function $(id) { return document.getElementById(id); }

  /* ---------- Модальные окна ---------- */
  var modalStack = [];
  G.modal = function (html, buttons, opts) {
    if (AP && AP.on) return apModal(html, buttons);
    var m = $('modal');
    var btns = (buttons || [{ label: 'Хорошо' }]).map(function (b, i) {
      return '<button class="btn ' + (b.cls || (i === 0 ? '' : 'ghost')) + '" data-i="' + i + '"' + (b.disabled ? ' disabled' : '') + '>' + b.label + '</button>';
    }).join('');
    $('modal-body').innerHTML = html + '<div class="modal-btns">' + btns + '</div>';
    m.hidden = false;
    modalStack = [{ buttons: buttons || [{ label: 'Хорошо' }], dismiss: opts && opts.dismiss }];
    $('modal-body').querySelectorAll('.modal-btns .btn').forEach(function (el) {
      el.addEventListener('click', function () {
        var b = modalStack[0].buttons[+el.dataset.i];
        G.closeModal();
        if (b.fn) b.fn(); else helperReset();
      });
    });
    var first = $('modal-body').querySelector('.btn');
    if (first) try { first.focus({ preventScroll: true }); } catch (e) { }
  };
  G.closeModal = function () { $('modal').hidden = true; modalStack = []; };
  G.modalOpen = function () { return !$('modal').hidden; };

  var toastT = null;
  G.toast = function (text) {
    if (AP && AP.on) return;
    var t = $('toast');
    t.textContent = text; t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('show'); }, 2600);
  };

  /* ---------- Общие куски разметки ---------- */
  function resLine(k, n, q) {
    var r = G.RES[k];
    return '<li>' + G.resIcon(k) + '<span><b>' + (n > 0 ? '+' : '') + n + '</b> ' + esc(r.name.toLowerCase()) +
      (q !== undefined ? ' <i class="q">' + G.qualityWord(q) + ' качество</i>' : '') + '</span></li>';
  }
  function meter(score) {
    var p = Math.round(score * 100);
    return '<div class="score"><div class="score-bar"><i style="width:' + p + '%"></i></div><span>Работа выполнена на ' + p + '%</span></div>';
  }
  /* Мастерство: чем больше раз сделано дело (в игре или без), тем лучше оно выходит «без игры».
     Новичок — средне (50%), мастерица — хорошо (~80%), с шестидесяти раз — идеально (100%). */
  G.MASTERY = [
    { from: 0, word: 'новичок', say: 'Работа сделана по привычке, без особого умения: средний результат.' },
    { from: 8, word: 'умелая', say: 'Руки уже привыкли к делу: вышло лучше среднего.' },
    { from: 20, word: 'мастерица', say: 'Работа спорится сама: хорошее качество, почти не глядя.' },
    { from: 35, word: 'большая мастерица', say: 'Мастерство в руках: работа вышла отменной.' },
    { from: 60, word: 'профессионал', say: 'Ты делала это столько раз, что работаешь безупречно и без игры.' }
  ];
  G.mastery = function (id) {
    var n = (G.S.exp && G.S.exp[id]) || 0, lv = G.MASTERY[0];
    G.MASTERY.forEach(function (m) { if (n >= m.from) lv = m; });
    var q = n >= 60 ? 1 : 0.5 + 0.47 * (1 - Math.exp(-n / 22));
    var next = G.MASTERY.filter(function (m) { return m.from > n; })[0];
    return { n: n, q: q, word: lv.word, say: lv.say, next: next };
  };
  function addExp(id) { var S = G.S; S.exp = S.exp || {}; S.exp[id] = (S.exp[id] || 0) + 1; }
  function quickNote(m) {
    return '<p class="muted">' + esc(m.say) + ' Сделано раз: ' + m.n + ' — ' + esc(m.word) + (m.next ? '; ещё ' + (m.next.from - m.n) + ' — и будешь «' + esc(m.next.word) + '»' : '') + '.</p>';
  }

  /* реплика домашних, пока мать работает сама */
  function homeLine(jobId) {
    var F = G.S.family, t = '';
    if (!F || !G.married()) return '';
    if (F.preg && F.preg.known && (G.PHYS[jobId] || 0) >= 0.6) { if (Math.random() < 0.7) t = G.sayText('heavy'); }
    else if (Math.random() < 0.15) t = G.sayText('watch');
    return sayHtml(t);
  }
  function sayHtml(t) { return t ? '<p class="say">' + esc(t) + '</p>' : ''; }

  /* ---------- Время и сводки ---------- */
  function afterWork(days) {
    var ev = G.passDays(days);
    render();
    if (ev.length || STAND_LOG.length) showEvents(ev);
    else checkFinish();
  }
  /* зов сердца: героиня сама идёт к ведунье — и без покупки не уйдёт */
  function heartWitch(after, intro) {
    G.modal('<h2>Зов сердца</h2>' + (intro || '') + '<p class="muted">Ноги несут тебя к ведунье. Без покупки обратно не отпустит.</p>', [{ label: 'Идти', fn: function () { witchModal({ cost: 0, forced: true, after: after }); } }]);
  }
  function showEvents(ev) {
    if (!AP.on) { G.deathNews.length = 0; G.kinNews.length = 0; if (G.pauseEv) G.pauseEv.length = 0; }
    var html = standHtml() + ev.map(function (e) {
      return '<h2>' + esc(e.title) + '</h2>' + e.text.map(function (t) { return /^[А-ЯЁ][а-яё]+: «/.test(t) ? sayHtml(t) : '<p>' + esc(t) + '</p>'; }).join('');
    }).join('');
    var S = G.S;
    if (S.season === 0 && S.day === 1) html += '<p>Пора готовить семена: лён сеют с конца апреля, когда прогреется пашня.</p>';
    if (S.season === 3) html += '<p class="muted">Зимой в поле работы нет — время прясть и ткать.</p>';
    G.modal(html, [{ label: 'Дальше', fn: function () { if (!AP.on && S.family && S.family.heartCall) heartWitch(checkFinish); else checkFinish(); } }]);
  }

  /* ---------- Мини-игра или «без игры» ---------- */
  function play(job, game, how, apply) {
    G.MG.start(game, {
      title: job.title, how: how,
      onFinish: function (g) {
        var pn = G.workPenalty(job.id);
        var r = apply(g.score * pn.mult, g);
        if (pn.note) r.html += pn.note;
        r.html += homeLine(job.id);
        G.noteWork(job.id);
        G.S.played[job.id] = true; addExp(job.id);
        G.save();
        return r;
      },
      onClose: function (ok) { if (ok) afterWork(job.cost); else render(); }
    });
  }
  function quick(job, apply) {
    if (HELPER) { HELPER = false; return helperRun(job, apply); }
    var pn = G.workPenalty(job.id), m = G.mastery(job.id);
    var base = m.q >= 1 ? 1 : G.clamp(m.q + G.rand(-0.02, 0.02), 0, 1);
    var r = apply(base * pn.mult, { quick: true, tears: 0, breaks: 0, errors: 0 });
    if (pn.note) r.html += pn.note;
    r.html += homeLine(job.id);
    G.noteWork(job.id); addExp(job.id);
    G.save();
    G.modal('<h2>' + esc(r.title) + '</h2>' + quickNote(m) + r.html, [{ label: 'Дальше', fn: function () { afterWork(job.cost); } }]);
  }

  /* дело без мини-игры: итог и потраченный день (или работа Груни) */
  function plainDone(job, title, html) {
    if (HELPER) { HELPER = false; return helperFinish(job, { title: title, html: html }); }
    G.noteWork(job.id);
    G.save();
    G.modal('<h2>' + esc(title) + '</h2>' + html, [{ label: 'Дальше', fn: function () { afterWork(job.cost); } }]);
  }

  /* ---------- Груня: работает сама, не тратя дней мастерицы ---------- */
  var HELPER = false, WHO = null, HUSBAND = false, AUTO = null, STAND_LOG = [];
  function jobById(id) { return JOBS.filter(function (j) { return j.id === id; })[0] || null; }
  /* выбор в окне; когда помощник работает сам по постоянному делу — первый вариант */
  function choose(html, btns) { if (AUTO) return btns[0].fn(); G.modal(html, btns); }
  /* ---------- Постоянное дело помощника ---------- */
  function standingHelpers() {
    var S = G.S, keys = S.grunya ? ['grunya'] : [];
    if (S.family) G.kidHome().forEach(function (k) { keys.push(String(k.id)); });
    return keys.map(helperOf).filter(function (h) { return h && h.ref.standing; });
  }
  /* свободные помощники сами делают своё постоянное дело; результат — в STAND_LOG */
  function runStanding() {
    var out = [];
    standingHelpers().forEach(function (h) {
      var gr = h.ref, j = jobById(gr.standing);
      if (!j || h.jobs.indexOf(j.id) < 0) { gr.standing = null; return; }
      if (gr.busy > 0) return;
      var why = j.avail(G.S);
      if (why) { if (gr.idle !== why) { gr.idle = why; out.push({ h: h, j: j, idle: why }); } return; }
      gr.idle = null;
      AUTO = out; HELPER = true; WHO = h;
      try { j.run(j, true); } catch (e) { gr.standing = null; out.push({ h: h, j: j, idle: 'не вышло — постоянное дело снято' }); }
      HELPER = false; AUTO = null;
    });
    return out;
  }
  G.onDayStart = function () { STAND_LOG = STAND_LOG.concat(runStanding()); };
  function standHtml() {
    if (!STAND_LOG.length) return '';
    var html = '<h2>Помощники</h2>' + STAND_LOG.map(function (x) {
      var who = '<b>' + esc(x.h.name) + '</b> — ' + esc(x.j.title.toLowerCase());
      if (x.idle) return '<p class="muted">' + who + ': ждёт. ' + esc(x.idle) + '</p>';
      var ul = (x.r.html.match(/<ul class="out">[\s\S]*?<\/ul>/) || [''])[0];
      return '<p>' + who + ': работа на ' + Math.round(x.score * 100) + '%' + (x.grew ? '. Руки становятся увереннее!' : '') + '</p>' + ul;
    }).join('');
    STAND_LOG = [];
    return html;
  }
  /* окно выбора постоянного дела */
  function standingPick(key) {
    var S = G.S, h = helperOf(key);
    if (!h) return;
    var dat = G.dat(h.name), cur = h.ref.standing ? jobById(h.ref.standing) : null;
    var list = h.jobs.map(jobById).filter(Boolean);
    G.modal('<h2>Постоянное дело: ' + esc(h.name) + '</h2>' +
      '<p>' + esc(h.name) + ' будет ' + (h.f ? 'сама' : 'сам') + ' браться за это дело каждый день, как только ' + 'освободится' + ' и найдётся из чего работать, — тебе не придётся поручать заново. Твоих дней это не тратит. Разовое дело можно дать и поверх.</p>' +
      (cur ? '<p class="muted">Сейчас: <b>' + esc(cur.title.toLowerCase()) + '</b>.</p>' : ''),
      list.map(function (j) {
        var why = j.avail(S);
        return { label: (cur && cur.id === j.id ? '✓ ' : '') + j.title + (why ? ' (пока нечего)' : ''), cls: cur && cur.id === j.id ? '' : 'ghost', fn: function () { setStanding(h, j.id); } };
      }).concat(cur ? [{ label: 'Снять постоянное дело', cls: 'ghost', fn: function () { h.ref.standing = null; h.ref.idle = null; G.save(); render(); } }] : [])
        .concat([{ label: 'Отмена', cls: 'ghost' }]));
  }
  function setStanding(h, id) {
    h.ref.standing = id; h.ref.idle = null;
    STAND_LOG = STAND_LOG.concat(runStanding());
    G.save(); render();
    var j = jobById(id);
    G.modal('<h2>' + esc(h.name) + ': постоянное дело</h2><p>Теперь ' + esc(h.name) + ' каждый день ' + (h.f ? 'сама' : 'сам') + ' берётся за дело «' + esc(j.title.toLowerCase()) + '».</p>' + standHtml(), [{ label: 'Хорошо', fn: checkFinish }]);
  }
  /* муж пашет и сеет за жену, если она в тягости (или ещё слаба после многоплодных родов) */
  function husbandHelps() { var F = G.S.family; return !!(F && G.married() && ((F.preg && F.preg.known) || G.weakLeft())); }
  var HUSBAND_SAY = ['Сиди уж, мать, — не бабье это дело в тягости за сохой ходить.', 'Вспахал, засеял — гляди, как ровно легло. Ты своё носи, а поле — моё.', 'Отец мой так же матери помогал, когда она нас носила.', 'Ты мне главное — здоровых роди. А лён я и сам посею.'];
  var HELPER_JOBS = ['weed', 'break', 'scutch', 'hackle', 'spin', 'rope', 'dye', 'buck', 'gather', 'oil', 'sortseed'];
  function helperReset() { HELPER = false; }
  /* помощник: Груня или ребёнок старше семи лет */
  function helperOf(key) {
    var S = G.S;
    if (key === 'grunya') return S.grunya ? { name: 'Груня', ref: S.grunya, jobs: HELPER_JOBS, cap: 0.88, f: true } : null;
    var k = G.findKid(key);
    if (!k || k.married || k.dead || k.away || G.kidAge(k) < G.KID_WORK_AGE) return null;
    return { name: k.name, ref: k, jobs: G.KID_JOBS[k.sex], cap: 0.92, f: k.sex === 'f', kid: true };
  }
  function helperRun(job, apply) {
    var gr = WHO.ref, sc = G.clamp((gr.skill + G.rand(-0.06, 0.05)) * (gr.cond && gr.cond.length ? G.condMult(gr, job.id) : 1), 0.1, 0.95);
    var r = apply(sc, { quick: true, tears: 0, breaks: 0, errors: 0 });
    helperFinish(job, r, sc);
  }
  function helperFinish(job, r, sc) {
    var h = WHO, gr = h.ref;
    gr.busy = Math.max(1, job.cost); gr.done++;
    var was = G.qualityWord(gr.skill);
    gr.skill = Math.min(h.cap, gr.skill + (h.kid ? 0.02 : 0.015));
    var grew = G.qualityWord(gr.skill) !== was;
    if (AUTO) { AUTO.push({ h: h, j: job, r: r, score: sc === undefined ? gr.skill : sc, grew: grew }); return; }
    G.save(); render();
    var said = Math.random() < 0.6 ? sayHtml(G.sayText('done', { name: h.name, f: h.f, kid: !!h.kid })) : '';
    G.modal('<h2>' + esc(h.name) + ': ' + esc(r.title.charAt(0).toLowerCase() + r.title.slice(1)) + '</h2>' + r.html + said +
      '<p class="muted">' + esc(h.name) + ' работал' + (h.f ? 'а' : '') + ' сам' + (h.f ? 'а' : '') + ' — твой день не потрачен. Освободится через ' + G.days(gr.busy) + '.' + (grew ? ' Руки становятся увереннее!' : '') + '</p>', [{ label: 'Хорошо', fn: checkFinish }]);
  }
  function grunyaCard() {
    var S = G.S, gr = S.grunya;
    if (!gr) return '';
    var p = Math.round(gr.skill * 100);
    return '<section class="grp"><h2>Помощница</h2><article class="job helper"><div class="job-ic">' + I('girl') + '</div><div class="job-main"><h3>Груня, ученица</h3>' +
      '<p>Умение: ' + G.qualityWord(gr.skill) + '<span class="qb inline"><i style="width:' + p + '%"></i></span>. Сделано дел: ' + gr.done + '. ' +
      (gr.busy > 0 ? 'Занята ещё ' + G.days(gr.busy) + '.' : 'Свободна — дай ей дело: твой день на это не тратится.') + standLine(gr) + '</p></div>' +
      '<div class="job-act"><button class="btn" data-helper="grunya"' + (gr.busy > 0 ? ' disabled' : '') + '>Дать дело</button>' + standBtn('grunya', gr) + '</div></article></section>';
  }
  function standLine(ref) {
    var j = ref.standing && jobById(ref.standing);
    return j ? '<br><b>Постоянное дело:</b> ' + esc(j.title.toLowerCase()) + (ref.idle ? ' — ждёт: ' + esc(ref.idle.charAt(0).toLowerCase() + ref.idle.slice(1)) : '') + '.' : '';
  }
  function standBtn(key, ref) {
    return '<button class="btn ghost" data-standing="' + key + '">' + (ref.standing ? 'Сменить' : 'Постоянно') + '</button>';
  }
  function helperPick(key) {
    var S = G.S, h = helperOf(key);
    if (!h || h.ref.busy > 0) return;
    var list = JOBS.filter(function (j) { return h.jobs.indexOf(j.id) >= 0 && !j.avail(S); });
    var can = h.jobs.map(function (id) { return JOBS.filter(function (j) { return j.id === id; })[0].title.toLowerCase(); }).join(', ');
    var dat = G.dat(h.name);
    if (!list.length) { G.modal('<h2>' + esc(dat.charAt(0).toUpperCase() + dat.slice(1)) + ' нечем заняться</h2><p>Сейчас нет работы, которую можно поручить: ' + esc(can) + '.</p>'); return; }
    G.modal('<h2>Что поручить ' + esc(dat) + '?</h2><p>Мини-игры не будет — результат зависит от умения (' + G.qualityWord(h.ref.skill) + '), и оно растёт с каждым делом. Твой день не тратится.</p>',
      list.map(function (j) { return { label: j.title, fn: function () { HELPER = true; WHO = h; j.run(j, true); if (HELPER && !G.modalOpen()) HELPER = false; } }; }).concat([{ label: 'Отмена', cls: 'ghost' }]));
  }

  /* ---------- Семья ---------- */
  function kidLine(k) {
    var a = G.kidAge(k), f = k.sex === 'f';
    var cw = k.cond && k.cond.length ? '<br><i class="cond">' + esc(G.condText(k)) + '</i>' : '';
    if (k.married) { var gk = G.childrenOf(k.id).filter(function (c) { return !c.dead; }).length; return 'Замужем, свадьбу играли в ' + k.married.year + '-м году.' + (gk ? ' Детей: ' + gk + '.' : '') + cw; }
    var sick = k.sick ? ' <b>Хворает: ' + esc(k.sick.name) + ', ещё ' + G.days(k.sick.left) + '.</b>' : '';
    return kidLine0(k, a, f) + sick + cw;
  }
  function kidLine0(k, a, f) {
    if (a < 1) return 'В люльке, у печи. Качаешь ногой, пока прядёшь.';
    if (a < 4) return f ? 'Ковыляет по избе, тянет кудель из корзины.' : 'Ковыляет по избе, ловит кошку.';
    if (a < G.KID_WORK_AGE) return (f ? 'Вертится у прялки, просит веретёнце. ' : 'Бегает с ребятами, таскает хворост. ') + 'Помогать станет с семи лет — через ' + G.ageWord(G.KID_WORK_AGE - a) + '.';
    var p = Math.round(k.skill * 100);
    return 'Умение: ' + G.qualityWord(k.skill) + '<span class="qb inline"><i style="width:' + p + '%"></i></span>. Сделано дел: ' + k.done + '. ' +
      (k.busy > 0 ? 'Занят' + (f ? 'а' : '') + ' ещё ' + G.days(k.busy) + '.' : 'Свобод' + (f ? 'на' : 'ен') + '.');
  }
  function familyCard() {
    var S = G.S, F = S.family;
    if (!F || (!G.married() && !F.single)) return '';
    var me = 'Тебе ' + G.ageWord(G.heroAge()) + '.', st = '', hr = G.heroRec();
    if (hr.cond && hr.cond.length) me += ' ' + G.condText(hr);
    if (F.sick) { var HS = G.HSICK[F.sick.id]; me += ' ' + HS.name + ' (ещё ' + G.days(F.sick.left) + '): ' + HS.text.charAt(0).toLowerCase() + HS.text.slice(1); }
    if (F.husId !== undefined && F.husId !== null && G.P(F.husId)) me += ' Муж — ' + G.P(F.husId).name + ', ' + G.bloodRel(G.P(F.husId)) + ' тебе по крови.';
    if (F.single) st += ' Ты не замужем. ' + (G.heroAge() >= G.BRIDE_AGE ? 'На Покров придут сваты — жениху идти к тебе в дом примаком.' : 'С шестнадцати лет на Покров придут сваты.');
    if (G.heroAge() >= 60) st += ' Годы берут своё — век хозяйки уже недолог.';
    if (F.preg && F.preg.known) {
      var left = Math.max(1, G.pregTerm() - G.pregDay()), mc = G.countKnown() && G.pregCount() > 1;
      st = ' Ты носишь ' + (mc ? G.multiWord(G.pregCount()) : 'ребёнка') + ' — ' + G.pregMonth() + '-й месяц, роды примерно через ' + G.days(left) + '. Тяжёлая работа даётся труднее' + (mc ? ', чем обычно, — многоплодную носить вдвое тяжелее' : G.trimester() === 2 ? ', особенно теперь' : '') + ' — поручай её помощникам.';
    }
    if (G.weakLeft()) st += ' После многоплодных родов тебе нездоровится ещё ' + G.days(G.weakLeft()) + ': любая работа идёт хуже.';
    else if (F.post > 0) st += ' Ты ещё не оправилась после родов: ' + G.days(F.post) + ' тяжёлая работа даётся труднее.';
    if (F.ail) {
      var A = G.AILS[F.ail.id];
      st += F.preg && !F.preg.known ? ' Что-то нездоровится: ' + A.text.charAt(0).toLowerCase() + A.text.slice(1) : ' ' + A.name + ' (ещё ' + G.days(F.ail.left) + '): ' + A.text.charAt(0).toLowerCase() + A.text.slice(1);
    }
    if (F.sexWish) st += ' Оберег на ' + (F.sexWish === 'm' ? 'сына' : 'дочь') + ' при тебе.';
    if (F.multiWish) st += ' Оберег на ' + G.multiWord(F.multiWish) + ' при тебе.';
    if (G.broodLeft()) st += ' Ты насиживаешь детей — ещё ' + G.days(G.broodLeft()) + ' никакой работы, только отдых.';
    if (G.mutNoLimit()) st += ' Перемена сняла предел детей.';
    if (F.mutLine && !(F.mut && F.mut.stage)) st += ' В крови у тебя перемена: ' + G.MUT[F.mutLine].name.toLowerCase() + ' — к ведунье зачастишь, начнёшь меняться раньше других.';
    if (F.bodyLv) st += ' Тело после ' + G.bodyGen(G.BODY_LV[F.bodyLv - 1].n) + ' (уровень ' + F.bodyLv + ' из 20)' + (G.BODY_LV[F.bodyLv - 1].pen ? ': работа хуже на ' + Math.round(G.BODY_LV[F.bodyLv - 1].pen * 100) + '%' : '') + '.';
    if (F.mut && F.mut.stage) { var MM = G.MUT[F.mut.type]; st += ' Перемена от ведуньи — ' + MM.name.toLowerCase() + ', стадия ' + F.mut.stage + ' из 5 («' + MM.stages[F.mut.stage - 1] + '»): ' + MM.card[F.mut.stage - 1];
      if (G.mutHyb()) { var M2 = G.MUT[F.mut2.type]; st += ' Вторая перемена — ' + M2.name.toLowerCase() + ', стадия ' + F.mut2.stage + ' из 5 («' + M2.stages[F.mut2.stage - 1] + '»): ' + M2.card[F.mut2.stage - 1] + (F.mut2.stage >= 5 ? ' Ты — гибрид: ' + G.lc(G.mutName()) + '.' : ' Ломит всё время: работа на 5% хуже.'); }
      (F.mutMore || []).forEach(function (m, i) { if (!m.stage) return; var MX = G.MUT[m.type]; st += ' ' + ['Третья', 'Четвёртая', 'Пятая'][i] + ' перемена — ' + MX.name.toLowerCase() + ', стадия ' + m.stage + ' из 5 («' + MX.stages[m.stage - 1] + '»)' + (i === 0 ? ', прошла легко.' : i === 1 ? ': всякая работа на ' + 2 * m.stage + '% лучше.' : ': тяга к ведунье.'); });
      if (G.mutCount() >= 3) st += ' Ты — ' + G.lc(G.mutName()) + '.';
      if (G.needLeft()) st += ' Тяга: ' + G.days(G.needLeft()) + ' сверх срока без ведуньи — работа хуже на ' + Math.round(Math.min(0.35, 0.03 * G.needLeft()) * 100) + '%.';
      if (G.doomLeft()) st += ' Осталось жить: ' + G.days(G.doomLeft()) + '.';
      if (G.hideLeft()) st += ' Перемены скрыты ведуньей ещё ' + G.days(G.hideLeft()) + '.';
      if (F.beast) st += F.beast.born ? ' Ждёт ведунью выводок: ' + G.BEAST[F.beast.type].unit(F.beast.n) + ' — она заплатит ' + G.kop(G.beastPay()) + '.' : ' Утроба звериная: носишь ' + G.BEAST[F.beast.type].what + ', ещё ' + G.days(G.beastLeft()) + '.';
      if (G.beastAfterLeft()) st += ' После звериных родов: ' + G.BEAST[F.beastAfterT].awhy + ', ещё ' + G.days(G.beastAfterLeft()) + '.';
      if (F.splitWomb) { var wb = Object.keys(F.wombs || {}); st += ' Утроба раздельная' + (wb.length ? ': носят гнёзда — ' + wb.map(function (t) { return G.MUT[t].name.toLowerCase(); }).join(', ') : '') + '.'; }
      if (G.mutAcheLeft()) st += ' Ломка второй перемены — ещё ' + G.days(G.mutAcheLeft()) + ', всякая работа на 25% хуже.';
      st += ' ' + G.mutSelf(); }
    if (F.fertExt) st += ' Ведунья продлила тебе чадородие на ' + G.ageWord(F.fertExt) + ' — ценой ' + G.ageWord(F.lifeCut) + ' жизни.';
    if (F.multi || F.womb) st += ' На тебе заговор ведуньи: ' + [F.multi ? 'многоплодие' : '', F.womb ? 'крепкая утроба' : ''].filter(Boolean).join(' и ') + '.';
    if (F.lover && !F.preg && G.S.abs <= F.lover.until) st += ' Этот сезон понесёшь — от ' + G.genName(F.lover.name, 'm') + '.';
    if (F.preg && F.preg.known && F.preg.kept) st += ' Пьёшь сохранное зелье — дитя удержится.';
    var bl = G.blessLeft();
    if (bl && !(F.preg && F.preg.known)) st += ' Молитва о детях действует ещё ' + G.days(bl) + ' — зачать в ' + (G.blessMult() === 3 ? 'три' : 'два') + ' раза легче.';
    var gt = G.grandTotal();
    if (gt) st += ' Ты уже бабушка, внуков — ' + gt + '.' + (G.heroAge() >= 55 ? ' По праздникам дочери приводят их погостить.' : '');
    if (!st && !F.kids.length) st = F.on ? ' Детей пока нет.' : ' Беременность выключена в меню.';
    var html = '<section class="grp"><h2>Семья' + (F.gen > 1 ? ' · ' + F.gen + '-е колено' : '') + '</h2><article class="job helper"><div class="job-ic">' + I('mother') + '</div><div class="job-main"><h3>Ты, хозяйка' + (F.name ? ' ' + esc(F.name) : '') + '</h3><p>' + esc(me + st) + '</p></div>' +
      '<div class="job-act"><button class="btn ghost" data-life="1">Вся жизнь</button><button class="btn ghost" data-dfirst="1" title="Холсты, белёные полотна, и рушники сразу идут в сундуки дочерей — прежде главы и заказов">Приданое: ' + (F.dowryFirst === false ? 'вручную' : 'прежде всего') + '</button><button class="btn ghost" data-tree="1">Древо</button></div></article>';
    var gone = [], own = G.ownKids();
    var shown = F.kids.filter(function (k) {
      if (k.dead) { if (!k.away && G.isClose(k)) gone.push(k); return false; }
      if (k.away) return false;
      if (k.married) { var r = G.kinIJ(k.id, F.heroId); return !!(r && r.i === 1 && r.j <= 1); }
      return true;
    }).sort(function (a, b) { var oa = own.indexOf(a) >= 0 ? 0 : 1, ob = own.indexOf(b) >= 0 ? 0 : 1; return (a.married ? 1 : 0) - (b.married ? 1 : 0) || oa - ob || a.born - b.born; });
    shown.forEach(function (k) {
      var a = G.kidAge(k), f = k.sex === 'f', can = !k.married && a >= G.KID_WORK_AGE, isWife = k.wife !== undefined && k.wife !== null;
      var dow = '', mine = own.indexOf(k) >= 0;
      if (f && !k.married && !isWife && a >= G.DOWRY_AGE) {
        var c = G.dowryCount(k);
        dow = '<br>Приданое: ' + c.have + ' из ' + c.total + (a >= G.BRIDE_AGE ? '. ' + G.brideWord(G.matchChance(k), k).replace(/^./, function (x) { return x.toUpperCase(); }) + '.' : '.');
      }
      html += '<article class="job helper' + (k.married ? ' off' : '') + '"><div class="job-ic">' + I(a < 1 ? 'baby' : f ? 'girl' : 'boy') + '</div><div class="job-main"><h3>' + esc(k.name) + (mine ? '' : ', ' + esc(G.rel(k))) + (k.married ? '' : ', ' + G.ageWord(a)) + (k.cond && k.cond.length ? ' <small class="cw">' + esc(G.condWords(k)) + '</small>' : '') + '</h3><p>' + kidLine(k) + (can ? standLine(k) : '') + dow + '</p></div>' +
        '<div class="job-act">' + (can ? '<button class="btn" data-helper="' + k.id + '"' + (k.busy > 0 ? ' disabled' : '') + '>Дать дело</button>' + standBtn(k.id, k) : '') +
        (dow ? '<button class="btn ghost" data-dowry="' + k.id + '">Сундук</button>' : '') +
        (G.groomOk(k) ? '<button class="btn ghost" data-wed="' + k.id + '">Женить</button>' : '') +
        (G.isMutKid(k) ? '<button class="btn ghost" data-leave="' + k.id + '">' + (k.half ? 'Отдать' : 'Подкинуть') + '</button>' : '') +
        (G.retireBlock && G.retireBlock(k) !== 'нет' ? '<button class="btn ghost" data-retire="' + k.id + '"' + (G.retireBlock(k) ? ' disabled title="' + esc(G.retireBlock(k)) + '"' : '') + '>Передать дом' + (G.retireBlock(k) ? ' (' + esc(G.retireBlock(k)) + ')' : '') + '</button>' : '') +
        (k.half && G.canNameHeir(k) ? '<button class="btn ghost" data-heirpick="' + k.id + '">' + (G.S.family.heirPick === k.id ? 'Наследница ✓' : 'Наречь наследницей') + '</button>' : '') + '</div></article>';
    });
    var gn = gone.length;
    gone = gone.slice(-12);
    if (gone.length) html += '<p class="muted gone">Помним: ' + esc(gone.map(function (k) { return k.name + ' (' + (k.dead.age < 1 ? 'младенцем' : G.ageWord(k.dead.age)) + ', ' + k.dead.y + '-й год)'; }).join(', ')) + (gn > gone.length ? ' — и ещё ' + (gn - gone.length) + ' прежде.' : '.') + '</p>';
    return html + '</section>';
  }
  /* ---------- ведунья ---------- */
  var WITCH_SAY = ['«Чего пришла? Говори, не тяни — у меня зелье стынет».', '«Всё могу, милая. Только за всё плата — и не одними копейками».', '«Бог не дал — я дам. А что взамен возьму — то моё дело».'];
  function witchModal(job) {
    var S = G.S, F = S.family, W = G.WITCH, own = F ? G.ownKids().filter(function (k) { return !k.dead; }) : [];
    if (F) { var wasNeed = G.needLeft(); F.lastWitch = S.abs; if (wasNeed) G.toast && G.toast('Тяга отпустила — ты у ведуньи.'); }
    var kidsLeft = own.filter(function (k) { return !k.fert; }).length;
    var young = F ? G.kidHome().filter(function (k) { return G.kidAge(k) < 30 && (k.wife === undefined || k.wife === null); }) : [];
    var c0 = S.coins, l0 = F ? F.log.length : 0;
    var b = [], done = job.forced ? function () {
      if (S.coins === c0 && F.log.length === l0) {
        G.modal('<h2>Тело не слушается</h2><p>' + esc(G.pick(G.HEART_STUCK)) + '</p><p>' + esc(G.pick(G.HEART_REACT)) + '</p><p class="muted">Пришла по зову сердца — без покупки не уйти.</p>', [{ label: 'Вернуться к ведунье', fn: function () { witchModal(job); } }]);
        return;
      }
      F.heartCall = false; F.lastWitch = S.abs; G.save(); job.after();
    } : function () { afterWork(job.cost); };
    var buy = function (price, fn) { return function () { if (S.coins < price) { G.modal('<h2>Ведунья</h2><p>«Денег нет — и разговора нет». Нужно ' + G.kop(price) + '.</p>', [{ label: 'Уйти', fn: done }]); return; } fn(); }; };
    if (job.forced) b.push({ label: 'Купить травяной сбор от тоски — ' + G.kop(Math.min(30, S.coins)) + (S.coins < 30 ? ' (всё, что есть)' : ''), fn: function () {
      var r = G.heartHerb(); G.save(); render();
      G.modal('<h2>Сбор от тоски</h2><p>' + esc(r.text) + '</p><p class="muted">Ушло ' + G.kop(r.price) + '. Зов отпустил.</p>', [{ label: 'Домой', fn: function () { G.save(); job.after(); } }]);
    } });
    if (F && F.mut && F.mut.stage) b.push({ label: 'Скрыть ' + (G.mutLayers().length > 1 ? 'гибридность' : 'перемену') + ' на сезон — ' + G.kop(G.HIDE_PRICE) + (G.hideLeft() ? ' (ещё ' + G.days(G.hideLeft()) + ')' : ''), disabled: !!G.hideLeft(), fn: buy(G.HIDE_PRICE, function () {
      var t = G.mutHide(); G.save(); render();
      G.modal('<h2>Скрыта</h2><p>' + esc(t) + '</p><p class="muted">Сезон (12 дней) люди видят в тебе простую бабу: повитуха и церковь не гонят, на ярмарку можно самой. Если носишь сразу от двух гнёзд и больше — повитуха и батюшка почуют неладное, но не прогонят. Ушло ' + G.kop(G.HIDE_PRICE) + '.</p>', [{ label: 'Домой', fn: done }]);
    }) });
    /* вытравить плод */
    if (F) G.abortWhat().forEach(function (a) { b.push({ label: 'Вытравить плод: ' + a.label + ' — ' + G.kop(a.price), fn: buy(a.price, function () {
      G.modal('<h2>Вытравить плод</h2><p>Ведунья посмотрела на тебя долго и тяжело. «Сделать — сделаю. Да назад не воротишь. И не всякий раз проходит гладко». Подумай.</p><p class="muted">' + (a.k === 'beast' ? 'Звериную ношу ведунья вытравит без вреда, но и платы за выводок не будет.' : 'Беременность кончится. Несколько дней будешь слаба; в 10 случаях из 100 — тяжело: −1 год жизни и утроба дольше отдыхает. В церкви за это наложат епитимью.') + '</p>',
        [{ label: 'Вытравляй', fn: function () {
          var r = G.witchAbort(a.k); G.save(); render();
          G.modal('<h2>Кончено</h2><p>' + esc(r.text) + '</p><p>' + esc(r.after) + '</p><p class="muted">Ушло ' + G.kop(r.price) + '.' + (r.heavy ? ' Прошло тяжело: −1 год жизни, понести снова не раньше чем через ' + G.days(24) + '.' : ' Несколько дней будешь слаба.') + '</p>', [{ label: 'Домой', fn: done }]);
        } }, { label: 'Передумала', cls: 'ghost', fn: done }]);
    }) }); });
    /* звериная утроба: выводок — ведунье */
    if (F && F.beast && F.beast.born) b.push({ label: 'Отнести ведунье: ' + G.BEAST[F.beast.type].unit(F.beast.n) + ' — она заплатит ' + G.kop(G.beastPay()), fn: function () {
      var r = G.beastGive(); G.save(); render();
      G.modal('<h2>Отнесла</h2><p>' + esc(r.text) + '</p><p class="muted">Получено ' + G.kop(r.pay) + '.</p>', [{ label: 'Домой', fn: done }]);
    } });
    if (F && F.mut) {
      var ab = G.beastBlock(), ap = G.accelPrice();
      b.push({ label: 'Подогнать перемену на стадию вперёд — ' + G.kop(ap) + (ab ? ' (' + ab + ')' : ''), disabled: !!ab, fn: buy(ap, function () {
        var L = G.mutLayers(), lt = L[L.length - 1].type, B = G.BEAST[lt];
        G.modal('<h2>Подогнать перемену</h2><p>' + esc(G.pick(G.ACCEL_WARN)) + '</p><p class="muted">' + G.MUT[lt].name + ': сразу следующая стадия. Утроба понесёт ' + B.what + ' — ' + G.days(B.days) + ', пока носишь — работа хуже, обычное дитя не зачнётся. Повитуха и церковь прогонят. Родится не дитя: ' + B.unit(B.n()).replace(/^\d+ /, '') + ' — в родословную не войдут; ведунья выкупит.</p>',
          [{ label: 'Подгоняй', fn: function () {
            var r = G.mutAccel(); G.save(); render();
            G.modal('<h2>Подогнала</h2><p>' + esc(r.text) + '</p><p>' + esc(r.conc) + '</p>' + r.extra.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '<p class="muted">' + esc(G.MUT[r.type].name) + ', стадия ' + r.stage + ' из 5: ' + esc(r.card) + ' Носишь ' + r.what + ' — ' + G.days(r.days) + '. Ушло ' + G.kop(r.price) + '.</p>', [{ label: 'Домой', fn: done }]);
          } }, { label: 'Не надо', cls: 'ghost', fn: done }]);
      }) });
    }
    if (F && G.married()) b.push({ label: 'Чадородие сверх меры — ' + G.kop(W.many()), fn: buy(W.many(), function () {
      var r = G.witchMany(); G.save(); render();
      G.modal('<h2>Чадородие</h2><p>Ведунья поила тебя горьким отваром, жгла над тобой пучок травы и шептала в темноте. «Теперь хоть двадцать, хоть больше — сколько утроба выдержит».</p>' +
        '<p class="muted">Детей может быть до ' + r.max + '; после двенадцати понести и доносить уже не труднее. Ушло ' + G.kop(r.price) + '. Дети, зачатые теперь, чаще родятся белыми.</p>' + (r.mad ? '' : ''), [{ label: 'Домой', fn: done }]);
    }) });
    var mk = F ? own.filter(function (k) { return !k.multi; }).length : 0, wk = F ? own.filter(function (k) { return !k.womb; }).length : 0;
    var spell = function (title, text, note) { return function (r) { G.save(); render(); G.modal('<h2>' + title + '</h2><p>' + text + '</p><p class="muted">' + note(r) + ' Ушло ' + G.kop(r.price) + '.</p>', [{ label: 'Домой', fn: done }]); }; };
    if (F && !F.multi) b.push({ label: 'Многоплодие себе — ' + G.kop(W.multiSelf), fn: buy(W.multiSelf, function () {
      spell('Многоплодие', 'Ведунья обвязала тебе пояс красной ниткой с узелками — по узелку на дитя, а узелков без счёта. «Будешь носить по двое да по трое, а то и по четверо».',
        function () { return 'Двойня теперь вчетверо вероятнее, тройня — втрое, бывает и четверня. Дети чаще родятся белыми.'; })(G.witchMultiSelf());
    }) });
    if (F && mk) b.push({ label: 'Многоплодие роду (' + mk + ') — ' + G.kop(W.multiRod()), fn: buy(W.multiRod(), function () {
      spell('Многоплодие роду', 'Ведунья завязала по узелку на нитке за каждого твоего ребёнка и закопала нитку под порогом. «Дочери твои и внучки будут носить по двое».',
        function (r) { return 'Заговор лёг на ' + r.n + ' детей и перейдёт к их детям; дети, что родятся у тебя теперь, получат его тоже. У замужних дочерей и невесток двойни и тройни станут частыми; дочь-наследница принесёт многоплодие в дом.'; })(G.witchMultiRod());
    }) });
    if (F && !F.womb) b.push({ label: 'Крепкая утроба себе — ' + G.kop(W.wombSelf), fn: buy(W.wombSelf, function () {
      spell('Крепкая утроба', 'Ведунья положила тебе на живот горячий камень и шептала над ним, пока камень не остыл. «Не скинешь теперь. Только утроба голодная станет — смотри, не одному мужу её утолять».',
        function () { return 'Скинуть теперь не больше 5 случаев из 100. Но утроба будет звать: время от времени ты сама пойдёшь налево — отказаться не выйдет, и понести в такой раз легче.'; })(G.witchWombSelf());
    }) });
    if (F && wk) b.push({ label: 'Крепкая утроба роду (' + wk + ') — ' + G.kop(W.wombRod()), fn: buy(W.wombRod(), function () {
      spell('Крепкая утроба роду', 'Ведунья обнесла горячий камень вокруг каждого твоего ребёнка. «Пусть всякая дочь твоего рода носит крепко».',
        function (r) { return 'Заговор лёг на ' + r.n + ' детей и перейдёт к их детям. Скажется он на той, что станет хозяйкой: она будет носить крепко — и будет так же неспокойна.'; })(G.witchWombRod());
    }) });
    if (F && F.mut && F.mut.stage) {
      var TOP = G.mutTop(), H2 = G.mutCount() > 1 ? TOP : null, MU = G.MUT[TOP.type], stg = TOP.stage, CU = G.MUT_CURE, stAll = G.mutStagesAll(), NW = ['', 'первую', 'вторую', 'третью', 'четвёртую', 'пятую'][G.mutCount()];
      b.push({ label: (H2 ? 'Отвести ' + NW + ' перемену на стадию назад — ' : 'Отвести перемену на стадию назад — ') + G.kop(CU.back(stg)), fn: buy(CU.back(stg), function () {
        var r = G.mutBack(); G.save(); render();
        G.modal('<h2>Назад</h2><p>Ведунья окурила тебя полынью и вытянула из-под кожи что-то холодное, тонкое, как волос. «Отпустило маленько. Да не насовсем».</p><p class="muted">' + (r.stage ? 'Теперь ' + (H2 ? 'последняя перемена — ' : '') + MU.name.toLowerCase() + ', стадия ' + r.stage + ' из 5. ' : H2 ? 'Последняя перемена ушла; теперь ты — ' + G.lc(G.mutName()) + '. ' : 'Перемена затихла — но может вернуться, если опять зачастишь. ') + 'Дальше пойдёт не раньше чем через год. Ушло ' + G.kop(r.price) + '.</p>', [{ label: 'Домой', fn: done }]);
      }) });
      b.push({ label: (H2 ? 'Снять все перемены совсем — ' : 'Снять перемену совсем — ') + G.kop(CU.all(stAll)), fn: buy(CU.all(stAll), function () {
        var r = G.mutCureAll(); G.save(); render();
        G.modal('<h2>Снято</h2><p>Три ночи ведунья парила тебя в бане на болотной воде и шептала в спину, а на третью ночь вынула из тебя ' + ({ 'Птица': 'серое перо, длинное, как коса', 'Кошка': 'рыжий клок шерсти с кошачьим когтем', 'Мавка': 'горсть речной тины с лягушачьей икрой', 'Паучиха': 'клубок белой липкой нити', 'Змеиха': 'медную чешую да сухую змеиную шкурку' })[r.was] + '. Ведунья бросила это в печь.</p><p>«Ты теперь чистая. А зачастишь опять — всё сначала начнётся».</p><p class="muted">Перемены больше нет, порча сошла. Ушло ' + G.kop(r.price) + '.</p>', [{ label: 'Домой', fn: done }]);
      }) });
      if (G.mutFree().length) b.push({ label: (H2 ? 'Обернуть ' + NW + ' перемену в другую — ' : 'Обернуть перемену в другую — ') + G.kop(CU.change), fn: buy(CU.change, function () {
        G.modal('<h2>Во что обернуть?</h2><p>«Стадию не убавлю, а повернуть — поверну. Только это тоже колдовство — порчи прибавится».</p>',
          G.mutFree().map(function (t) { return { label: G.MUT[t].name, fn: function () {
            var r = G.mutChange(t); G.save(); render();
            G.modal('<h2>' + esc(G.MUT[t].name) + '</h2><p>Ведунья перевернула над тобой решето, и всё, что было в тебе от ' + esc(r.was.toLowerCase()) + ', пересыпалось в другое.</p><p class="muted">Теперь ' + esc(G.MUT[t].name.toLowerCase()) + ', стадия ' + stg + ' из 5: ' + esc(G.MUT[t].card[stg - 1]) + ' Ушло ' + G.kop(r.price) + '.</p>', [{ label: 'Домой', fn: done }]);
          } }; }).concat([{ label: 'Передумала', cls: 'ghost', fn: done }]));
      }) });
    }
    /* проклятье по просьбе — с первой перемены; выбрать, на что проклясть, можно за доплату */
    if (F) {
      var cb = G.curseBlock(), cno = G.curseNo();
      var ORD = ['первую', 'вторую', 'третью', 'четвёртую', 'пятую'];
      b.push({ label: 'Попросить проклятья (' + (ORD[cno - 1] || 'ещё одну') + ' перемену) — она заплатит ' + G.kop(G.cursePay()) + (cb ? ' (' + cb + ')' : ''), disabled: !!cb, fn: function () {
        var pay = G.cursePay(), net = pay - G.CURSE_PICK;
        var go = function (pick) { return function () {
          if (pick && net < 0 && S.coins < -net) { G.modal('<h2>Ведунья</h2><p>«Выбирать — за деньги. А у тебя их нет». Нужно доплатить ' + G.kop(-net) + '.</p>', [{ label: 'Уйти', fn: done }]); return; }
          var r = G.mutCurse(pick); G.save(); render();
          var nm = G.mutLayers().length > 1 ? 'Теперь ты — ' + esc(G.lc(G.mutName())) + '. ' : '';
          var how = r.no === 1 ? 'Дальше пойдёт как обычно: не чаще стадии в год.' : r.no === 2 ? 'Вторая идёт через боль.' : r.no === 3 ? 'Пройдёт легко, жизни не отнимет.' : r.no === 4 ? 'Даст силы и годы: +2% к работе и год жизни за каждую стадию.' : 'Привяжет к ведунье: без неё дольше 12 дней — ломка. Дойдёт до 5-й стадии — через пять лет смерть.';
          G.modal('<h2>Проклята</h2><p>' + esc(r.choose) + '</p><p>' + esc(r.ritual) + '</p><p>' + esc(r.say) + '</p><p>' + esc(r.pay) + '</p>' + r.extra.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') +
            '<p class="muted">' + ['Первая', 'Вторая', 'Третья', 'Четвёртая', 'Пятая'][r.no - 1] + ' перемена — ' + esc(G.MUT[r.type].name.toLowerCase()) + ', 1-я стадия. ' + nm + (r.net >= 0 ? 'Получено ' + G.kop(r.net) : 'Доплачено ' + G.kop(-r.net)) + (r.pick ? ' (выбор — за доплату ' + G.kop(G.CURSE_PICK) + ')' : '') + '. ' + how + ' Проклятье открывает и раздельную утробу.</p>',
            [{ label: 'Домой', fn: done }]);
        }; };
        var opts = [{ label: 'Пусть выберет сама — заплатит ' + G.kop(pay), fn: go(null) }];
        G.mutFree().forEach(function (t) { opts.push({ label: 'Проклясть на «' + G.MUT[t].name.toLowerCase() + '» — ' + (net >= 0 ? 'заплатит ' + G.kop(net) : 'доплатишь ' + G.kop(-net)), disabled: net < 0 && S.coins < -net, fn: go(t) }); });
        opts.push({ label: 'Не надо', cls: 'ghost', fn: done });
        G.modal('<h2>Проклятье</h2><p>' + esc(G.CURSE_WARN[cno - 1]) + '</p><p class="muted">Новая перемена начнётся сразу с 1-й стадии, дальше не чаще стадии в год. Если выберет ведунья, она заплатит ' + G.kop(pay) + '. Если выбираешь сама, она удержит ' + G.kop(G.CURSE_PICK) + ' за выбор.</p>', opts);
      } });
    }
    if (F && F.cursed && !F.splitWomb) b.push({ label: 'Попросить раздельную утробу — даром', fn: function () {
      var t = G.mutSplit(); G.save(); render();
      G.modal('<h2>Раздельная утроба</h2><p>' + esc(t) + '</p><p class="muted">Теперь у каждой твоей перемены — своё гнездо и своя беременность: носить можно сразу столько раз, сколько в тебе перемен (сейчас ' + G.mutCount() + '). В каждом гнезде дети родятся по-своему — как у той перемены.</p>', [{ label: 'Домой', fn: done }]);
    } });
    var xb = F ? G.witchExtendBlock() : 'нет';
    if (F) b.push({ label: '+5 лет чадородия (−5 лет жизни) — ' + G.kop(W.extend()) + (xb ? ' (' + xb + ')' : ''), disabled: !!xb, fn: buy(W.extend(), function () {
      var r = G.witchExtend(); G.save(); render();
      G.modal('<h2>Чадородие подольше</h2><p>Ведунья взяла твою руку, провела ножом по ладони и капнула кровью в огонь. Огонь зашипел и позеленел. «Утробу твою я омолодила, а за это нить твою подрезала. Сколько дала — столько взяла».</p>' +
        '<p class="muted">Утроба теперь «моложе» на ' + G.ageWord(r.ext) + ': понести можно до ' + r.until + ' лет, и годы меньше мешают зачать и доносить. Жизнь короче на ' + G.ageWord(r.cut) + ' — смерть подступит раньше. Дети чаще родятся белыми. Ушло ' + G.kop(r.price) + '.</p>', [{ label: 'Домой', fn: done }]);
    }) });
    var qb = F && F.preg && F.preg.known ? G.witchQuadBlock() : 'нет';
    if (F && F.preg && F.preg.known) b.push({ label: 'Четверня во чреве — ' + G.kop(W.quad) + (qb ? ' (' + qb + ')' : ''), disabled: !!qb, fn: buy(W.quad, function () {
      var r = G.witchQuad(); G.save(); render();
      G.modal('<h2>Четверня</h2><p>Ведунья положила тебе на живот четыре ржаных зерна, проросших в одной горсти, и долго шептала, раскачиваясь. Под рукой у неё будто что-то шевельнулось — раз, другой, третий, четвёртый. «Четверых носишь. Береги утробу — ей теперь тяжко».</p>' +
        '<p class="muted">Родишь четверых примерно через ' + G.days(Math.max(1, r.left)) + ' — многоплодную носят меньше. Роды почти наверняка будут тяжёлыми, после них два сезона будешь оправляться. Дети, наколдованные ведуньей, чаще родятся белыми. Ушло ' + G.kop(r.price) + '.</p>', [{ label: 'Домой', fn: done }]);
    }) });
    var pqb = F && G.patronQuadBlock ? G.patronQuadBlock() : 'нет';
    if (F && F.mut && pqb !== 'покровители тебя не зовут' || F && G.heroHalf && G.heroHalf()) b.push({ label: 'Четверня от покровителя — ' + G.kop(G.PQUAD_PRICE) + (pqb ? ' (' + pqb + ')' : ''), disabled: !!pqb, fn: buy(G.PQUAD_PRICE, function () {
      var t = G.patronQuadBuy(); G.save(); render();
      G.modal('<h2>Четверня от покровителя</h2><p>' + esc(t) + '</p><p class="muted">В следующий раз, как понесёшь от покровителя перемен (или от его родича), детей будет четверо. Заговор держится, пока не сработает.</p>', [{ label: 'Домой', fn: done }]);
    }) });
    var fb = F ? G.witchFertBlock() : 'нет';
    if (F) b.push({ label: 'Заговор на чадородие себе' + ((F.fert || 1) >= 1.6 && !fb ? ' (сильнее)' : '') + ' — ' + G.kop(W.fertSelf()) + (fb ? ' (' + fb + ')' : ''), disabled: !!fb, fn: buy(W.fertSelf(), function () {
      var r = G.witchFertSelf(); G.save(); render();
      G.modal('<h2>Чадородие</h2><p>' + (r.fert < 2 ? 'Ведунья обвязала тебе живот красной ниткой с узелками — девять узлов, по числу месяцев, — и велела носить, не снимая, до первых родов. «Теперь понесёшь, только муж глянет».' : 'Ведунья положила тебе под подушку куриное яйцо с двумя желтками и вылила на порог ковш тёплого молока. «Сильней прежнего заговорила. Теперь хоть каждый год — и не раз».') + '</p>' +
        '<p class="muted">Понести теперь в ' + String(r.fert).replace('.', ',') + ' раза легче, чем без заговора. Дети, наколдованные ведуньей, чаще родятся белыми. Ушло ' + G.kop(r.price) + '.</p>', [{ label: 'Домой', fn: done }]);
    }) });
    if (F && !F.noGap) b.push({ label: 'Беременность без перерыва — ' + G.kop(W.noGap) + (G.married() ? '' : ' (нужен муж)'), disabled: !G.married(), fn: buy(W.noGap, function () {
      var r = G.witchNoGap(); G.save(); render();
      G.modal('<h2>Без перерыва</h2><p>Ведунья долго мяла тебе живот тёплыми ладонями, будто тесто, а потом зашила в подол сухую лягушачью лапку. «Не будет тебе ни кормления, ни отдыха. Родила — и снова полна. Как земля, что родит без пара».</p>' +
        '<p class="muted">После родов не будет ни 30 (или 10) дней кормления, ни послеродовой хвори, ни сезона после двойни: на другой же день понесёшь снова, пока ты в чадородных летах. Тяжёлые роды от этого не легче, а утробе тяжко. Снять заговор можно здесь же, бесплатно. Ушло ' + G.kop(r.price) + '.</p>', [{ label: 'Домой', fn: done }]);
    }) });
    if (F && F.noGap) b.push({ label: 'Снять заговор «без перерыва»', cls: 'ghost', fn: function () {
      G.witchNoGapOff(); G.save(); render();
      G.modal('<h2>Снято</h2><p>Ведунья выпорола лягушачью лапку из подола и бросила в печь. «Отдыхай теперь, коли сможешь».</p><p class="muted">После следующих родов снова будет пауза на кормление.</p>', [{ label: 'Домой', fn: done }]);
    } });
    if (kidsLeft) b.push({ label: 'Чадородие всем детям (' + kidsLeft + ') — ' + G.kop(W.kidsFert()), fn: buy(W.kidsFert(), function () {
      var r = G.witchKidsFert(); G.save(); render();
      G.modal('<h2>Чадородие детям</h2><p>Ведунья взяла с каждого твоего ребёнка по волоску, закатала их в восковой колобок и пустила по воде. «Будут твои дети плодовиты — и сыновья, и дочери».</p>' +
        '<p class="muted">У ' + r.n + ' детей внуки будут рождаться чаще и больше; дочь, что примет дом, и сама будет чадородна. Ушло ' + G.kop(r.price) + '. Внуки от них чаще родятся белыми.</p>', [{ label: 'Домой', fn: done }]);
    }) });
    if (young.length) b.push({ label: 'Прибавить ребёнку три года — ' + G.kop(W.age), fn: buy(W.age, function () {
      G.modal('<h2>Кому прибавить годы?</h2><p>«Положу под порог, перешагнёт — и станет старше на три года. Вырастет за ночь, как гриб после дождя».</p>',
        young.map(function (k) { return { label: k.name + ', ' + G.ageWord(G.kidAge(k)), fn: function () {
          var r = G.witchAge(k); G.save(); render();
          G.modal('<h2>' + esc(k.name) + ': ' + G.ageWord(r.to) + '</h2><p>Наутро ' + esc(k.name) + ' проснул' + (k.sex === 'f' ? 'ась' : 'ся') + ' и не влез' + (k.sex === 'f' ? 'ла' : '') + ' в свою рубашонку: было ' + G.ageWord(r.from) + ', стало ' + G.ageWord(r.to) + '. Глядит странно, будто издалека.</p><p class="muted">Ушло ' + G.kop(r.price) + '.</p>', [{ label: 'Домой', fn: done }]);
        } }; }).concat([{ label: 'Передумала', cls: 'ghost', fn: done }]));
    }) });
    b.push({ label: 'Научить руки — ' + G.kop(W.skill), fn: buy(W.skill, function () {
      var crafts = ['spin', 'weave', 'hackle', 'scutch', 'break', 'lace', 'embroider'].map(jobById).filter(Boolean);
      G.modal('<h2>Какому делу научить?</h2><p>«Дай руку. Вот так… Теперь пальцы сами знают».</p>', crafts.map(function (j) { return { label: j.title, fn: function () {
        G.witchSkill(j.id); G.save(); render();
        G.modal('<h2>' + esc(j.title) + '</h2><p>Ведунья водила твоими пальцами над своей прялкой, пока у тебя не онемели руки. Наутро работа пошла, как у мастерицы с двадцатилетним навыком.</p><p class="muted">Мастерство в деле «' + esc(j.title.toLowerCase()) + '» выросло на 20 дел. Ушло ' + G.kop(W.skill) + '.</p>', [{ label: 'Домой', fn: done }]);
      } }; }).concat([{ label: 'Передумала', cls: 'ghost', fn: done }]));
    }) });
    b.push({ label: 'Три года как во сне — ' + G.kop(W.skip), fn: buy(W.skip, function () {
      S.coins -= W.skip; G.lifeAdd('witch'); G.mutAdd('skip'); G.lifeAdd('witchCoins', W.skip);
      F.log.push({ y: S.year, t: 'Ведунья усыпила на три года (' + G.kop(W.skip) + ')' });
      G.save();
      apStart(3 * 48, true);
    }) });
    b.push({ label: 'Уйти', cls: 'ghost', fn: done });
    var mw = G.mutWarn(), bw = F && F.beast && !F.beast.born ? G.pick(G.BEAST_WD[F.beast.type]) : '', whh = G.halfHeroNote('witch'); if (whh) mw = whh + (mw ? ' ' + mw : '');
    G.modal('<h2>Ведунья</h2><p>' + (job.forced ? 'Ведунья ждала тебя на пороге: «Пришла? Знала, что придёшь. Заходи — купишь что-нибудь, тогда и отпущу».' : G.pick(WITCH_SAY)) + '</p>' + (bw ? '<p>' + esc(bw) + '</p>' : '') + (mw ? '<p><b class="warn">' + esc(mw) + '</b></p>' : '') + '<p class="muted">Всё, что ведунья делает про детей (чадородие, многоплодие, крепкая утроба, четверня, годы ребёнку), может обернуться бедой: белые дети, а у того, на ком колдовали, — помутнение разума (примерно у каждого пятого). У тебя ' + G.kop(S.coins) + '.</p>', b);
  }
  /* подкинуть дитя, рождённое в перемене */
  function leaveModal(id) {
    var k = G.findKid(id);
    if (!k || !G.isMutKid(k)) return;
    var S = G.S, f = k.sex === 'f';
    if (k.half) {
      var P = G.PATRON[k.half];
      return G.modal('<h2>' + esc(k.name) + ' — дитя ' + esc(P.of) + '</h2><p>' + esc(k.name) + ', ' + G.ageWord(G.kidAge(k)) + ', ' + esc(G.condWords(k)) + '. Ведунья за такую кровь даст ' + G.halfPay(k) + ' копеек. Можно подкинуть повитухе или к церкви — даром. А можно оставить и растить' + (f ? ', хоть бы и наследницей' : '') + '.</p>',
        Object.keys(G.HALF_LEAVE).map(function (how) { return { label: G.HALF_LEAVE[how].label(k), cls: how === 'witch' ? '' : 'ghost', fn: function () {
          var t = G.halfLeave(k, how); G.save(); render();
          G.modal('<h2>' + esc(k.name) + '</h2><p>' + esc(t) + '</p><p class="muted">В летописи и на древе ' + esc(k.name) + ' останется — ' + esc(G.leftWord(k)) + '.</p>', [{ label: 'Хорошо' }]);
        } }; }).concat([{ label: 'Оставить при себе', cls: 'ghost', fn: function () { helperReset(); } }]));
    }
    G.modal('<h2>Куда ' + esc(G.accName(k.name, k.sex)) + '?</h2><p>' + esc(k.name) + ' — дитя перемены' + (k.cond && k.cond.length ? ' (' + esc(G.condWords(k)) + ')' : '') + ', ' + G.ageWord(G.kidAge(k)) + '. Люди косятся, а в доме и так тесно. Можно отдать — насовсем: назад не вернёшь и видеться не будешь.</p>',
      Object.keys(G.LEAVE).map(function (how) { var L = G.LEAVE[how]; return { label: L.label, cls: 'ghost', disabled: S.coins < L.price, fn: function () {
        var t = G.leaveKid(k, how); G.save(); render();
        G.modal('<h2>' + esc(k.name) + '</h2><p>' + esc(t) + '</p><p class="muted">В летописи и на древе ' + esc(k.name) + ' останется — ' + esc(G.leftWord(k)) + '.</p>', [{ label: 'Хорошо' }]);
      } }; }).concat([{ label: 'Оставить при себе', fn: function () { helperReset(); } }]));
  }
  /* все хвори — для справки */
  function sickListModal() {
    var row = function (n, t) { return '<tr><td>' + esc(n) + '</td><td>' + esc(t) + '</td></tr>'; };
    var eff = function (C) {
      var e = [];
      if (C.all) e.push('всякая работа ' + (C.all > 0 ? '−' : '+') + Math.round(Math.abs(C.all) * 100) + '%');
      if (C.field) e.push('поле и стлище −' + Math.round(C.field * 100) + '%');
      if (C.phys) e.push('тяжёлая работа −' + Math.round(C.phys * 100) + '%');
      if (C.fine) e.push('тонкая работа ' + (C.fine > 0 ? '−' : '+') + Math.round(Math.abs(C.fine) * 100) + '%');
      if (C.winter) e.push('зимой работа −' + Math.round(C.winter * 100) + '%');
      if (C.match) e.push(C.match > 0 ? 'сватают реже' : 'сватают охотнее');
      if (C.die) e.push(C.die > 1 ? 'умирают чаще' : 'хворь берёт реже');
      if (C.baby) e.push('младенцы чаще умирают');
      return e.join(', ');
    };
    var html = '<h2>Хвори</h2>';
    html += '<h3 class="lh">Врождённые</h3><table class="life">' + ['alb', 'deaf', 'cleft', 'club', 'poly', 'epil'].map(function (id) { var C = G.COND[id]; return row(cap1(C.name), eff(C) + '. ' + ({ alb: 'Наследственная: от двух носителей задатка — каждое четвёртое дитя; чаще от браков в родстве и от ведуньина чадородия.', deaf: 'Наследственная, как белизна.', poly: 'Передаётся детям.', cleft: 'Чаще от браков в родстве.', club: 'Чаще от браков в родстве.', epil: 'Чаще от браков в родстве.' })[id]); }).join('') + '</table>';
    html += '<h3 class="lh">Нажитые</h3><table class="life">' + ['pock', 'rick', 'lame', 'eye'].map(function (id) { var C = G.COND[id]; return row(cap1(C.name), eff(C) + '. ' + ({ pock: 'Оспа в детстве: часть умирает, выжившие — рябые.', rick: 'У малышей до трёх лет; умение растёт медленнее.', lame: 'После увечья.', eye: 'Искра из печи, кострика при трепании.' })[id]); }).join('') + '</table>';
    html += '<h3 class="lh">Душевные — только после ведуньи</h3><table class="life">' + G.PSYCH.map(function (id) { var C = G.COND[id]; return row(cap1(C.name), eff(C) + (C.fits ? ', бывают дни без работы' : '') + (C.slow ? ', умение растёт медленнее; только после прибавки лет' : '')); }).join('') + '</table>';
    html += '<h3 class="lh">Перемены от ведуньи</h3><p>Кто ходит к ведунье часто (с четвёртой услуги), может начать меняться сам. Какая перемена — зависит от того, за чем ходила: чадородие — птица, многоплодие и четверня — кошка, крепкая утроба и сон — мавка, наука рукам — паучиха, годы и продлённое чадородие — змеиха. Пять стадий, не больше одной в год; на пятой повитуха не идёт, а на ярмарку самой нельзя.</p><table class="life">' +
      Object.keys(G.MUT).map(function (id) { var M = G.MUT[id]; return row(M.name, M.stages.map(function (n, i) { return (i + 1) + '. ' + n + ' — ' + M.card[i]; }).join(' ')); }).join('') +
      row(cap1(G.COND.pereponki.name), 'тонкая работа −6%, сватают реже. Родятся у мавки.') + row(cap1(G.COND.cheshuya.name), 'сватают реже. Родятся у змеихи.') + row(cap1(G.COND.pernat.name), 'тяжёлая работа −8%, сватают реже. Родятся у Сирин с 3-й стадии.') + row(cap1(G.COND.koshach.name), 'всякая работа +3%, сватают реже. Родятся у кошки с 3-й стадии.') + row(cap1(G.COND.mnogoglaz.name), 'тонкая работа +8%, в поле −10%, сватают реже. Родятся у паучихи с 3-й стадии.') + row(cap1(G.COND.zmeiglaz.name), 'зимой работа −10%, сватают реже. Родятся у змеихи с 3-й стадии.') + row(cap1(G.COND.navye.name), 'всякая работа −8%, хворь берёт реже. Одно дитя у мавки с 4-й стадии.') + row(cap1(G.COND.chern.name), 'сватают охотнее. Навье дитя мавки — либо белое, либо черноволосое.') + '</table>';
    html += '<h3 class="lh">Временные у домочадцев</h3><p>Простуда, лихорадка, понос, чесотка, корь и свинка (у детей до 14 лет) — несколько дней лежат и не работают; зимой чаще.</p>';
    html += '<h3 class="lh">Хозяйкины</h3><table class="life">' + Object.keys(G.HSICK).map(function (id) { var H = G.HSICK[id]; return row(H.name, G.days(H.days[0]) + '–' + H.days[1] + '. ' + H.text); }).join('') +
      row('Глаза уже не те', 'с 50 лет: тонкая работа хуже') + row('Кости ломит', 'с 58 лет: тяжёлая работа хуже') + '</table>';
    html += '<h3 class="lh">Недомогания беременной</h3><table class="life">' + Object.keys(G.AILS).map(function (id) { var A = G.AILS[id]; return row(A.name, A.text); }).join('') + '</table>';
    G.modal(html, [{ label: 'Закрыть' }]);
  }
  /* сватовство сыну: три невесты, одна может быть роднёй */
  function wedModal(id) {
    var S = G.S, k = G.findKid(id);
    if (!k || !G.groomOk(k)) return;
    var cs = G.brideCands(k);
    G.modal('<h2>Женить: ' + esc(k.name) + '</h2><p>' + esc(cap1(G.rel(k))) + ' ' + esc(k.name) + ', ' + G.ageWord(G.kidAge(k)) + '. Сваха обошла округу и назвала невест. ' + (G.staysHome(k) ? 'Молодая войдёт в дом снохой: будет помогать по хозяйству и рожать тебе внуков.' : 'Женатым он в доме не останется: молодые поставят свою избу и отделятся своим двором — так водится.') + '</p>' +
      '<ul class="lifelog">' + cs.map(function (c) { return '<li>' + esc(G.brideLine(c)) + (c.inb ? ' <b class="warn">Родня: ' + (c.inb >= 1 / 16 ? 'от близкой крови дети чаще родятся хворыми, поп венчать без разрешения не станет' : 'дальняя, но своя кровь') + '.</b>' : '') + ' <small>Свадьба — ' + G.kop(c.cost) + '.</small></li>'; }).join('') + '</ul>' +
      '<p class="muted">Не сосватаешь сама — после Покрова, как исполнится двадцать, сосватают и без тебя. У тебя ' + G.kop(S.coins) + '.</p>',
      cs.map(function (c) { return { label: c.name + (c.inb ? ' (родня)' : '') + ' — ' + G.kop(c.cost), cls: S.coins >= c.cost ? '' : 'ghost', fn: function () {
        if (S.coins < c.cost) { G.toast('На свадьбу не хватает денег'); return; }
        var r = G.wedSon(k, c, null);
        G.save(); render();
        if (r) G.modal('<h2>Свадьба: ' + esc(k.name) + '</h2>' + r.text.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join(''), [{ label: 'Хорошо', fn: checkFinish }]);
      } }; }).concat([{ label: 'Подождать', cls: 'ghost' }]));
  }
  function cap1(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
  function dowryModal(id) {
    var k = G.findKid(id);
    if (!k) return;
    var c = G.dowryCount(k), a = G.kidAge(k);
    var rows = Object.keys(G.DOWRY_GOAL).map(function (r) {
      var need = G.DOWRY_GOAL[r], inn = k.dowry[r] || 0, cells = '';
      for (var i = 0; i < need; i++) cells += '<i class="' + (i < inn ? 'on' : '') + '">' + G.resIcon(r) + '</i>';
      return '<li><span class="nm">' + G.RES[r].name + ' <small>есть ' + G.cnt(r) + '</small></span><span class="cells">' + cells + '</span>' +
        (inn < need ? '<button class="btn small" data-dput="' + k.id + ':' + r + '"' + (G.cnt(r) ? '' : ' disabled') + '>Положить</button>' : '<span class="ok">готово</span>') + '</li>';
    }).join('');
    var p = G.matchChance(k);
    G.modal('<h2>Приданое: ' + esc(k.name) + '</h2><p>' + (a >= G.BRIDE_AGE ? 'Дочь на выданье — сваты придут на Покров, если сундук полон.' : 'К шестнадцати годам сундук должен быть полон: тогда на Покров придут сваты.') + '</p><ul class="chest">' + rows + '</ul>' +
      '<p class="muted">Собрано ' + c.have + ' из ' + c.total + (c.have ? ', качество ' + G.qualityWord(c.q) : '') + '. Сейчас ' + esc(k.name) + ' — ' + esc(G.brideWord(p, k)) + '. ' + (G.oldMaster(k.skill, a) ? esc(G.oldMasterSay(k.name, a)) : 'Главное для сватов — её собственное умение: давай ей мять, трепать, чесать и прясть.') + '</p>',
      [{ label: 'Закрыть' }]);
    var box = document.querySelector('#modal .chest');
    if (box && !c.full) box.insertAdjacentHTML('afterend', '<p><button class="btn small" data-dall="' + k.id + '">Положить всё, что есть</button>' + (G.S.family.dowryFirst === false ? '' : ' <small class="muted">— и так кладётся само каждый день</small>') + '</p>');
  }

  /* ---------- Дела ---------- */
  function seedCount() { return G.cnt('semya') + G.cnt('semyaO'); }
  /* посевное семя: сначала отборное, потом простое */
  function takeSeed(n) {
    var a = G.take('semyaO', Math.min(n, G.cnt('semyaO'))), b = G.take('semya', n - a.n);
    return { o: a.n, p: b.n, q: (a.n * a.q + b.n * b.q) / Math.max(1, a.n + b.n) };
  }
  /* «сам-пят»: во сколько раз собрано больше, чем посеяно */
  function samWord(x) {
    var n = Math.round(x);
    if (n <= 1) return 'едва вернули посеянное';
    return 'сам-' + ({ 2: 'друг', 3: 'третей', 4: 'четверт', 5: 'пят', 6: 'шост' }[n] || n);
  }
  function retFactor(p) {
    if (p < 0.85) return G.clamp(1 - (0.85 - p) * 1.1, 0.35, 1);
    if (p > 1.15) return G.clamp(1 - (p - 1.15) * 1.5, 0.3, 1);
    return 1;
  }
  function stlanWord(p) {
    if (p < 0.35) return 'Стебли ещё зеленовато-жёлтые, костра держится намертво.';
    if (p < 0.65) return 'Стебли буреют пятнами. Волокно отходит с трудом.';
    if (p < 0.85) return 'Стебель сереет. При изломе волокно отделяется, но с кусками костры.';
    if (p <= 1.15) return 'Стебли серебристо-серые. При изломе волокно отходит чистой лентой — пора поднимать!';
    if (p <= 1.4) return 'Стебли темнеют, на волокне чёрные пятна. Лён перележивает — поднимай скорее.';
    return 'Волокно гниёт и рвётся в руках. Перележал.';
  }

  var JOBS = [
    /* ---- Поле ---- */
    { id: 'sow', group: 'Поле', title: 'Посеять лён', icon: 'seed', cost: 1, game: true,
      desc: function () { return 'Разбросать семя по пашне. На полосу — 2 меры семени; отборное идёт в дело первым. Ровный посев — длинный, неветвистый лён.' +
        (husbandHelps() ? ' Ты в тягости — муж сам вспашет пашню и может посеять за тебя, не тратя твоего дня. А если сеешь сама, то после его вспашки тебе вдвое легче.' : ''); },
      extra: function () { return husbandHelps() ? { label: 'Муж посеет', fn: function () { HUSBAND = true; var j = JOBS.filter(function (x) { return x.id === 'sow'; })[0]; j.run(j, true); } } : null; },
      avail: function (S) {
        if (S.season !== 0) return 'Сеют только весной.';
        if (S.day < 5) return 'Земля ещё холодная. Лён сеют с конца апреля, когда прогреется пашня.';
        if (S.field.growth >= 0 || S.field.lost) return 'В этом году уже посеяно.';
        if (seedCount() < 2) return 'Нужно хотя бы 2 меры семени — купи на ярмарке.';
        return null;
      },
      run: function (job, fast) {
        var S = G.S, strips = Math.min(S.field.strips, Math.floor(seedCount() / 2));
        var apply = function (score) {
          var sd = takeSeed(strips * 2);
          S.field.sown = strips; S.field.sowQ = score; S.field.growth = 0; S.field.seedQ = sd.q;
          G.unlock('sev');
          return { title: 'Посеяно', html: meter(score) + '<ul class="out">' + (sd.o ? resLine('semyaO', -sd.o) : '') + (sd.p ? resLine('semya', -sd.p) : '') + '</ul><p>Засеяно полос: ' + strips + '. Семя ' + G.qualityWord(sd.q).replace(/ее$/, 'его').replace(/ое$/, 'ого') + ' качества' + (sd.q >= 0.85 ? ' — всходы будут дружными.' : sd.q < 0.55 ? ' — всходы будут редкими.' : '.') + ' ' +
            (score > 0.75 ? 'Семя легло ровно — лён встанет густой стеной.' : score > 0.5 ? 'Где-то густо, где-то пусто, но в целом неплохо.' : 'Посев вышел неровный: в прогалах лён будет ветвиться.') + '</p>' };
        };
        if (HUSBAND) {
          HUSBAND = false;
          var hr = apply(G.rand(0.7, 0.86));
          G.save(); render();
          G.modal('<h2>Муж вспахал и посеял</h2>' + hr.html + sayHtml('Муж: ' + G.quote(G.pick(HUSBAND_SAY))) + '<p class="muted">Твой день не потрачен.</p>', [{ label: 'Хорошо', fn: checkFinish }]);
          return;
        }
        if (fast) return quick(job, apply);
        play(job, G.Sow({ max: 10 }),
          '<p>Сеешь ' + strips + ' ' + G.plural(strips, 'полосу', 'полосы', 'полос') + '. Пашня поделена на клетки: <b>тёмные с пунктиром</b> — ещё пустые. Каждое движение пальцем — взмах горстью: под ним клетки <b>прокрашиваются золотистым</b>.</p><p>Сей, пока не прокрасится вся пашня, — но взмахов не больше <b>десяти</b>. Горсть одна на взмах: длинный взмах сеет реже, короткий — гуще. Двойной посев по одному месту даёт <b>рыжие</b> клетки-загущения, семя за межой пропадает. Чем ровнее густота, тем выше качество.</p>', apply);
      } },
    { id: 'weed', group: 'Поле', title: 'Прополоть', icon: 'flower', cost: 1, game: true,
      desc: function () { return 'Выдернуть сорняки, пока лён в «ёлочке». Без прополки урожай ниже.'; },
      avail: function (S) {
        var st = G.stage();
        if (!st) return 'Сначала нужно посеять.';
        if (S.field.weeded) return 'Уже прополото.';
        if (S.field.growth < 3) return 'Лён ещё не взошёл как следует.';
        if (S.field.growth > 7) return 'Поздно — лён уже высокий.';
        return null;
      },
      run: function (job, fast) {
        var S = G.S;
        var apply = function (score) {
          S.field.weeded = true; S.field.weedQ = score; G.unlock('polka');
          return { title: 'Прополото', html: meter(score) + '<p>' + (score > 0.7 ? 'Поле чистое, ничто не глушит лён.' : 'Часть сорняков осталась, но стало легче.') + '</p>' };
        };
        if (fast) return quick(job, apply);
        play(job, G.Weed(), '<p>Сорняки — широколистные кустики — появляются среди тонких «ёлочек» льна. Нажимай на них, пока они не разрослись.</p><p>Не задевай сам лён: молодые стебли легко помять.</p>', apply);
      } },
    { id: 'pull', group: 'Поле', title: 'Теребить лён', icon: 'sheaf', cost: 1, game: true,
      desc: function () {
        var st = G.stage();
        return 'Выдернуть лён с корнем и связать в снопы.' + (st ? ' Сейчас: ' + st.name + '.' : '');
      },
      avail: function (S) {
        var st = G.stage();
        if (S.field.lost) return 'Урожай этого года пропал.';
        if (S.field.pulled) return 'Лён уже вытереблен.';
        if (!st) return 'Поле не засеяно.';
        if (S.field.growth < 10) return 'Лён ещё растёт (' + st.name + '). Ждать до зелёной спелости, лучше — до ранней жёлтой.';
        return null;
      },
      run: function (job, fast) {
        var S = G.S, f = S.field, st = G.stage(), R = G.RIPE[st.key];
        var apply = function (score) {
          var sq = f.seedQ === undefined ? 0.7 : f.seedQ;
          var n = Math.max(1, Math.round(f.sown * 4 * (0.6 + 0.4 * f.sowQ) * (f.weeded ? 0.9 + 0.1 * f.weedQ : 0.8) * R.yield * (0.8 + 0.3 * sq)));
          var q = G.clamp(R.fiber * (0.7 + 0.3 * f.sowQ) * (0.85 + 0.15 * score) * (0.88 + 0.15 * sq), 0.05, 1);
          G.add('syrets', n, q);
          var sm = R.seed * (0.8 + 0.2 * f.sowQ) * (f.weeded ? 0.92 + 0.08 * f.weedQ : 0.8) * (0.9 + 0.1 * score) * (0.9 + 0.15 * sq);
          S.harvestSeedQ = G.clamp({ green: 0.3, early: 0.7, yellow: 0.9, brown: 0.72 }[st.key] * (0.85 + 0.15 * score) * (0.9 + 0.1 * sq), 0.1, 1);
          var seeds = Math.max(1, Math.round(f.sown * 2 * sm));
          S.seedHarvest = (S.seedHarvest || 0) + seeds; S.seedSam = sm;
          f.pulled = true;
          G.unlock('tereb'); G.unlock('urozhay');
          return { title: 'Лён вытереблен', html: meter(score) + '<ul class="out">' + resLine('syrets', n, q) + '</ul><p>Теребили в фазе «' + st.name + '». ' + R.note + '</p>' +
            '<p>В коробочках около ' + seeds + ' ' + G.plural(seeds, 'меры', 'мер', 'мер') + ' семени: посеяно ' + f.sown * 2 + ', урожай ' + samWord(sm) + '. Семя получишь, когда очешешь коробочки.</p>' };
        };
        if (fast) return quick(job, apply);
        play(job, G.Pull({ stage: st.key, clusters: 12 }), '<p>Лён не жнут, а <b>теребят</b> — выдёргивают с корнем, чтобы сохранить всю длину волокна.</p><p>Коснись пучка у самой земли и резко веди пальцем вверх. Схватишь высоко — сорвёшь верхушки.</p><p>Сейчас: <b>' + st.name + '</b>. ' + R.note + '</p>', apply);
      } },
    { id: 'ripple', group: 'Поле', title: 'Очесать коробочки', icon: 'seed', cost: 1,
      desc: function () { return 'Протащить снопы через гребень: семя — отдельно, соломка — отдельно.'; },
      avail: function () { return G.cnt('syrets') ? null : 'Нет снопов льна-сырца.'; },
      run: function (job) {
        var S = G.S, r = G.take('syrets', G.cnt('syrets'));
        var seeds = S.seedHarvest > 0 ? S.seedHarvest : Math.max(1, Math.round(r.n * (S.seedRate || 0.5) * 2));
        S.seedHarvest = 0;
        G.add('solomka', r.n, r.q); G.add('semya', seeds, S.harvestSeedQ || 0.7);
        G.unlock('ochyos');
        plainDone(job, 'Коробочки очёсаны', '<ul class="out">' + resLine('solomka', r.n, r.q) + resLine('semya', seeds, S.harvestSeedQ || 0.7) + '</ul><p>' + (S.seedSam ? 'Урожай семени — ' + samWord(S.seedSam) + '. ' : '') + 'Отложи на посев будущей весной по 2 меры на полосу; остальное — на масло или на ярмарку.</p>');
      } },
    { id: 'sortseed', group: 'Поле', title: 'Отобрать семя на посев', icon: 'seed', cost: 1,
      desc: function () { return 'Провеять и пересеять семя: тяжёлое и вызревшее — на посев, щуплое — на масло и продажу. Отборного сейчас: ' + G.cnt('semyaO') + '.'; },
      avail: function () { return G.cnt('semya') >= 4 ? null : 'Нужно хотя бы 4 меры простого семени.'; },
      run: function (job) {
        var r = G.take('semya', G.cnt('semya')), k = Math.max(2, Math.round(r.n * 0.4)), rest = r.n - k;
        var qb = Math.min(1, r.q + 0.2), qr = Math.max(0.1, r.q - 0.1);
        G.add('semyaO', k, qb); if (rest) G.add('semya', rest, qr);
        G.unlock('otbor');
        plainDone(job, 'Семя отобрано', '<ul class="out">' + resLine('semya', -r.n) + resLine('semyaO', k, qb) + (rest ? resLine('semya', rest, qr) : '') + '</ul>' +
          '<p>Отборным засевают поле в первую очередь: от него всходы дружнее, лён ровнее, урожай и волокно — лучше. Щуплое семя годится на масло.</p>');
      } },
    /* ---- Стлище ---- */
    { id: 'spread', group: 'Стлище', title: 'Расстелить на стлище', icon: 'straw', cost: 1,
      desc: function () { return 'Разложить соломку тонким слоем на лугу: роса и дожди отделят волокно от древесины.'; },
      avail: function (S) {
        if (S.stlan) return 'На стлище уже лежит лён.';
        if (!G.cnt('solomka')) return 'Нет льносоломки.';
        if (S.season === 3) return 'Зимой не стелют — только весной, летом или осенью.';
        return null;
      },
      run: function (job) {
        var r = G.take('solomka', G.cnt('solomka'));
        G.S.stlan = { n: r.n, q: r.q, prog: 0, days: 0 };
        G.unlock('stlan');
        G.modal('<h2>Лён на стлище</h2><p>Расстелено снопов: ' + r.n + '. Теперь — ждать. Роса и дождь ускоряют вылежку, сушь и мороз — замедляют.</p><p>Каждый день можно взять <b>пробу</b> — это ничего не стоит. Поднимай, когда стебли станут серебристо-серыми.</p>',
          [{ label: 'Дальше', fn: function () { afterWork(job.cost); } }]);
      } },
    { id: 'lift', group: 'Стлище', title: 'Поднять тресту', icon: 'tresta', cost: 1,
      desc: function (S) { return S.stlan ? 'Лежит ' + G.days(S.stlan.days) + '. Собрать и досушить в овине.' : 'Собрать вылежавшийся лён и высушить в овине.'; },
      avail: function (S) { return S.stlan ? null : 'Стлище пустое.'; },
      extra: function () { return { label: 'Взять пробу', fn: probe }; },
      run: function (job) {
        var S = G.S, s = S.stlan, rf = retFactor(s.prog);
        var q = s.q * rf;
        G.add('tresta', s.n, q);
        S.stlan = null;
        G.unlock('sushka');
        G.modal('<h2>Треста поднята</h2><ul class="out">' + resLine('tresta', s.n, q) + '</ul><p>' + esc(stlanWord(s.prog)) + '</p><p>' +
          (rf >= 0.98 ? 'Вылежка в самый раз.' : s.prog < 0.85 ? 'Недолежал: волокно будет трудно отделить, качество упало.' : 'Перележал: волокно ослабло.') + '</p><p class="muted">Тресту досушили в овине — теперь она звонко ломается.</p>',
          [{ label: 'Дальше', fn: function () { afterWork(job.cost); } }]);
      } },
    /* ---- Обработка ---- */
    { id: 'break', group: 'Обработка волокна', title: 'Мять', icon: 'myaty', cost: 1, game: true, quickable: true,
      desc: function () { return 'Сломать одревесневший стебель на мялке. До ' + (G.S.tools.myalka ? 6 : 4) + ' горстей тресты за день.'; },
      avail: function () { return G.cnt('tresta') ? null : 'Нет тресты.'; },
      run: function (job, fast) {
        var n = Math.min(G.S.tools.myalka ? 6 : 4, G.cnt('tresta'));
        var apply = function (score) {
          var r = G.take('tresta', n), q = r.q * (0.75 + 0.25 * score);
          G.add('myaty', n, q); G.unlock('myalka');
          return { title: 'Лён измят', html: meter(score) + '<ul class="out">' + resLine('tresta', -n) + resLine('myaty', n, q) + '</ul>' };
        };
        if (fast) return quick(job, apply);
        play(job, G.Break({ count: n }), '<p>Горсть тресты движется по мялке. Тёмные полосы — коленца, где стебель ещё цел.</p><p>Нажимай в любом месте экрана в тот миг, когда коленце под верхней челюстью (в светлой полосе). Сломанная часть становится мягкой и волнистой.</p>', apply);
      } },
    { id: 'scutch', group: 'Обработка волокна', title: 'Трепать', icon: 'fiber', cost: 1, game: true,
      desc: function () { return 'Выбить трепалом остатки костры. До ' + (G.S.tools.trepalo ? 6 : 4) + ' горстей за день.'; },
      avail: function () { return G.cnt('myaty') ? null : 'Нет мятого льна.'; },
      run: function (job, fast) {
        var n = Math.min(G.S.tools.trepalo ? 6 : 4, G.cnt('myaty'));
        var apply = function (score) {
          var r = G.take('myaty', n), q = G.clamp(r.q * (0.78 + 0.25 * score), 0.05, 1);
          G.add('trepany', n, q); G.unlock('trepalo');
          return { title: 'Лён отрёпан', html: meter(score) + '<ul class="out">' + resLine('myaty', -n) + resLine('trepany', n, q) + '</ul>' };
        };
        if (fast) return quick(job, apply);
        play(job, G.Scutch({ count: n }), '<p>Мятый лён перекинут через стойку. Пучок поделён на участки; тёмные крошки — костра.</p><p>Проводи пальцем <b>поперёк</b> пучка — это удар трепалом по одному участку. Справа от каждого участка — <b>тёмные точки</b>: сколько ударов ему ещё нужно. Чистый участок светлеет, блестит и отмечается <b>галочкой</b>.</p><p>Удар по чистому месту рвёт волокно в очёс. Отрепишь каждый пучок без лишних ударов — работа на 100%.</p>', apply);
      } },
    { id: 'hackle', group: 'Обработка волокна', title: 'Чесать', icon: 'kudel', cost: 1, game: true,
      desc: function (S) { return 'Протянуть лён через гребень: длинное волокно — кудель, короткое — очёс.' + (S.tools.greben ? ' Частый гребень даёт больше кудели.' : ''); },
      avail: function () { return G.cnt('trepany') ? null : 'Нет трёпаного льна.'; },
      run: function (job, fast) {
        var S = G.S, n = Math.min(4, G.cnt('trepany'));
        var apply = function (score, g) {
          var r = G.take('trepany', n);
          var ratio = G.clamp(0.5 + 0.25 * score - 0.03 * (g.tears || 0) + (S.tools.greben ? 0.1 : 0), 0.35, 0.85);
          var k = G.clamp(Math.round(n * ratio), 1, n), o = n - k;
          var qk = G.clamp(r.q * (0.8 + 0.2 * score) + (S.tools.greben ? 0.04 : 0), 0.05, 1);
          G.add('kudel', k, qk); if (o) G.add('ochyos', o, r.q * 0.6);
          G.unlock('greben');
          return { title: 'Лён вычесан', html: meter(score) + '<ul class="out">' + resLine('trepany', -n) + resLine('kudel', k, qk) + (o ? resLine('ochyos', o) : '') + '</ul>' };
        };
        if (fast) return quick(job, apply);
        play(job, G.Hackle({ count: n, fine: S.tools.greben }), '<p>Веди пальцем сверху вниз — сквозь гребень, — чтобы протянуть горсть по зубьям.</p><p>Тяни <b>плавно и уверенно</b>: слишком медленно — волокно не расчёсывается, слишком резко — рвётся в очёс.</p>', apply);
      } },
    /* ---- Изба ---- */
    { id: 'spin', group: 'Изба', title: 'Прясть', icon: 'yarn', cost: 1, game: true,
      desc: function (S) { return 'Из кудели — тонкая пряжа, из очёса — толстая. За день ' + (S.tools.samopryalka ? 'три мотка (самопрялка)' : 'два мотка') + (S.tools.motovilo ? ', с мотовилом — ещё один' : '') + (G.posidelki() ? ' и ещё один на посиделках' : '') + '.' + (G.isFriday() ? ' Сегодня пятница: Параскева не велит прясть — пряжа выйдет хуже.' : ''); },
      avail: function () { return (G.cnt('kudel') || G.cnt('ochyos')) ? null : 'Нет ни кудели, ни очёса.'; },
      run: function (job, fast) {
        var go = function (mat) {
          var S = G.S, wheel = S.tools.samopryalka, pos = G.posidelki(), fri = G.isFriday();
          var out = Math.min(G.cnt(mat), (wheel ? 3 : 2) + (pos ? 1 : 0) + (S.tools.motovilo ? 1 : 0)), prod = mat === 'kudel' ? 'tonkaya' : 'tolstaya';
          var apply = function (score) {
            var r = G.take(mat, out), q = (r.q * (0.55 + 0.45 * score) + (mat === 'kudel' ? 0.05 : 0)) * (fri ? 0.9 : 1);
            G.add(prod, out, q);
            S.stats.spun += out;
            G.unlock('pryalka'); if (wheel) G.unlock('samopryalka');
            return { title: 'Пряжа готова', html: meter(score) + '<ul class="out">' + resLine(mat, -out) + resLine(prod, out, q) + '</ul>' +
              (pos ? '<p class="muted">Пряли на посиделках, вместе — вышло на моток больше.</p>' : '') + (fri ? '<p class="muted">Пряла в пятницу — нить вышла хуже. Старухи качают головой.</p>' : '') };
          };
          if (fast) return quick(job, apply);
          play(job, G.Spin({ wheel: wheel, material: mat }),
            '<p>Играй двумя руками. <b>Правая</b> половина экрана — ' + (wheel ? 'подножка самопрялки: нажимай её в ритм, чтобы колесо не останавливалось.' : 'веретено: проводи по ней пальцем вбок, чтобы раскрутить.') + '</p><p><b>Левая</b> половина — прядь: води пальцем вверх-вниз, вытягивая волокно из кудели.</p><p>Следи за шкалой <b>крутки</b> справа. Тянешь слишком быстро — крутки мало, нить оборвётся. Тянешь медленно, а веретено крутится — нить перекручивается. Держи метку в синей полосе.</p>', apply);
        };
        var hasK = G.cnt('kudel'), hasO = G.cnt('ochyos');
        if (hasK && hasO) {
          choose('<h2>Что прясть?</h2><p>Кудель — тонкая пряжа на полотно и рушники. Очёс — толстая на холст.</p>',
            [{ label: 'Кудель (' + hasK + ')', fn: function () { go('kudel'); } }, { label: 'Очёс (' + hasO + ')', fn: function () { go('ochyos'); } }, { label: 'Отмена', cls: 'ghost' }]);
        } else go(hasK ? 'kudel' : 'ochyos');
      } },
    { id: 'weave', group: 'Изба', title: 'Ткать', icon: 'holst', cost: 1, game: true,
      desc: function (S) { return 'Холст — 3 мотка толстой. Полотно — 3 мотка тонкой. Пестрядь — 2 тонкой и 1–2 цветной.' + (S.tools.krosna4 ? ' Рушник — 2 тонкой и 1 цветной, скатерть — 3 тонкой и 2 цветной; узор и цвет на выбор.' : ''); },
      avail: function (S) {
        var ok = Object.keys(G.CLOTH).some(function (k) { return canWeave(k, S); });
        return ok ? null : 'Не хватает пряжи: нужно 3 мотка одного вида.';
      },
      run: function (job, fast) {
        var S = G.S;
        var go = function (type, setup) {
          var cfg = G.CLOTH[type], need = weaveNeed(type, setup);
          var stripe = cfg.stripes ? stripeCols(setup, cfg) : null;
          var motif = setup && !stripe ? patMotif(setup.pat) : null;
          var apply = function (score) {
            var qs = 0, ns = 0;
            Object.keys(need).forEach(function (k) { var r = G.take(k, need[k]); qs += r.q * r.n; ns += r.n; });
            var bonus = 0;
            if (stripe) bonus = setup.c2 !== 'white' && setup.c2 !== setup.c1 ? 0.05 : 0.02;
            else if (setup) {
              var uniq = {}; motif.forEach(function (t) { uniq[t] = 1; });
              bonus = (setup.c2 !== setup.c1 ? 0.05 : 0) + 0.01 * Object.keys(uniq).length;
              var key = setup.pat + '|' + setup.c1 + (setup.c2 !== setup.c1 ? '|' + setup.c2 : '');
              S.album[key] = (S.album[key] || 0) + 1;
              G.unlock('zapravka');
            }
            var q = G.clamp((qs / ns) * (0.6 + 0.4 * score) + bonus + (G.S.tools.berdo ? 0.05 : 0), 0.05, 1);
            G.add(type, 1, q);
            G.recordItem(type, q, stripe ? (setup.kind === 'kletka' ? 'в клетку' : 'в полоску') + ', ' + G.RES[setup.c1].name.toLowerCase().replace(' нить', '') + (setup.c2 === 'white' ? ' с белым' : setup.c2 !== setup.c1 ? ' и ' + G.RES[setup.c2].name.toLowerCase().replace(' нить', '') : '')
              : setup ? 'узор «' + patName(setup.pat) + '»' : '');
            S.stats.woven++;
            if (stripe) G.unlock('pestryad');
            G.unlock('krosna'); G.unlock(cfg.shafts === 4 ? 'branoe' : 'perepletenie'); if (type === 'skatert') G.unlock('skatert');
            var used = Object.keys(need).map(function (k) { return resLine(k, -need[k]); }).join('');
            return { title: cfg.name + ' соткан' + ({ polotno: 'о', skatert: 'а', pestryad: 'а' }[type] || ''), html: meter(score) + '<ul class="out">' + used + resLine(type, 1, q) + '</ul>' +
              (setup && !stripe ? '<p>Узор «' + esc(patName(setup.pat)) + '», ' + esc(G.RES[setup.c1].name.toLowerCase()) + (setup.c2 !== setup.c1 ? ', кайма — ' + esc(G.RES[setup.c2].name.toLowerCase()) : '') + '. Узор отмечен в узорнике.</p>' : '') };
          };
          if (fast) return quick(job, apply);
          play(job, G.Weave({ type: type, draft: motif ? G.LOOM.draft(motif, cfg.band) : null, colors: motif ? { 1: G.RES[setup.c1].dyed, 2: G.RES[setup.c2].dyed } : null,
              warpCols: stripe ? stripe.warp : null, rowCols: stripe ? stripe.rows : null }),
            '<p>' + esc(cfg.text) + '</p>' + (stripe ? '<p>Цветные нити уже в основе. Челноков два — цвет утка меняется сам, по полосам.</p>' : '') + (motif ? '<p>Узор: <b>' + esc(patName(setup.pat)) + '</b>. Подножки А и Б ткут белый фон, 1–4 — узор цветным утком.</p>' : '') +
            '<p>Каждый ряд — три движения: <b>нажми подножку</b>, указанную в схеме наверху, — откроется зев; <b>проведи челнок</b> через весь стан в сторону стрелки; <b>нажми на стан</b> — бёрдо прибьёт уток.</p><p>Ошибёшься подножкой — в ткани останется изъян. Ровный ритм тоже ценится.</p>', apply);
        };
        var pick = function (type) {
          if (G.CLOTH[type].colorNeed) weaveSetup(type, function (setup) { go(type, setup); });
          else if (G.CLOTH[type].stripes) pestrSetup(function (setup) { go(type, setup); });
          else go(type, null);
        };
        var opts = Object.keys(G.CLOTH).filter(function (k) { return canWeave(k, S); });
        if (opts.length === 1) return pick(opts[0]);
        G.modal('<h2>Что ткать?</h2>' + opts.map(function (k) { return '<p><b>' + G.CLOTH[k].name + '.</b> ' + esc(G.CLOTH[k].text) + '</p>'; }).join(''),
          opts.map(function (k) { return { label: G.CLOTH[k].name, fn: function () { pick(k); } }; }).concat([{ label: 'Отмена', cls: 'ghost' }]));
      } },
    { id: 'dye', group: 'Изба', title: 'Красить пряжу', icon: 'pot', cost: 1, game: true,
      desc: function () { return 'Окрасить до трёх мотков тонкой пряжи — или перекрасить цветную: жёлтую в индиго — выйдет зелёная, синюю в марене — лиловая, жёлтую в марене — рыжая. С квасцами цвет прочнее.'; },
      avail: function () {
        if (!Object.keys(G.DYES).some(function (k) { return G.cnt(k); })) return 'Нет красильного сырья: собери его или купи на ярмарке.';
        if (!dyeBases().length) return 'Нужна тонкая пряжа (или цветная нить, которую можно перекрасить этой краской).';
        return null;
      },
      run: function (job, fast) {
        var go = function (dk, base) {
          var dye = G.DYES[dk], over = base !== 'tonkaya', out = over ? G.MIX[base][dk] : dye.yarn;
          var n = Math.min(3, G.cnt(base)), mord = G.cnt('kvastsy') > 0;
          var apply = function (score) {
            G.take(dk, 1); if (mord) G.take('kvastsy', 1);
            var r = G.take(base, n), q = G.clamp(r.q * (0.6 + 0.4 * score) * (mord ? 1 : 0.85) + 0.04 + (G.S.tools.kotel ? 0.05 : 0), 0.05, 1);
            G.add(out, n, q);
            G.unlock('kraski'); if (mord) G.unlock('protrava'); if (over) G.unlock('smeshenie');
            return { title: over ? 'Пряжа перекрашена' : 'Пряжа окрашена', html: meter(score) + '<ul class="out">' + resLine(base, -n) + resLine(dk, -1) + (mord ? resLine('kvastsy', -1) : '') + resLine(out, n, q) + '</ul>' +
              (mord ? '' : '<p class="muted">Без квасцов цвет вышел нестойким — качество ниже. Квасцы продают на ярмарке.</p>') };
          };
          if (fast) return quick(job, apply);
          play(job, G.Dye({ yarn: out, speed: dye.speed * (over ? 1.3 : 1), count: n, mordant: mord, base: over ? G.RES[base].dyed : null, bath: G.RES[dye.yarn].dyed }),
            (over ? '<p>Перекрашиваем ' + n + ' ' + G.plural(n, 'моток', 'мотка', 'мотков') + ': ' + esc(G.RES[base].name.toLowerCase()) + ' + ' + esc(G.RES[dk].name.toLowerCase()) + ' → <b>' + esc(G.RES[out].name.toLowerCase()) + '</b>' + (mord ? ', с квасцами' : ', без протравы') + '.</p><p class="muted">Образец справа вверху — какой цвет нужен. Второй отвар ложится поверх первого, так что не передержи.</p>'
              : '<p>Красим ' + n + ' ' + G.plural(n, 'моток', 'мотка', 'мотков') + ' ' + esc(dye.by) + (mord ? ', с квасцами' : ', без протравы') + '.</p>') +
            '<p><b>Держи жар</b> в синей полосе кнопкой «Подкинуть дров»: холодный отвар не красит, кипящий портит нить.</p><p><b>Помешивай</b> — води пальцем по котлу, иначе пряжа прокрасится пятнами.</p><p>Когда цвет мотков сравняется с <b>образцом</b> справа вверху — жми «Вынуть пряжу». Передержишь — выйдет темнее.</p>', apply);
        };
        var pickBase = function (dk) {
          var bases = dyeBases(dk);
          if (bases.length === 1) return go(dk, bases[0]);
          choose('<h2>Что класть в котёл?</h2><p>Белая пряжа возьмёт чистый цвет краски. Уже окрашенная — смешает два цвета.</p>',
            bases.map(function (b) {
              var out = b === 'tonkaya' ? G.DYES[dk].yarn : G.MIX[b][dk];
              return { label: G.RES[b].name.replace(' нить', '').replace('Пряжа тонкая', 'Белая пряжа') + ' (' + G.cnt(b) + ') → ' + G.RES[out].name.toLowerCase(), fn: function () { go(dk, b); } };
            }).concat([{ label: 'Отмена', cls: 'ghost' }]));
        };
        var have = Object.keys(G.DYES).filter(function (k) { return G.cnt(k) && dyeBases(k).length; });
        if (have.length === 1) return pickBase(have[0]);
        choose('<h2>Чем красить?</h2><p>Каждая краска даёт свой цвет, а поверх другой краски — новый.</p>',
          have.map(function (k) { return { label: G.RES[k].name + ' → ' + G.RES[G.DYES[k].yarn].name.toLowerCase(), fn: function () { pickBase(k); } }; }).concat([{ label: 'Отмена', cls: 'ghost' }]));
      } },
    { id: 'embroider', group: 'Изба', title: 'Вышивать рубаху', icon: 'needle', cost: 2, game: true,
      desc: function () { return 'Сшить рубаху из куска полотна и вышить крестом ворот и рукава. Нужно 2 мотка цветной нити; на белёном полотне вышивка ценится выше.'; },
      avail: function () {
        if (!G.cnt('polotno') && !G.cnt('beleno')) return 'Нужен кусок полотна или белёного полотна.';
        var n = 0; G.COLORS.forEach(function (c) { n += G.cnt(c); });
        if (n < 2) return 'Нужно 2 мотка цветной нити — окрась пряжу или купи на ярмарке.';
        return null;
      },
      run: function (job, fast) {
        var S = G.S;
        embSetup(function (es) {
          var mot = G.STITCH.filter(function (m) { return m.id === es.mot; })[0], need = embNeed(es);
          var rows = es.c1 === es.c2 ? mot.rows.map(function (r) { return r.replace(/o/g, 'x'); }) : mot.rows;
          var apply = function (score) {
            var qs = 0, ns = 0, cl = G.take(es.cloth, 1);
            [es.c1, es.c2].forEach(function (c, i) { if (i && c === es.c1) return; var r = G.take(c, need[c]); qs += r.q * r.n; ns += r.n; });
            var q = G.clamp(cl.q * 0.3 + (qs / ns) * 0.25 + score * 0.45 + (es.cloth === 'beleno' ? 0.06 : 0) + (es.c1 !== es.c2 ? 0.03 : 0) - 0.05, 0.05, 1);
            G.add('rubaha', 1, q);
            G.recordItem('rubaha', q, 'узор «' + mot.name + '», ' + G.RES[es.c1].name.toLowerCase().replace(' нить', '') + (es.c1 !== es.c2 ? ' и ' + G.RES[es.c2].name.toLowerCase().replace(' нить', '') : ''));
            var key = es.mot + '|' + es.c1 + '|' + es.c2;
            S.stitched[key] = (S.stitched[key] || 0) + 1;
            G.unlock('vyshivka');
            var used = resLine(es.cloth, -1) + Object.keys(need).filter(function (k) { return k !== es.cloth; }).map(function (k) { return resLine(k, -need[k]); }).join('');
            return { title: 'Рубаха вышита', html: meter(score) + '<ul class="out">' + used + resLine('rubaha', 1, q) + '</ul><p>Узор «' + esc(mot.name) + '»' +
              (es.c1 !== es.c2 ? ', ' + esc(G.RES[es.c1].name.toLowerCase()) + ' и ' + esc(G.RES[es.c2].name.toLowerCase()) : ', ' + esc(G.RES[es.c1].name.toLowerCase())) + '.</p>' };
          };
          if (fast) return quick(job, apply);
          play(job, G.Stitch({ rows: rows, cx: G.RES[es.c1].dyed, co: G.RES[es.c2].dyed, names: { x: G.RES[es.c1].name.replace(' нить', ''), o: G.RES[es.c2].name.replace(' нить', '') } }),
            '<p>Узор «' + esc(mot.name) + '» уже намечен на полотне точками: цвет точки — цвет нитки.</p><p><b>Веди пальцем</b> по клеткам — каждая клетка становится крестиком. ' +
            (es.c1 !== es.c2 ? 'Нитку меняй <b>катушками внизу</b>. ' : '') + 'Крестик мимо узора или не того цвета — ошибка; коснись его, чтобы распороть, но на это уходит время.</p><p>Шить нужно, пока горит лучина.</p>', apply);
        });
      } },
    { id: 'buck', group: 'Изба', title: 'Бучить полотно', icon: 'tub', cost: 1, game: true,
      desc: function () { return 'Выварить полотно в щёлоке на золе, подкидывая в кадку раскалённые камни. Бучёное белеет лучше и в любое время года. Золы: ' + G.cnt('zola') + ' (нужно 3).'; },
      avail: function () {
        if (!G.cnt('polotno')) return 'Нет полотна.';
        if (G.cnt('zola') < 3) return 'Мало золы — она копится в печи каждый день (сейчас ' + G.cnt('zola') + ', нужно 3).';
        return null;
      },
      run: function (job, fast) {
        var n = Math.min(2, G.cnt('polotno'));
        var apply = function (score) {
          G.take('zola', 3);
          var r = G.take('polotno', n), q = G.clamp(r.q * (0.96 + 0.08 * score), 0.05, 1);
          G.add('buchenoe', n, q); G.unlock('buchenie');
          return { title: 'Полотно выбучено', html: meter(score) + '<ul class="out">' + resLine('polotno', -n) + resLine('zola', -3) + resLine('buchenoe', n, q) + '</ul><p>Теперь его можно белить и летом — на траве, на солнце и росе.</p>' };
        };
        if (fast) return quick(job, apply);
        play(job, G.Buck({}), '<p>Полотно уложено в кадку и залито щёлоком. Греют его не огнём, а <b>раскалёнными камнями</b> из печи.</p><p>Кнопкой внизу бросай камни, чтобы щёлок держался на кипу в синей полосе. Через край не перекипяти.</p><p>Когда холст вздувается <b>пузырём</b> — прижми пузырь пальцем ко дну, иначе там останется непробученное пятно.</p>', apply);
      } },
    { id: 'print', group: 'Изба', title: 'Набивать холст', icon: 'stamp', cost: 2, game: true,
      desc: function () { return 'Резной доской нанести на холст состав, а потом опустить в куб с индиго: на синем поле останется белый узор. Нужны кусок холста или полотна и плитка индиго.'; },
      avail: function (S) {
        if (!S.tools.doska) return 'Нужна набивная доска — их продают на ярмарке.';
        if (!G.cnt('holst') && !G.cnt('polotno')) return 'Нужен кусок холста или полотна.';
        if (!G.cnt('indigo')) return 'Нужна плитка индиго.';
        return null;
      },
      run: function (job, fast) {
        var S = G.S;
        var go = function (bd, cloth) {
          var apply = function (score) {
            var cl = G.take(cloth, 1); G.take('indigo', 1);
            var q = G.clamp(cl.q * 0.35 + score * 0.5 + (cloth === 'polotno' ? 0.15 : 0.08), 0.05, 1);
            G.add('nabojka', 1, q); G.unlock('nabojka');
            G.recordItem('nabojka', q, 'доска «' + bd.name + '», по ' + (cloth === 'polotno' ? 'полотну' : 'холсту'));
            return { title: 'Набойка готова', html: meter(score) + '<ul class="out">' + resLine(cloth, -1) + resLine('indigo', -1) + resLine('nabojka', 1, q) + '</ul><p>Узор «' + esc(bd.name) + '»: белый по синему.</p>' };
          };
          if (fast) return quick(job, apply);
          play(job, G.Print({ rows: bd.rows }), '<p>Холст натянут на столе и размечен мелом. Над ним ходит резная доска «' + esc(bd.name) + '», смазанная составом.</p><p>Ряд, который набиваешь сейчас, отмечен <b>яркими белыми квадратами</b>. На доске — <b>золотая рамка</b> того же размера.</p><p><b>Нажимай</b>, когда рамка совпадёт с любым пустым белым квадратом ряда: оттиск ляжет в ближайший квадрат, а точность считается по тому, насколько ровно рамка в него попала. Когда рамка совпадает, она загорается зелёным.</p><p>Потом холст опустят в куб с индиго — и узор проявится.</p>', apply);
        };
        var boards = G.BOARDS.filter(function (b) { return S.boards[b.id]; });
        var cloths = ['polotno', 'holst'].filter(function (k) { return G.cnt(k); });
        var pickCloth = function (bd) {
          if (cloths.length === 1) return go(bd, cloths[0]);
          G.modal('<h2>По чему набивать?</h2><p>Полотно тоньше — набойка на нём дороже.</p>', cloths.map(function (k) { return { label: G.RES[k].name + ' (' + G.cnt(k) + ')', fn: function () { go(bd, k); } }; }).concat([{ label: 'Отмена', cls: 'ghost' }]));
        };
        if (boards.length === 1) return pickCloth(boards[0]);
        G.modal('<h2>Какой доской?</h2>', boards.map(function (b) { return { label: b.name, fn: function () { pickCloth(b); } }; }).concat([{ label: 'Отмена', cls: 'ghost' }]));
      } },
    { id: 'lace', group: 'Изба', title: 'Плести кружево', icon: 'lace', cost: 2, game: true,
      desc: function () { return 'На валике, по сколку, на коклюшках — белой или цветной нитью, в один или два цвета. 2 мотка на полосу кружева; чем лучше нить, тем дороже кружево. Сколков: ' + G.LACE.length + '.'; },
      avail: function (S) {
        if (!S.tools.valik) return 'Нужен валик с коклюшками — на ярмарке.';
        if (laceThreads().reduce(function (a, k) { return a + G.cnt(k); }, 0) < 2) return 'Нужно 2 мотка тонкой пряжи или цветной нити.';
        return null;
      },
      run: function (job, fast) {
        var go = function (lp, ls) {
          var need = laceNeed(ls), names = [ls.c1, ls.c2].filter(function (c, i, a) { return a.indexOf(c) === i; });
          var colored = ls.c1 !== 'tonkaya' || ls.c2 !== 'tonkaya';
          var apply = function (score) {
            var qs = 0, n = 0, out = '';
            Object.keys(need).forEach(function (k) { var r = G.take(k, need[k]); qs += r.q * r.n; n += r.n; out += resLine(k, -need[k]); });
            var q = G.clamp((qs / Math.max(1, n)) * 0.45 + score * 0.55 + (colored ? 0.04 : 0), 0.05, 1);
            var neut = function (k) { return k === 'tonkaya' ? 'белое' : G.RES[k].name.replace(' нить', '').toLowerCase().replace(/яя$/, 'ее').replace(/ая$/, 'ое'); };
            var cw = neut(names[0]) + (names[1] ? ' с ' + neut(names[1]).replace(/ое$/, 'ым').replace(/ее$/, 'им') : '');
            G.add('kruzhevo', 1, q); G.unlock('kruzhevo');
            G.recordItem('kruzhevo', q, 'сколок «' + lp.name + '», ' + cw);
            return { title: 'Кружево сплетено', html: meter(score) + '<ul class="out">' + out + resLine('kruzhevo', 1, q) + '</ul><p>Сколок «' + esc(lp.name) + '», ' + esc(cw) + '.' + (colored ? ' Цветное кружево в редкость — его берут охотнее.' : '') + '</p>' };
          };
          if (fast) return quick(job, apply);
          play(job, G.Lace({ rows: lp.rows, c1: laceHex(ls.c1), c2: laceHex(ls.c2) }), '<p>Сколок приколот к валику, коклюшки — внизу. Плетут по ходам, они показаны вверху по порядку:</p><p><b>Крест</b> — проведи пальцем вбок по коклюшкам. <b>Перевить</b> — проведи вверх. <b>Булавка</b> — коснись мигающего прокола на сколке.</p><p>Плотные ромбы — полотнянка, ажурные — сетка. Ошибка путает нити; ровный темп ценится.</p>', apply);
        };
        laceSetup(function (ls) { go(G.LACE.filter(function (x) { return x.id === ls.pat; })[0], ls); });
      } },
    { id: 'oil', group: 'Изба', title: 'Бить масло', icon: 'jug', cost: 1,
      desc: function () { return 'Истолочь и отжать льняное семя: из трёх мер — кувшин постного масла.'; },
      avail: function () { return G.cnt('semya') >= 3 ? null : 'Нужно хотя бы 3 меры семени.'; },
      run: function (job) {
        var n = Math.min(3, Math.floor(G.cnt('semya') / 3));
        G.take('semya', n * 3); G.add('maslo', n, 0.8); G.unlock('maslo');
        plainDone(job, 'Масло готово', '<ul class="out">' + resLine('semya', -n * 3) + resLine('maslo', n, 0.8) + '</ul><p class="muted">Помни: семя нужно и на посев будущей весной. Отборное семя на масло не идёт.</p>');
      } },
    { id: 'patterns', group: 'Изба', title: 'Узорник', icon: 'pattern', cost: 0, free: true,
      desc: function () { return 'Знакомые узоры, сотканные вещи и доска, чтобы придумать свой узор. Знаешь узоров: ' + knownPatterns().length + '.'; },
      avail: function () { return null; },
      run: function () { go('patterns'); } },
    { id: 'bleach', group: 'Изба', title: 'Белить полотно', icon: 'white', cost: 2,
      desc: function () { return 'Расстелить полотно на снегу или траве, на солнце. До 2 кусков за раз, 2 дня. Бучёное белеет лучше и в любое время года.'; },
      avail: function (S) {
        if (!G.cnt('polotno') && !G.cnt('buchenoe')) return 'Нет полотна.';
        if (!G.cnt('buchenoe') && S.season !== 3 && S.season !== 0) return 'Небучёное полотно белят только на снегу — в конце зимы и весной. Выбучи его в щёлоке.';
        return null;
      },
      run: function (job) {
        var S = G.S, kind = G.cnt('buchenoe') ? 'buchenoe' : 'polotno';
        var r = G.take(kind, Math.min(2, G.cnt(kind))), q = Math.min(1, r.q + (kind === 'buchenoe' ? 0.16 : 0.08));
        G.add('beleno', r.n, q); G.unlock('belenie');
        for (var i = 0; i < r.n; i++) G.recordItem('beleno', q, kind === 'buchenoe' ? 'бучёное, белено ' + (S.season === 3 || S.season === 0 ? 'на снегу' : 'на траве') : 'белено на снегу');
        G.modal('<h2>Полотно выбелено</h2><ul class="out">' + resLine(kind, -r.n) + resLine('beleno', r.n, q) + '</ul><p>' + (kind === 'buchenoe' ? 'Бучёный холст белеет быстро: его расстилали, поливали и сушили на солнце.' : 'Полотно расстилали, поливали водой и снова сушили на солнце — пока серый лён не стал белым.') + '</p>',
          [{ label: 'Дальше', fn: function () { afterWork(job.cost); } }]);
      } },
    { id: 'gather', group: 'Лес и огород', title: 'Собрать красильное сырьё', icon: 'leaf', cost: 1,
      desc: function (S) { return 'Сейчас можно набрать: ' + G.GATHER[S.season].map(function (k) { return G.RES[k].name.toLowerCase(); }).join(' и ') + '.'; },
      avail: function () { return null; },
      run: function (job) {
        var S = G.S, got = '';
        var h = G.holiday(), x2 = h && h.id === 'kupala';
        G.GATHER[S.season].forEach(function (k) { var n = (2 + Math.round(Math.random())) * (x2 ? 2 : 1); G.add(k, n, 0.7); got += resLine(k, n); });
        G.unlock('kraski');
        plainDone(job, 'Сырьё собрано', '<ul class="out">' + got + '</ul>' + (x2 ? '<p>Купальский сбор — вдвое больше обычного.</p>' : '') + '<p class="muted">Весной и летом — берёзовый лист, летом и осенью — ольховая кора, осенью и зимой — луковая шелуха из запасов. Марену, индиго и квасцы продают на ярмарке.</p>');
      } },
    { id: 'rope', group: 'Лес и огород', title: 'Вить верёвки', icon: 'rope', cost: 1, game: true,
      desc: function () { return 'Из очёса: 3 горсти на верёвку, до двух за день. Пряди сучат в одну сторону, а свивают в другую.'; },
      avail: function () { return G.cnt('ochyos') >= 3 ? null : 'Нужно 3 горсти очёса.'; },
      run: function (job, fast) {
        var n = Math.min(2, Math.floor(G.cnt('ochyos') / 3));
        var apply = function (score) {
          var r = G.take('ochyos', n * 3), q = G.clamp(r.q * 0.5 + score * 0.5, 0.05, 1);
          G.add('verevka', n, q); G.unlock('verevki');
          return { title: 'Верёвки готовы', html: meter(score) + '<ul class="out">' + resLine('ochyos', -n * 3) + resLine('verevka', n, q) + '</ul>' };
        };
        if (fast) return quick(job, apply);
        play(job, G.Rope({ count: n }), '<p>Три пряди очёса натянуты от крюков к колесу. Крути <b>рукоять колеса пальцем по кругу</b>.</p><p>Сначала <b>сучи пряди</b> — по часовой стрелке, потом <b>свивай верёвку</b> — против. Следи за шкалой крутки и жми «Хватит», когда метка в синей полосе. Перекрутишь — пойдут заломы.</p>', apply);
      } },
    /* ---- Дорога ---- */
    { id: 'church', group: 'Дорога', title: 'Сходить в церковь', icon: 'church', cost: 1,
      desc: function () {
        var left = G.blessLeft();
        return 'Отстоять службу и поставить свечу Богородице и Параскеве — помолиться о детях. Свеча — 3 копейки; полгода зачать вдвое легче. ' +
          'Богомолье к святому источнику — 3 дня и 15 копеек, зато целый год втрое легче.' + (left ? ' Молитва ещё действует ' + G.days(left) + '.' : '');
      },
      avail: function (S) { return G.prayBlock() || (S.coins < 3 ? 'Нет и трёх копеек на свечу.' : null); },
      extra: function () {
        return { label: 'Богомолье', fn: function () {
          if (G.S.coins < 15) { G.modal('<h2>Богомолье</h2><p>На дорогу, свечи и молебен нужно 15 копеек.</p>'); return; }
          var ch = G.mutChase('church');
          if (ch) { G.save(); render(); G.modal('<h2>Не пустили</h2><p>Три дня ты шла до святого источника — и у ворот обители всё повторилось. ' + esc(ch) + '</p><p class="muted">Три дня пропали, копейки целы.</p>', [{ label: 'Домой', fn: function () { afterWork(3); } }]); return; }
          G.pray('palomnik');
          G.modal('<h2>Богомолье</h2><p>Три дня пешком до святого источника. Ты отстояла молебен у чудотворной иконы, умылась святой водой и набрала её с собой в бутылочку.</p><p class="muted">Целый год зачать втрое легче. Ушло 15 копеек и 3 дня.</p>',
            [{ label: 'Дальше', fn: function () { afterWork(3); } }]);
        } };
      },
      run: function (job) {
        var ch = G.mutChase('church');
        if (ch) { G.save(); render(); G.modal('<h2>Выгнали из церкви</h2><p>' + esc(ch) + '</p><p class="muted">Ни службы, ни свечи, ни благословения — день пропал.' + (G.mutFinal() ? ' Пока ты такая, в церковь тебя не пустят.' : '') + '</p>', [{ label: 'Домой', fn: function () { afterWork(job.cost); } }]); return; }
        var shame = G.churchShame(), hn = G.hideNote('church'), cbn = G.chBornNote(), chh = G.halfHeroNote('ch');
        G.pray('church');
        G.modal('<h2>В церкви</h2>' + (hn ? '<p>' + esc(hn) + '</p>' : '') + (chh ? '<p>' + esc(chh) + '</p>' : '') + (cbn ? '<p>' + esc(cbn) + '</p>' : '') + (shame ? '<p>' + esc(shame) + '</p><p class="muted">Епитимья: свеча — 5 копеек.</p>' : '') + '<p>Ты отстояла службу, поставила свечи Богородице и Параскеве Пятнице и попросила о детях. Батюшка благословил.</p><p class="muted">Полгода зачать вдвое легче. Свеча — 3 копейки.</p>',
          [{ label: 'Дальше', fn: function () { afterWork(job.cost); } }]);
      } },
    { id: 'midwife', group: 'Дорога', title: 'Сходить к повитухе', icon: 'baby', cost: 1,
      desc: function () {
        var F = G.S.family;
        return 'Бабка-повитуха скажет, тяжёлая ли ты и когда понесёшь, даст оберег на сына или на дочь, научит, как кормить, а за большие деньги (300–500 копеек) заговорит на скорое чадородие — понесёшь в ближайшие 10 дней. За совет — 3 копейки.' +
          ' Даст и сохранное зелье (100–200 копеек), чтобы беременность не ушла.' +
          ' Есть у неё и обереги на двойню и тройню, а коли уже понесла — за 1000 копеек пошепчет, чтобы было двое или трое.' +
          (F.sexWish ? ' Оберег на ' + (F.sexWish === 'm' ? 'сына' : 'дочь') + ' при тебе.' : '') + (F.multiWish ? ' Оберег на ' + G.multiWord(F.multiWish) + ' при тебе.' : '') + (F.shortNurse && !F.noGap ? ' Кормишь недолго — пауза после родов 10 дней.' : '') + (F.noGap ? ' Заговор ведуньи: после родов — без перерыва, на другой же день понесёшь снова.' : '') + (F.fert > 1 ? ' Заговорена на чадородие: понести в ' + String(F.fert).replace('.', ',') + ' раза легче.' : '') +
          (G.banLeft() ? ' После многоплодных родов повитуха не берётся помогать с зачатием ещё ' + G.days(G.banLeft()) + '.' : '');
      },
      avail: function (S) {
        if (!G.married()) return 'К повитухе ходят замужние. Сначала — приданое и свадьба.';
        return S.coins < 3 ? 'Нужно 3 копейки повитухе за совет.' : null;
      },
      run: function (job) {
        var ch = G.mutChase('midwife');
        if (ch) { G.save(); render(); G.modal('<h2>Прогнали</h2><p>' + esc(ch) + '</p><p class="muted">Повитуха тебя не приняла — день пропал, копейки целы.' + (G.mutFinal() ? ' Пока ты такая, она не примет никогда.' : '') + '</p>', [{ label: 'Домой', fn: function () { afterWork(job.cost); } }]); return; }
        G.S.coins -= 3; G.unlock('povitukha'); G.lifeAdd('mw'); G.lifeAdd('mwCoins', 3);
        var talk = G.midwifeTalk(), hnm = G.hideNote('midwife'), mbn = G.mwBornNote(), mhh = G.halfHeroNote('mw'); if (mbn) talk.unshift(mbn); if (mhh) talk.unshift(mhh); if (hnm) talk.unshift(hnm);
        G.save(); render();
        midwifeModal(talk, '', job);
      } },
    { id: 'affair', group: 'Дорога', title: 'Сходить налево', icon: 'leaf', cost: 1,
      desc: function () { var F = G.S.family; if (F && F.single) return 'Ты не замужем — а сердцу не прикажешь. Встречаться тайком с милым: если в ближайший сезон понесёшь — родится дитя вне брака, «незаконнорождённое». Пересуды, епитимья в церкви, сваты станут обходить двор (каждое такое дитя — на треть реже), и детей этих сватают неохотнее.' + (F.lover ? ' Сейчас — ' + F.lover.name + ', ещё ' + G.days(Math.max(0, F.lover.until - G.S.abs)) + '.' : ''); return 'Тайком от мужа. Если в ближайший сезон понесёшь — то от него, а растить будешь как мужнино дитя. Муж может догадаться (за всю жизнь ребёнка — 7 из 100) и тогда, бывает, уходит из дома.' + (F && F.lover ? ' Сейчас — ' + F.lover.name + ', ещё ' + G.days(Math.max(0, F.lover.until - G.S.abs)) + '.' : ''); },
      avail: function () { return G.canAffair(); },
      run: function (job) {
        var cs = G.loverCands();
        G.modal('<h2>С кем?</h2><ul class="out">' + cs.map(function (c) { return '<li>' + esc(G.loverLine(c)) + '</li>'; }).join('') + '</ul><p class="muted">Только взрослые — от восемнадцати лет.</p>',
          cs.map(function (c, i) { return { label: c.name + (c.kin ? ' (' + c.who.split(',')[0] + ')' : ''), cls: i ? 'ghost' : '', fn: function () {
            G.affair(c, false); G.save(); render();
            var sg = G.S.family.single;
            G.modal('<h2>Грех</h2><p>' + (sg ? esc(G.pick(G.SINGLE_NIGHT)) : 'Вернулась затемно, муж уже спал. Никто не видел — а если и видел, то промолчит.') + '</p><p class="muted">Сезон (' + G.days(G.AFFAIR_DAYS) + ') — если понесёшь, то от ' + esc(G.genName(c.name, 'm')) + '.' + (sg ? ' Мужа нет — дитя будет незаконнорождённым, всё село узнает.' : '') + (c.kin ? ' Родная кровь: дитя чаще родится с врождённой хворью.' : '') + '</p>', [{ label: 'Домой', fn: function () { afterWork(job.cost); } }]);
          } }; }).concat([{ label: 'Передумала', cls: 'ghost', fn: function () { helperReset(); } }]));
      } },
    { id: 'patron', group: 'Дорога', title: 'Налево — к покровителю перемены', icon: 'leaf', cost: 1,
      desc: function () { if (G.heroHalf()) return 'В тебе ' + G.BLOOD_W[G.heroHalf()] + ' кровь (' + G.heroGen() + '-е колено). Покровитель даст зачатие через родича из других краёв — дитя будет ещё звериней, до 4-го колена. ' + (G.heroGen() === 1 ? 'Раз в сезон можно и просто навестить ' + (G.heroHalf() === 'mavka' ? 'мать' : 'отца') + '. ' : '') + 'К чужому покровителю (если в тебе перемена) — дитя-смесь.'; return 'Кровь перемены зовёт к её хозяину: к Полозу, к Королеве мавок, к Коту-Баюну, к Финисту, к Мизгирю. Понесёшь сразу — и родишь полукровок: их можно растить, наречь наследницей, отдать ведунье за большие деньги или подкинуть.'; },
      avail: function () { return G.patronBlock(); },
      run: function (job) {
        var ts = G.patronConcBlock() ? [] : G.patronTypes(), hp = G.heroHalf(), extra = [], info = '';
        if (hp && !G.kinBlock()) {
          var gen = G.heroGen() + 1, KN = G.KIN_NAME[hp][gen];
          info += '<li><b>Зачатие от родича ' + esc(G.PATRON[hp].of) + '</b> — пришлёт ' + esc(KN) + '. Дитя — ' + gen + '-е колено: зверя ' + G.GEN_PCT[gen] + ', чистая ' + G.BLOOD_W[hp] + ' кровь. ' + esc(G.COND['chist_' + hp].card) + '</li>';
          extra.push({ label: 'Просить зачатия у ' + G.PATRON[hp].of, fn: function () {
            var txt = G.kinGo(); G.save(); render();
            G.modal('<h2>' + esc(KN) + '</h2><p>' + esc(txt).replace(/\n\n/g, '</p><p>') + '</p><p class="muted">Ты понесла — от ' + esc(KN) + '. Родится ' + gen + '-е колено: зверя ' + G.GEN_PCT[gen] + ', человечьего — только от тебя.</p>', [{ label: 'Дальше' }]);
          } });
        }
        if (G.canParent()) {
          var PP = G.PATRON[hp];
          info += '<li><b>Навестить ' + (hp === 'mavka' ? 'мать' : 'отца') + '</b> — поговорить и получить подарок (раз в сезон).</li>';
          extra.push({ label: 'Навестить ' + (hp === 'mavka' ? 'мать' : 'отца') + ' — ' + PP.name, cls: 'ghost', fn: function () {
            var r = G.parentVisit(); G.save(); render();
            G.modal('<h2>' + esc(PP.name) + '</h2><p>' + esc(r.text) + '</p><p><b>' + esc(r.gift) + '</b></p>', [{ label: 'Домой' }]);
          } });
        }
        var mixNote = hp ? ' Дитя выйдет смесью: ' + G.BLOOD_W[hp] + ' кровь от тебя и кровь покровителя, зверя ' + G.GEN_PCT[Math.min(4, G.heroGen() + 1)] + '.' : '';
        G.modal('<h2>К кому?</h2><p>Ты — взрослая, тебе ' + G.ageWord(G.heroAge()) + '.' + (hp ? ' В тебе ' + G.BLOOD_W[hp] + ' кровь, ' + G.heroGen() + '-е колено (' + G.GEN_PCT[G.heroGen()] + ' зверя).' : '') + '</p><ul class="out">' + info + ts.map(function (t) { var P = G.PATRON[t]; return '<li><b>' + esc(P.name) + '</b> — ' + esc(G.COND[P.cond].card) + (hp ? esc(mixNote) : ' Ведунья даст за такое дитя ' + P.pay + ' коп.') + '</li>'; }).join('') + '</ul>',
          extra.concat(ts.map(function (t) { var P = G.PATRON[t]; return { label: P.name, cls: 'ghost', fn: function () {
            var txt = G.patronGo(t); G.save(); render();
            G.modal('<h2>' + esc(P.name) + '</h2><p>' + esc(txt).replace(/\n\n/g, '</p><p>') + '</p><p class="muted">Ты понесла — от ' + esc(P.of) + '. ' + (hp ? 'Родится смесь кровей.' : 'Родятся полукровки.') + '</p>', [{ label: 'Дальше' }]);
          } }; })).concat([{ label: 'Передумала', cls: 'ghost', fn: function () { helperReset(); } }]));
      } },
    { id: 'witch', group: 'Дорога', title: 'Сходить к ведунье', icon: 'leaf', cost: 1,
      desc: function () {
        var F = G.S.family;
        return 'За болотом, на Выселках, живёт ведунья. За деньги сделает то, чего ни Бог, ни повитуха не дадут: чадородие сверх пятнадцати детей, чадородие всем твоим детям, три года как во сне — проснёшься, а хозяйство за тебя велось, ребёнку прибавит три года, руки научит. ' +
          'Только всё, что про детей, — с изъяном: дети чаще родятся белыми, а на ком колдовали — у того может помутиться разум. За погляд — 5 копеек.' + (F && F.maxKids ? ' Твоё чадородие — до ' + F.maxKids + ' детей.' : '');
      },
      avail: function (S) { return S.coins < G.WITCH.visit ? 'Ведунья и смотреть не станет меньше чем за 5 копеек.' : null; },
      run: function (job) {
        G.S.coins -= G.WITCH.visit; G.lifeAdd('witchCoins', G.WITCH.visit); G.unlock('vedunya');
        G.save(); render();
        witchModal(job);
      } },
    { id: 'fair', group: 'Дорога', title: 'Поехать на ярмарку', icon: 'coin', cost: 1,
      desc: function () { var by = G.mutFairBy(); return 'Продать товар, купить семя, красную нить и снасти для хозяйства.' + (by && by !== 'nobody' ? ' Самой тебе туда нельзя — поедет ' + by.name + '.' : ''); },
      avail: function () { return G.mutFairBlock(); },
      run: function (job) {
        G.unlock('yarmarka');
        var by = G.mutFairBy(); if (by && by !== 'nobody' && !(AP && AP.on)) G.toast('На ярмарку вместо тебя поехал' + (by.sex === 'f' ? 'а ' : ' ') + by.name);
        var ev = G.passDays(job.cost);
        view = 'fair'; render();
        if (ev.length || STAND_LOG.length) showEvents(ev);
      } },
    { id: 'rest', group: 'Дорога', title: 'Отдохнуть', icon: 'clock', cost: 1,
      desc: function () { var F = G.S.family; return 'Пропустить день — пусть лён растёт и лежит на стлище.' + (F && (F.ail || F.preg || F.post) ? ' Отдых снимает усталость и помогает от недомоганий.' : ''); },
      avail: function () { return null; },
      extra: function () { return { label: 'Три дня', fn: function () { var t = G.restFamily(); if (t) G.toast(t); afterWork(3); } }; },
      run: function () { var t = G.restFamily(); if (t) G.toast(t); afterWork(1); } }
  ];
  /* с лошадью ярмарка не отнимает дня */
  JOBS.forEach(function (j) { if (j.id === 'fair') Object.defineProperty(j, 'cost', { get: function () { return G.S && G.S.tools.loshad ? 0 : 1; } }); });
  /* в праздники рукоделье откладывают */
  JOBS.forEach(function (j) {
    if (['spin', 'weave', 'embroider', 'lace'].indexOf(j.id) < 0) return;
    var orig = j.avail;
    j.avail = function (S) { return G.craftBlock() || orig(S); };
  });

  /* что можно положить в котёл с этой краской (без dk — с любой имеющейся) */
  function dyeBases(dk) {
    var dyes = dk ? [dk] : Object.keys(G.DYES).filter(function (k) { return G.cnt(k); }), out = [];
    dyes.forEach(function (d) {
      if (G.cnt('tonkaya') && out.indexOf('tonkaya') < 0) out.push('tonkaya');
      Object.keys(G.MIX).forEach(function (c) { if (G.MIX[c][d] && G.cnt(c) && out.indexOf(c) < 0) out.push(c); });
    });
    return out;
  }
  function embNeed(es) {
    var need = {}; need[es.cloth] = 1;
    need[es.c1] = 1; need[es.c2] = (need[es.c2] || 0) + 1;
    return need;
  }
  var ES = null;
  function embSetup(cb) {
    var cloths = ['beleno', 'polotno'].filter(function (k) { return G.cnt(k); });
    var cols = G.COLORS.filter(function (c) { return G.cnt(c); });
    var c1 = cols[0], c2 = cols[1] || cols[0];
    ES = { mot: G.STITCH[0].id, c1: c1, c2: c2, cloth: cloths[0] };
    var chip = function (attr, val, label, dot) {
      return '<button class="chip" data-' + attr + '="' + esc(val) + '">' + (dot ? '<i style="background:' + dot + '"></i>' : '') + esc(label) + '</button>';
    };
    var html = '<h2>Рубаха: узор и нитки</h2><canvas id="eprev" class="wprev eprev"></canvas>' +
      '<p class="lbl">Узор</p><div class="chips">' + G.STITCH.map(function (m) { return chip('emot', m.id, m.name); }).join('') + '</div>' +
      '<p class="lbl">Основной цвет</p><div class="chips">' + cols.map(function (c) { return chip('ecol', c, G.RES[c].name.replace(' нить', '') + ' (' + G.cnt(c) + ')', G.RES[c].dyed); }).join('') + '</div>' +
      '<p class="lbl">Второй цвет — для середины узора</p><div class="chips">' + cols.map(function (c) { return chip('ecol2', c, G.RES[c].name.replace(' нить', ''), G.RES[c].dyed); }).join('') + '</div>' +
      (cloths.length > 1 ? '<p class="lbl">Ткань</p><div class="chips">' + cloths.map(function (k) { return chip('ecloth', k, G.RES[k].name + ' (' + G.cnt(k) + ')'); }).join('') + '</div>' : '') +
      '<p id="eneed" class="muted"></p>';
    G.modal(html, [{ label: 'Вышивать', fn: function () { var e = ES; ES = null; cb(e); } }, { label: 'Отмена', cls: 'ghost', fn: function () { ES = null; } }]);
    updateEmb();
  }
  function updateEmb() {
    if (!ES) return;
    var need = embNeed(ES), ok = Object.keys(need).every(function (k) { return G.cnt(k) >= need[k]; });
    document.querySelectorAll('#modal-body .chip').forEach(function (b) {
      var d = b.dataset;
      b.classList.toggle('on', d.emot === ES.mot || d.ecol === ES.c1 || d.ecol2 === ES.c2 || d.ecloth === ES.cloth);
    });
    var n = document.getElementById('eneed');
    if (n) n.textContent = 'Уйдёт: ' + Object.keys(need).map(function (k) { return need[k] + ' — ' + G.RES[k].name.toLowerCase(); }).join(', ') + (ok ? '.' : '. Одного мотка на оба цвета мало — выбери другой второй цвет.');
    var btn = document.querySelector('#modal-body .modal-btns .btn');
    if (btn) btn.disabled = !ok;
    var cv = document.getElementById('eprev');
    if (!cv) return;
    var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.max(60, Math.round(r.width)), H = Math.max(30, Math.round(r.height));
    cv.width = W * dpr; cv.height = H * dpr;
    var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var mot = G.STITCH.filter(function (m) { return m.id === ES.mot; })[0];
    G.drawEmb(c, W, H, mot.rows, G.RES[ES.c1].dyed, G.RES[ES.c2].dyed);
  }
  function canWeave(k, S) {
    var cfg = G.CLOTH[k];
    if (cfg.shafts === 4 && !S.tools.krosna4) return false;
    if (!Object.keys(cfg.need).every(function (r) { return G.cnt(r) >= cfg.need[r]; })) return false;
    if (cfg.stripes) return G.COLORS.some(function (c) { return G.cnt(c) >= 1; });
    return !cfg.colorNeed || G.COLORS.some(function (c) { return G.cnt(c) >= cfg.colorNeed; });
  }
  function weaveNeed(type, setup) {
    var cfg = G.CLOTH[type], need = {};
    Object.keys(cfg.need).forEach(function (k) { need[k] = cfg.need[k]; });
    if (setup && cfg.stripes) {
      need[setup.c1] = 1;
      if (setup.c2 !== 'white') need[setup.c2] = (need[setup.c2] || 0) + 1;
    } else if (setup) {
      need[setup.c1] = (need[setup.c1] || 0) + cfg.colorNeed;
      if (setup.c2 !== setup.c1) need[setup.c2] = (need[setup.c2] || 0) + 1;
    }
    return need;
  }
  function knownPatterns() {
    var S = G.S;
    return G.PATTERNS.filter(function (p) { return S.patterns[p.id]; }).concat(S.custom);
  }
  function findPat(id) { return knownPatterns().filter(function (p) { return p.id === id; })[0] || G.PATTERNS[0]; }
  function patMotif(id) { return findPat(id).motif; }
  function patName(id) { return findPat(id).name; }

  /* предпросмотр узорной полосы на холсте */
  function drawPattern(cv, motif, c1, c2, band, warp) {
    if (!cv) return;
    var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = Math.max(60, Math.round(r.width)), H = Math.max(30, Math.round(r.height));
    cv.width = W * dpr; cv.height = H * dpr;
    var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var rows = [], cols = { 0: '#efe9dc', 1: G.RES[c1].dyed, 2: G.RES[c2].dyed };
    G.LOOM.draft(motif, band).forEach(function (part) { part[0].forEach(function (t) { rows.push({ t: t, col: cols[part[1]] }); }); });
    G.drawCloth(c, 0, H, W, warp, H / rows.length, rows, true, '#ebe4d4');
  }

  /* выбор узора и цвета перед тканьём */
  var WS = null;
  function weaveSetup(type, cb) {
    var cfg = G.CLOTH[type], pats = knownPatterns();
    var cols = G.COLORS.filter(function (c) { return G.cnt(c) >= cfg.colorNeed; });
    WS = { type: type, pat: pats[0].id, c1: cols[0], c2: cols[0] };
    var chip = function (attr, val, label, dot) {
      return '<button class="chip" data-' + attr + '="' + esc(val) + '">' + (dot ? '<i style="background:' + dot + '"></i>' : '') + esc(label) + '</button>';
    };
    var html = '<h2>' + cfg.name + ': узор и цвет</h2><canvas id="wprev" class="wprev"></canvas>' +
      '<p class="lbl">Узор</p><div class="chips">' + pats.map(function (p) { return chip('wpat', p.id, p.name); }).join('') + '</div>' +
      '<p class="lbl">Цвет узора — ' + cfg.colorNeed + ' ' + G.plural(cfg.colorNeed, 'моток', 'мотка', 'мотков') + '</p><div class="chips">' + cols.map(function (c) { return chip('wcol', c, G.RES[c].name.replace(' нить', '') + ' (' + G.cnt(c) + ')', G.RES[c].dyed); }).join('') + '</div>' +
      '<p class="lbl">Кайма — другим цветом нужен ещё 1 моток, такая вещь ценится выше</p><div class="chips">' + G.COLORS.filter(function (c) { return G.cnt(c); }).map(function (c) { return chip('wcol2', c, G.RES[c].name.replace(' нить', ''), G.RES[c].dyed); }).join('') + '</div>' +
      '<p id="wneed" class="muted"></p>';
    G.modal(html, [{ label: 'Ткать', fn: function () { var w = WS; WS = null; cb({ pat: w.pat, c1: w.c1, c2: w.c2 }); } }, { label: 'Отмена', cls: 'ghost', fn: function () { WS = null; } }]);
    updateSetup();
  }
  function updateSetup() {
    if (!WS) return;
    var cfg = G.CLOTH[WS.type], need = weaveNeed(WS.type, WS);
    var ok = Object.keys(need).every(function (k) { return G.cnt(k) >= need[k]; });
    document.querySelectorAll('#modal-body .chip').forEach(function (b) {
      var d = b.dataset;
      b.classList.toggle('on', (d.wpat !== undefined && d.wpat === WS.pat) || (d.wcol !== undefined && d.wcol === WS.c1) || (d.wcol2 !== undefined && d.wcol2 === WS.c2));
    });
    var n = document.getElementById('wneed');
    if (n) n.textContent = 'Уйдёт: ' + Object.keys(need).map(function (k) { return need[k] + ' — ' + G.RES[k].name.toLowerCase(); }).join(', ') + (ok ? '.' : '. Не хватает нити для каймы.');
    var btn = document.querySelector('#modal-body .modal-btns .btn');
    if (btn) btn.disabled = !ok;
    drawPattern(document.getElementById('wprev'), patMotif(WS.pat), WS.c1, WS.c2, cfg.band, 48);
  }

  /* пестрядь: цвета нитей основы и утка */
  var WHITE = '#efe9dc';
  function stripeCols(ps, cfg) {
    var a = G.RES[ps.c1].dyed, b = ps.c2 === 'white' ? WHITE : G.RES[ps.c2].dyed, w = ps.w, warp = [], rows = [];
    for (var i = 0; i < cfg.warp; i++) warp.push(Math.floor(i / w) % 2 ? b : a);
    for (var r = 0; r < cfg.rows; r++) rows.push(ps.kind === 'kletka' ? (Math.floor(r / w) % 2 ? b : a) : WHITE);
    return { warp: warp, rows: rows };
  }
  var PS = null;
  function pestrSetup(cb) {
    var cols = G.COLORS.filter(function (c) { return G.cnt(c); });
    PS = { kind: 'kletka', c1: cols[0], c2: 'white', w: 3 };
    var chip = function (attr, val, label, dot) {
      return '<button class="chip" data-' + attr + '="' + esc(val) + '">' + (dot ? '<i style="background:' + dot + '"></i>' : '') + esc(label) + '</button>';
    };
    var html = '<h2>Пестрядь: клетка или полоса</h2><canvas id="pprev" class="wprev"></canvas>' +
      '<p class="lbl">Рисунок</p><div class="chips">' + chip('pkind', 'kletka', 'Клетка') + chip('pkind', 'poloska', 'Полоска') + '</div>' +
      '<p class="lbl">Первый цвет</p><div class="chips">' + cols.map(function (c) { return chip('pc1', c, G.RES[c].name.replace(' нить', '') + ' (' + G.cnt(c) + ')', G.RES[c].dyed); }).join('') + '</div>' +
      '<p class="lbl">Второй цвет — белый или ещё один моток</p><div class="chips">' + chip('pc2', 'white', 'Белый', WHITE) + cols.map(function (c) { return chip('pc2', c, G.RES[c].name.replace(' нить', ''), G.RES[c].dyed); }).join('') + '</div>' +
      '<p class="lbl">Ширина полос</p><div class="chips">' + chip('pw', '2', 'Мелкая') + chip('pw', '3', 'Средняя') + chip('pw', '5', 'Крупная') + '</div>' +
      '<p id="pneed" class="muted"></p>';
    G.modal(html, [{ label: 'Ткать', fn: function () { var p = PS; PS = null; cb(p); } }, { label: 'Отмена', cls: 'ghost', fn: function () { PS = null; helperReset(); } }]);
    updatePestr();
  }
  function updatePestr() {
    if (!PS) return;
    var cfg = G.CLOTH.pestryad, need = weaveNeed('pestryad', PS), ok = Object.keys(need).every(function (k) { return G.cnt(k) >= need[k]; });
    document.querySelectorAll('#modal-body .chip').forEach(function (b) {
      var d = b.dataset;
      b.classList.toggle('on', d.pkind === PS.kind || d.pc1 === PS.c1 || d.pc2 === PS.c2 || d.pw === String(PS.w));
    });
    var n = document.getElementById('pneed');
    if (n) n.textContent = 'Уйдёт: ' + Object.keys(need).map(function (k) { return need[k] + ' — ' + G.RES[k].name.toLowerCase(); }).join(', ') + (ok ? '.' : '. Не хватает цветной нити.');
    var btn = document.querySelector('#modal-body .modal-btns .btn');
    if (btn) btn.disabled = !ok;
    var cv = document.getElementById('pprev');
    if (!cv) return;
    var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.max(60, Math.round(r.width)), H = Math.max(30, Math.round(r.height));
    cv.width = W * dpr; cv.height = H * dpr;
    var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var big = { warp: cfg.warp, rows: cfg.rows }, sc = stripeCols(PS, big), rows = sc.rows.map(function (col, i) { return { t: i % 2, col: col }; });
    G.drawCloth(c, 0, H, W, big.warp, H / rows.length, rows, false, sc.warp);
  }

  /* ---------- Повитуха ---------- */
  function midwifeModal(talk, note, job) {
    var S = G.S, F = S.family, ban = G.banLeft() > 0, can = !ban && (G.fertile() || (F.preg && F.preg.known));
    var mo = G.multiOdds();
    var html = '<h2>У повитухи</h2>' + talk.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + (note ? '<p class="muted"><b>' + esc(note) + '</b></p>' : '') +
      '<p class="muted">Оберег на сына — топорик под подушку, на дочь — веретёнце: 5 копеек; ребёнок желанного пола родится в 7 случаях из 10. ' +
      'Двойня родится в ' + Math.round(mo.t * 100) + ' случаях из 100, тройня — в ' + Math.round(mo.r * 100) + (mo.big ? ' (после богомолья чаще)' : '') + '. Оберег на двойню — 20 копеек (+20), на тройню — 40 копеек (+7). ' +
      (F.shortNurse ? 'Сейчас ты кормишь недолго: после родов снова сможешь понести через 10 дней.' : 'Кормить грудью положено долго — 30 дней без беременности; можно отлучать раньше, на рожок, — тогда 10 дней.') + '</p>';
    var again = function (n) { G.save(); render(); midwifeModal(talk, n, job); };
    var btns = [];
    if (can && S.coins >= 5) {
      if (F.sexWish !== 'm') btns.push({ label: 'Оберег на сына', cls: 'ghost', fn: function () { G.setSexWish('m'); again('Повитуха дала топорик-оберег: положи мужу под подушку. Следующим будет сын — 7 шансов из 10.'); } });
      if (F.sexWish !== 'f') btns.push({ label: 'Оберег на дочь', cls: 'ghost', fn: function () { G.setSexWish('f'); again('Повитуха дала веретёнце-оберег: держи у изголовья. Следующей будет дочь — 7 шансов из 10.'); } });
    }
    if (can && G.fertile() && !F.preg) {
      if (F.multiWish !== 2 && S.coins >= 20) btns.push({ label: 'Оберег на двойню — 20 коп.', cls: 'ghost', fn: function () { G.setMultiWish(2); again('Повитуха дала двойной орешек-сросток: зашей в пояс. Двойня теперь много вероятнее.'); } });
      if (F.multiWish !== 3 && S.coins >= 40) btns.push({ label: 'Оберег на тройню — 40 коп.', cls: 'ghost', fn: function () { G.setMultiWish(3); again('Повитуха дала колосок о трёх зёрнах-близнецах: положи под образа. Тройня теперь вероятнее.'); } });
    }
    if (F.preg && F.preg.known && !F.preg.kept) {
      var kp = G.keepPrice();
      btns.push({ label: 'Сохранное зелье — ' + kp + ' коп.', cls: 'ghost', fn: function () {
        if (S.coins < kp) { again('Зелье стоит ' + kp + ' копеек, а у тебя ' + S.coins + '.'); return; }
        G.keepPreg();
        talk = ['Повитуха достала из-за печки глиняный пузырёк с отваром — калина, зверобой, корень, пошептанный на утренней заре.'];
        again('«Пей по ложке на утре до самых родов — дитя удержится». Теперь беременность не уйдёт, даже если надорвёшься. Ушло ' + kp + ' копеек.');
      } });
    }
    if (F.preg && F.preg.known && !G.multiServiceBlock()) {
      btns.push({ label: 'Пошептать на двойню или тройню — ' + G.MULTI_SERVICE + ' коп.', cls: 'ghost', fn: function () {
        if (S.coins < G.MULTI_SERVICE) { again('За такое повитуха берёт ' + G.MULTI_SERVICE + ' копеек, а у тебя ' + S.coins + '.'); return; }
        var n = G.multiService();
        talk = ['Повитуха долго шептала над тобой с ковшом святой воды и разломила над животом двойной калач.'];
        again('«' + (n === 3 ? 'Трое у тебя будет' : 'Двое у тебя будет') + '. Только знай: носить такое тяжело, а после родов сезон пролежишь». Ушло ' + G.MULTI_SERVICE + ' копеек.');
      } });
    }
    if (can && G.fertile() && !F.preg) {
      var hp = G.hastePrice();
      if (F.nextFixed) html += '<p class="muted"><b>Заговор на скорое чадородие уже сделан — понесёшь в ближайшие дни.</b></p>';
      else btns.push({ label: 'Заговор на скорое чадородие — ' + hp + ' коп.', cls: 'ghost', fn: function () {
        if (S.coins < hp) { again('На заговор нужно ' + hp + ' копеек, а у тебя ' + S.coins + '.'); return; }
        var n = G.haste();
        talk = ['Повитуха напарила тебя в бане с травами, пошептала над водой и опоясала красной ниткой.'];
        again('Понесёшь в ближайшие 10 дней — по приметам через ' + G.days(n) + '. Ушло ' + hp + ' копеек.');
      } });
    }
    btns.push(F.shortNurse
      ? { label: 'Кормить как положено', cls: 'ghost', fn: function () { G.setShortNurse(false); again('Будешь кормить грудью как положено: после родов 30 дней без беременности.'); } }
      : { label: 'Кормить недолго', cls: 'ghost', fn: function () { G.setShortNurse(true); again('Повитуха научила отлучать дитя рано, на рожок с жёваным хлебом: после родов снова сможешь понести через 10 дней.'); } });
    btns.unshift({ label: 'Домой', fn: function () { afterWork(job.cost); } });
    G.modal(html, btns);
  }

  /* ---------- Кружево: сколок и нитки ---------- */
  var LS = null;
  function laceThreads() { return ['tonkaya'].concat(G.COLORS); }
  function laceHex(k) { return k === 'tonkaya' ? '#f6f1e4' : G.RES[k].dyed; }
  function laceNeed(ls) { var n = {}; if (ls.c1 === ls.c2) n[ls.c1] = 2; else { n[ls.c1] = 1; n[ls.c2] = 1; } return n; }
  function laceSetup(cb) {
    var have = laceThreads().filter(function (k) { return G.cnt(k); });
    var first = G.cnt('tonkaya') >= 2 ? 'tonkaya' : have.filter(function (k) { return G.cnt(k) >= 2; })[0] || have[0];
    LS = { pat: (G.LACE[0] || {}).id, c1: first, c2: G.cnt(first) >= 2 ? first : (have.filter(function (k) { return k !== first; })[0] || first) };
    var chip = function (attr, val, label, dot) { return '<button class="chip" data-' + attr + '="' + esc(val) + '">' + (dot ? '<i style="background:' + dot + '"></i>' : '') + esc(label) + '</button>'; };
    var tn = function (k) { return k === 'tonkaya' ? 'Белая' : G.RES[k].name.replace(' нить', ''); };
    var html = '<h2>Кружево: сколок и нитки</h2><canvas id="lprev" class="wprev lprev"></canvas>' +
      '<p class="lbl">Сколок</p><div class="chips">' + G.LACE.map(function (lp) { return chip('lpat', lp.id, lp.name); }).join('') + '</div>' +
      '<p class="lbl">Полотнянка — плотные ромбы</p><div class="chips">' + have.map(function (k) { return chip('lc1', k, tn(k) + ' (' + G.cnt(k) + ')', laceHex(k)); }).join('') + '</div>' +
      '<p class="lbl">Сетка — ажурные клетки</p><div class="chips">' + have.map(function (k) { return chip('lc2', k, tn(k), laceHex(k)); }).join('') + '</div>' +
      '<p id="lneed" class="muted"></p>';
    G.modal(html, [{ label: 'Плести', fn: function () { var p = LS; LS = null; cb(p); } }, { label: 'Отмена', cls: 'ghost', fn: function () { LS = null; helperReset(); } }]);
    updateLace();
  }
  function updateLace() {
    if (!LS) return;
    var need = laceNeed(LS), ok = Object.keys(need).every(function (k) { return G.cnt(k) >= need[k]; });
    document.querySelectorAll('#modal-body .chip').forEach(function (b) {
      var d = b.dataset; b.classList.toggle('on', d.lpat === LS.pat || d.lc1 === LS.c1 || d.lc2 === LS.c2);
    });
    var n = document.getElementById('lneed');
    if (n) n.textContent = 'Уйдёт: ' + Object.keys(need).map(function (k) { return need[k] + ' — ' + (k === 'tonkaya' ? 'тонкая пряжа (белая)' : G.RES[k].name.toLowerCase()); }).join(', ') + (ok ? '.' : '. Не хватает нитей.');
    var btn = document.querySelector('#modal-body .modal-btns .btn');
    if (btn) btn.disabled = !ok;
    var cv = document.getElementById('lprev');
    if (!cv) return;
    var lp = G.LACE.filter(function (x) { return x.id === LS.pat; })[0];
    var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.max(60, Math.round(r.width)), H = Math.max(30, Math.round(r.height));
    cv.width = W * dpr; cv.height = H * dpr;
    var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#3a2a1e'; c.fillRect(0, 0, W, H);
    /* сколок повторяется по полосе, как на настоящей кружевной ленте */
    var nr = lp.rows.length, nc = lp.rows[0].length, s = Math.min((H - 12) / nr, 34), reps = Math.max(1, Math.floor((W - 8) / (s * nc)));
    var x0 = (W - reps * nc * s) / 2, y0 = (H - nr * s) / 2;
    for (var rp = 0; rp < reps; rp++) lp.rows.forEach(function (row, ri) {
      for (var k = 0; k < nc; k++) G.drawLaceEl(c, x0 + (rp * nc + k) * s, y0 + ri * s, s, row[k], laceHex(row[k] === 'x' ? LS.c1 : LS.c2));
    });
  }

  function probe() {
    var s = G.S.stlan;
    if (!s) return;
    G.modal('<h2>Проба со стлища</h2><canvas class="probe" id="probe" width="300" height="90"></canvas><p>' + esc(stlanWord(s.prog)) + '</p><p class="muted">Лежит ' + G.days(s.days) + '. Погода: ' + esc(G.WEATHER[G.S.weather].name.toLowerCase()) + '.</p>');
    var cv = $('probe'), c = cv.getContext('2d'), p = s.prog;
    var col = p < 0.35 ? '#b9a85a' : p < 0.65 ? '#9c8a5e' : p < 0.85 ? '#a09a86' : p <= 1.15 ? '#bdbdb6' : '#6e685c';
    c.fillStyle = '#e6ddcb'; c.fillRect(0, 0, 300, 90);
    c.fillStyle = col; c.fillRect(10, 38, 120, 12); c.fillRect(170, 38, 120, 12);
    var sep = G.clamp((p - 0.4) / 0.6, 0, 1);
    c.strokeStyle = '#d9cda8'; c.lineWidth = 1.2;
    for (var i = 0; i < 6; i++) {
      c.beginPath(); c.moveTo(130, 40 + i * 2);
      c.bezierCurveTo(145, 40 + i * 2 - sep * 14 + i * sep * 5, 155, 40 + i * 2 + sep * 14 - i * sep * 5, 170, 40 + i * 2); c.stroke();
    }
    if (p > 1.15) { c.fillStyle = '#3c352c'; for (i = 0; i < 14; i++) c.fillRect(12 + i * 20 % 270, 40 + (i % 3) * 3, 3, 3); }
  }

  /* ---------- Экраны ---------- */
  function header() {
    var S = G.S, s = G.SEASONS[S.season], w = G.WEATHER[S.weather];
    var hol = G.holiday();
    $('date').innerHTML = '<b>' + s.name + '</b>, ' + G.month() + ' · год ' + S.year + ' · день ' + S.day + ' из ' + s.days + ', ' + G.WEEKDAYS[G.weekday()] + (hol ? ' · <b class="hol">' + esc(hol.name) + '</b>' : '') + famBadge();
    $('weather').innerHTML = I(S.weather) + '<span>' + esc(w.name) + '</span>';
    $('coins').innerHTML = I('coin') + '<b>' + S.coins + '</b>';
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === view || ((view === 'fair' || view === 'patterns') && b.dataset.v === 'yard')); });
    var tl = document.querySelector('#tabs [data-v=chest] span');
    if (tl) tl.textContent = chapter() ? chapter().tab : 'Хозяйство';
    var ob = document.querySelector('#tabs [data-v=orders] .badge');
    var ready = S.orders.filter(canFulfil).length;
    ob.textContent = ready || ''; ob.hidden = !ready;
  }

  function famBadge() {
    var F = G.S.family;
    if (!F) return '';
    if (F.preg && F.preg.known) return ' · <b class="preg">' + (G.trimester() === 2 ? 'на сносях' : 'тяжёлая') + '</b>';
    if (F.ail || F.post > 0) return ' · <b class="preg">нездоровится</b>';
    return '';
  }
  function fieldLine() {
    var S = G.S, f = S.field, st = G.stage();
    var s = 'Полос земли: ' + f.strips + '. ';
    if (f.lost) s += 'Урожай этого года пропал.';
    else if (f.pulled) s += 'Лён вытереблен, на поле стоят бабки снопов.';
    else if (st) s += 'Засеяно ' + f.sown + ', ' + st.name + ' — ' + G.days(f.growth) + ' с посева.';
    else s += S.season === 0 ? 'Пашня готова к посеву.' : 'В этом году не сеяли.';
    if (S.stlan) s += ' На стлище лежит ' + S.stlan.n + ' ' + G.plural(S.stlan.n, 'сноп', 'снопа', 'снопов') + ' (' + G.days(S.stlan.days) + ').';
    return s;
  }

  function yardView() {
    var S = G.S, groups = {}, order = [];
    JOBS.forEach(function (j) {
      if (!groups[j.group]) { groups[j.group] = { on: [], off: [] }; order.push(j.group); }
      var why = heroBlock(j) || j.avail(S);
      (why ? groups[j.group].off : groups[j.group].on).push({ j: j, why: why });
    });
    var F = S.family, banner = S.over ? '<div class="banner"><p><b>Род пресёкся.</b> Изба опустела.</p><button class="btn" data-over="1">Итог</button></div>'
      : F && F.pendingHeir ? '<div class="banner"><p><b>Хозяйки не стало.</b> Выбери, какая дочь примет дом.</p><button class="btn" data-heir="1">Выбрать наследницу</button></div>' : '';
    var html = banner + '<div class="scene"><canvas id="scene"></canvas></div><p class="fieldline">' + esc(fieldLine()) + '</p>' + goalStrip() + grunyaCard() + familyCard();
    order.forEach(function (gname) {
      var gr = groups[gname];
      html += '<section class="grp"><h2>' + gname + '</h2>';
      gr.on.forEach(function (o) {
        var j = o.j, ex = j.extra ? j.extra() : null;
        html += '<article class="job">' + '<div class="job-ic">' + I(j.icon) + '</div><div class="job-main"><h3>' + j.title + '</h3><p>' + esc(j.desc(S)) + '</p></div>' +
          '<div class="job-act"><button class="btn" data-job="' + j.id + '">' + (j.free ? 'Открыть' : (j.game ? 'Взяться' : 'Сделать') + ' <small>' + (j.cost ? G.days(j.cost) : 'без траты дня') + '</small>') + '</button>' +
          (j.game && S.played[j.id] ? '<button class="btn ghost" data-quick="' + j.id + '">Без игры <small>' + Math.round(G.mastery(j.id).q * 100) + '%</small></button>' : '') +
          (ex ? '<button class="btn ghost" data-extra="' + j.id + '">' + ex.label + '</button>' : '') + '</div></article>';
      });
      gr.off.forEach(function (o) {
        html += '<article class="job off"><div class="job-ic">' + I(o.j.icon) + '</div><div class="job-main"><h3>' + o.j.title + '</h3><p>' + esc(o.why) + '</p></div></article>';
      });
      html += '</section>';
    });
    return html;
  }

  function barnView() {
    var S = G.S;
    var groups = [['Поле', ['semya', 'semyaO', 'syrets', 'solomka', 'tresta']], ['Волокно', ['myaty', 'trepany', 'kudel', 'ochyos']],
      ['Пряжа', ['tonkaya', 'tolstaya', 'krasnaya', 'sinyaya', 'zheltaya', 'zolotaya', 'buraya', 'zelenaya', 'lilovaya', 'oranzhevaya']],
      ['Краски и щёлок', ['list', 'kora', 'shelukha', 'marena', 'indigo', 'kvastsy', 'zola']],
      ['Ткани', ['holst', 'polotno', 'buchenoe', 'beleno', 'pestryad', 'nabojka']],
      ['Рукоделье и прочее', ['rushnik', 'skatert', 'rubaha', 'kruzhevo', 'maslo', 'verevka']]];
    var html = '<h1 class="vt">Амбар</h1><p class="lead">Всё, что есть в хозяйстве. Качество переходит от этапа к этапу: хорошая треста даёт хорошую кудель, хорошая пряжа — хорошее полотно.</p>';
    groups.forEach(function (gr) {
      html += '<section class="grp"><h2>' + gr[0] + '</h2><ul class="inv">';
      gr[1].forEach(function (k) {
        var r = S.res[k], d = G.RES[k];
        html += '<li class="' + (r.n ? '' : 'none') + '">' + G.resIcon(k) + '<span class="nm">' + d.name + '</span><span class="n">' + r.n + '</span>' +
          (r.n ? '<span class="qb" title="' + G.qualityWord(r.q) + '"><i style="width:' + Math.round(r.q * 100) + '%"></i></span>' : '<span class="qb empty"></span>') + '</li>';
      });
      html += '</ul></section>';
    });
    var tools = Object.keys(G.TOOLS).filter(function (k) { return k !== 'zemlya' && S.tools[k]; });
    html += '<section class="grp"><h2>Снасти</h2><p>Прялка с веретеном, мялка, трепало, редкий гребень, кросна на две нитченки' +
      (tools.length ? ', а также: ' + tools.map(function (k) { return G.TOOLS[k].name.toLowerCase(); }).join(', ') : '') + '.</p></section>';
    return html;
  }

  function canFulfil(o) { return Object.keys(o.need).every(function (k) { return G.cnt(k) >= o.need[k]; }); }
  function ordersView() {
    var S = G.S;
    var html = '<h1 class="vt">Заказы</h1><p class="lead">Соседи и купцы просят товар к сроку. Заказ платит больше ярмарки.</p>';
    if (!S.orders.length) html += '<p class="empty-note">Заказов пока нет. Новые появляются с каждым сезоном.</p>';
    S.orders.forEach(function (o) {
      var need = Object.keys(o.need).map(function (k) { return o.need[k] + ' — ' + G.RES[k].name.toLowerCase() + ' (есть ' + G.cnt(k) + ')'; }).join(', ');
      var ok = canFulfil(o);
      html += '<article class="order"><h3>' + esc(o.who) + '</h3><p class="say">«' + esc(o.text) + '»</p><p>Нужно: ' + esc(need) + '</p>' +
        '<p class="muted">Срок — до конца: ' + G.SEASONS[o.dueSeason].name.toLowerCase() + ', год ' + o.dueYear + '. Плата: ' + G.kop(o.reward) + '.</p>' +
        '<button class="btn" data-order="' + o.id + '"' + (ok ? '' : ' disabled') + '>Отдать</button></article>';
    });
    return html;
  }

  function chapter() { return G.CHAPTERS[G.S.chapter] || null; }
  function goalCount(ch) {
    var total = 0, have = 0;
    Object.keys(ch.goal).forEach(function (k) { total += ch.goal[k]; have += Math.min(ch.goal[k], G.S.goal[k] || 0); });
    return { total: total, have: have };
  }
  function goalStrip() {
    var ch = chapter();
    if (!ch) return '';
    var c = goalCount(ch);
    return '<button class="goalstrip" data-v="chest"><span>Глава ' + (G.S.chapter + 1) + ' из ' + G.CHAPTERS.length + ': <b>' + esc(ch.title) + '</b></span><span class="gs-n">' + c.have + ' / ' + c.total + '</span><i style="width:' + Math.round(c.have / c.total * 100) + '%"></i></button>';
  }
  function chestView() {
    var S = G.S, ch = chapter();
    if (!ch) return homesteadView();
    var c = goalCount(ch);
    var rows = Object.keys(ch.goal).map(function (k) {
      var need = ch.goal[k], inn = S.goal[k] || 0;
      var cells = '';
      for (var i = 0; i < need; i++) cells += '<i class="' + (i < inn ? 'on' : '') + '">' + G.resIcon(k) + '</i>';
      return '<li><span class="nm">' + G.RES[k].name + ' <small>есть ' + G.cnt(k) + '</small></span><span class="cells">' + cells + '</span>' +
        (inn < need ? '<button class="btn small" data-chest="' + k + '"' + (G.cnt(k) ? '' : ' disabled') + '>Отдать</button>' : '<span class="ok">готово</span>') + '</li>';
    }).join('');
    var steps = G.CHAPTERS.map(function (x, i) { return '<li class="' + (i < S.chapter ? 'past' : i === S.chapter ? 'now' : '') + '">' + esc(x.title) + '</li>'; }).join('');
    return '<ol class="chapters">' + steps + '</ol><h1 class="vt">' + esc(ch.title) + '</h1>' + (S.chapter === 0 ? '<div class="chest-art">' + chestSvg(c.have / c.total) + '</div>' : '') +
      '<p class="lead">' + esc(ch.intro) + '</p><ul class="chest">' + rows + '</ul>' +
      '<p class="muted">Собрано ' + c.have + ' из ' + c.total + '.' + (ch.rewardText ? ' Награда: ' + esc(ch.rewardText) + '.' : '') + '</p>' + cornerView();
  }

  /* ---------- Красный угол: изба и лучшие вещи ---------- */
  var MUSEUM = ['rushnik', 'skatert', 'rubaha', 'kruzhevo', 'nabojka', 'pestryad', 'beleno', 'polotno', 'holst'];
  function cornerView() {
    var S = G.S, made = MUSEUM.filter(function (k) { return S.museum[k]; });
    var html = '<section class="grp"><h2>Красный угол</h2><canvas id="izba" class="izba"></canvas>';
    if (!made.length) return html + '<p class="muted">Изба пока пустая. Всё, что ты соткёшь, вышьешь и сплетёшь, займёт здесь своё место — а лучшие вещи будут записаны ниже.</p></section>';
    G.unlock('krasny');
    html += '<p class="muted">Лучшая вещь каждого рода — та, что висит и лежит в избе.</p><ul class="inv museum">';
    made.forEach(function (k) {
      var m = S.museum[k];
      html += '<li>' + G.resIcon(k) + '<span class="nm">' + G.RES[k].name + ' <i>' + G.qualityWord(m.best) + ' качество · год ' + m.year + ', ' + G.SEASONS[m.season].name.toLowerCase() + (m.note ? ' · ' + esc(m.note) : '') + '</i></span><span class="n">' + m.n + '</span>' +
        '<span class="qb"><i style="width:' + Math.round(m.best * 100) + '%"></i></span></li>';
    });
    return html + '</ul><p class="muted">Число справа — сколько таких вещей сделано за всё время.</p></section>';
  }
  function drawIzba(cv) {
    var S = G.S, has = function (k) { return !!S.museum[k]; };
    var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.max(200, Math.round(r.width)), H = Math.max(120, Math.round(r.height));
    cv.width = W * dpr; cv.height = H * dpr;
    var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    /* бревенчатые стены и угол */
    var cx = W * 0.62, fy = H * 0.8;
    c.fillStyle = '#7a5434'; c.fillRect(0, 0, W, fy);
    c.strokeStyle = 'rgba(40,24,12,.45)'; c.lineWidth = 1.5;
    for (var y = 14; y < fy; y += 18) { c.beginPath(); c.moveTo(0, y); c.lineTo(cx, y + 6); c.lineTo(W, y); c.stroke(); }
    c.strokeStyle = 'rgba(30,18,8,.6)'; c.beginPath(); c.moveTo(cx, 0); c.lineTo(cx, fy); c.stroke();
    c.fillStyle = '#5c3f27'; c.beginPath(); c.moveTo(0, fy); c.lineTo(W, fy); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.2)'; for (var x = -W; x < W * 2; x += 34) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + (cx - x) * 0.25, fy); c.stroke(); }
    /* окно */
    var wx = W * 0.12, wy = H * 0.14, ww = W * 0.2, wh = H * 0.32;
    c.fillStyle = '#f4efe4'; c.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
    c.fillStyle = S.season === 3 ? '#cfdbe4' : '#a9c4dc'; c.fillRect(wx, wy, ww, wh);
    c.fillStyle = '#6b4a30'; c.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); c.fillRect(wx, wy + wh / 2 - 1.5, ww, 3);
    if (has('kruzhevo')) {
      c.fillStyle = '#fbf8ef'; c.fillRect(wx - 6, wy - 6, ww + 12, 10);
      for (var k = 0; k < 7; k++) { var lx = wx - 6 + (k + 0.5) * (ww + 12) / 7; c.beginPath(); c.moveTo(lx - (ww + 12) / 14, wy + 4); c.lineTo(lx, wy + 16); c.lineTo(lx + (ww + 12) / 14, wy + 4); c.fill(); }
      c.fillStyle = 'rgba(180,170,150,.6)'; for (k = 0; k < 7; k++) { c.beginPath(); c.arc(wx - 6 + (k + 0.5) * (ww + 12) / 7, wy + 8, 1.5, 0, Math.PI * 2); c.fill(); }
    }
    /* занавеска у полатей: набойка или пестрядь */
    if (has('nabojka') || has('pestryad')) {
      var px = W * 0.38, pw = W * 0.16, ph = fy * 0.78;
      if (has('nabojka')) {
        c.fillStyle = '#2e4a8c'; c.fillRect(px, 0, pw, ph);
        c.fillStyle = '#f4efe4'; for (var yy = 8; yy < ph - 4; yy += 14) for (var xx = px + 6 + (yy % 28 ? 7 : 0); xx < px + pw - 4; xx += 14) { c.beginPath(); c.arc(xx, yy, 2.4, 0, Math.PI * 2); c.fill(); }
      } else {
        c.fillStyle = '#efe9dc'; c.fillRect(px, 0, pw, ph);
        c.fillStyle = 'rgba(168,35,29,.55)'; for (yy = 0; yy < ph; yy += 12) c.fillRect(px, yy, pw, 5);
        for (xx = px; xx < px + pw; xx += 12) c.fillRect(xx, 0, 5, ph);
      }
      c.fillStyle = C2.wood; c.fillRect(px - 6, 0, pw + 12, 5);
    }
    /* божница с лампадкой и рушником */
    var bx = cx + 10, by = H * 0.2;
    c.fillStyle = '#8a6a46'; c.beginPath(); c.moveTo(cx - 40, by); c.lineTo(cx + 40, by); c.lineTo(cx, by + 16); c.closePath(); c.fill();
    c.fillStyle = '#c9a24a'; c.fillRect(cx - 14, by - 30, 28, 30); c.fillStyle = '#6b4a30'; c.fillRect(cx - 10, by - 26, 20, 22);
    c.fillStyle = '#c94a3a'; c.beginPath(); c.arc(cx, by + 24, 4, 0, Math.PI * 2); c.fill();
    var gl = c.createRadialGradient(cx, by + 24, 1, cx, by + 24, 22); gl.addColorStop(0, 'rgba(255,200,110,.5)'); gl.addColorStop(1, 'rgba(255,200,110,0)'); c.fillStyle = gl; c.fillRect(cx - 22, by + 2, 44, 44);
    if (has('rushnik')) {
      c.fillStyle = '#f2ecdf';
      c.beginPath(); c.moveTo(cx - 44, by - 4); c.quadraticCurveTo(cx, by + 14, cx + 44, by - 4); c.lineTo(cx + 44, by + 66); c.lineTo(cx + 30, by + 66); c.lineTo(cx + 30, by + 8); c.quadraticCurveTo(cx, by + 22, cx - 30, by + 8); c.lineTo(cx - 30, by + 66); c.lineTo(cx - 44, by + 66); c.closePath(); c.fill();
      c.fillStyle = '#a8231d'; [[cx - 44, cx - 30], [cx + 30, cx + 44]].forEach(function (e) { c.fillRect(e[0], by + 44, 14, 3); c.fillRect(e[0], by + 52, 14, 5); c.fillRect(e[0], by + 61, 14, 3); });
    }
    /* стол со скатертью */
    var tx = cx - 6, ty = fy - 10, tw = W * 0.34;
    c.fillStyle = '#6b4a30'; c.fillRect(tx - tw / 2 + 8, ty, 8, H - ty - 4); c.fillRect(tx + tw / 2 - 16, ty, 8, H - ty - 4);
    if (has('skatert')) {
      c.fillStyle = '#f2ecdf'; c.fillRect(tx - tw / 2, ty - 14, tw, 30);
      c.fillStyle = '#a8231d'; for (k = 0; k < 9; k++) { var sx = tx - tw / 2 + 8 + k * (tw - 16) / 8; c.beginPath(); c.moveTo(sx, ty + 4); c.lineTo(sx + 4, ty + 8); c.lineTo(sx, ty + 12); c.lineTo(sx - 4, ty + 8); c.fill(); }
    } else { c.fillStyle = '#8a6a46'; c.fillRect(tx - tw / 2, ty - 8, tw, 10); }
    /* лавка с рубахой */
    c.fillStyle = '#8a6a46'; c.fillRect(0, fy - 6, W * 0.34, 10); c.fillRect(W * 0.03, fy + 4, 6, H - fy - 6); c.fillRect(W * 0.28, fy + 4, 6, H - fy - 6);
    if (has('rubaha')) {
      var rx = W * 0.08, rw2 = W * 0.18;
      c.fillStyle = '#f4efe4'; c.fillRect(rx, fy - 22, rw2, 16);
      c.fillStyle = '#a8231d'; c.fillRect(rx, fy - 22, rw2, 3); for (k = 0; k < 5; k++) { c.fillRect(rx + 4 + k * rw2 / 5, fy - 15, 4, 4); }
    }
    /* сундук с белёным полотном */
    var chx = W * 0.82, chw = W * 0.16;
    c.fillStyle = '#6b4a30'; c.fillRect(chx, fy - 4, chw, H - fy - 2); c.fillStyle = '#a8231d'; c.fillRect(chx, fy + 4, chw, 3);
    c.fillStyle = '#c9a24a'; c.fillRect(chx + chw / 2 - 5, fy + 10, 10, 10);
    if (has('beleno')) { c.fillStyle = '#fbf8ef'; c.fillRect(chx + 4, fy - 16, chw - 8, 6); c.fillRect(chx + 6, fy - 10, chw - 12, 6); }
    if (has('polotno') || has('holst')) { c.fillStyle = '#d9cfb8'; c.fillRect(W * 0.38, fy - 4, W * 0.1, 8); c.fillStyle = '#c6b892'; c.fillRect(W * 0.39, fy - 10, W * 0.08, 6); }
  }
  var C2 = { wood: '#4a3526' };
  function homesteadView() {
    var S = G.S, st = S.stats;
    var steps = G.CHAPTERS.map(function (x) { return '<li class="past">' + esc(x.title) + '</li>'; }).join('');
    return '<ol class="chapters">' + steps + '</ol><h1 class="vt">Хозяйство мастерицы</h1>' +
      '<p class="lead">Все главы пройдены. Хозяйство остаётся твоим: сей, бери заказы, торгуй на ярмарке, собирай летопись до конца.</p>' +
      '<ul class="inv">' +
      '<li>' + I('clock') + '<span class="nm">Лет в хозяйстве</span><span class="n">' + S.year + '</span><span></span></li>' +
      '<li>' + I('holst') + '<span class="nm">Соткано кусков</span><span class="n">' + st.woven + '</span><span></span></li>' +
      '<li>' + I('yarn') + '<span class="nm">Напрядено мотков</span><span class="n">' + st.spun + '</span><span></span></li>' +
      '<li>' + I('scroll') + '<span class="nm">Выполнено заказов</span><span class="n">' + st.orders + '</span><span></span></li>' +
      '<li>' + I('book') + '<span class="nm">Записей в летописи</span><span class="n">' + G.BOOK.filter(function (b) { return S.book[b.id]; }).length + ' / ' + G.BOOK.length + '</span><span></span></li>' +
      '</ul><p class="muted">Хочешь пройти путь заново — «Начать заново» в меню.</p>' + cornerView();
  }
  function chestSvg(p) {
    var lid = p >= 1 ? -18 : 0;
    return '<svg viewBox="0 0 220 120" role="img" aria-label="Сундук"><rect x="20" y="50" width="180" height="62" rx="4" fill="#6b4a30"/><rect x="20" y="50" width="180" height="62" rx="4" fill="none" stroke="#2b2019" stroke-width="2"/>' +
      '<g transform="rotate(' + lid + ' 20 50)"><path d="M20 50 Q110 6 200 50 Z" fill="#7a5a3e" stroke="#2b2019" stroke-width="2"/></g>' +
      '<rect x="20" y="58" width="180" height="6" fill="#a8231d"/><rect x="20" y="96" width="180" height="6" fill="#a8231d"/>' +
      '<rect x="100" y="68" width="20" height="22" rx="2" fill="#c9a24a"/>' +
      (p >= 1 ? '<rect x="34" y="40" width="152" height="10" rx="3" fill="#efe9dc"/><rect x="34" y="44" width="152" height="3" fill="#a8231d"/>' : '') + '</svg>';
  }

  var ED = { motif: [2, 3, 4, 5, 4, 3], name: '' };
  function patternsView() {
    var S = G.S, known = knownPatterns();
    var html = '<div class="fair-head"><h1 class="vt">Узорник</h1><button class="btn ghost" data-go="yard">Во двор</button></div>' +
      '<p class="lead">Браный узор задаётся порядком подножек 1–4. Узорные рушники и скатерти ткут на кроснах с четырьмя нитченками' + (S.tools.krosna4 ? '.' : ' — их продают на ярмарке.') + ' Цветные точки под узором — цвета, которыми ты его уже ткала.</p>' +
      '<section class="grp"><h2>Знакомые узоры</h2><div class="pgrid">';
    known.forEach(function (p) {
      var woven = Object.keys(S.album).filter(function (k) { return k.split('|')[0] === p.id; });
      var dots = woven.map(function (k) { return k.split('|').slice(1).map(function (c) { return '<i style="background:' + G.RES[c].dyed + '"></i>'; }).join(''); }).join('<span class="sep"></span>');
      var mine = S.custom.indexOf(p) >= 0;
      html += '<div class="pcard"><canvas class="thumb" data-pid="' + esc(p.id) + '"></canvas><b>' + esc(p.name) + '</b>' +
        '<span class="woven">' + (woven.length ? dots : 'ещё не ткали') + '</span>' +
        (mine ? '<button class="btn small ghost" data-cdel="' + esc(p.id) + '">Забыть</button>' : '') + '</div>';
    });
    html += '</div></section>';
    var locked = G.PATTERNS.filter(function (p) { return !S.patterns[p.id]; }).length;
    if (locked) html += '<p class="muted">Ещё ' + locked + ' ' + G.plural(locked, 'образец продаётся', 'образца продаются', 'образцов продаются') + ' на ярмарке.</p>';
    var rows = ED.motif.map(function (t, i) {
      var cells = '';
      for (var k = 2; k <= 5; k++) cells += '<button class="cell' + (t === k ? ' on' : '') + '" data-ed="' + i + ':' + k + '" aria-label="Ряд ' + (i + 1) + ', подножка ' + (k - 1) + '"></button>';
      return '<div class="drow"><span>' + (i + 1) + '</span>' + cells + '</div>';
    }).join('');
    html += '<section class="grp"><h2>Свой узор</h2><p class="muted">Это заправка: строка — ряд утка, столбец — подножка. Отметь, какую подножку нажимать в каждом ряду; узор повторяется по всей полосе.</p>' +
      '<div class="editor"><div class="draft"><div class="drow head"><span></span><b>1</b><b>2</b><b>3</b><b>4</b></div>' + rows +
      '<div class="dbtns"><button class="btn small ghost" data-edadd="1"' + (ED.motif.length >= 12 ? ' disabled' : '') + '>+ ряд</button><button class="btn small ghost" data-eddel="1"' + (ED.motif.length <= 2 ? ' disabled' : '') + '>− ряд</button></div></div>' +
      '<canvas id="edprev" class="edprev"></canvas></div>' +
      '<label class="lbl" for="edname">Название</label><input id="edname" maxlength="24" placeholder="Например, «Мамины звёзды»" value="' + esc(ED.name) + '">' +
      '<button class="btn wide" data-edsave="1"' + (S.custom.length >= 6 ? ' disabled' : '') + '>Записать в узорник</button>' +
      (S.custom.length >= 6 ? '<p class="muted">В узорнике не больше шести своих узоров — забудь какой-нибудь.</p>' : '') + '</section>';
    return html;
  }
  function drawThumbs() {
    var S = G.S, sample = G.COLORS.filter(function (c) { return G.cnt(c); })[0] || 'krasnaya';
    document.querySelectorAll('canvas.thumb').forEach(function (cv) {
      var p = G.PATTERNS.concat(S.custom).filter(function (x) { return x.id === cv.dataset.pid; })[0];
      if (p) drawPattern(cv, p.motif, sample, sample, 14, 30);
    });
    document.querySelectorAll('canvas.bthumb').forEach(function (cv) {
      var b = G.BOARDS.filter(function (x) { return x.id === cv.dataset.bid; })[0];
      if (!b) return;
      var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.max(60, Math.round(r.width)), H = Math.max(30, Math.round(r.height));
      cv.width = W * dpr; cv.height = H * dpr;
      var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#2e4a8c'; c.fillRect(0, 0, W, H);
      var cs = Math.min(W / 3, H) / 8;
      for (var i = 0; i < 3; i++) {
        var ox = W / 6 + i * W / 3 - cs * 3.5, oy = H / 2 - cs * 3.5;
        c.fillStyle = '#f4efe4';
        b.rows.forEach(function (row, rr) { for (var k = 0; k < 7; k++) if (row[k] === 'x') c.fillRect(ox + k * cs, oy + rr * cs, cs + 0.5, cs + 0.5); });
      }
    });
    var ep = document.getElementById('edprev');
    if (ep) drawPattern(ep, ED.motif, 'krasnaya', 'krasnaya', 18, 30);
  }

  function bookView() {
    var S = G.S, n = G.BOOK.filter(function (b) { return S.book[b.id]; }).length;
    var html = '<h1 class="vt">Летопись льна</h1><p class="lead">Записи открываются, когда проходишь этапы льняного дела. Открыто ' + n + ' из ' + G.BOOK.length + '.</p>';
    G.BOOK.forEach(function (b) {
      if (S.book[b.id]) html += '<details class="entry"><summary>' + esc(b.title) + '</summary><p>' + esc(b.text) + '</p></details>';
      else html += '<div class="entry locked">Запись ещё не открыта</div>';
    });
    return html;
  }

  function fairView() {
    var S = G.S;
    var m = S.market || {}, mc = m.merchant, hol = G.holiday();
    var news = { bad: 'В округе неурожай льна — сырьё и пряжа дороги.', good: 'Лён в округе уродился — сырьё дёшево.', avg: 'Урожай льна в округе средний.' }[m.crop || 'avg'];
    var html = '<div class="fair-head"><h1 class="vt">Ярмарка</h1><button class="btn ghost" data-go="yard">Домой</button></div><p class="lead">Цена зависит от качества товара и от того, что нынче в ходу.</p>' +
      '<div class="news"><p>' + esc(news) + '</p>' + (mc ? '<p><b>' + esc(mc.who) + '</b> ' + esc(mc.text) + ': за ' + esc(G.MARKET[mc.g].name) + ' платит в ' + String(mc.k).replace('.', ',') + ' раза больше.</p>' : '') +
      (hol && hol.id === 'maslenitsa' ? '<p><b>Масленичная ярмарка:</b> ткани и рукоделье в цене.</p>' : '') + '</div>' +
      '<section class="grp"><h2>Продать</h2><ul class="trade">';
    G.unlock('rynok');
    var any = false;
    G.RES_ORDER.forEach(function (k) {
      var r = S.res[k]; if (!r.n) return; any = true;
      var p = G.priceOf(k), mu = G.mult(k), tr = mu > 1.07 ? '<b class="up">↑</b>' : mu < 0.93 ? '<b class="dn">↓</b>' : '';
      html += '<li>' + G.resIcon(k) + '<span class="nm">' + G.RES[k].name + ' <i>' + r.n + ' шт., ' + G.qualityWord(r.q) + '</i></span><span class="pr">' + tr + p + ' коп.</span>' +
        '<button class="btn small" data-sell="' + k + '">Продать</button>' + (r.n > 1 ? '<button class="btn small ghost" data-sellall="' + k + '">Все</button>' : '') + '</li>';
    });
    if (!any) html += '<li class="empty-note">Продать пока нечего.</li>';
    html += '</ul></section><section class="grp"><h2>Купить</h2><ul class="trade">';
    ['semya', 'krasnaya', 'marena', 'indigo', 'kvastsy'].forEach(function (k) {
      var p = G.buyPrice(k);
      html += '<li>' + G.resIcon(k) + '<span class="nm">' + G.RES[k].name + ' <i>' + ({ semya: '1 мера', krasnaya: '1 моток, покупной кумач', marena: '1 фунт, красная краска', indigo: '1 плитка, синяя краска', kvastsy: '1 фунт, протрава' }[k]) + '</i></span><span class="pr">' + p + ' коп.</span><button class="btn small" data-buy="' + k + '"' + (S.coins >= p ? '' : ' disabled') + '>Купить</button></li>';
    });
    html += '</ul></section>';
    var locked = G.PATTERNS.filter(function (p) { return !S.patterns[p.id]; });
    if (locked.length) {
      html += '<section class="grp"><h2>Образцы узоров</h2><p class="muted">Мастерицы из других сёл продают образцы — заправка ляжет в твой узорник.</p><div class="pgrid">';
      locked.forEach(function (p) {
        html += '<div class="pcard"><canvas class="thumb" data-pid="' + p.id + '"></canvas><b>' + esc(p.name) + '</b><button class="btn small" data-pbuy="' + p.id + '"' + (S.coins >= p.price ? '' : ' disabled') + '>' + p.price + ' коп.</button></div>';
      });
      html += '</div></section>';
    }
    var nb = G.BOARDS.filter(function (b) { return !S.boards[b.id]; });
    if (nb.length) {
      html += '<section class="grp"><h2>Набивные доски</h2><p class="muted">Резные доски для синей набойки. Одной доски хватает на всю жизнь.</p><div class="pgrid">';
      nb.forEach(function (b) {
        html += '<div class="pcard"><canvas class="thumb bthumb" data-bid="' + b.id + '"></canvas><b>' + esc(b.name) + '</b><button class="btn small" data-bbuy="' + b.id + '"' + (S.coins >= b.price ? '' : ' disabled') + '>' + b.price + ' коп.</button></div>';
      });
      html += '</div></section>';
    }
    var toolCard = function (k) {
      var t = G.TOOLS[k], price = k === 'zemlya' ? t.price + 25 * S.landBought : t.price;
      var owned = k !== 'zemlya' && S.tools[k];
      html += '<article class="job tool"><div class="job-main"><h3>' + t.name + '</h3><p>' + esc(t.text) + '</p></div><div class="job-act">' +
        (owned ? '<span class="ok">есть</span>' : '<button class="btn" data-tool="' + k + '"' + (S.coins >= price ? '' : ' disabled') + '>' + price + ' коп.</button>') + '</div></article>';
    };
    html += '<section class="grp"><h2>Для хозяйства</h2>';
    Object.keys(G.TOOLS).filter(function (k) { return !G.TOOLS[k].up; }).forEach(toolCard);
    html += '</section><section class="grp"><h2>Улучшения</h2><p class="muted">Покупаются один раз и работают всегда.</p>';
    Object.keys(G.TOOLS).filter(function (k) { return G.TOOLS[k].up; }).forEach(toolCard);
    html += '</section>';
    return html;
  }

  function render() {
    header();
    var v = $('view'), S = G.S;
    var html = view === 'yard' ? yardView() : view === 'barn' ? barnView() : view === 'orders' ? ordersView() : view === 'chest' ? chestView() : view === 'book' ? bookView() : view === 'patterns' ? patternsView() : fairView();
    v.innerHTML = html;
    if (view === 'yard') { var cv = $('scene'); if (cv) G.drawScene(cv); }
    if (view === 'patterns' || view === 'fair') drawThumbs();
    if (view === 'chest') { var iz = $('izba'); if (iz) drawIzba(iz); }
    v.dataset.view = view;
  }
  G.render = render;

  function go(v) { view = v; render(); $('view').scrollTop = 0; window.scrollTo(0, 0); }

  /* ---------- Клики ---------- */
  function onClick(e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) return;
    var S = G.S, d = b.dataset;
    G.audio();
    if (d.v) { go(d.v); return; }
    if (d.go) { go(d.go); return; }
    if (d.heir) { heirModal(); return; }
    if (d.over) { overModal(); return; }
    if ((d.job || d.quick || d.extra || d.helper || d.standing || d.order || d.chest || d.sell || d.sellall || d.buy || d.tool || d.wed) && (S.over || (S.family && S.family.pendingHeir))) {
      if (S.over) overModal(); else heirModal();
      return;
    }
    if (d.job || d.quick) {
      var job = JOBS.filter(function (j) { return j.id === (d.job || d.quick); })[0];
      if (job && !job.avail(S) && !heroBlock(job)) job.run(job, !!d.quick);
      return;
    }
    if (d.extra) { var jx = JOBS.filter(function (j) { return j.id === d.extra; })[0]; jx.extra().fn(); return; }
    if (d.wpat || d.wcol || d.wcol2) {
      if (!WS) return;
      if (d.wpat) WS.pat = d.wpat;
      if (d.wcol) { if (WS.c2 === WS.c1) WS.c2 = d.wcol; WS.c1 = d.wcol; }
      if (d.wcol2) WS.c2 = d.wcol2;
      updateSetup(); return;
    }
    if (d.lpat || d.lc1 || d.lc2) {
      if (!LS) return;
      if (d.lpat) LS.pat = d.lpat;
      if (d.lc1) LS.c1 = d.lc1;
      if (d.lc2) LS.c2 = d.lc2;
      updateLace(); return;
    }
    if (d.pkind || d.pc1 || d.pc2 || d.pw) {
      if (!PS) return;
      if (d.pkind) PS.kind = d.pkind;
      if (d.pc1) PS.c1 = d.pc1;
      if (d.pc2) PS.c2 = d.pc2;
      if (d.pw) PS.w = +d.pw;
      updatePestr(); return;
    }
    if (d.helper) { helperPick(d.helper); return; }
    if (d.standing) { standingPick(d.standing); return; }
    if (d.life) { lifeModal(); return; }
    if (d.tree) { treeModal(); return; }
    if (d.wed) { wedModal(d.wed); return; }
    if (d.leave) { leaveModal(d.leave); return; }
    if (d.retire) { var rk = G.findKid(d.retire); if (rk && !G.retireBlock(rk)) retireModal(rk); return; }
    if (d.heirpick) { var hk = G.findKid(d.heirpick), FF = G.S.family; if (hk) { FF.heirPick = FF.heirPick === hk.id ? null : hk.id; G.save(); render(); if (FF.heirPick) G.modal('<h2>Наследница — ' + esc(hk.name) + '</h2><p>' + esc(G.HEIR_SAY(hk)) + '</p><p class="muted">Когда тебя не станет, ' + esc(hk.name) + ' первой будет в списке наследниц. ' + esc(G.COND[G.PATRON[hk.half].cond].card) + '</p>', [{ label: 'Хорошо' }]); } return; }
    if (d.dowry) { dowryModal(d.dowry); return; }
    if (d.dfirst) {
      var DF = G.S.family; DF.dowryFirst = DF.dowryFirst === false;
      var dn = DF.dowryFirst ? G.dowryAuto() : 0;
      G.toast(DF.dowryFirst ? 'Приданое прежде всего: готовое сразу ляжет в сундуки' + (dn ? ' (уложено ' + dn + ')' : '') : 'Приданое — вручную, через «Сундук»');
      G.save(); render(); return;
    }
    if (d.dall) { var da = G.findKid(d.dall); if (da && G.dowryAuto(da)) { G.sfx('good'); G.save(); render(); } dowryModal(d.dall); return; }
    if (d.dput) {
      var dp = d.dput.split(':'), dk = G.findKid(dp[0]);
      if (dk && G.putDowry(dk, dp[1])) { G.sfx('good'); G.save(); render(); dowryModal(dk.id); }
      return;
    }
    if (d.bbuy) {
      var bd = G.BOARDS.filter(function (x) { return x.id === d.bbuy; })[0];
      if (bd && S.coins >= bd.price) { S.coins -= bd.price; S.boards[bd.id] = true; S.tools.doska = true; G.sfx('coin'); G.toast('Доска «' + bd.name + '» куплена'); G.save(); render(); }
      return;
    }
    if (d.emot || d.ecol || d.ecol2 || d.ecloth) {
      if (!ES) return;
      if (d.emot) ES.mot = d.emot;
      if (d.ecol) ES.c1 = d.ecol;
      if (d.ecol2) ES.c2 = d.ecol2;
      if (d.ecloth) ES.cloth = d.ecloth;
      updateEmb(); return;
    }
    if (d.ed) { var pr = d.ed.split(':'); ED.motif[+pr[0]] = +pr[1]; keepName(); render(); return; }
    if (d.edadd) { if (ED.motif.length < 12) ED.motif.push(ED.motif[ED.motif.length - 1]); keepName(); render(); return; }
    if (d.eddel) { if (ED.motif.length > 2) ED.motif.pop(); keepName(); render(); return; }
    if (d.edsave) {
      keepName();
      var nm = ED.name.trim() || ('Мой узор ' + (S.custom.length + 1));
      S.custom.push({ id: 'c' + Date.now().toString(36), name: nm, motif: ED.motif.slice() });
      ED.name = ''; G.unlock('zapravka'); G.save(); G.sfx('good'); G.toast('Узор «' + nm + '» записан в узорник'); render(); return;
    }
    if (d.cdel) { S.custom = S.custom.filter(function (p) { return p.id !== d.cdel; }); G.save(); render(); return; }
    if (d.pbuy) {
      var pp = G.PATTERNS.filter(function (x) { return x.id === d.pbuy; })[0];
      if (pp && S.coins >= pp.price) { S.coins -= pp.price; S.patterns[pp.id] = true; G.sfx('coin'); G.toast('Образец «' + pp.name + '» — в узорнике'); G.save(); render(); }
      return;
    }
    if (d.sell || d.sellall) {
      var k = d.sell || d.sellall, n = d.sellall ? G.cnt(k) : 1, p = G.priceOf(k);
      G.take(k, n); S.coins += p * n; S.stats.sold += n;
      G.sfx('coin'); G.toast('Продано: ' + G.RES[k].name.toLowerCase() + ' × ' + n + ' — ' + G.kop(p * n));
      G.save(); render(); return;
    }
    if (d.buy) {
      var bp = G.buyPrice(d.buy);
      if (S.coins >= bp) { S.coins -= bp; G.add(d.buy, 1, d.buy === 'semya' ? 0.75 : 0.8); if (d.buy === 'krasnaya') G.unlock('kumach'); G.sfx('coin'); G.save(); render(); }
      return;
    }
    if (d.tool) {
      var t = G.TOOLS[d.tool], price = d.tool === 'zemlya' ? t.price + 25 * S.landBought : t.price;
      if (S.coins < price) return;
      S.coins -= price;
      if (d.tool === 'zemlya') { S.field.strips++; S.landBought++; }
      else S.tools[d.tool] = true;
      if (d.tool === 'samopryalka') G.unlock('samopryalka');
      if (d.tool === 'valik') G.unlock('kruzhevo');
      G.sfx('coin'); G.toast('Куплено: ' + t.name.toLowerCase());
      G.save(); render(); return;
    }
    if (d.order) {
      var o = S.orders.filter(function (x) { return x.id === +d.order; })[0];
      if (!o || !canFulfil(o)) return;
      Object.keys(o.need).forEach(function (r) { G.take(r, o.need[r]); });
      S.coins += o.reward; S.stats.orders++;
      S.orders = S.orders.filter(function (x) { return x !== o; });
      G.sfx('coin'); G.toast(o.who + ' благодарит. Получено ' + G.kop(o.reward) + '.');
      G.save(); render(); return;
    }
    if (d.chest) {
      var ck = d.chest;
      var chp = chapter();
      if (chp && G.cnt(ck) && (S.goal[ck] || 0) < chp.goal[ck]) {
        G.take(ck, 1); S.goal[ck] = (S.goal[ck] || 0) + 1;
        if (S.chapter === 0) { S.chest[ck] = S.goal[ck]; G.unlock('pridanoe'); }
        G.sfx('good'); G.save(); render(); checkFinish();
      }
      return;
    }
  }

  function keepName() { var i = document.getElementById('edname'); if (i) ED.name = i.value; }

  function checkFinish() {
    var S = G.S, ch = chapter();
    if (S.family && S.family.pendingHeir) { if (!AP.on) heirModal(); return; }
    if (S.over) { if (!AP.on && !S.over.seen) { S.over.seen = true; G.save(); overModal(); } return; }
    if (!ch) return;
    var done = Object.keys(ch.goal).every(function (k) { return (S.goal[k] || 0) >= ch.goal[k]; });
    if (!done) return;
    var r = ch.reward || {}, got = [];
    if (r.strips) { S.field.strips += r.strips; got.push('полоса земли'); }
    if (r.tool) {
      if (!S.tools[r.tool]) { S.tools[r.tool] = true; got.push(G.TOOLS[r.tool].name.toLowerCase()); if (r.tool === 'samopryalka') G.unlock('samopryalka'); }
      else if (r.coins) { S.coins += r.coins; got.push(G.kop(r.coins)); }
    } else if (r.coins) { S.coins += r.coins; got.push(G.kop(r.coins)); }
    if (ch.id === 'pridanoe') { S.finished = true; S.family.wedAbs = S.abs; S.family.log.push({ y: S.year, t: 'Свадьба: ты вышла замуж' }); }
    if (ch.id === 'uchenitsa') G.unlock('uchenie');
    S.chapter++; S.goal = {};
    var newHelper = S.chapter >= 3 && !S.grunya;
    if (newHelper) S.grunya = G.newGrunya();
    G.save(); render();
    var next = chapter();
    var html = '<h2>Глава пройдена: ' + esc(ch.title) + '</h2><p>' + esc(ch.done) + '</p>' + (got.length ? '<p><b>Получено:</b> ' + esc(got.join(', ')) + '.</p>' : '') +
      (newHelper ? '<p><b>Соседская девочка Груня</b> теперь приходит помогать. Во дворе появилась её карточка: давай ей простую работу — она делает её сама, не тратя твоих дней.</p>' : '');
    if (!next) {
      html += '<p>Это был весь путь — от первой горсти семени до ученицы, которой ты передала ремесло. За ' + S.year + ' ' + G.plural(S.year, 'год', 'года', 'лет') + ' соткано кусков: ' + S.stats.woven + ', напрядено мотков: ' + S.stats.spun + ', выполнено заказов: ' + S.stats.orders + '.</p><p>Хозяйство остаётся твоим — можно играть дальше.</p>';
      G.modal(html, [{ label: 'Продолжить' }]);
    } else {
      G.modal(html, [{ label: 'Дальше', fn: chapterIntro }]);
    }
  }
  function chapterIntro() {
    var S = G.S, ch = chapter();
    S.seenChapter = S.chapter; G.save();
    if (!ch) return;
    var need = Object.keys(ch.goal).map(function (k) { return ch.goal[k] + ' — ' + G.RES[k].name.toLowerCase(); }).join(', ');
    G.modal('<h2>Глава ' + (S.chapter + 1) + '. ' + esc(ch.title) + '</h2><p>' + esc(ch.intro) + '</p><p><b>Нужно:</b> ' + esc(need) + '.</p>' +
      (ch.rewardText ? '<p class="muted">Награда: ' + esc(ch.rewardText) + '.</p>' : ''), [{ label: 'За работу' }]);
  }

  /* ---------- Наследница и конец рода ---------- */
  function retireModal(k) {
    var a = G.kidAge(k);
    G.modal('<h2>Передать дом</h2><p>Отдать ключи от дома при жизни? Примет их ' + esc(k.name) + ' (' + esc(G.rel(k)) + ', ' + G.ageWord(a) + ').</p><p class="muted">Хозяйкой — «ты» — станет она: её дети, её беременности, её мастерство, её муж' + (k.married || (k.wife !== undefined && k.wife !== null) ? '' : ' (пока не замужем — посватают)') + '. Ты уйдёшь на покой: будешь жить в доме, ворчать и помогать советом, пока не придёт твой час. Твои перемены, заговоры и беременности уйдут вместе с тобой. Вернуть хозяйство назад нельзя.</p>',
      [{ label: 'Передать дом', fn: function () {
        var hhalf = k.half, r = G.retire(k);
        G.save(); view = 'yard'; render();
        G.modal('<h2>Хозяйка — ' + esc(r.name) + '</h2><p>' + esc(r.say) + '</p><p>' + esc(r.name) + ' (' + esc(r.rel) + ' прежней хозяйки) приняла дом' + (r.married && !r.inHouse ? ' и вернулась в него с мужем' : '') + '. Ей ' + G.ageWord(r.age) + '.' + (r.split ? ' Женатая родня по обычаю поделилась: ' + r.split + ' ' + G.plural(r.split, 'семья ушла', 'семьи ушли', 'семей ушли') + ' своими дворами.' : '') + '</p>' +
          (hhalf && G.HALF_HERO[hhalf] ? '<p>' + esc(G.HALF_HERO[hhalf].take) + '</p>' : '') +
          '<p class="muted">' + esc(cap1((r.word + ' ' + r.oldName).trim())) + ' — на покое, в доме. Иногда она будет говорить с тобой; в «Роде» записано, что она передала дом при жизни.</p>', [{ label: 'Продолжить род', fn: checkFinish }]);
      } }, { label: 'Не сейчас', cls: 'ghost' }]);
  }
  function heirModal() {
    var S = G.S, F = S.family, hs = G.heirs();
    if (!F.pendingHeir) return;
    if (!hs.length) { F.pendingHeir = false; S.over = { y: S.year }; G.save(); return overModal(); }
    var line = function (k) {
      var a = G.kidAge(k), where;
      if (k.married) {
        var gk = G.childrenOf(k.id).filter(function (c) { return !c.dead && c.away && G.kidAge(c) < 18; }).length;
        where = 'замужем, живёт своей семьёй; вернётся в дом с мужем-примаком' + (gk ? ' и детьми (' + gk + ')' : '');
      } else if (k.wife !== undefined && k.wife !== null) where = 'замужем здесь же, в доме, — муж ' + G.P(k.wife).name;
      else if (k.away) where = a >= 16 ? 'живёт в семье матери, не замужем; переедет в дом' : 'живёт в семье матери; переедет в дом и вырастет при родне';
      else where = a >= G.KID_WORK_AGE ? 'не замужем, умение ' + G.qualityWord(k.skill).toLowerCase() + ', сделано дел ' + k.done : 'ещё мала — вырастет при родне';
      return '<li><b>' + esc(k.name) + '</b>, ' + esc(G.rel(k)) + ', ' + G.ageWord(a) + ' — ' + esc(where) + (k.cond && k.cond.length ? '; <i>' + esc(G.condWords(k)) + '</i>' : '') + (k.mutLine ? '; <b class="warn">' + esc(G.mutLineWord(k)) + '</b>' : '') + '</li>';
    };
    G.modal('<h2>Кому принять дом?</h2><p>Хозяйство, снасти, земля, запасы и летопись переходят к дочери или внучке — выбирай любую. Её умение в деле будет таким, как она научилась, помогая по дому, — и немного от умения покойной.</p><ul class="lifelog">' + hs.map(line).join('') + '</ul>' +
      '<p class="muted">Остальные останутся в доме роднёй — кто кем ей приходится, пересчитается само; сундуки девушек останутся за ними.</p>',
      hs.map(function (k) { return { label: k.name + ', ' + G.rel(k) + ', ' + G.ageWord(G.kidAge(k)) + (k.mutLine ? ' · ' + G.MUT[k.mutLine].name.toLowerCase() : ''), fn: function () {
        var hhalf = k.half, r = G.succeed(k);
        G.save(); view = 'yard'; render();
        G.modal('<h2>Хозяйка — ' + esc(r.name) + '</h2><p>' + esc(r.name) + ' (' + esc(r.rel) + ' покойной) приняла дом' + (r.married && !r.inHouse ? ' и вернулась в него с мужем' + (r.kids ? ' и ' + (r.kids === 1 ? 'ребёнком' : 'детьми (' + r.kids + ')') : '') : r.kids ? ' и привела детей (' + r.kids + ')' : '') + '. Ей ' + G.ageWord(r.age) + '.' + (r.grown ? ' Взрослые её дети (' + r.grown + ') остались своими семьями.' : '') + (r.split ? ' Женатая родня — братья, дядья, кузены — по обычаю поделилась: ' + r.split + ' ' + G.plural(r.split, 'семья ушла', 'семьи ушли', 'семей ушли') + ' своими дворами.' : '') + '</p>' +
          (r.married ? '<p>Теперь она — «ты»: её дети, её беременности, её мастерство.</p>' : '<p>Пока она не замужем. ' + (r.age >= G.BRIDE_AGE ? 'На ближайший Покров придут сваты.' : 'Как исполнится шестнадцать, на Покров придут сваты.') + ' Жених пойдёт к ней в дом примаком.</p>') +
          (hhalf && G.HALF_HERO[hhalf] ? '<p>' + esc(G.HALF_HERO[hhalf].take) + '</p>' : '') + '<p class="muted">Прошлые хозяйки — в «Жизни героини», в разделе «Род», и на родословном древе.</p>', [{ label: 'Продолжить род', fn: checkFinish }]);
      } }; }));
  }
  function dynastyHtml() {
    var S = G.S, d = S.dynasty || [];
    if (!d.length) return '';
    return '<h3 class="lh">Род</h3><table class="life">' + d.map(function (h) {
      return '<tr><td>' + h.gen + '-е колено: ' + esc(h.name.charAt(0).toUpperCase() + h.name.slice(1)) + '<small>' + (h.retired ? 'передала дом при жизни, на ' : 'умерла на ') + (h.age + 1) + '-м году, в ' + h.y + '-м году хозяйства</small></td><td>детей ' + h.kids + (h.dead ? ', умерло ' + h.dead : '') + (h.grand ? ', внуков ' + h.grand : '') + '</td></tr>';
    }).join('') + '</table>';
  }
  function overModal() {
    var S = G.S;
    G.modal('<h2>Род пресёкся</h2><p>Дочерей, чтобы принять дом, не осталось. Изба опустела; землю взяла община, снасти разошлись по соседям.</p>' +
      '<p>Хозяйство продержалось ' + G.ageWord(S.year) + '. Соткано кусков: ' + S.stats.woven + ', напрядено мотков: ' + S.stats.spun + ', выполнено заказов: ' + S.stats.orders + '.</p>' + dynastyHtml(),
      [{ label: 'Начать заново', fn: function () { G.resetSave(); G.save(); view = 'yard'; render(); intro(); } }, { label: 'Летопись жизни', cls: 'ghost', fn: lifeModal }, { label: 'Родословное древо', cls: 'ghost', fn: treeModal }]);
  }

  /* ---------- Жизнь героини: вся статистика ---------- */
  function lifeModal() {
    var S = G.S, F = S.family, L = G.life(), st = S.stats, YD = G.YEAR_DAYS;
    var tr = function (nm, v, note) { return '<tr><td>' + esc(nm) + (note ? '<small>' + esc(note) + '</small>' : '') + '</td><td>' + v + '</td></tr>'; };
    var tbl = function (title, rows) { rows = rows.filter(Boolean).join(''); return rows ? '<h3 class="lh">' + esc(title) + '</h3><table class="life">' + rows + '</table>' : ''; };
    var plu = function (n, a, b, c) { return n + ' ' + G.plural(n, a, b, c); };
    var kidAgeW = function (k) { var a = G.kidAge(k); return a < 1 ? 'до года' : G.ageWord(a); };
    var age = G.heroAge(), kids = G.ownKids(), sons = kids.filter(function (k) { return k.sex === 'm'; }).length, home = G.kidHome().length;
    var wed = kids.filter(function (k) { return k.married; }).length;
    var wedYears = F.wedAbs !== undefined ? Math.floor((S.abs - F.wedAbs) / YD) : null;
    var html = '<h2>Жизнь героини' + (F.name ? ': ' + esc(F.name) : '') + '</h2>';
    var died = kids.filter(function (k) { return k.dead; });
    html += tbl('Годы', [
      tr('Возраст', G.ageWord(age)),
      tr('Год в хозяйстве', S.year),
      tr('Замужем', G.married() ? (wedYears !== null ? (wedYears ? G.ageWord(wedYears) : 'первый год') : 'да') : 'нет — копит приданое'),
      tr('Сейчас', F.preg && F.preg.known ? 'в тягости, ' + G.pregMonth() + '-й месяц' : G.weakLeft() ? 'оправляется после многоплодных родов' : F.post > 0 ? 'оправляется после родов' : 'здорова')
    ]);
    if (G.married()) {
      var oldest = kids[0], youngest = kids[kids.length - 1];
      html += tbl('Дети и беременности', [
        tr('Детей рождено', kids.length, kids.length ? 'сыновей ' + sons + ', дочерей ' + (kids.length - sons) : ''),
        tr('Родов', L.births, [L.twins ? 'двоен: ' + L.twins : '', L.triplets ? 'троен: ' + L.triplets : '', L.quads ? 'четверен: ' + L.quads : '', L.affairKids ? 'не от мужа: ' + L.affairKids : '', L.hard ? 'трудных: ' + L.hard : ''].filter(Boolean).join(', ')),
        tr('Беременностей', L.pregs, F.preg && !F.preg.known ? 'учтена и та, о которой ты ещё не знаешь' : ''),
        tr('Не доношено', F.losses || 0, F.losses ? 'из них замечено: ' + (L.lossSeen || 0) + ', остальные — на раннем сроке' : ''),
        L.pregs ? tr('Доношено', Math.round(L.births / Math.max(1, L.pregs - (F.preg ? 1 : 0)) * 100) + '%') : '',
        died.length ? tr('Умерло детей', died.length, died.filter(function (k) { return k.dead.age < 5; }).length + ' — до пяти лет') : '',
        tr('Живут дома', home),
        wed ? tr('Выданы замуж', wed) : '',
        G.grandTotal() ? tr('Внуков', G.grandTotal()) : '',
        oldest ? tr('Старший — младший', esc(oldest.name) + ' (' + kidAgeW(oldest) + ')' + (youngest !== oldest ? ' — ' + esc(youngest.name) + ' (' + kidAgeW(youngest) + ')' : '')) : ''
      ]);
      html += tbl('Повитуха и молитва', [
        tr('Визитов к повитухе', L.mw),
        L.potion ? tr('Сохранных зелий', L.potion) : '',
        L.sexAm ? tr('Оберегов на сына или дочь', L.sexAm) : '',
        L.multiAm ? tr('Оберегов на двойню или тройню', L.multiAm) : '',
        L.haste ? tr('Заговоров на скорое чадородие', L.haste) : '',
        L.svc ? tr('Нашёптываний на двойню-тройню', L.svc) : '',
        F.mut && F.mut.stage ? tr('Перемена от ведуньи', G.mutName(), G.mutLayers().map(function (m) { return m.stage; }).join(' + ') + ' из 5') : '',
        L.hybPain ? tr('Ломок второй перемены', L.hybPain) : '',
        L.chasedMw ? tr('Прогоняла повитуха', L.chasedMw) : '',
        L.cursed ? tr('Проклятий по просьбе', L.cursed, 'ведунья заплатила ' + G.kop(L.cursePay || 0)) : '',
        L.wombBirths ? tr('Родов из других гнёзд', L.wombBirths) : '',
        L.lifeGiven ? tr('Лет жизни вернула четвёртая перемена', L.lifeGiven) : '',
        L.chasedChurch ? tr('Выгоняли из церкви', L.chasedChurch) : '',
        L.kittens ? tr('Котят родила', L.kittens) : '',
        L.noGapBirths ? tr('Родов без перерыва', L.noGapBirths) : '',
        L.leftKids ? tr('Детей перемены отдала', L.leftKids) : '',
        L.lifeCut ? tr('Отдано ведунье лет жизни', L.lifeCut, 'за продлённое чадородие') : '',
        L.affairs ? tr('Измен мужу', L.affairs, L.affairsWomb ? 'по зову утробы: ' + L.affairsWomb : '') : '',
        L.affairsSeen ? tr('Муж догадывался', L.affairsSeen) : '',
        tr('Отдано повитухе', G.kop(L.mwCoins)),
        tr('Свечей в церкви', L.church),
        L.palomnik ? tr('Богомолий', L.palomnik) : '',
        L.prayCoins ? tr('Отдано на свечи и молебны', G.kop(L.prayCoins)) : ''
      ]);
    }
    var made = 0; Object.keys(S.museum || {}).forEach(function (k) { made += S.museum[k].n || 0; });
    var exp = Object.keys(S.exp || {}).map(function (id) { return { j: jobById(id), n: S.exp[id] }; }).filter(function (x) { return x.j; })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, 5);
    html += tbl('Ремесло', [
      tr('Напрядено мотков', st.spun), tr('Соткано кусков', st.woven), made ? tr('Вещей в сундуке мастерства', made) : '',
      tr('Продано на ярмарке', st.sold), tr('Выполнено заказов', st.orders), tr('Денег сейчас', G.kop(S.coins))
    ].concat(exp.map(function (x) { return tr(x.j.title, plu(x.n, 'раз', 'раза', 'раз'), G.mastery(x.j.id).word); })));
    if (kids.length) {
      html += '<h3 class="lh">Дети поимённо</h3><table class="life">' + kids.map(function (k) {
        if (k.dead) return '<tr><td>† ' + esc(k.name) + '<small>' + (k.dead.age < 1 ? 'младенцем' : esc(G.ageWord(k.dead.age))) + ', ' + k.dead.y + '-й год</small></td><td>' + esc(k.dead.cause) + '</td></tr>';
        var a = G.kidAge(k), what = (k.cond && k.cond.length ? G.condWords(k) + '; ' : '') + (k.married ? 'замужем' + (k.grand ? ', детей ' + k.grand : '') : k.spouse !== undefined ? 'женат' : a >= G.KID_WORK_AGE ? 'умение ' + G.qualityWord(k.skill).toLowerCase() + ', дел ' + k.done : a < 1 ? 'в люльке' : 'мал' + (k.sex === 'f' ? 'а' : '') + ' ещё');
        return '<tr><td>' + (k.sex === 'f' ? '♀ ' : '♂ ') + esc(k.name) + '<small>' + esc(kidAgeW(k)) + '</small></td><td>' + esc(what) + '</td></tr>';
      }).join('') + '</table>';
    }
    html += dynastyHtml();
    if (F.log && F.log.length) {
      html += '<h3 class="lh">Летопись семьи</h3><ul class="lifelog">' + F.log.map(function (e) { return '<li><b>' + e.y + '-й год.</b> ' + esc(e.t) + '</li>'; }).join('') + '</ul>';
    }
    G.modal(html, [{ label: 'Закрыть' }, { label: 'Родословное древо', cls: 'ghost', fn: treeModal }]);
  }

  /* ---------- Родословное древо ---------- */
  var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];
  function tName(p) { return p.name ? cap1(p.name) : p.hero === 1 ? 'Первая' : 'Ты'; }
  function tAge(p) {
    if (p.retired && !p.retired.died) return 'на покое, ' + G.ageWord(Math.floor((G.S.abs - p.retired.born) / G.YEAR_DAYS));
    if (p.dead) return '† ' + (p.dead.age < 1 ? 'младенцем' : G.ageWord(p.dead.age));
    if (p.id !== G.S.family.heroId && G.kidAge(p) < 1) return 'до года';
    return G.ageWord(p.id === G.S.family.heroId ? G.heroAge() : G.kidAge(p));
  }
  function tNote(p, asWife) {
    var F = G.S.family;
    if (p.hero) return p.id === F.heroId ? 'хозяйка' : 'была хозяйкой';
    if (asWife) return (p.sex === 'm' ? 'муж' : 'жена') + (p.par !== undefined ? ', родня' : '');
    if (p.cond && p.cond.length) return G.condWords({ sex: p.sex, cond: [p.cond[0]] });
    if (p.married) return 'замужем';
    if (p.wife !== undefined && p.wife !== null) return 'замужем за родней';
    if (p.away) return p.spouse !== undefined ? 'своим двором' : 'не в доме';
    var by = G.yearOf(p.born);
    return by >= 1 ? 'р. в ' + by + '-м' : 'р. до хозяйства';
  }
  function treeSvg(root) {
    var F = G.S.family, NW = 88, NH = 54, GX = 6, GY = 44, GUT = 28, PAD = 10, boxes = [], lines = '', info = [], maxD = 0;
    var unit = function (n) { return NW * (1 + n.wives.length) + GX * n.wives.length; };
    var width = function (n) {
      n.kids.forEach(width);
      n.cw = n.kids.reduce(function (a, c) { return a + c.w; }, 0) + GX * Math.max(0, n.kids.length - 1);
      n.w = Math.max(unit(n), n.cw);
    };
    var place = function (n, left, d) {
      var u = unit(n);
      n.d = d; maxD = Math.max(maxD, d);
      if (n.kids.length) {
        var x = left + (n.w - n.cw) / 2;
        n.kids.forEach(function (c) { place(c, x, d + 1); x += c.w + GX; });
        var mid = (n.kids[0].cx + n.kids[n.kids.length - 1].cx) / 2;
        n.ux = G.clamp(mid - u / 2, left, left + n.w - u);
      } else n.ux = left + (n.w - u) / 2;
      n.cx = n.ux + NW / 2; n.jx = n.ux + u / 2;
    };
    width(root); place(root, GUT + PAD, 0);
    var Y = function (d) { return PAD + d * (NH + GY); };
    var box = function (p, x, y, asWife) {
      var cls = 'tn ' + (p.sex === 'f' ? 'f' : 'm') + (p.hero ? ' hero' : '') + (p.id === F.heroId ? ' cur' : '') + (p.dead ? ' dead' : '') + (p.away || p.married ? ' away' : '') +
        (G.hasCond(p, 'alb') ? ' alb' : p.cond && p.cond.length ? ' sick' : '') + (asWife ? ' wife' : '');
      info.push(G.personInfo(p));
      boxes.push('<g class="' + cls + '" data-t="' + (info.length - 1) + '"><rect x="' + x + '" y="' + y + '" width="' + NW + '" height="' + NH + '" rx="6"/>' +
        '<text x="' + (x + NW / 2) + '" y="' + (y + 16) + '" class="t1">' + esc(tName(p)) + '</text>' +
        '<text x="' + (x + NW / 2) + '" y="' + (y + 31) + '" class="t2">' + esc(tAge(p)) + '</text>' +
        '<text x="' + (x + NW / 2) + '" y="' + (y + 45) + '" class="t3">' + esc(tNote(p, asWife)) + '</text>' +
        (p.cond && p.cond.length ? '<circle cx="' + (x + NW - 8) + '" cy="' + (y + 8) + '" r="4" class="cd"/>' : '') + '</g>');
    };
    var badge = function (n, x, y) { if (n) boxes.push('<text x="' + (x + NW / 2) + '" y="' + (y + NH + 13) + '" class="t4">+ ' + n + ' ' + G.plural(n, 'потомок', 'потомка', 'потомков') + '</text>'); };
    var draw = function (n) {
      var y = Y(n.d);
      box(n.p, n.ux, y, false);
      badge(n.hidden, n.ux, y);
      n.wives.forEach(function (w, i) {
        var wx = n.ux + (i + 1) * (NW + GX);
        lines += '<path class="tl wed" d="M' + (wx - GX) + ' ' + (y + NH / 2 - 2) + 'H' + wx + 'M' + (wx - GX) + ' ' + (y + NH / 2 + 2) + 'H' + wx + '"/>';
        box(w, wx, y, true);
      });
      if (n.kids.length) {
        var mid = y + NH + GY / 2, xs = n.kids.map(function (c) { return c.cx; });
        lines += '<path class="tl" d="M' + n.jx + ' ' + (y + NH) + 'V' + mid + 'M' + Math.min(n.jx, xs[0]) + ' ' + mid + 'H' + Math.max(n.jx, xs[xs.length - 1]) +
          xs.map(function (x) { return 'M' + x + ' ' + mid + 'V' + Y(n.d + 1); }).join('') + '"/>';
      }
      n.kids.forEach(draw);
    };
    draw(root);
    var gut = '';
    for (var d = 0; d <= maxD; d++) gut += '<text class="tg" x="' + (PAD + 4) + '" y="' + (Y(d) + NH / 2 + 5) + '">' + ROMAN[d] + '</text>';
    var W = Math.ceil(root.w + GUT + PAD * 2), H = (maxD + 1) * (NH + GY) - GY + PAD * 2;
    return { w: W, info: info, svg: '<svg class="tree" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg">' + lines + gut + boxes.join('') + '</svg>' };
  }
  var TREE_MODE = 'line';
  function treeModal(mode) {
    if (mode) TREE_MODE = mode;
    var F = G.S.family, root = G.tree(TREE_MODE), t = treeSvg(root);
    var blood = F.kids.filter(function (k) { return k.par !== undefined; }).concat(F.heroes.filter(function (h) { return h.par !== null; }));
    var dead = blood.filter(function (k) { return k.dead; }).length;
    var sick = F.kids.concat(F.heroes).filter(function (k) { return k.cond && k.cond.some(function (c) { return G.COND[c] && G.COND[c].born; }); });
    var alb = sick.filter(function (k) { return G.hasCond(k, 'alb'); }).length;
    var kinW = F.kids.filter(function (k) { return k.wife !== undefined && k.wife !== null && (k.par !== undefined || k.farInb); }).length;
    var html = '<h2>Родословное древо</h2>' +
      '<p class="muted">Колен: ' + (F.gen || 1) + '. В роду родилось ' + blood.length + ', живы ' + (blood.length - dead) + ', умерли ' + dead + '.' +
      (sick.length ? ' Хворых от рождения — ' + sick.length + (alb ? ', из них белых (альбиносов) — ' + alb : '') + '.' : '') + (kinW ? ' Браков в родстве — ' + kinW + '.' : '') + '</p>' +
      '<div class="treebar"><button class="btn ghost' + (TREE_MODE === 'line' ? ' on' : '') + '" data-tmode="line">Ветвь хозяйки</button><button class="btn ghost' + (TREE_MODE === 'all' ? ' on' : '') + '" data-tmode="all">Весь род</button></div>' +
      '<div class="treebar"><button class="btn ghost" data-zoom="fit">Целиком</button><button class="btn ghost" data-zoom="big">Крупно</button></div>' +
      '<div class="treebox">' + t.svg + '</div>' +
      '<p class="tlegend"><span class="lg f"></span>женщина <span class="lg m"></span>мужчина <span class="lg hero"></span>хозяйка <span class="lg dead"></span>умер(ла) <span class="lg away"></span>в чужой семье <span class="lg alb"></span>альбинос <i class="dot"></i>хворь</p>' +
      '<p id="tree-info" class="say">Нажми на человека — расскажу, кто он тебе. Двойная черта — муж и жена.</p>';
    G.modal(html, [{ label: 'Закрыть' }]);
    var box = document.querySelector('#modal-body .treebox');
    if (!box) return;
    box.addEventListener('click', function (e) {
      var g = e.target.closest ? e.target.closest('g[data-t]') : null;
      if (!g) return;
      box.querySelectorAll('g.sel').forEach(function (x) { x.classList.remove('sel'); });
      g.classList.add('sel');
      $('tree-info').innerHTML = t.info[+g.getAttribute('data-t')];
    });
    var zoom = function (fit) {
      box.classList.toggle('fit', fit);
      document.querySelectorAll('#modal-body [data-zoom]').forEach(function (b) { b.classList.toggle('on', (b.getAttribute('data-zoom') === 'fit') === fit); });
      if (fit) return;
      var cur = box.querySelector('g.cur');
      if (cur) {
        var r = cur.querySelector('rect');
        box.scrollLeft = Math.max(0, +r.getAttribute('x') + 44 - box.clientWidth / 2);
        box.scrollTop = Math.max(0, +r.getAttribute('y') + 27 - box.clientHeight / 2);
      }
    };
    document.querySelectorAll('#modal-body [data-zoom]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); zoom(b.getAttribute('data-zoom') === 'fit'); });
    });
    document.querySelectorAll('#modal-body [data-tmode]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); treeModal(b.getAttribute('data-tmode')); });
    });
    zoom(t.w * 0.55 <= box.clientWidth);
  }

  /* ======================================================================
     Автоигра: героиня (и помощники) сами делают самое выгодное дело.
     Мини-игр нет — качество как «без игры», по мастерству.
     ====================================================================== */
  var AP = { on: false, delay: 600, log: [] };
  var AP_SELL = ['kruzhevo', 'rubaha', 'skatert', 'rushnik', 'nabojka', 'beleno', 'pestryad', 'holst', 'verevka', 'maslo'];
  /* порядок покупок: кросна (рушники нужны для главы), земля — главное: больше льна — больше всего остального */
  var AP_TOOLS = ['krosna4', 'zemlya', 'valik', 'zemlya', 'greben', 'zemlya', 'samopryalka', 'motovilo', 'zemlya', 'myalka', 'trepalo', 'berdo', 'zemlya', 'kotel', 'loshad', 'banya', 'zemlya', 'zemlya', 'zemlya'];
  function apText(html) { var d = document.createElement('div'); d.innerHTML = html; return d; }
  /* окно во время автоигры: записать итог и нажать нужную кнопку */
  function apModal(html, btns) {
    if (html.indexOf('class="chip"') < 0) {
      var d = apText(html), hs = [].slice.call(d.querySelectorAll('h2')).map(function (h) { return h.textContent.trim(); }).filter(function (t) { return !/\?$/.test(t); });
      var outs = [].slice.call(d.querySelectorAll('ul.out li')).map(function (li) { return li.textContent.replace(/\s+/g, ' ').trim(); });
      if (outs.length) AP.cur.push((hs[0] || '') + ': ' + outs.join(', '));
      else if (hs.length && !/^(Меню|Автоигра)/.test(hs[0])) AP.cur.push(hs.join('; '));
    }
    if (!btns || !btns.length) return;
    if (++AP.depth > 60) return;
    var b = null;
    (AP.pref || []).some(function (p) { b = btns.filter(function (x) { return x.label.indexOf(p) === 0; })[0]; return !!b; });
    if (!b) b = btns.filter(function (x) { return !/Отмена/.test(x.label); })[0] || btns[0];
    if (b.fn) b.fn(); else helperReset();
  }
  function cnt(k) { return G.cnt(k); }
  function colorCount() { return G.COLORS.reduce(function (a, c) { return a + cnt(c); }, 0); }
  /* что нужно для главы, заказов и приданого дочерей */
  function apNeeds() {
    var S = G.S, n = {}, add = function (k, v) { if (v > 0) n[k] = (n[k] || 0) + v; };
    var ch = chapter();
    if (ch) Object.keys(ch.goal).forEach(function (k) { add(k, ch.goal[k] - (S.goal[k] || 0)); });
    S.orders.forEach(function (o) { Object.keys(o.need).forEach(function (k) { add(k, o.need[k]); }); });
    apBrides(2).forEach(function (k) { Object.keys(G.DOWRY_GOAL).forEach(function (r) { add(r, G.DOWRY_GOAL[r] - (k.dowry[r] || 0)); }); });
    return n;
  }
  /* девушки, кому копить приданое (early — сколько лет загодя), старшие — первыми */
  function apBrides(early) {
    var S = G.S;
    if (!S.family) return [];
    return G.kidHome().filter(function (k) { return k.sex === 'f' && (k.wife === undefined || k.wife === null) && G.kidAge(k) >= G.DOWRY_AGE - (early || 0) && !G.dowryCount(k).full; })
      .sort(function (a, b) { return a.born - b.born; });
  }
  /* чего не хватает на приданое — это главное дело автоигры после полевых работ */
  function apDowry() {
    var d = {}, any = false;
    apBrides(2).forEach(function (k) { Object.keys(G.DOWRY_GOAL).forEach(function (r) { var n = G.DOWRY_GOAL[r] - (k.dowry[r] || 0); if (n > 0) { d[r] = (d[r] || 0) + n; any = true; } }); });
    Object.keys(d).forEach(function (r) { d[r] = Math.max(0, d[r] - cnt(r)); if (!d[r]) delete d[r]; });
    return { d: d, any: Object.keys(d).length > 0 };
  }
  /* недостача с учётом того, что уже лежит, и сколько нужно сырья под неё */
  function apPlan() {
    var S = G.S, need = apNeeds(), d = {};
    Object.keys(need).forEach(function (k) { d[k] = Math.max(0, need[k] - cnt(k)); });
    var g = function (k) { return d[k] || 0; };
    var pol = g('polotno') + Math.max(0, g('beleno') - cnt('buchenoe')) + Math.max(0, g('rubaha') - cnt('beleno'));
    var tonk = g('tonkaya') + pol * 3 + g('rushnik') * 2 + g('skatert') * 3 + g('pestryad') * 2 + g('kruzhevo') * 2;
    var col = g('rushnik') + g('skatert') * 2 + g('rubaha') * 2 + g('pestryad');
    G.COLORS.forEach(function (c) { col += g(c); });
    var dw = apDowry();
    return { dow: dw.d, dowAny: dw.any, need: need, d: d, pol: pol, tonk: tonk, tonkShort: Math.max(0, tonk - cnt('tonkaya')), colShort: Math.max(0, col - colorCount()),
      tolst: Math.max(0, g('tolstaya') + g('holst') * 3 - cnt('tolstaya')), seedKeep: S.field.strips * 2 + 2 };
  }
  function seedShort() { var S = G.S; return S.field.strips * 2 - cnt('semya') - cnt('semyaO'); }
  function sellable(P) {
    var out = [];
    AP_SELL.forEach(function (k) { var n = cnt(k) - (P.need[k] || 0); if (n > 0) out.push({ k: k, n: n }); });
    var sx = cnt('semya') - P.seedKeep - 3; if (sx > 0) out.push({ k: 'semya', n: sx });
    var ox = cnt('ochyos') - 12; if (ox > 0 && !P.tolst) out.push({ k: 'ochyos', n: ox });
    return out;
  }
  function sellValue(P) { return sellable(P).reduce(function (a, x) { return a + G.priceOf(x.k) * x.n; }, 0); }
  function toolPrice(k) { var t = G.TOOLS[k]; return k === 'zemlya' ? t.price + 25 * G.S.landBought : t.price; }
  /* следующая снасть к покупке; owned/land — чтобы прикинуть покупку заранее */
  function nextTool(owned, land) {
    var S = G.S, seen = {}, l = 0;
    owned = owned || {}; land = land === undefined ? S.landBought : land;
    for (var i = 0; i < AP_TOOLS.length; i++) {
      var k = AP_TOOLS[i];
      if (k === 'zemlya') { l++; if (land >= l) continue; return k; }
      if (seen[k] || S.tools[k] || owned[k]) continue; seen[k] = 1;
      if (k === 'banya' && !G.married()) continue;
      return k;
    }
    return null;
  }
  /* змеиха насиживает: сама хозяйка в этот сезон работать не может (дети и помощники — могут) */
  function heroBlock(j) {
    var b = G.broodLeft && G.broodLeft();
    return b && j.id !== 'rest' ? 'Ты насиживаешь детей — ещё ' + G.days(b) + ' от них не отойдёшь.' : null;
  }
  /* ---------- оценка дел ---------- */
  function apScore(id, P, who) {
    var S = G.S, f = S.field, st = G.stage(), j = jobById(id);
    if (!j || j.avail(S) || (!who && heroBlock(j))) return null;
    var r = null;
    switch (id) {
      case 'sow': r = { s: 1000 }; break;
      case 'sortseed':
        if (cnt('semyaO') >= f.strips * 2 || AP.sorted === S.year * 4 + S.season) return null;
        r = { s: S.season === 0 && f.growth < 0 ? (S.day <= 6 ? 1005 : 0) : S.season === 3 ? 300 : 0 }; break;
      case 'weed': r = { s: 950 }; break;
      case 'pull': r = { s: st && (st.key === 'early' || st.key === 'yellow' || st.key === 'brown' || (S.season === 2 && S.day >= 9)) ? 1000 : 0 }; break;
      case 'ripple': r = { s: 800 }; break;
      case 'spread': r = { s: 850 }; break;
      case 'lift': var pr = S.stlan.prog; r = { s: pr >= 0.9 || (S.season === 3 && pr >= 0.7) ? 1000 : 0 }; break;
      case 'bleach': r = { s: P.dow.beleno ? 310 : P.d.beleno ? 210 : 104 }; break;
      case 'buck': r = { s: P.d.beleno && S.season !== 3 && S.season !== 0 && !cnt('buchenoe') ? (P.dow.beleno ? 305 : 205) : 0 }; break;
      case 'embroider': r = { s: P.d.rubaha ? 210 : (cnt('polotno') > P.pol ? 115 : 0) }; break;
      case 'lace':
        if (cnt('tonkaya') - P.tonk < 2 && !P.d.kruzhevo) return null;
        r = { s: P.d.kruzhevo ? 210 : 120 }; break;
      case 'weave':
        var w = apWeave(P); if (!w) return null; r = { s: w.s, pref: [w.label] }; break;
      case 'dye':
        r = { s: P.colShort ? 160 : 0 }; break;
      case 'gather':
        var hasDye = Object.keys(G.DYES).some(function (k) { return cnt(k); });
        r = { s: P.colShort && !hasDye ? 150 : 0 }; break;
      case 'spin':
        var ochy = P.tolst > 0 && cnt('ochyos') && !(P.tonkShort > 0 && cnt('kudel'));
        if (!cnt('kudel') && !ochy && cnt('ochyos') < 3) return null;
        r = { s: (cnt('kudel') ? 100 : 50) + (P.dowAny && (P.tonkShort || P.tolst) ? 200 : 0), pref: [ochy || !cnt('kudel') ? 'Очёс' : 'Кудель'] }; break;
      case 'hackle': r = { s: P.dowAny && (P.tonkShort || P.tolst) ? 290 : 90 }; break;
      case 'scutch': r = { s: P.dowAny && (P.tonkShort || P.tolst) ? 285 : 85 }; break;
      case 'break': r = { s: P.dowAny && (P.tonkShort || P.tolst) ? 280 : 80 }; break;
      case 'rope': r = { s: P.tolst ? 0 : cnt('ochyos') >= 6 ? 30 : 0 }; break;
      case 'oil': r = { s: cnt('semya') - P.seedKeep >= 3 ? 25 : 0 }; break;
      default: return null;
    }
    if (!r || r.s <= 0) return null;
    /* в тягости тяжёлое — себе дороже */
    if (!who && r.s < 700) { var pn = G.workPenalty(id); r.s *= pn.mult * pn.mult; }
    r.id = id;
    return r;
  }
  /* что ткать: сначала то, что нужно, потом самое доходное */
  function apWeave(P) {
    var S = G.S, ok = function (k) { return canWeave(k, S); };
    var tonkFree = cnt('tonkaya') - P.tonk;
    /* сперва — приданое */
    if (P.dow.rushnik && ok('rushnik')) return { s: 320, label: 'Рушник' };
    if (P.dow.holst && ok('holst')) return { s: 315, label: 'Холст' };
    if (P.dow.beleno && P.pol > 0 && ok('polotno')) return { s: 315, label: 'Полотно' };
    if (P.d.rushnik && ok('rushnik')) return { s: 220, label: 'Рушник' };
    if (P.d.skatert && ok('skatert')) return { s: 220, label: 'Скатерть' };
    if (P.pol > 0 && ok('polotno')) return { s: 215, label: 'Полотно' };
    if (P.d.holst && ok('holst')) return { s: 215, label: 'Холст' };
    if (P.d.pestryad && ok('pestryad')) return { s: 210, label: 'Пестрядь' };
    if (S.tools.valik && cnt('tonkaya') >= 2) return null; /* кружево выгоднее */
    if (tonkFree >= 2 && ok('rushnik')) return { s: 110, label: 'Рушник' };
    if (tonkFree >= 3 && ok('polotno')) return { s: 105, label: 'Полотно' };
    if (ok('holst') && cnt('tolstaya') >= 3) return { s: 60, label: 'Холст' };
    return null;
  }
  /* ярмарка: сначала прикинуть, что продать и что купить, — и ехать, только если есть зачем */
  function seedSeason() { var S = G.S; return S.season === 3 || S.season === 2 || (S.season === 0 && S.field.growth < 0); }
  function hasDyes() { return Object.keys(G.DYES).some(function (k) { return cnt(k); }); }
  function apTradePlan(P) {
    var S = G.S, pl = { sells: sellable(P), seeds: 0, red: 0, tools: [] };
    pl.sv = pl.sells.reduce(function (a, x) { return a + G.priceOf(x.k) * x.n; }, 0);
    var coins = S.coins + pl.sv, sp = G.buyPrice('semya'), kp = G.buyPrice('krasnaya');
    if (seedSeason() && seedShort() > 0) { pl.seeds = Math.min(seedShort(), Math.floor(coins / sp)); coins -= pl.seeds * sp; }
    if (P.colShort && !hasDyes() && cnt('tonkaya') < 3 + P.tonk) { pl.red = Math.max(0, Math.min(P.colShort, Math.floor((coins - 10) / kp))); coins -= pl.red * kp; }
    var owned = {}, land = S.landBought;
    for (var g = 0; g < 4; g++) {
      var t = nextTool(owned, land); if (!t) break;
      var tp = t === 'zemlya' ? G.TOOLS.zemlya.price + 25 * land : G.TOOLS[t].price;
      if (coins - tp < (t === 'krosna4' ? 12 : 30)) break;
      coins -= tp; pl.tools.push(t);
      if (t === 'zemlya') land++; else owned[t] = true;
    }
    return pl;
  }
  function apFairScore(P) {
    var pl = apTradePlan(P), s = 0;
    if (pl.seeds > 0 && G.S.season !== 2) s = 980;
    if (pl.tools.indexOf('krosna4') >= 0 && (P.d.rushnik || P.d.skatert)) s = Math.max(s, 400);
    if (pl.red > 0) s = Math.max(s, 170);
    if (pl.tools.length) s = Math.max(s, 90 + 10 * pl.tools.length);
    if (pl.sv >= 60) s = Math.max(s, 60 + pl.sv / 3);
    if (pl.seeds > 0) s = Math.max(s, 60);
    return s;
  }
  function apTrade(P) {
    var S = G.S, pl = apTradePlan(P), got = 0, sold = [], bought = [];
    pl.sells.forEach(function (x) { var p = G.priceOf(x.k); G.take(x.k, x.n); S.coins += p * x.n; got += p * x.n; S.stats.sold += x.n; sold.push(G.RES[x.k].name.toLowerCase() + ' ×' + x.n); });
    if (sold.length) AP.cur.push('Продано на ' + G.kop(got) + ': ' + sold.join(', '));
    var sp = G.buyPrice('semya');
    for (var i = 0; i < pl.seeds && S.coins >= sp; i++) { S.coins -= sp; G.add('semya', 1, 0.75); }
    if (pl.seeds) bought.push('семя ×' + pl.seeds);
    var kp = G.buyPrice('krasnaya');
    for (var r = 0; r < pl.red && S.coins >= kp; r++) { S.coins -= kp; G.add('krasnaya', 1, 0.8); }
    if (pl.red) { bought.push('красная нить ×' + pl.red); G.unlock('kumach'); }
    pl.tools.forEach(function (t) {
      var tp = toolPrice(t); if (S.coins < tp) return;
      S.coins -= tp;
      if (t === 'zemlya') { S.field.strips++; S.landBought++; } else S.tools[t] = true;
      if (t === 'samopryalka') G.unlock('samopryalka'); if (t === 'valik') G.unlock('kruzhevo');
      bought.push(G.TOOLS[t].name.toLowerCase());
    });
    if (bought.length) AP.cur.push('Куплено: ' + bought.join(', '));
  }
  /* бесплатные дела: сундук главы, заказы, приданое, муж на пашне, ярмарка на лошади */
  function apFree() {
    var S = G.S, ch = chapter(), chNeed = function (k) { return ch ? Math.max(0, ch.goal[k] - (S.goal[k] || 0)) : 0; } , put = [];
    /* приданое — прежде главы и заказов: старшим дочерям первым */
    apBrides(0).forEach(function (k) {
      Object.keys(G.DOWRY_GOAL).forEach(function (r) { while (cnt(r) && G.putDowry(k, r)) AP.cur.push('В сундук ' + G.gen(k.name) + ': ' + G.RES[r].name.toLowerCase()); });
    });
    if (ch) Object.keys(ch.goal).forEach(function (k) {
      while (cnt(k) && (S.goal[k] || 0) < ch.goal[k]) { G.take(k, 1); S.goal[k] = (S.goal[k] || 0) + 1; if (S.chapter === 0) { S.chest[k] = S.goal[k]; G.unlock('pridanoe'); } put.push(G.RES[k].name.toLowerCase()); }
    });
    if (put.length) { AP.cur.push('В сундук главы: ' + put.join(', ')); checkFinish(); ch = chapter(); }
    S.orders.slice().forEach(function (o) {
      if (!canFulfil(o)) return;
      if (!Object.keys(o.need).every(function (k) { return cnt(k) - o.need[k] >= chNeed(k); })) return;
      Object.keys(o.need).forEach(function (r) { G.take(r, o.need[r]); });
      S.coins += o.reward; S.stats.orders++;
      S.orders = S.orders.filter(function (x) { return x !== o; });
      AP.cur.push('Заказ: ' + o.who + ' — +' + G.kop(o.reward));
    });
    var sow = jobById('sow');
    if (!sow.avail(S) && husbandHelps()) { HUSBAND = true; sow.run(sow, true); }
    if (S.tools.loshad) { var P = apPlan(), pl = apTradePlan(P); if (pl.seeds || pl.red || pl.tools.length || pl.sv >= 30) { AP.cur.push('На лошади — на ярмарку'); apTrade(P); } }
  }
  /* помощники: каждому свободному — лучшее из его дел */
  function apHelpers() {
    var S = G.S, keys = S.grunya ? ['grunya'] : [];
    if (S.family) G.kidHelpers().forEach(function (k) { keys.push(String(k.id)); });
    keys.forEach(function (key) {
      var h = helperOf(key);
      if (!h || h.ref.busy > 0 || h.ref.standing) return;
      var P = apPlan(), best = null;
      h.jobs.forEach(function (id) { var r = apScore(id, P, h); if (r && (!best || r.s > best.s)) best = r; });
      if (!best) return;
      var j = jobById(best.id);
      AP.pref = best.pref; HELPER = true; WHO = h;
      if (best.id === 'sortseed') AP.sorted = S.year * 4 + S.season;
      j.run(j, true);
      HELPER = false; AP.pref = null;
    });
  }
  function apChoose() {
    var P = apPlan(), best = { id: 'rest', s: 1 };
    JOBS.forEach(function (j) { var r = apScore(j.id, P, null); if (r && r.s > best.s) best = r; });
    var fs = apFairScore(P);
    if (fs > best.s && !G.S.tools.loshad && !G.mutFairBlock() && !heroBlock(jobById('fair'))) best = { id: 'fair', s: fs };
    return best;
  }
  function apDo(c) {
    var j = jobById(c.id);
    if (c.id === 'fair') {
      var P = apPlan();
      j.run(j); view = 'yard';
      apTrade(P);
      return;
    }
    AP.pref = c.pref || null;
    if (c.id === 'sortseed') AP.sorted = G.S.year * 4 + G.S.season;
    j.run(j, true);
    AP.pref = null;
  }
  function apDate() { var S = G.S; return S.year + '-й год, ' + G.SEASONS[S.season].name.toLowerCase() + ', ' + S.day + '-й день'; }
  function apStep() {
    if (!AP.on) return;
    if (G.S.over || (G.S.family && G.S.family.pendingHeir)) return apStop('нужна наследница');
    G.deathNews.length = 0;
    var S = G.S, when = apDate();
    AP.depth = 0; AP.cur = [];
    try {
      apFree();
      apHelpers();
      var c = apChoose(), n0 = AP.cur.length;
      AP.last = c.id;
      apDo(c);
      if (AP.cur.length === n0 || c.id === 'rest') AP.cur.splice(n0, 0, c.id === 'rest' ? 'Отдых' : jobById(c.id).title);
    } catch (e) { AP.cur.push('Сбой: ' + e.message); AP.log.push({ when: when, what: AP.cur.join(' · ') }); return apStop('сбой'); }
    HELPER = false; HUSBAND = false; AP.pref = null;
    AP.log.push({ when: when, what: AP.cur.join(' · ') });
    if (G.deathNews.length) {
      if (AP.sleep) AP.news = AP.news.concat(G.deathNews.splice(0));
      else { G.save(); render(); return apStop('смерть в семье'); }
    }
    if (S.family && S.family.heartCall) {
      var hp = G.pauseEv.splice(0);
      G.save(); render(); AP.on = false; apBar();
      heartWitch(function () { G.closeModal(); AP.on = true; apBar(); AP.t = setTimeout(apStep, AP.delay); },
        '<p class="muted">' + (AP.sleep ? 'Сквозь колдовской сон' : 'Автоигра приостановлена') + ' — ' + esc(when) + '.</p>' + hp.map(function (e) { return '<p><b>' + esc(e.title) + '.</b> ' + e.text.map(esc).join(' ') + '</p>'; }).join(''));
      return;
    }
    /* автоигра и «сон» прерываются на роды, перемены и смерть своих детей — и можно продолжить */
    if (G.pauseEv.length && !AP.noPause && !(AP.until && S.abs >= AP.until)) {
      var pe = G.pauseEv.splice(0);
      G.save(); render(); apBar();
      AP.on = false;
      var left = AP.until ? AP.until - S.abs : 0;
      G.modal('<p class="muted">' + (AP.sleep ? 'Сквозь сон — ' + esc(when) + (left ? ', до пробуждения ещё ' + G.days(left) : '') : 'Автоигра приостановлена — ' + esc(when) + (left ? ', до конца ещё ' + G.days(left) : '')) + '</p>' + pe.map(function (e) { return '<h2>' + esc(e.title) + '</h2>' + e.text.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join(''); }).join(''),
        [{ label: AP.sleep ? 'Спать дальше' : 'Играть дальше', fn: function () { AP.on = true; apBar(); AP.t = setTimeout(apStep, AP.delay); } },
         { label: AP.sleep ? 'Спать без пробуждений' : 'Дальше без остановок', cls: 'ghost', fn: function () { AP.on = true; AP.noPause = true; apBar(); AP.t = setTimeout(apStep, AP.delay); } },
         { label: AP.sleep ? 'Проснуться' : 'Остановить', cls: 'ghost', fn: function () { AP.on = true; apStop(AP.sleep ? 'проснулась' : 'остановлено'); } }]);
      return;
    }
    G.pauseEv.length = 0;
    if (AP.log.length > 400) AP.log.shift();
    G.save(); render(); apBar();
    if (AP.until && S.abs >= AP.until) return apStop('срок вышел');
    AP.t = setTimeout(apStep, AP.delay);
  }
  function apBar() {
    var b = $('autobar');
    if (!AP.on) { if (b) b.remove(); document.body.classList.remove('autoplay'); return; }
    if (!b) {
      b = document.createElement('div'); b.id = 'autobar';
      b.innerHTML = '<div class="ab-t"><b>Автоигра</b> <span id="ab-when"></span><div id="ab-what"></div></div><button class="btn small ghost" id="ab-fast">Быстрее</button><button class="btn small" id="ab-stop">Стоп</button>';
      document.body.appendChild(b);
      $('ab-stop').addEventListener('click', function () { apStop('остановлено'); });
      $('ab-fast').addEventListener('click', function () { AP.delay = AP.delay > 200 ? 120 : 600; $('ab-fast').textContent = AP.delay > 200 ? 'Быстрее' : 'Медленнее'; });
      document.body.classList.add('autoplay');
    }
    var last = AP.log[AP.log.length - 1];
    $('ab-when').textContent = last ? last.when : apDate();
    $('ab-what').textContent = last ? last.what : 'Начинаем…';
  }
  function apStart(days, sleep) {
    var S = G.S;
    G.closeModal();
    AP.on = true; AP.log = []; AP.until = days ? S.abs + days : 0; AP.sleep = !!sleep; AP.noPause = false; AP.news = []; G.pauseEv.length = 0;
    if (sleep) AP.delay = 0;
    AP.start = { abs: S.abs, coins: S.coins, spun: S.stats.spun, woven: S.stats.woven, sold: S.stats.sold, orders: S.stats.orders, chapter: S.chapter, kids: S.family ? G.nOwn() : 0,
      strips: S.field.strips, tools: Object.keys(S.tools).filter(function (k) { return S.tools[k]; }).length };
    view = 'yard'; render(); apBar();
    AP.t = setTimeout(apStep, 300);
  }
  function apStop(why) {
    if (!AP.on) return;
    clearTimeout(AP.t); AP.on = false; apBar();
    HELPER = false; HUSBAND = false; AP.pref = null;
    var S = G.S, a = AP.start, days = S.abs - a.abs;
    var tr = function (nm, v) { return '<tr><td>' + esc(nm) + '</td><td>' + v + '</td></tr>'; };
    var sign = function (n) { return (n > 0 ? '+' : '') + n; };
    var news = (AP.news || []).concat(G.deathNews.splice(0)).concat(G.kinNews.splice(0)), slept = AP.sleep;
    AP.sleep = false; AP.news = []; if (slept) AP.delay = 600;
    var html = '<h2>' + (slept ? 'Три года как во сне' + (why === 'срок вышел' ? '' : ': ' + esc(why)) : 'Автоигра: ' + esc(why || 'остановлено')) + '</h2>' +
      (slept ? '<p>Ты проснулась на лавке у ведуньи. Три года прошли, как одна ночь: хозяйство вела ты сама, только ничего не помнишь. Вот что было за это время.</p>' : '') + news.map(function (t) { return '<p class="say">' + esc(t) + '</p>'; }).join('') + '<table class="life">' +
      tr('Прожито дней', days + (days >= 48 ? ' — около ' + G.ageWord(Math.round(days / 48)) : '')) +
      tr('Деньги', G.kop(S.coins) + ' (' + sign(S.coins - a.coins) + ')') +
      tr('Напрядено мотков', sign(S.stats.spun - a.spun)) + tr('Соткано кусков', sign(S.stats.woven - a.woven)) +
      tr('Продано вещей', sign(S.stats.sold - a.sold)) + tr('Выполнено заказов', sign(S.stats.orders - a.orders)) +
      (S.chapter > a.chapter ? tr('Пройдено глав', sign(S.chapter - a.chapter)) : '') +
      (S.field.strips > a.strips ? tr('Куплено полос земли', sign(S.field.strips - a.strips)) : '') +
      (S.family && G.nOwn() > a.kids ? tr('Родилось детей', sign(G.nOwn() - a.kids)) : '') + '</table>' +
      '<h3 class="lh">Последние дни</h3><ul class="lifelog">' + AP.log.slice(-25).reverse().map(function (e) { return '<li><b>' + esc(e.when) + '.</b> ' + esc(e.what) + '</li>'; }).join('') + '</ul>';
    G.save(); render();
    var F = S.family;
    if (F && F.pendingHeir) G.modal(html, [{ label: 'Выбрать наследницу', fn: heirModal }]);
    else if (S.over) G.modal(html, [{ label: 'Дальше', fn: function () { S.over.seen = true; overModal(); } }]);
    else G.modal(html, [{ label: 'Хорошо' }, { label: 'Продолжить', cls: 'ghost', fn: apMenu }]);
  }
  function apMenu() {
    G.modal('<h2>Автоигра</h2><p>Героиня будет сама выбирать самое выгодное дело каждый день: вовремя сеять, полоть, теребить и поднимать тресту, ' +
      'вести лён по всей цепочке до ткани и рукоделья, собирать то, что нужно для главы, заказов и приданого дочерей, продавать лишнее на ярмарке, покупать семя, снасти и землю. ' +
      'Помощникам она раздаёт работу сама (кроме тех, у кого есть постоянное дело).</p><p class="muted">Мини-игр нет — качество как «без игры», по твоему мастерству. В церковь и к повитухе автоигра не ходит. Остановить можно в любой момент кнопкой «Стоп» внизу.</p>',
      [{ label: 'На сезон', fn: function () { apStart(12); } }, { label: 'На год', fn: function () { apStart(48); } }, { label: 'Пока не остановлю', cls: 'ghost', fn: function () { apStart(0); } }, { label: 'Отмена', cls: 'ghost' }]);
  }
  G.autoplay = { start: apStart, stop: apStop, state: function () { return AP; } };

  function menu() {
    var S = G.S;
    G.modal('<h2>Меню</h2><p>Игра сохраняется сама после каждого дела.</p>', [
      { label: S.sound ? 'Выключить звук' : 'Включить звук', fn: function () { S.sound = !S.sound; G.save(); G.toast(S.sound ? 'Звук включён' : 'Звук выключен'); } },
      { label: S.family.on ? 'Без беременностей' : 'С беременностями', cls: 'ghost', fn: function () { S.family.on = !S.family.on; G.save(); render(); G.toast(S.family.on ? 'Героиня может забеременеть' : 'Новых беременностей не будет'); } },
      { label: 'Автоигра', cls: 'ghost', fn: apMenu },
      { label: 'Жизнь героини', cls: 'ghost', fn: lifeModal },
      { label: 'Родословное древо', cls: 'ghost', fn: treeModal },
      { label: 'Все хвори', cls: 'ghost', fn: sickListModal },
      { label: 'Как играть', cls: 'ghost', fn: intro },
      { label: 'Начать заново', cls: 'ghost danger', fn: function () {
        G.modal('<h2>Начать заново?</h2><p>Всё хозяйство, сундук и летопись будут потеряны.</p>', [
          { label: 'Да, заново', cls: 'danger', fn: function () { G.resetSave(); G.save(); view = 'yard'; render(); intro(); } },
          { label: 'Отмена', cls: 'ghost' }]);
      } },
      { label: 'Закрыть', cls: 'ghost' }
    ]);
  }

  function intro() {
    G.modal('<h2>Лён</h2><p>Северная деревня. У тебя две полосы земли, мешочек льняного семени, бабушкина прялка и старые кросна.</p>' +
      '<p>Пройди весь путь льна: <b>посей</b>, <b>прополи</b>, <b>вытереби</b> с корнем, <b>расстели</b> на росе, <b>помни</b>, <b>отрепли</b>, <b>вычеши</b>, <b>спряди</b> и <b>сотки</b>.</p>' +
      '<p>Каждое дело отнимает день, а в сезоне дней немного. Лён не ждёт: поздно вытеребишь — волокно огрубеет, передержишь на стлище — сгниёт.</p>' +
      '<p>Игра идёт главами. Первая — собрать <b>приданое</b>: три белёных полотна, три рушника с узором и два холста. Потом — обжить свой дом, взять купеческий подряд и вырастить ученицу. Продавай лишнее на ярмарке, бери заказы, покупай самопрялку и кросна побольше.</p>',
      [{ label: 'Начать' }]);
  }

  /* ---------- Кнопка «Назад» Android и пауза ---------- */
  G.onBack = function () {
    if (G.modalOpen()) { G.closeModal(); helperReset(); return true; }
    if (G.MG.active()) { askAbort(); return true; }
    if (view !== 'yard') { go('yard'); return true; }
    return false;
  };
  G.onPause = function () { G.save(); };
  function askAbort() {
    if (!$('mg-result').hidden) { G.MG.closeResult(); return; }
    G.modal('<h2>Бросить работу?</h2><p>День не потратится, материалы останутся в амбаре.</p>', [
      { label: 'Бросить', fn: function () { G.MG.abort(); } }, { label: 'Продолжить', cls: 'ghost' }]);
  }

  /* ---------- Старт ---------- */
  G.boot = function () {
    var saved = G.load();
    if (saved) G.S = saved;
    else { G.S = G.newState(); G.initYearOrders(); G.rollYearMarket(); G.rollSeasonMarket(); G.save(); }
    document.body.addEventListener('click', onClick);
    $('menu').addEventListener('click', menu);
    $('mg-close').addEventListener('click', askAbort);
    $('mg-start').addEventListener('click', function () { G.MG.begin(); });
    $('mg-done').addEventListener('click', function () { G.MG.closeResult(); });
    G.MG.bindInput();
    var rt = null;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { if (G.MG.active()) G.MG.resize(); else if (view === 'yard') { var cv = $('scene'); if (cv) G.drawScene(cv); } }, 120);
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) G.save(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') G.onBack(); });
    render();
    if (!saved) intro();
    else if (G.S.pendingNote) {
      var note = G.S.pendingNote; delete G.S.pendingNote; G.save();
      G.modal('<h2>Свадьба</h2><p>' + esc(note) + '</p>', [{ label: 'Дальше', fn: chapterIntro }]);
    } else if (G.S.seenChapter < G.S.chapter && chapter()) chapterIntro();
  };
})();
