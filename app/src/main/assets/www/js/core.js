/* Лён — ядро: состояние, сохранение, время, ресурсы, звук, иконки. */
(function () {
  var G = window.G;
  var SAVE_KEY = 'len-save-v1';

  G.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  G.rand = function (a, b) { return a + Math.random() * (b - a); };
  G.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  G.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* Склонение числительных: plural(5, 'день','дня','дней'). */
  G.plural = function (n, one, few, many) {
    n = Math.abs(Math.round(n)) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  };
  G.days = function (n) { return n + ' ' + G.plural(n, 'день', 'дня', 'дней'); };
  G.kop = function (n) { return n + ' ' + G.plural(n, 'копейка', 'копейки', 'копеек'); };

  G.qualityWord = function (q) {
    if (q >= 0.9) return 'отменное';
    if (q >= 0.75) return 'хорошее';
    if (q >= 0.55) return 'среднее';
    if (q >= 0.35) return 'посредственное';
    return 'плохое';
  };

  /* ---------- Состояние ---------- */
  G.newState = function () {
    var res = {};
    G.RES_ORDER.forEach(function (k) { res[k] = { n: 0, q: 0.6 }; });
    res.semya = { n: 6, q: 0.7 };
    res.kudel = { n: 2, q: 0.6 };
    res.ochyos = { n: 1, q: 0.5 };
    return {
      v: 1,
      year: 1, season: 0, day: 5, abs: 4,
      family: G.newFamily(),
      coins: 40,
      res: res,
      field: { strips: 2, sown: 0, sowQ: 0, weedQ: 0, weeded: false, growth: -1, pulled: false, lost: false, seedQ: 0.7 },
      stlan: null,
      tools: { greben: false, samopryalka: false, krosna4: false, valik: false, doska: false,
        motovilo: false, trepalo: false, myalka: false, kotel: false, berdo: false, banya: false, loshad: false },
      landBought: 0,
      orders: [],
      orderSeq: 1,
      chest: { beleno: 0, rushnik: 0, holst: 0 },
      chapter: 0, goal: {}, seenChapter: 0,
      patterns: { romb: true, elka: true }, custom: [], album: {}, seedHarvest: 0, stitched: {},
      boards: {}, museum: {}, market: null, grunya: null,
      book: { len: true },
      played: {}, exp: {},
      weather: 'dew',
      sound: true,
      finished: false,
      stats: { woven: 0, spun: 0, sold: 0, orders: 0 }
    };
  };

  G.save = function () {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.S)); } catch (e) { /* хранилище недоступно */ }
  };
  G.load = function () {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { s = null; }
    if (!s || s.v !== 1) return null;
    /* сохранения до появления глав: сундук был единственной целью */
    if (s.chapter === undefined) {
      s.chapter = s.finished ? 1 : 0;
      s.goal = s.finished ? {} : (s.chest || {});
      s.seenChapter = 0;
      if (s.finished) { s.field.strips++; s.coins += 60; s.pendingNote = 'Свадьба сыграна: в награду за приданое — полоса земли и 60 копеек. Начинается новая глава.'; }
    }
    /* дополняем недостающие поля, если сохранение старше кода */
    G.migrateFamily(s);
    /* мастерство для старых сохранений: по тому, что уже наработано */
    if (!s.exp) {
      var m = s.museum || {}, st = s.stats || {};
      s.exp = { spin: Math.round((st.spun || 0) / 2), weave: st.woven || 0, embroider: (m.rubaha || {}).n || 0, lace: (m.kruzhevo || {}).n || 0, print: (m.nabojka || {}).n || 0 };
      Object.keys(s.played || {}).forEach(function (k) { if (s.exp[k] === undefined) s.exp[k] = 3; });
    }
    var base = G.newState();
    Object.keys(base).forEach(function (k) { if (s[k] === undefined) s[k] = base[k]; });
    G.RES_ORDER.forEach(function (k) { if (!s.res[k]) s.res[k] = { n: 0, q: 0.6 }; });
    Object.keys(base.tools).forEach(function (k) { if (s.tools[k] === undefined) s.tools[k] = false; });
    if (s.field.seedQ === undefined) s.field.seedQ = 0.7;
    if (s.chapter >= 3 && !s.grunya) s.grunya = G.newGrunya();
    if (!s.market) { var keep = G.S; G.S = s; G.rollYearMarket(); G.rollSeasonMarket(); G.S = keep; }
    return s;
  };
  G.resetSave = function () {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
    G.S = G.newState();
    G.initYearOrders();
    G.rollYearMarket(); G.rollSeasonMarket();
  };
  G.newGrunya = function () { return { skill: 0.4, busy: 0, done: 0 }; };

  /* ---------- Календарь ---------- */
  G.dayIndex = function () {
    var S = G.S;
    return (S.year - 1) * G.YEAR_DAYS + S.season * 12 + S.day - 1;
  };
  /* месяц и число внутри месяца: 4 дня на месяц */
  G.month = function () { var S = G.S; return G.SEASONS[S.season].m[Math.min(2, Math.floor((S.day - 1) / 4))]; };
  G.weekday = function () { return G.dayIndex() % 7; };
  G.isFriday = function () { return G.weekday() === 4; };
  G.holiday = function () {
    var S = G.S;
    return G.CALENDAR.filter(function (h) { return h.s === S.season && h.d === S.day; })[0] || null;
  };
  /* рукоделье, которое в праздник откладывают */
  G.craftBlock = function () {
    var h = G.holiday();
    return h && h.block ? 'Сегодня ' + h.name + ' — прясть, ткать и шить не полагается.' : null;
  };
  G.posidelki = function () {
    var S = G.S;
    return (S.season === 2 && S.day >= 5) || (S.season === 3 && S.day < 12);
  };

  /* ---------- Рынок ---------- */
  var GROUP_OF = null;
  G.marketGroup = function (k) {
    if (!GROUP_OF) { GROUP_OF = {}; Object.keys(G.MARKET).forEach(function (g) { G.MARKET[g].items.forEach(function (it) { GROUP_OF[it] = g; }); }); }
    return GROUP_OF[k] || 'prochee';
  };
  G.rollYearMarket = function () {
    var S = G.S, r = Math.random();
    var crop = r < 0.25 ? 'bad' : r < 0.75 ? 'avg' : 'good';
    S.market = S.market || {};
    S.market.crop = crop;
  };
  G.rollSeasonMarket = function () {
    var S = G.S, m = S.market, crop = m.crop || 'avg', mult = {};
    Object.keys(G.MARKET).forEach(function (g) {
      var base = 1;
      if (g === 'syr') base = crop === 'bad' ? 1.35 : crop === 'good' ? 0.8 : 1;
      if (g === 'pryazha') base = crop === 'bad' ? 1.15 : crop === 'good' ? 0.92 : 1;
      mult[g] = Math.round(base * G.rand(0.88, 1.14) * 100) / 100;
    });
    var mc = G.pick(G.MERCHANTS);
    m.mult = mult;
    m.merchant = { g: mc.g, who: mc.who, text: mc.text, k: Math.round(G.rand(1.3, 1.5) * 100) / 100 };
  };
  G.mult = function (k) {
    var S = G.S, m = S.market, g = G.marketGroup(k), v = (m && m.mult && m.mult[g]) || 1;
    if (m && m.merchant && m.merchant.g === g) v *= m.merchant.k;
    var h = G.holiday();
    if (h && h.id === 'maslenitsa' && (g === 'tkan' || g === 'izdelia')) v *= 1.15;
    return v;
  };
  /* без купца — чтобы показать покупную цену */
  G.buyPrice = function (k) {
    var m = G.S.market, g = G.marketGroup(k), v = (m && m.mult && m.mult[g]) || 1;
    return Math.max(1, Math.round(G.RES[k].buy * v));
  };

  /* ---------- Красный угол: лучшие вещи ---------- */
  G.recordItem = function (k, q, note) {
    var S = G.S, m = S.museum[k] || (S.museum[k] = { n: 0, best: 0 });
    m.n++;
    if (q >= m.best) { m.best = q; m.year = S.year; m.season = S.season; m.note = note || ''; }
  };

  /* ---------- Ресурсы ---------- */
  G.has = function (k, n) { return G.S.res[k].n >= (n || 1); };
  G.cnt = function (k) { return G.S.res[k].n; };
  G.add = function (k, n, q) {
    var r = G.S.res[k];
    if (n <= 0) return;
    var total = r.n + n;
    r.q = total > 0 ? (r.q * r.n + G.clamp(q, 0.05, 1) * n) / total : q;
    r.n = total;
  };
  G.take = function (k, n) {
    var r = G.S.res[k];
    n = Math.min(n, r.n);
    r.n -= n;
    return { n: n, q: r.q };
  };
  G.priceOf = function (k) {
    var r = G.RES[k];
    return Math.max(1, Math.round(r.sell * (0.5 + G.S.res[k].q) * G.mult(k)));
  };
  G.unlock = function (id) {
    if (!G.S.book[id]) {
      G.S.book[id] = true;
      var e = G.BOOK.filter(function (b) { return b.id === id; })[0];
      if (e && G.toast) G.toast('В летопись добавлено: «' + e.title + '»');
    }
  };

  /* ---------- Поле ---------- */
  G.stage = function () {
    var f = G.S.field;
    if (f.growth < 0 || f.pulled) return null;
    var st = G.GROWTH[0];
    G.GROWTH.forEach(function (g) { if (f.growth >= g.from) st = g; });
    return st;
  };

  /* ---------- Время ---------- */
  G.seasonDays = function () { return G.SEASONS[G.S.season].days; };
  G.daysLeft = function () { return G.seasonDays() - G.S.day + 1; };

  G.rollWeather = function () {
    G.S.weather = G.pick(G.WEATHER_BY_SEASON[G.S.season]);
  };

  /* Продвинуть время на n дней. Возвращает список событий для сводки. */
  G.passDays = function (n) {
    var events = [];
    for (var i = 0; i < n; i++) {
      var S = G.S;
      /* помощники с постоянным делом берутся за него с утра */
      if (G.onDayStart) G.onDayStart();
      /* рост льна */
      if (S.field.growth >= 0 && !S.field.pulled && !S.field.lost) {
        if (S.season <= 1 || (S.season === 2)) S.field.growth++;
        var st = G.stage();
        if (st && st.key === 'bloom') G.unlock('tsvet');
      }
      /* стлань */
      if (S.stlan) {
        S.stlan.prog += G.WEATHER[S.weather].rate * G.rand(0.8, 1.2);
        S.stlan.days++;
      }
      /* печь топят каждый день, а с осени — жарче: копится зола */
      if (S.season >= 2 || S.day % 2 === 0) { if (S.res.zola.n < 20) G.add('zola', 1, 0.7); }
      if (S.grunya && S.grunya.busy > 0) S.grunya.busy--;
      S.day++;
      if (S.day > G.SEASONS[S.season].days) {
        S.day = 1;
        S.season++;
        if (S.season > 3) {
          S.season = 0;
          S.year++;
          events.push(G.newYear());
        }
        events.push(G.newSeason());
      }
      G.rollWeather();
      var hol = G.holiday();
      if (hol) {
        events.push({ title: hol.name, text: [hol.text] });
        G.unlock('kalendar'); if (hol.id === 'pokrov') G.unlock('posidelki');
      }
      G.familyDay(events);
    }
    G.save();
    return events.filter(Boolean);
  };

  G.newSeason = function () {
    var S = G.S, msg = [];
    var s = G.SEASONS[S.season];
    msg.push('Наступила ' + s.name.toLowerCase() + ' (' + s.months + ').');
    /* лён, не вытеребленный до зимы, пропадает */
    if (S.season === 3 && S.field.growth >= 0 && !S.field.pulled && !S.field.lost) {
      S.field.lost = true;
      msg.push('Лён так и остался в поле — его засыпало снегом. Урожай пропал.');
    }
    if (S.season === 3 && S.stlan) {
      msg.push('Треста осталась на стлище под снегом. Её ещё можно поднять, но вылежка почти встала.');
    }
    /* просроченные заказы */
    var keep = [];
    S.orders.forEach(function (o) {
      var due = (o.dueYear * 4 + o.dueSeason);
      var now = S.year * 4 + S.season;
      if (now > due) msg.push('Заказ «' + o.who + '» так и не выполнен — заказчик ушёл к другой мастерице.');
      else keep.push(o);
    });
    S.orders = keep;
    G.genOrders(S.season === 3 ? 2 : 1);
    G.rollSeasonMarket();
    var mc = S.market.merchant;
    msg.push('На ярмарку приехал ' + mc.who.charAt(0).toLowerCase() + mc.who.slice(1) + ' — ' + mc.text + '.');
    return { title: s.name, text: msg };
  };

  G.newYear = function () {
    var S = G.S;
    S.field.sown = 0; S.field.growth = -1; S.field.pulled = false; S.field.lost = false;
    S.field.weeded = false; S.field.sowQ = 0; S.field.weedQ = 0;
    G.rollYearMarket();
    var w = { bad: 'Худые вести: в округе неурожай льна. Сырьё и пряжа в этом году будут дороги.', good: 'В округе лён уродился — волокна и семени много, цены на сырьё упадут.', avg: '' }[S.market.crop];
    return w ? { title: 'Год ' + S.year, text: [w] } : null;
  };

  /* ---------- Заказы ---------- */
  G.genOrders = function (count) {
    var S = G.S;
    for (var i = 0; i < count && S.orders.length < 3; i++) {
      var pool = G.ORDER_TEMPLATES.filter(function (t) {
        if (t.needTool && !S.tools[t.needTool]) return false;
        return !S.orders.some(function (o) { return o.who === t.who && o.key === Object.keys(t.need)[0]; });
      });
      if (!pool.length) return;
      var t = G.pick(pool);
      var dueSeason = S.season + 1, dueYear = S.year;
      if (dueSeason > 3) { dueSeason = 0; dueYear++; }
      S.orders.push({
        id: S.orderSeq++, who: t.who, text: t.text, need: t.need, key: Object.keys(t.need)[0],
        reward: t.reward + Math.round(G.rand(-3, 6)), dueSeason: dueSeason, dueYear: dueYear
      });
    }
  };
  G.initYearOrders = function () { G.genOrders(1); };

  /* ---------- Звук (синтез WebAudio, без файлов) ---------- */
  var AC = null;
  G.audio = function () {
    if (!G.S || !G.S.sound) return null;
    try {
      if (!AC) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        AC = new C();
      }
      if (AC.state === 'suspended') AC.resume();
    } catch (e) { return null; }
    return AC;
  };
  function noiseBuf(ac, dur) {
    var len = Math.floor(ac.sampleRate * dur);
    var b = ac.createBuffer(1, len, ac.sampleRate);
    var d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  /* Типы звуков: thud (удар дерева), swish (взмах), comb (гребень), click, coin, bad, good */
  G.sfx = function (type, vol) {
    var ac = G.audio();
    if (!ac) return;
    vol = vol === undefined ? 1 : vol;
    var t = ac.currentTime;
    var g = ac.createGain();
    g.connect(ac.destination);
    try {
      if (type === 'thud' || type === 'click') {
        var o = ac.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(type === 'thud' ? 150 : 420, t);
        o.frequency.exponentialRampToValueAtTime(type === 'thud' ? 55 : 160, t + 0.12);
        g.gain.setValueAtTime(0.5 * vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + (type === 'thud' ? 0.22 : 0.08));
        o.connect(g); o.start(t); o.stop(t + 0.25);
        var n = ac.createBufferSource(); n.buffer = noiseBuf(ac, 0.06);
        var ng = ac.createGain(); ng.gain.setValueAtTime(0.25 * vol, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        var hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
        n.connect(hp); hp.connect(ng); ng.connect(ac.destination); n.start(t);
      } else if (type === 'swish' || type === 'comb') {
        var s = ac.createBufferSource(); s.buffer = noiseBuf(ac, 0.3);
        var bp = ac.createBiquadFilter(); bp.type = 'bandpass';
        bp.frequency.setValueAtTime(type === 'swish' ? 900 : 3200, t);
        bp.frequency.exponentialRampToValueAtTime(type === 'swish' ? 2600 : 5200, t + 0.2);
        bp.Q.value = type === 'swish' ? 1.2 : 4;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.45 * vol, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        s.connect(bp); bp.connect(g); s.start(t);
      } else if (type === 'coin' || type === 'good') {
        [0, 0.09].forEach(function (dt, i) {
          var o2 = ac.createOscillator(); o2.type = 'sine';
          o2.frequency.value = type === 'coin' ? (i ? 1568 : 1175) : (i ? 784 : 587);
          var g2 = ac.createGain();
          g2.gain.setValueAtTime(0.0001, t + dt);
          g2.gain.exponentialRampToValueAtTime(0.25 * vol, t + dt + 0.01);
          g2.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.35);
          o2.connect(g2); g2.connect(ac.destination); o2.start(t + dt); o2.stop(t + dt + 0.4);
        });
      } else if (type === 'bad') {
        var o3 = ac.createOscillator(); o3.type = 'sawtooth';
        o3.frequency.setValueAtTime(180, t); o3.frequency.linearRampToValueAtTime(110, t + 0.2);
        var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
        g.gain.setValueAtTime(0.18 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        o3.connect(lp); lp.connect(g); o3.start(t); o3.stop(t + 0.3);
      }
    } catch (e) { /* звук не обязателен */ }
  };

  /* Непрерывный гул веретена: возвращает объект с set(speed) и stop(). */
  G.hum = function () {
    var ac = G.audio();
    if (!ac) return { set: function () { }, stop: function () { } };
    var o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = 60;
    lp.type = 'lowpass'; lp.frequency.value = 400;
    g.gain.value = 0;
    o.connect(lp); lp.connect(g); g.connect(ac.destination); o.start();
    return {
      set: function (v) {
        try {
          o.frequency.setTargetAtTime(50 + v * 140, ac.currentTime, 0.05);
          g.gain.setTargetAtTime(v * 0.06, ac.currentTime, 0.05);
        } catch (e) { }
      },
      stop: function () { try { g.gain.setTargetAtTime(0, ac.currentTime, 0.03); o.stop(ac.currentTime + 0.2); } catch (e) { } }
    };
  };

  G.buzz = function (ms) {
    try { if (navigator.vibrate && G.S.sound) navigator.vibrate(ms); } catch (e) { }
  };

  /* ---------- Иконки (inline SVG, один штрих) ---------- */
  var P = {
    seed: '<ellipse cx="9" cy="13" rx="3" ry="5" transform="rotate(-25 9 13)"/><ellipse cx="15" cy="11" rx="3" ry="5" transform="rotate(20 15 11)"/>',
    sheaf: '<path d="M12 21V9M12 21l-4-12M12 21l4-12M8 9c-1-3 0-5 1-6M16 9c1-3 0-5-1-6M12 9V3"/><path d="M8.5 15h7"/>',
    straw: '<path d="M7 21L10 3M11 21L13 3M15 21l1-18M8 14h8"/>',
    tresta: '<path d="M5 18L19 6M5 15L17 5M7 20L20 9"/><circle cx="17" cy="16" r="2"/>',
    myaty: '<path d="M4 9c3 2 5-2 8 0s5-2 8 0M4 14c3 2 5-2 8 0s5-2 8 0"/><path d="M6 18l2 1M14 18l1 2M17 4l1 2"/>',
    fiber: '<path d="M8 3c0 6 2 9 1 18M12 3c0 6-1 10 0 18M16 3c0 6-2 9-1 18"/><path d="M6 4h12"/>',
    kudel: '<path d="M12 3c5 0 7 5 6 9s-3 9-6 9-5-5-6-9 1-9 6-9z"/><path d="M10 7c1 4 0 9 1 12M14 7c-1 4 0 9-1 12"/>',
    tow: '<path d="M4 16c2-4 4 2 6-2s4 2 6-2 3 1 4 0M5 20c3-3 5 1 8-1s4 0 6-2M6 11c2-2 4 1 6-1"/>',
    yarn: '<ellipse cx="12" cy="12" rx="8" ry="5"/><path d="M5 10c4 3 10 3 14 0M5 14c4-3 10-3 14 0"/>',
    yarn2: '<ellipse cx="12" cy="12" rx="8" ry="6"/><path d="M4.5 10c5 3 10 3 15 0M4.5 14c5-3 10-3 15 0M12 6v12"/>',
    redyarn: '<ellipse cx="12" cy="12" rx="8" ry="5" fill="#a8231d" stroke="#a8231d"/><path d="M5 10c4 3 10 3 14 0M5 14c4-3 10-3 14 0" stroke="#f4efe4"/>',
    holst: '<rect x="4" y="6" width="16" height="12" rx="1"/><path d="M4 10h16M4 14h16M8 6v12M12 6v12M16 6v12"/>',
    cloth: '<path d="M4 7h13a3 3 0 010 6H4zM4 13h13a3 3 0 010 6H4"/><path d="M4 7v12"/>',
    white: '<path d="M4 7h13a3 3 0 010 6H4zM4 13h13a3 3 0 010 6H4"/><path d="M4 7v12"/><path d="M19 3l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
    leaf: '<path d="M5 19C5 10 11 5 20 4c-1 9-6 15-15 15z"/><path d="M5 19l9-9"/>',
    bark: '<rect x="4" y="7" width="16" height="10" rx="2"/><path d="M8 7v10M12 7c-1 3 1 7 0 10M16 7v10"/>',
    onion: '<path d="M12 3c-1 3-7 6-7 11a7 7 0 0014 0c0-5-6-8-7-11z"/><path d="M12 8c-2 2-3 5-3 7M12 8c2 2 3 5 3 7"/>',
    root: '<path d="M12 3v6M8 9h8l-2 4-2 8-2-8z"/><path d="M10 15l-3 3M14 15l3 3"/>',
    indigo: '<rect x="5" y="8" width="14" height="10" rx="1" fill="#2e4a8c" stroke="#2e4a8c"/><path d="M5 8l3-3h11v10l-0 3"/>',
    salt: '<path d="M7 20h10l1-11H6z"/><path d="M6 9l2-4h8l2 4"/><path d="M10 13l1 1M13 15l1 1"/>',
    jug: '<path d="M9 4h6M10 4v3c-3 2-4 5-4 8a6 6 0 0012 0c0-3-1-6-4-8V4"/><path d="M18 11c2 0 3 1 3 3s-1 3-3 3"/>',
    pattern: '<path d="M12 3l9 9-9 9-9-9z"/><path d="M12 8l4 4-4 4-4-4z"/>',
    pot: '<path d="M4 9h16v4a8 6 0 01-16 0z"/><path d="M3 9h18M8 21l1-2M16 21l-1-2M9 6c0-2 2-2 2-4M13 6c0-2 2-2 2-4"/>',
    skatert: '<path d="M3 8h18l-2 11H5z"/><path d="M3 8l2-3h14l2 3"/><path d="M8 12l2 2-2 2M12 12l2 2-2 2M16 12l2 2-2 2" stroke="#a8231d"/>',
    ash: '<path d="M5 19h14l-2-6H7z"/><path d="M9 13c0-2 1-3 0-5M13 13c0-2 1-3 0-5M16 13c0-1.5.6-2 0-3.5"/>',
    rope: '<path d="M7 3c4 2 6 4 6 7s-4 4-4 7 2 4 6 4"/><path d="M11 3c4 2 6 4 6 7s-4 4-4 7 2 4 4 4"/><path d="M8 6l3 1M10 11l3 1M9 16l3 1"/>',
    lace: '<path d="M3 8h18"/><path d="M3 8c1.5 5 4.5 5 6 0 1.5 5 4.5 5 6 0 1.5 5 4.5 5 6 0"/><circle cx="6" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18" cy="12" r="1"/><path d="M6 15v3M12 15v4M18 15v3"/>',
    stamp: '<rect x="4" y="12" width="16" height="7" rx="1"/><path d="M10 12V7h4v5M9 4h6v3H9z"/><path d="M7 15h2M11 15h2M15 15h2" stroke="#2e4a8c"/>',
    pestr: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 9h16M4 15h16M9 4v16M15 4v16" stroke="#a8231d"/>',
    girl: '<circle cx="12" cy="7" r="3.2"/><path d="M8.8 7c-1 3-1 6 1 7M15 9l2 6"/><path d="M7 21l2-7h6l2 7z"/>',
    church: '<path d="M12 2v4M10.2 3.8h3.6"/><path d="M6 21V11l6-5 6 5v10z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/><path d="M3 21h18"/>',
    boy: '<circle cx="12" cy="6.5" r="3"/><path d="M9 4.5c1-1.5 5-1.5 6 0"/><path d="M8 21v-8a4 4 0 0 1 8 0v8M10 21v-4M14 21v-4"/>',
    baby: '<path d="M3 11h18c0 5-4 8-9 8s-9-3-9-8z"/><circle cx="9" cy="8" r="2.6"/><path d="M12 11c1-2 4-3 7-2"/>',
    mother: '<circle cx="11" cy="6" r="3"/><path d="M7.5 21l1-8c.3-2 2-3 3.5-3s3 1 3.3 3c1.6.8 2.2 2.5 1.7 4l-1 4z"/>',
    tub: '<path d="M4 8h16l-2 12H6z"/><path d="M4 12h16M5 16h14"/><path d="M9 6c0-2 2-2 2-4M14 6c0-2 2-2 2-4"/>',
    shirt: '<path d="M9 3l-5 3 1.5 4L7 9.5V21h10V9.5l1.5.5L20 6l-5-3c-.5 1.5-1.7 2.3-3 2.3S9.5 4.5 9 3z"/><path d="M10 8l2 2 2-2M10 17l2-2 2 2" stroke="#a8231d"/>',
    needle: '<path d="M4 20L18 6"/><ellipse cx="19" cy="5" rx="1.6" ry="1" transform="rotate(-45 19 5)"/><path d="M19 5c3 3-2 6-6 9s-7 4-5 7" stroke="#a8231d"/>',
    towel: '<rect x="6" y="3" width="12" height="18" rx="1"/><path d="M6 15h12M6 19h12" /><path d="M12 15.5l1.5 1.5-1.5 1.5-1.5-1.5z" fill="#a8231d" stroke="#a8231d"/>',
    coin: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    rain: '<path d="M6 14a4 4 0 010-8 5 5 0 019-1 4 4 0 011 9z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
    dew: '<path d="M12 3c3 5 5 8 5 11a5 5 0 01-10 0c0-3 2-6 5-11z"/>',
    cloud: '<path d="M6 18a4 4 0 010-8 5 5 0 019-1 4 4 0 011 9z"/>',
    frost: '<path d="M12 2v20M3 7l18 10M3 17l18-10"/><path d="M9 3l3 3 3-3M9 21l3-3 3 3"/>',
    snow: '<path d="M6 13a4 4 0 010-8 5 5 0 019-1 4 4 0 011 9z"/><circle cx="8" cy="18" r=".8"/><circle cx="12" cy="20" r=".8"/><circle cx="16" cy="18" r=".8"/>',
    home: '<path d="M3 11l9-7 9 7M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
    barn: '<path d="M3 10l9-6 9 6v10H3z"/><path d="M8 20v-6h8v6M8 14l8 6M16 14l-8 6"/>',
    scroll: '<path d="M6 4h11a2 2 0 012 2v12a2 2 0 01-2 2H7"/><path d="M6 4a2 2 0 00-2 2v1h4V6a2 2 0 00-2-2zM7 20a2 2 0 01-2-2V8"/><path d="M10 9h6M10 13h6M10 17h4"/>',
    chest: '<rect x="3" y="9" width="18" height="11" rx="1"/><path d="M3 9a9 4 0 0118 0M3 13h18"/><rect x="10" y="12" width="4" height="4"/>',
    book: '<path d="M4 4h6a2 2 0 012 2v14a2 2 0 00-2-2H4zM20 4h-6a2 2 0 00-2 2v14a2 2 0 012-2h6z"/>',
    flower: '<circle cx="12" cy="12" r="2"/><path d="M12 10c-2-3-1-6 0-7 1 1 2 4 0 7zM14 12c3-2 6-1 7 0-1 1-4 2-7 0zM12 14c2 3 1 6 0 7-1-1-2-4 0-7zM10 12c-3 2-6 1-7 0 1-1 4-2 7 0z"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    sound: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/>',
    mute: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9l5 6M21 9l-5 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  /* иконка ресурса; крашеная нить — своим цветом */
  G.resIcon = function (k) {
    var r = G.RES[k], svg = G.icon(r.icon);
    return r.dyed ? svg.split('#a8231d').join(r.dyed) : svg;
  };
  G.icon = function (name, cls) {
    return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (P[name] || P.flower) + '</svg>';
  };
})();
