/* Лён — интерфейс, дела и их последствия. */
(function () {
  var G = window.G, I = G.icon, esc = G.esc;
  var view = 'yard';
  function $(id) { return document.getElementById(id); }

  /* ---------- Модальные окна ---------- */
  var modalStack = [];
  G.modal = function (html, buttons, opts) {
    var m = $('modal');
    var btns = (buttons || [{ label: 'Хорошо' }]).map(function (b, i) {
      return '<button class="btn ' + (b.cls || (i === 0 ? '' : 'ghost')) + '" data-i="' + i + '">' + b.label + '</button>';
    }).join('');
    $('modal-body').innerHTML = html + '<div class="modal-btns">' + btns + '</div>';
    m.hidden = false;
    modalStack = [{ buttons: buttons || [{ label: 'Хорошо' }], dismiss: opts && opts.dismiss }];
    $('modal-body').querySelectorAll('.modal-btns .btn').forEach(function (el) {
      el.addEventListener('click', function () {
        var b = modalStack[0].buttons[+el.dataset.i];
        G.closeModal();
        if (b.fn) b.fn();
      });
    });
    var first = $('modal-body').querySelector('.btn');
    if (first) try { first.focus({ preventScroll: true }); } catch (e) { }
  };
  G.closeModal = function () { $('modal').hidden = true; modalStack = []; };
  G.modalOpen = function () { return !$('modal').hidden; };

  var toastT = null;
  G.toast = function (text) {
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
  function quickNote() { return '<p class="muted">Работа сделана по привычке, без старания: средний результат.</p>'; }

  /* ---------- Время и сводки ---------- */
  function afterWork(days) {
    var ev = G.passDays(days);
    render();
    if (ev.length) showEvents(ev);
    else checkFinish();
  }
  function showEvents(ev) {
    var html = ev.map(function (e) {
      return '<h2>' + esc(e.title) + '</h2>' + e.text.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('');
    }).join('');
    var S = G.S;
    if (S.season === 0 && S.day === 1) html += '<p>Пора готовить пашню и семена к посеву.</p>';
    if (S.season === 3) html += '<p class="muted">Зимой в поле работы нет — время прясть и ткать.</p>';
    G.modal(html, [{ label: 'Дальше', fn: checkFinish }]);
  }

  /* ---------- Мини-игра или «без игры» ---------- */
  function play(job, game, how, apply) {
    G.MG.start(game, {
      title: job.title, how: how,
      onFinish: function (g) {
        var r = apply(g.score, g);
        G.S.played[job.id] = true;
        G.save();
        return r;
      },
      onClose: function (ok) { if (ok) afterWork(job.cost); else render(); }
    });
  }
  function quick(job, apply) {
    var r = apply(0.5, { quick: true, tears: 0, breaks: 0, errors: 0 });
    G.save();
    G.modal('<h2>' + esc(r.title) + '</h2>' + quickNote() + r.html, [{ label: 'Дальше', fn: function () { afterWork(job.cost); } }]);
  }

  /* ---------- Дела ---------- */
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
      desc: function () { return 'Разбросать семя по пашне. На полосу — 2 меры семени. Ровный посев — длинный, неветвистый лён.'; },
      avail: function (S) {
        if (S.season !== 0) return 'Сеют только весной.';
        if (S.field.growth >= 0 || S.field.lost) return 'В этом году уже посеяно.';
        if (G.cnt('semya') < 2) return 'Нужно хотя бы 2 меры семени — купи на ярмарке.';
        return null;
      },
      run: function (job, fast) {
        var S = G.S, strips = Math.min(S.field.strips, Math.floor(G.cnt('semya') / 2));
        var apply = function (score) {
          G.take('semya', strips * 2);
          S.field.sown = strips; S.field.sowQ = score; S.field.growth = 0;
          G.unlock('sev');
          return { title: 'Посеяно', html: meter(score) + '<ul class="out">' + resLine('semya', -strips * 2) + '</ul><p>Засеяно полос: ' + strips + '. ' +
            (score > 0.75 ? 'Семя легло ровно — лён встанет густой стеной.' : score > 0.5 ? 'Где-то густо, где-то пусто, но в целом неплохо.' : 'Посев вышел неровный: в прогалах лён будет ветвиться.') + '</p>' };
        };
        if (fast) return quick(job, apply);
        play(job, G.Sow({ throws: strips * 4 }),
          '<p>У тебя ' + strips * 4 + ' горстей семени на ' + strips + ' ' + G.plural(strips, 'полосу', 'полосы', 'полос') + '. Каждое движение пальцем по пашне — один бросок горсти.</p><p>Старайся покрыть поле ровно: светлые прогалины — пусто, тёмные пятна — густо. Семя, брошенное за межу, пропадает.</p>', apply);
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
          var n = Math.max(1, Math.round(f.sown * 4 * (0.6 + 0.4 * f.sowQ) * (f.weeded ? 0.9 + 0.1 * f.weedQ : 0.8) * R.yield));
          var q = R.fiber * (0.7 + 0.3 * f.sowQ) * (0.85 + 0.15 * score);
          G.add('syrets', n, q);
          var sm = R.seed * (0.8 + 0.2 * f.sowQ) * (f.weeded ? 0.92 + 0.08 * f.weedQ : 0.8) * (0.9 + 0.1 * score);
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
        G.add('solomka', r.n, r.q); G.add('semya', seeds, 0.7);
        G.unlock('ochyos');
        G.modal('<h2>Коробочки очёсаны</h2><ul class="out">' + resLine('solomka', r.n, r.q) + resLine('semya', seeds) + '</ul><p>' + (S.seedSam ? 'Урожай семени — ' + samWord(S.seedSam) + '. ' : '') + 'Отложи на посев будущей весной по 2 меры на полосу; остальное — на масло или на ярмарку.</p>',
          [{ label: 'Дальше', fn: function () { afterWork(job.cost); } }]);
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
      desc: function () { return 'Сломать одревесневший стебель на мялке. До 4 горстей тресты за день.'; },
      avail: function () { return G.cnt('tresta') ? null : 'Нет тресты.'; },
      run: function (job, fast) {
        var n = Math.min(4, G.cnt('tresta'));
        var apply = function (score) {
          var r = G.take('tresta', n), q = r.q * (0.75 + 0.25 * score);
          G.add('myaty', n, q); G.unlock('myalka');
          return { title: 'Лён измят', html: meter(score) + '<ul class="out">' + resLine('tresta', -n) + resLine('myaty', n, q) + '</ul>' };
        };
        if (fast) return quick(job, apply);
        play(job, G.Break({ count: n }), '<p>Горсть тресты движется по мялке. Тёмные полосы — коленца, где стебель ещё цел.</p><p>Нажимай в любом месте экрана в тот миг, когда коленце под верхней челюстью (в светлой полосе). Сломанная часть становится мягкой и волнистой.</p>', apply);
      } },
    { id: 'scutch', group: 'Обработка волокна', title: 'Трепать', icon: 'fiber', cost: 1, game: true,
      desc: function () { return 'Выбить трепалом остатки костры. До 4 горстей за день.'; },
      avail: function () { return G.cnt('myaty') ? null : 'Нет мятого льна.'; },
      run: function (job, fast) {
        var n = Math.min(4, G.cnt('myaty'));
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
      desc: function (S) { return 'Из кудели — тонкая пряжа, из очёса — толстая. За день ' + (S.tools.samopryalka ? 'три мотка (самопрялка).' : 'два мотка.'); },
      avail: function () { return (G.cnt('kudel') || G.cnt('ochyos')) ? null : 'Нет ни кудели, ни очёса.'; },
      run: function (job, fast) {
        var go = function (mat) {
          var S = G.S, wheel = S.tools.samopryalka, out = Math.min(G.cnt(mat), wheel ? 3 : 2), prod = mat === 'kudel' ? 'tonkaya' : 'tolstaya';
          var apply = function (score) {
            var r = G.take(mat, out), q = r.q * (0.55 + 0.45 * score) + (mat === 'kudel' ? 0.05 : 0);
            G.add(prod, out, q);
            S.stats.spun += out;
            G.unlock('pryalka'); if (wheel) G.unlock('samopryalka');
            return { title: 'Пряжа готова', html: meter(score) + '<ul class="out">' + resLine(mat, -out) + resLine(prod, out, q) + '</ul>' };
          };
          if (fast) return quick(job, apply);
          play(job, G.Spin({ wheel: wheel, material: mat }),
            '<p>Играй двумя руками. <b>Правая</b> половина экрана — ' + (wheel ? 'подножка самопрялки: нажимай её в ритм, чтобы колесо не останавливалось.' : 'веретено: проводи по ней пальцем вбок, чтобы раскрутить.') + '</p><p><b>Левая</b> половина — прядь: води пальцем вверх-вниз, вытягивая волокно из кудели.</p><p>Следи за шкалой <b>крутки</b> справа. Тянешь слишком быстро — крутки мало, нить оборвётся. Тянешь медленно, а веретено крутится — нить перекручивается. Держи метку в синей полосе.</p>', apply);
        };
        var hasK = G.cnt('kudel'), hasO = G.cnt('ochyos');
        if (hasK && hasO) {
          G.modal('<h2>Что прясть?</h2><p>Кудель — тонкая пряжа на полотно и рушники. Очёс — толстая на холст.</p>',
            [{ label: 'Кудель (' + hasK + ')', fn: function () { go('kudel'); } }, { label: 'Очёс (' + hasO + ')', fn: function () { go('ochyos'); } }, { label: 'Отмена', cls: 'ghost' }]);
        } else go(hasK ? 'kudel' : 'ochyos');
      } },
    { id: 'weave', group: 'Изба', title: 'Ткать', icon: 'holst', cost: 1, game: true,
      desc: function (S) { return 'Холст — 3 мотка толстой. Полотно — 3 мотка тонкой.' + (S.tools.krosna4 ? ' Рушник — 2 тонкой и 1 цветной, скатерть — 3 тонкой и 2 цветной; узор и цвет на выбор.' : ''); },
      avail: function (S) {
        var ok = Object.keys(G.CLOTH).some(function (k) { return canWeave(k, S); });
        return ok ? null : 'Не хватает пряжи: нужно 3 мотка одного вида.';
      },
      run: function (job, fast) {
        var S = G.S;
        var go = function (type, setup) {
          var cfg = G.CLOTH[type], need = weaveNeed(type, setup);
          var motif = setup ? patMotif(setup.pat) : null;
          var apply = function (score) {
            var qs = 0, ns = 0;
            Object.keys(need).forEach(function (k) { var r = G.take(k, need[k]); qs += r.q * r.n; ns += r.n; });
            var bonus = 0;
            if (setup) {
              var uniq = {}; motif.forEach(function (t) { uniq[t] = 1; });
              bonus = (setup.c2 !== setup.c1 ? 0.05 : 0) + 0.01 * Object.keys(uniq).length;
              var key = setup.pat + '|' + setup.c1 + (setup.c2 !== setup.c1 ? '|' + setup.c2 : '');
              S.album[key] = (S.album[key] || 0) + 1;
              G.unlock('zapravka');
            }
            var q = G.clamp((qs / ns) * (0.6 + 0.4 * score) + bonus, 0.05, 1);
            G.add(type, 1, q);
            S.stats.woven++;
            G.unlock('krosna'); G.unlock(cfg.shafts === 4 ? 'branoe' : 'perepletenie'); if (type === 'skatert') G.unlock('skatert');
            var used = Object.keys(need).map(function (k) { return resLine(k, -need[k]); }).join('');
            return { title: cfg.name + ' соткан' + ({ polotno: 'о', skatert: 'а' }[type] || ''), html: meter(score) + '<ul class="out">' + used + resLine(type, 1, q) + '</ul>' +
              (setup ? '<p>Узор «' + esc(patName(setup.pat)) + '», ' + esc(G.RES[setup.c1].name.toLowerCase()) + (setup.c2 !== setup.c1 ? ', кайма — ' + esc(G.RES[setup.c2].name.toLowerCase()) : '') + '. Узор отмечен в узорнике.</p>' : '') };
          };
          if (fast) return quick(job, apply);
          play(job, G.Weave({ type: type, draft: motif ? G.LOOM.draft(motif, cfg.band) : null, colors: setup ? { 1: G.RES[setup.c1].dyed, 2: G.RES[setup.c2].dyed } : null }),
            '<p>' + esc(cfg.text) + '</p>' + (setup ? '<p>Узор: <b>' + esc(patName(setup.pat)) + '</b>. Подножки А и Б ткут белый фон, 1–4 — узор цветным утком.</p>' : '') +
            '<p>Каждый ряд — три движения: <b>нажми подножку</b>, указанную в схеме наверху, — откроется зев; <b>проведи челнок</b> через весь стан в сторону стрелки; <b>нажми на стан</b> — бёрдо прибьёт уток.</p><p>Ошибёшься подножкой — в ткани останется изъян. Ровный ритм тоже ценится.</p>', apply);
        };
        var pick = function (type) {
          if (G.CLOTH[type].colorNeed) weaveSetup(type, function (setup) { go(type, setup); });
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
            var r = G.take(base, n), q = G.clamp(r.q * (0.6 + 0.4 * score) * (mord ? 1 : 0.85) + 0.04, 0.05, 1);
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
          G.modal('<h2>Что класть в котёл?</h2><p>Белая пряжа возьмёт чистый цвет краски. Уже окрашенная — смешает два цвета.</p>',
            bases.map(function (b) {
              var out = b === 'tonkaya' ? G.DYES[dk].yarn : G.MIX[b][dk];
              return { label: G.RES[b].name.replace(' нить', '').replace('Пряжа тонкая', 'Белая пряжа') + ' (' + G.cnt(b) + ') → ' + G.RES[out].name.toLowerCase(), fn: function () { go(dk, b); } };
            }).concat([{ label: 'Отмена', cls: 'ghost' }]));
        };
        var have = Object.keys(G.DYES).filter(function (k) { return G.cnt(k) && dyeBases(k).length; });
        if (have.length === 1) return pickBase(have[0]);
        G.modal('<h2>Чем красить?</h2><p>Каждая краска даёт свой цвет, а поверх другой краски — новый.</p>',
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
    { id: 'oil', group: 'Изба', title: 'Бить масло', icon: 'jug', cost: 1,
      desc: function () { return 'Истолочь и отжать льняное семя: из трёх мер — кувшин постного масла.'; },
      avail: function () { return G.cnt('semya') >= 3 ? null : 'Нужно хотя бы 3 меры семени.'; },
      run: function (job) {
        var n = Math.min(3, Math.floor(G.cnt('semya') / 3));
        G.take('semya', n * 3); G.add('maslo', n, 0.8); G.unlock('maslo');
        G.modal('<h2>Масло готово</h2><ul class="out">' + resLine('semya', -n * 3) + resLine('maslo', n, 0.8) + '</ul><p class="muted">Помни: семя нужно и на посев будущей весной.</p>',
          [{ label: 'Дальше', fn: function () { afterWork(job.cost); } }]);
      } },
    { id: 'patterns', group: 'Изба', title: 'Узорник', icon: 'pattern', cost: 0, free: true,
      desc: function () { return 'Знакомые узоры, сотканные вещи и доска, чтобы придумать свой узор. Знаешь узоров: ' + knownPatterns().length + '.'; },
      avail: function () { return null; },
      run: function () { go('patterns'); } },
    { id: 'bleach', group: 'Изба', title: 'Белить полотно', icon: 'white', cost: 2,
      desc: function () { return 'Расстелить полотно на весеннем снегу и солнце. До 2 кусков за раз, 2 дня.'; },
      avail: function (S) {
        if (!G.cnt('polotno')) return 'Нет полотна.';
        if (S.season !== 3 && S.season !== 0) return 'Белят на снегу в конце зимы и весной.';
        return null;
      },
      run: function (job) {
        var r = G.take('polotno', Math.min(2, G.cnt('polotno'))), q = Math.min(1, r.q + 0.08);
        G.add('beleno', r.n, q); G.unlock('belenie');
        G.modal('<h2>Полотно выбелено</h2><ul class="out">' + resLine('polotno', -r.n) + resLine('beleno', r.n, q) + '</ul><p>Полотно расстилали, поливали водой и снова сушили на солнце — пока серый лён не стал белым.</p>',
          [{ label: 'Дальше', fn: function () { afterWork(job.cost); } }]);
      } },
    { id: 'gather', group: 'Лес и огород', title: 'Собрать красильное сырьё', icon: 'leaf', cost: 1,
      desc: function (S) { return 'Сейчас можно набрать: ' + G.GATHER[S.season].map(function (k) { return G.RES[k].name.toLowerCase(); }).join(' и ') + '.'; },
      avail: function () { return null; },
      run: function (job) {
        var S = G.S, got = '';
        G.GATHER[S.season].forEach(function (k) { var n = 2 + Math.round(Math.random()); G.add(k, n, 0.7); got += resLine(k, n); });
        G.unlock('kraski');
        G.modal('<h2>Сырьё собрано</h2><ul class="out">' + got + '</ul><p class="muted">Весной и летом — берёзовый лист, летом и осенью — ольховая кора, осенью и зимой — луковая шелуха из запасов. Марену, индиго и квасцы продают на ярмарке.</p>',
          [{ label: 'Дальше', fn: function () { afterWork(job.cost); } }]);
      } },
    /* ---- Дорога ---- */
    { id: 'fair', group: 'Дорога', title: 'Поехать на ярмарку', icon: 'coin', cost: 1,
      desc: function () { return 'Продать товар, купить семя, красную нить и снасти для хозяйства.'; },
      avail: function () { return null; },
      run: function (job) {
        G.unlock('yarmarka');
        var ev = G.passDays(job.cost);
        view = 'fair'; render();
        if (ev.length) showEvents(ev);
      } },
    { id: 'rest', group: 'Дорога', title: 'Отдохнуть', icon: 'clock', cost: 1,
      desc: function () { return 'Пропустить день — пусть лён растёт и лежит на стлище.'; },
      avail: function () { return null; },
      extra: function () { return { label: 'Три дня', fn: function () { afterWork(3); } }; },
      run: function () { afterWork(1); } }
  ];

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
    return !cfg.colorNeed || G.COLORS.some(function (c) { return G.cnt(c) >= cfg.colorNeed; });
  }
  function weaveNeed(type, setup) {
    var cfg = G.CLOTH[type], need = {};
    Object.keys(cfg.need).forEach(function (k) { need[k] = cfg.need[k]; });
    if (setup) {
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
    $('date').innerHTML = '<b>' + s.name + '</b> · год ' + S.year + ' · день ' + S.day + ' из ' + s.days;
    $('weather').innerHTML = I(S.weather) + '<span>' + esc(w.name) + '</span>';
    $('coins').innerHTML = I('coin') + '<b>' + S.coins + '</b>';
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === view || ((view === 'fair' || view === 'patterns') && b.dataset.v === 'yard')); });
    var tl = document.querySelector('#tabs [data-v=chest] span');
    if (tl) tl.textContent = chapter() ? chapter().tab : 'Хозяйство';
    var ob = document.querySelector('#tabs [data-v=orders] .badge');
    var ready = S.orders.filter(canFulfil).length;
    ob.textContent = ready || ''; ob.hidden = !ready;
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
      var why = j.avail(S);
      (why ? groups[j.group].off : groups[j.group].on).push({ j: j, why: why });
    });
    var html = '<div class="scene"><canvas id="scene"></canvas></div><p class="fieldline">' + esc(fieldLine()) + '</p>' + goalStrip();
    order.forEach(function (gname) {
      var gr = groups[gname];
      html += '<section class="grp"><h2>' + gname + '</h2>';
      gr.on.forEach(function (o) {
        var j = o.j, ex = j.extra ? j.extra() : null;
        html += '<article class="job">' + '<div class="job-ic">' + I(j.icon) + '</div><div class="job-main"><h3>' + j.title + '</h3><p>' + esc(j.desc(S)) + '</p></div>' +
          '<div class="job-act"><button class="btn" data-job="' + j.id + '">' + (j.free ? 'Открыть' : (j.game ? 'Взяться' : 'Сделать') + ' <small>' + G.days(j.cost) + '</small>') + '</button>' +
          (j.game && S.played[j.id] ? '<button class="btn ghost" data-quick="' + j.id + '">Без игры</button>' : '') +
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
    var groups = [['Поле', ['semya', 'syrets', 'solomka', 'tresta']], ['Волокно', ['myaty', 'trepany', 'kudel', 'ochyos']],
      ['Пряжа', ['tonkaya', 'tolstaya', 'krasnaya', 'sinyaya', 'zheltaya', 'zolotaya', 'buraya', 'zelenaya', 'lilovaya', 'oranzhevaya']],
      ['Краски', ['list', 'kora', 'shelukha', 'marena', 'indigo', 'kvastsy']],
      ['Ткани и прочее', ['holst', 'polotno', 'beleno', 'rushnik', 'skatert', 'rubaha', 'maslo']]];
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
      '<p class="muted">Собрано ' + c.have + ' из ' + c.total + '.' + (ch.rewardText ? ' Награда: ' + esc(ch.rewardText) + '.' : '') + '</p>';
  }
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
      '</ul><p class="muted">Хочешь пройти путь заново — «Начать заново» в меню.</p>';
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
    var html = '<div class="fair-head"><h1 class="vt">Ярмарка</h1><button class="btn ghost" data-go="yard">Домой</button></div><p class="lead">Цена зависит от качества товара.</p><section class="grp"><h2>Продать</h2><ul class="trade">';
    var any = false;
    G.RES_ORDER.forEach(function (k) {
      var r = S.res[k]; if (!r.n) return; any = true;
      var p = G.priceOf(k);
      html += '<li>' + G.resIcon(k) + '<span class="nm">' + G.RES[k].name + ' <i>' + r.n + ' шт., ' + G.qualityWord(r.q) + '</i></span><span class="pr">' + p + ' коп.</span>' +
        '<button class="btn small" data-sell="' + k + '">Продать</button>' + (r.n > 1 ? '<button class="btn small ghost" data-sellall="' + k + '">Все</button>' : '') + '</li>';
    });
    if (!any) html += '<li class="empty-note">Продать пока нечего.</li>';
    html += '</ul></section><section class="grp"><h2>Купить</h2><ul class="trade">';
    ['semya', 'krasnaya', 'marena', 'indigo', 'kvastsy'].forEach(function (k) {
      var p = G.RES[k].buy;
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
    html += '<section class="grp"><h2>Для хозяйства</h2>';
    Object.keys(G.TOOLS).forEach(function (k) {
      var t = G.TOOLS[k], price = k === 'zemlya' ? t.price + 25 * S.landBought : t.price;
      var owned = k !== 'zemlya' && S.tools[k];
      html += '<article class="job tool"><div class="job-main"><h3>' + t.name + '</h3><p>' + esc(t.text) + '</p></div><div class="job-act">' +
        (owned ? '<span class="ok">есть</span>' : '<button class="btn" data-tool="' + k + '"' + (S.coins >= price ? '' : ' disabled') + '>' + price + ' коп.</button>') + '</div></article>';
    });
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
    if (d.job || d.quick) {
      var job = JOBS.filter(function (j) { return j.id === (d.job || d.quick); })[0];
      if (job && !job.avail(S)) job.run(job, !!d.quick);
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
      var bp = G.RES[d.buy].buy;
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
    if (!ch) return;
    var done = Object.keys(ch.goal).every(function (k) { return (S.goal[k] || 0) >= ch.goal[k]; });
    if (!done) return;
    var r = ch.reward || {}, got = [];
    if (r.strips) { S.field.strips += r.strips; got.push('полоса земли'); }
    if (r.tool) {
      if (!S.tools[r.tool]) { S.tools[r.tool] = true; got.push(G.TOOLS[r.tool].name.toLowerCase()); if (r.tool === 'samopryalka') G.unlock('samopryalka'); }
      else if (r.coins) { S.coins += r.coins; got.push(G.kop(r.coins)); }
    } else if (r.coins) { S.coins += r.coins; got.push(G.kop(r.coins)); }
    if (ch.id === 'pridanoe') S.finished = true;
    if (ch.id === 'uchenitsa') G.unlock('uchenie');
    S.chapter++; S.goal = {};
    G.save(); render();
    var next = chapter();
    var html = '<h2>Глава пройдена: ' + esc(ch.title) + '</h2><p>' + esc(ch.done) + '</p>' + (got.length ? '<p><b>Получено:</b> ' + esc(got.join(', ')) + '.</p>' : '');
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

  function menu() {
    var S = G.S;
    G.modal('<h2>Меню</h2><p>Игра сохраняется сама после каждого дела.</p>', [
      { label: S.sound ? 'Выключить звук' : 'Включить звук', fn: function () { S.sound = !S.sound; G.save(); G.toast(S.sound ? 'Звук включён' : 'Звук выключен'); } },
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
    if (G.modalOpen()) { G.closeModal(); return true; }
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
    else { G.S = G.newState(); G.initYearOrders(); G.save(); }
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
