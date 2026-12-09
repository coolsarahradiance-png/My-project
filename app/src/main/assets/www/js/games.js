/* Лён — мини-игры. Каждая — конструктор, возвращающий объект с layout/update/draw/down/move/up. */
(function () {
  var G = window.G, C = G.C;
  var TOP = 64, BOT = 70;

  function lerp(a, b, t) { return a + (b - a) * t; }
  function hexMix(a, b, t) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    var r = Math.round(lerp(pa >> 16, pb >> 16, t)), g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t)), bl = Math.round(lerp(pa & 255, pb & 255, t));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }
  /* детерминированный «случай» для неподвижных узоров */
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function woodBg(c, W, H) {
    var g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#3a2b21'); g.addColorStop(1, '#241a14');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1;
    for (var y = 30; y < H; y += 46) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y + 4); c.stroke(); }
  }
  function soilBg(c, x, y, w, h) {
    c.fillStyle = C.soil; c.fillRect(x, y, w, h);
    for (var yy = y + 6, i = 0; yy < y + h; yy += 13, i++) {
      c.fillStyle = i % 2 ? 'rgba(0,0,0,.14)' : 'rgba(255,230,200,.05)';
      c.fillRect(x, yy, w, 6);
    }
  }

  /* ================= ПОСЕВ ================= */
  G.Sow = function (opts) {
    var g = { done: false, score: 0, hint: '' };
    /* сеют, пока не прокрасится вся пашня, но не больше MAX взмахов */
    var cols = 6, rows = 9, MAX = opts.max || 10, throws = MAX, thrown = 0, COVER = 0.45, finished = false;
    var PER_THROW = cols * rows / 4.5; /* семени в одной горсти — примерно на пятую часть поля */
    var dens = []; for (var i = 0; i < cols * rows; i++) dens.push(0);
    var dots = [], flying = [], path = null, trail = [], f = {};
    var fl = new G.Floaters();

    g.layout = function (W, H) { f = { x: 14, y: TOP + 8, w: W - 28, h: H - TOP - BOT - 16 }; };
    function uncovered() { return dens.filter(function (d) { return d < COVER; }).length; }
    g.progress = function () { return finished ? 1 : 1 - uncovered() / dens.length; };
    g.down = function (p) { path = [p]; };
    g.move = function (p) {
      if (!path) return;
      var l = path[path.length - 1];
      if (Math.hypot(p.x - l.x, p.y - l.y) > 5) path.push(p);
    };
    g.up = function () {
      if (!path || finished) { path = null; return; }
      var pts = path; path = null;
      var L = 0;
      for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (L < 60) { fl.add(pts[0].x, pts[0].y, 'Шире взмах!', C.straw2); return; }
      /* равномерная выборка точек вдоль пути */
      var cw = f.w / cols, step = cw * 0.45, samples = [], acc = 0;
      samples.push(pts[0]);
      for (i = 1; i < pts.length; i++) {
        var d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        acc += d;
        while (acc >= step) {
          acc -= step;
          var t = 1 - acc / d;
          samples.push({ x: lerp(pts[i - 1].x, pts[i].x, t), y: lerp(pts[i - 1].y, pts[i].y, t) });
        }
      }
      var per = PER_THROW / samples.length;
      samples.forEach(function (s) {
        var u = (s.x - f.x) / f.w * cols, v = (s.y - f.y) / f.h * rows;
        var ws = [], sum = 0;
        for (var r = 0; r < rows; r++) for (var c2 = 0; c2 < cols; c2++) {
          var dd = Math.pow(c2 + 0.5 - u, 2) + Math.pow(r + 0.5 - v, 2);
          var w = dd < 4 ? Math.exp(-dd / (2 * 0.6 * 0.6)) : 0;
          ws.push(w); sum += w;
        }
        /* норма с «потерей» за краем: семя за межой пропадает */
        var full = 0; for (var k = -3; k <= 3; k++) for (var m = -3; m <= 3; m++) full += Math.exp(-(k * k + m * m) / (2 * 0.36));
        if (sum > 0) ws.forEach(function (w, idx) { dens[idx] += per * w / Math.max(sum, full * 0.55); });
        for (var n = 0; n < 4; n++) {
          flying.push({ x0: s.x, y0: s.y, x1: s.x + G.rand(-cw * 0.7, cw * 0.7), y1: s.y + G.rand(-cw * 0.7, cw * 0.7), t: 0, dur: G.rand(0.2, 0.45) });
        }
      });
      trail = pts.map(function (p) { return { x: p.x, y: p.y }; }); trail.life = 0.5;
      thrown++;
      G.sfx('swish', 0.6);
      var left = uncovered();
      if (left === 0 || thrown >= throws) {
        finished = true;
        /* ровность — по отклонению от средней густоты; непрокрашенные клетки — прогалы */
        var mean = dens.reduce(function (a, d) { return a + d; }, 0) / dens.length, dev = 0;
        dens.forEach(function (d) { dev += Math.abs(d / mean - 1); });
        dev /= dens.length;
        var cover = 1 - left / dens.length;
        g.score = G.clamp((1 - dev * 0.65) * Math.pow(cover, 1.5), 0, 1);
        fl.add(f.x + f.w / 2, f.y + f.h / 2, left ? 'Горсти кончились — прогалы остались' : 'Вся пашня засеяна!', left ? C.straw2 : C.white);
      }
    };
    g.update = function (dt) {
      fl.update(dt);
      if (trail.life) trail.life -= dt;
      for (var i = flying.length - 1; i >= 0; i--) {
        var s = flying[i]; s.t += dt;
        if (s.t >= s.dur) {
          if (s.x1 > f.x && s.x1 < f.x + f.w && s.y1 > f.y && s.y1 < f.y + f.h && dots.length < 3000)
            dots.push({ u: (s.x1 - f.x) / f.w, v: (s.y1 - f.y) / f.h, a: Math.random() * 3 });
          flying.splice(i, 1);
        }
      }
      g.hint = finished ? 'Посев окончен — заборониваем.' : 'Не засеяно клеток: ' + uncovered() + '. Осталось взмахов: ' + (throws - thrown) + '. Веди пальцем по тёмным клеткам с пунктиром.';
      if (finished && !flying.length) g.done = true;
    };
    g.draw = function (c, W, H) {
      c.fillStyle = '#5f7a3a'; c.fillRect(0, 0, W, H);
      soilBg(c, f.x, f.y, f.w, f.h);
      var cw = f.w / cols, ch = f.h / rows;
      /* клетки: светлые — ещё пустые, прокрашенные — засеяны, тёмные — пересев */
      for (var r = 0; r < rows; r++) for (var k = 0; k < cols; k++) {
        var d = dens[r * cols + k], x = f.x + k * cw, y = f.y + r * ch;
        if (d < COVER) {
          c.fillStyle = 'rgba(30,20,10,' + (0.32 - d / COVER * 0.12) + ')'; c.fillRect(x + 1, y + 1, cw - 2, ch - 2);
          c.strokeStyle = 'rgba(255,248,230,.6)'; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.strokeRect(x + 4, y + 4, cw - 8, ch - 8); c.setLineDash([]);
        } else if (d > 1.8) {
          c.fillStyle = 'rgba(150,70,30,' + Math.min(0.5, 0.25 + (d - 1.8) * 0.2) + ')'; c.fillRect(x + 1, y + 1, cw - 2, ch - 2);
        } else {
          c.fillStyle = 'rgba(214,180,104,' + (0.22 + Math.min(1, (d - COVER) / 0.8) * 0.16) + ')'; c.fillRect(x + 1, y + 1, cw - 2, ch - 2);
        }
      }
      c.fillStyle = '#d8b878';
      dots.forEach(function (d) {
        c.save(); c.translate(f.x + d.u * f.w, f.y + d.v * f.h); c.rotate(d.a);
        c.fillRect(-1, -1.6, 2, 3.2); c.restore();
      });
      c.fillStyle = '#ead39a';
      flying.forEach(function (s) {
        var t = s.t / s.dur, x = lerp(s.x0, s.x1, t), y = lerp(s.y0, s.y1, t) - Math.sin(t * Math.PI) * 18;
        c.fillRect(x - 1, y - 1, 2.4, 2.4);
      });
      if (path && path.length > 1 || (trail.life > 0)) {
        var pts = path || trail;
        c.strokeStyle = 'rgba(244,239,228,' + (path ? 0.5 : trail.life) + ')';
        c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
        pts.forEach(function (p, i) { if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); });
        c.stroke();
      }
      /* лукошко с горстями */
      c.font = G.font(14, 700); c.textAlign = 'right'; c.fillStyle = C.white;
      c.fillText('взмахов: ' + (throws - thrown) + ' · пустых клеток: ' + uncovered(), W - 20, H - BOT - 18);
      fl.draw(c);
    };
    return g;
  };

  /* ================= ПРОПОЛКА ================= */
  G.Weed = function () {
    var g = { done: false, score: 0, hint: 'Выдёргивай сорняки — широколистные кустики. Не тронь лён!' };
    var time = 0, DUR = 22, spawnT = 0.4, seedl = [], weeds = [], pulled = 0, spawned = 0, mistakes = 0, f = {};
    var fl = new G.Floaters(), pt = new G.Particles();
    for (var r = 0; r < 7; r++) for (var i = 0; i < 16; i++) seedl.push({ u: 0.04 + i / 16 + hash(r * 31 + i) * 0.03, v: 0.08 + r / 7 + hash(i * 7 + r) * 0.02 });

    g.layout = function (W, H) { f = { x: 10, y: TOP + 8, w: W - 20, h: H - TOP - BOT - 16 }; };
    g.progress = function () { return time / DUR; };
    function P(u, v) { return { x: f.x + u * f.w, y: f.y + v * f.h }; }
    g.down = function (p) {
      var best = null, bd = 34;
      weeds.forEach(function (w) {
        if (w.state) return;
        var q = P(w.u, w.v), d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bd) { bd = d; best = w; }
      });
      if (best) {
        best.state = 'pulled'; best.t = 0; pulled++;
        var q = P(best.u, best.v);
        for (var k = 0; k < 10; k++) pt.add(q.x, q.y, G.rand(-90, 90), G.rand(-260, -80), 0.6, k % 2 ? '#7c9a5c' : C.soil3, 3);
        G.sfx('swish', 0.4);
        return;
      }
      for (var s = 0; s < seedl.length; s++) {
        var q2 = P(seedl[s].u, seedl[s].v);
        if (Math.hypot(q2.x - p.x, q2.y - p.y) < 14) {
          mistakes++; seedl[s].hurt = 1;
          fl.add(p.x, p.y - 10, 'Лён помяла!', C.madder2); G.sfx('bad', 0.6); G.buzz(40);
          return;
        }
      }
    };
    g.update = function (dt, ended) {
      fl.update(dt); pt.update(dt);
      if (ended) return;
      time += dt;
      spawnT -= dt;
      if (spawnT <= 0 && time < DUR - 2.5) {
        spawnT = G.rand(0.55, 0.95);
        weeds.push({ u: G.rand(0.06, 0.94), v: G.rand(0.08, 0.94), age: 0, life: 3.4, kind: Math.random() < 0.5 ? 0 : 1, state: null });
        spawned++;
      }
      weeds.forEach(function (w) {
        if (w.state === 'pulled') { w.t += dt; return; }
        w.age += dt;
        if (!w.state && w.age > w.life) { w.state = 'grown'; var q = P(w.u, w.v); fl.add(q.x, q.y - 16, 'Заглушил', C.straw2); }
      });
      if (time >= DUR) {
        g.score = spawned ? G.clamp(pulled / spawned - mistakes * 0.06, 0, 1) : 1;
        g.done = true;
      }
      g.hint = 'Выдернуто: ' + pulled + ' из ' + spawned + '. Нажимай на широколистные сорняки, лён не трогай.';
    };
    function drawSeedling(c, x, y, hurt) {
      c.strokeStyle = hurt ? '#8a7a40' : C.green3; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x, y - 8); c.stroke();
      for (var k = 0; k < 3; k++) {
        var yy = y + 4 - k * 5;
        c.beginPath(); c.moveTo(x, yy); c.lineTo(x - 4, yy - 3); c.moveTo(x, yy); c.lineTo(x + 4, yy - 3); c.stroke();
      }
    }
    function drawWeed(c, x, y, s, kind, grown) {
      c.save(); c.translate(x, y); c.scale(s, s);
      var leaf = kind ? '#7c9a5c' : '#6f8f6a';
      for (var k = 0; k < 5; k++) {
        c.save(); c.rotate(k / 5 * Math.PI * 2 + kind);
        c.fillStyle = leaf; c.beginPath(); c.ellipse(0, -9, 6, 9, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -2); c.lineTo(0, -15); c.stroke();
        c.restore();
      }
      c.fillStyle = kind ? '#8a5a7a' : '#a9b98a'; c.beginPath(); c.arc(0, 0, 3.5, 0, Math.PI * 2); c.fill();
      if (grown) { c.fillStyle = 'rgba(40,30,20,.25)'; c.beginPath(); c.arc(0, 0, 16, 0, Math.PI * 2); c.fill(); }
      c.restore();
    }
    g.draw = function (c, W, H) {
      c.fillStyle = '#5f7a3a'; c.fillRect(0, 0, W, H);
      soilBg(c, f.x, f.y, f.w, f.h);
      seedl.forEach(function (s) { var q = P(s.u, s.v); drawSeedling(c, q.x, q.y, s.hurt); });
      weeds.forEach(function (w) {
        var q = P(w.u, w.v);
        if (w.state === 'pulled') {
          if (w.t < 0.5) { c.globalAlpha = 1 - w.t * 2; drawWeed(c, q.x, q.y - w.t * 120, 1, w.kind); c.globalAlpha = 1; }
          return;
        }
        var s = w.state === 'grown' ? 1.25 : G.clamp(w.age / 1.2, 0.3, 1) * (1 + w.age * 0.06);
        drawWeed(c, q.x, q.y, s, w.kind, w.state === 'grown');
      });
      pt.draw(c); fl.draw(c);
    };
    return g;
  };

  /* ================= ТЕРЕБЛЕНИЕ ================= */
  G.Pull = function (opts) {
    var g = { done: false, score: 0, hint: '' };
    var total = opts.clusters || 12, per = 6, pulledN = 0, good = 0, bad = 0, wave = 0, clusters = [], start = null, groundY = 0, W0 = 0, H0 = 0;
    var fl = new G.Floaters(), pt = new G.Particles(), flyers = [], nextT = 0, time = 0;
    var col = { green: ['#7a9a3e', '#5f8a30'], early: ['#bdb04c', '#9fa640'], yellow: ['#d6b24c', '#c29a3a'], brown: ['#9a7040', '#7a5530'] }[opts.stage] || ['#bdb04c', '#9fa640'];
    function makeRow() {
      clusters = [];
      for (var i = 0; i < per; i++) {
        var stems = [];
        for (var k = 0; k < 9; k++) stems.push({ dx: G.rand(-14, 14), h: G.rand(0.82, 1), ph: Math.random() * 6 });
        clusters.push({ i: i, stems: stems, gone: false });
      }
      wave++;
    }
    makeRow();
    g.layout = function (W, H) { W0 = W; H0 = H; groundY = H * 0.72; };
    g.progress = function () { return pulledN / total; };
    function cx(i) { var w = (W0 - 40) / per; return 20 + w * (i + 0.5); }
    g.down = function (p) { start = p; };
    g.up = function (p) {
      if (!start) return;
      var s = start; start = null;
      if (p.y - s.y > -H0 * 0.12) { fl.add(s.x, s.y, 'Тяни вверх!', C.straw2); return; }
      var w = (W0 - 40) / per, idx = Math.floor((s.x - 20) / w);
      var cl = clusters[idx];
      if (!cl || cl.gone) { fl.add(s.x, s.y, 'Здесь уже чисто', C.linen); return; }
      cl.gone = true; pulledN++;
      var root = s.y > groundY - H0 * 0.11;
      if (root) { good++; fl.add(cx(idx), groundY - H0 * 0.42, 'С корнем!', C.white); G.sfx('swish', 0.7); }
      else { bad++; fl.add(cx(idx), s.y, 'Сорвала верхушки', C.madder2); G.sfx('bad', 0.5); G.buzz(30); }
      flyers.push({ x: cx(idx), y: 0, t: 0, root: root, stems: cl.stems });
      for (var k = 0; k < 8; k++) pt.add(cx(idx) + G.rand(-12, 12), groundY, G.rand(-60, 60), G.rand(-200, -60), 0.7, C.soil3, 3);
      if (clusters.every(function (c) { return c.gone; }) && pulledN < total) nextT = 0.5;
    };
    g.update = function (dt) {
      time += dt; fl.update(dt); pt.update(dt);
      flyers.forEach(function (f) { f.t += dt; });
      flyers = flyers.filter(function (f) { return f.t < 0.8; });
      if (nextT > 0) { nextT -= dt; if (nextT <= 0) makeRow(); }
      g.hint = 'Хватай пучок у самого корня и тяни вверх. Осталось пучков: ' + (total - pulledN);
      if (pulledN >= total && !flyers.length) { g.score = good / Math.max(1, good + bad); g.done = true; }
    };
    function drawStems(c, x, base, stems, sc, broken) {
      stems.forEach(function (s) {
        var h = (groundY - TOP - 40) * s.h * sc;
        var sw = Math.sin(time * 1.6 + s.ph) * 4;
        c.strokeStyle = col[0]; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(x + s.dx, base); c.quadraticCurveTo(x + s.dx + sw * 0.5, base - h * 0.5, x + s.dx + sw, base - h); c.stroke();
        if (!broken) {
          c.fillStyle = col[1];
          for (var k = 0; k < 3; k++) { c.beginPath(); c.arc(x + s.dx + sw + (k - 1) * 4, base - h - 2 - (k % 2) * 4, 2.6, 0, Math.PI * 2); c.fill(); }
        }
      });
    }
    g.draw = function (c, W, H) {
      var sky = c.createLinearGradient(0, 0, 0, groundY);
      sky.addColorStop(0, '#9fb7cf'); sky.addColorStop(1, '#e8dcc0');
      c.fillStyle = sky; c.fillRect(0, 0, W, groundY);
      c.fillStyle = '#6e7d58'; c.beginPath(); c.moveTo(0, groundY - 40);
      for (var x = 0; x <= W; x += 30) c.lineTo(x, groundY - 40 - hash(x) * 22);
      c.lineTo(W, groundY); c.lineTo(0, groundY); c.fill();
      c.fillStyle = C.soil; c.fillRect(0, groundY, W, H - groundY);
      c.fillStyle = 'rgba(244,239,228,.14)'; c.fillRect(0, groundY - H * 0.11, W, H * 0.11);
      c.strokeStyle = 'rgba(244,239,228,.5)'; c.setLineDash([6, 6]); c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(0, groundY - H * 0.11); c.lineTo(W, groundY - H * 0.11); c.stroke(); c.setLineDash([]);
      c.fillStyle = 'rgba(244,239,228,.85)'; c.font = G.font(15, 700); c.textAlign = 'center';
      c.fillText('хватай здесь, у корня, — и тяни вверх', W / 2, groundY + 30);
      clusters.forEach(function (cl) { if (!cl.gone) drawStems(c, cx(cl.i), groundY, cl.stems, 1); });
      flyers.forEach(function (f) {
        var t = f.t / 0.8;
        c.save(); c.globalAlpha = 1 - t;
        var x = lerp(f.x, 40, t), y = groundY - t * 120;
        c.translate(x, y); c.rotate(-t * 1.2);
        drawStems(c, 0, 0, f.stems, f.root ? 1 : 0.6, !f.root);
        if (f.root) { c.strokeStyle = C.soil3; c.beginPath(); c.moveTo(-6, 0); c.lineTo(0, 10); c.lineTo(6, 0); c.stroke(); }
        c.restore();
      });
      /* сноп-бабка из вытеребленного */
      var sheaves = Math.floor(pulledN / 2);
      for (var i = 0; i < Math.min(sheaves, 8); i++) {
        var sx = 26 + i * 18, sy = H - BOT - 12;
        c.fillStyle = col[0]; c.beginPath(); c.moveTo(sx - 8, sy); c.lineTo(sx, sy - 40); c.lineTo(sx + 8, sy); c.fill();
        c.fillStyle = C.wood3; c.fillRect(sx - 6, sy - 20, 12, 3);
      }
      pt.draw(c); fl.draw(c);
    };
    return g;
  };

  /* ================= МЯТЬЁ ================= */
  G.Break = function (opts) {
    var g = { done: false, score: 0, hint: 'Бей, когда коленце стебля под челюстью мялки.' };
    var per = 8, seg = 64, gap = 170, nodes = [], scroll = -60, jawT = 0, sum = 0, total = 0, W0 = 0, H0 = 0, jawX = 0, y0 = 0, streak = 0;
    var fl = new G.Floaters(), pt = new G.Particles();
    for (var b = 0; b < opts.count; b++) for (var i = 0; i < per; i++) nodes.push({ wx: b * (per * seg + gap) + i * seg + seg, b: b, st: 0 });
    total = nodes.length;
    g.layout = function (W, H) { W0 = W; H0 = H; jawX = W * 0.4; y0 = H * 0.5; };
    g.progress = function () { return nodes.filter(function (n) { return n.st !== 0; }).length / total; };
    function sx(n) { return W0 + n.wx - scroll; }
    g.down = function () {
      if (jawT > 0.05) return;
      jawT = 0.16; G.sfx('thud', 0.8);
      var best = null, bd = 1e9;
      nodes.forEach(function (n) { if (n.st === 0) { var d = Math.abs(sx(n) - jawX); if (d < bd) { bd = d; best = n; } } });
      if (best && bd <= 14) { best.st = 1; streak++; sum += 1; crack(best, 'Ровно!'); }
      else if (best && bd <= 34) { best.st = 0.6; streak = 0; sum += 0.6; crack(best, 'Хорошо'); }
      else { streak = 0; fl.add(jawX, y0 - 70, 'Мимо', C.linen2); }
    };
    function crack(n, word) {
      for (var k = 0; k < 14; k++) pt.add(jawX + G.rand(-10, 10), y0 + 4, G.rand(-120, 120), G.rand(-220, -40), 0.9, k % 3 ? '#8a6a42' : '#c9a86a', G.rand(2, 4));
      fl.add(jawX, y0 - 70, word, word === 'Ровно!' ? C.white : C.straw2);
      G.buzz(15);
    }
    g.update = function (dt, ended) {
      fl.update(dt); pt.update(dt);
      if (jawT > 0) jawT = Math.max(0, jawT - dt);
      if (ended) return;
      var unresolved = nodes.filter(function (n) { return n.st === 0; });
      var bi = unresolved.length ? unresolved[0].b : opts.count - 1;
      scroll += (105 + bi * 14) * dt;
      nodes.forEach(function (n) {
        if (n.st === 0 && sx(n) < jawX - 40) { n.st = -1; fl.add(jawX - 40, y0 + 50, 'Пропустила', C.madder2); }
      });
      var last = nodes[nodes.length - 1];
      if (!unresolved.length && sx(last) < -20) { g.score = sum / total; g.done = true; }
      g.hint = streak >= 3 ? 'Хороший ритм! Подряд: ' + streak : 'Бей, когда тёмное коленце стебля под челюстью мялки.';
    };
    g.draw = function (c, W, H) {
      woodBg(c, W, H);
      /* нижняя часть мялки */
      c.fillStyle = C.wood3; G.rr(c, 0, y0 + 16, W, 30, 4); c.fill();
      c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, y0 + 40, W, 6);
      /* направляющая под ударом */
      c.fillStyle = 'rgba(232,194,90,.18)'; c.fillRect(jawX - 14, y0 - 30, 28, 46);
      /* пучок тресты: отрезки между коленцами */
      for (var b = 0; b < opts.count; b++) {
        var startX = W + b * (per * seg + gap) - scroll;
        var endX = startX + per * seg + seg;
        if (endX < -10 || startX > W + 10) continue;
        for (var i = 0; i <= per; i++) {
          var x1 = startX + i * seg, x2 = x1 + seg;
          var right = nodes[b * per + Math.min(i, per - 1)];
          var left = i > 0 ? nodes[b * per + i - 1] : null;
          var brokenSeg = (left && left.st > 0) || (i === 0 && right.st > 0);
          if (brokenSeg) {
            c.strokeStyle = C.straw2; c.lineWidth = 1.2;
            for (var k = 0; k < 7; k++) {
              c.beginPath(); c.moveTo(x1, y0 - 9 + k * 3);
              c.bezierCurveTo(x1 + seg * 0.3, y0 - 13 + k * 3 + hash(k + i) * 6, x2 - seg * 0.3, y0 - 6 + k * 3 - hash(k * 3 + i) * 6, x2, y0 - 9 + k * 3);
              c.stroke();
            }
          } else {
            c.fillStyle = (left && left.st < 0) ? '#8c7448' : '#a8874a';
            c.fillRect(x1, y0 - 10, seg, 20);
            c.strokeStyle = 'rgba(60,40,20,.35)'; c.lineWidth = 1;
            for (var k2 = 0; k2 < 4; k2++) { c.beginPath(); c.moveTo(x1, y0 - 6 + k2 * 4); c.lineTo(x2, y0 - 6 + k2 * 4); c.stroke(); }
          }
        }
        for (var j = 0; j < per; j++) {
          var n = nodes[b * per + j], x = startX + (j + 1) * seg;
          if (n.st === 0) {
            var near = Math.abs(x - jawX) < 34;
            c.fillStyle = near ? C.gold : '#5a3c22';
            c.fillRect(x - 3, y0 - 13, 6, 26);
          } else if (n.st < 0) { c.fillStyle = '#4a3020'; c.fillRect(x - 2, y0 - 11, 4, 22); }
        }
      }
      /* верхняя челюсть на шарнире: поднята, при ударе ложится на пучок */
      var drop = jawT > 0 ? Math.sin((jawT / 0.16) * Math.PI) : 0;
      var hx = Math.max(16, jawX - 150), hy = y0 - 10, len = jawX - hx + 70;
      c.save(); c.translate(hx, hy); c.rotate(-0.42 * (1 - drop));
      c.fillStyle = C.wood4; G.rr(c, 0, -20, len, 20, 5); c.fill();
      c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, -4, len, 4);
      c.fillStyle = C.wood3;
      for (var rb = 30; rb < len - 6; rb += 22) c.fillRect(rb, -2, 8, 5);
      c.restore();
      c.fillStyle = C.wood2; c.beginPath(); c.arc(hx, hy - 8, 9, 0, Math.PI * 2); c.fill();
      /* рукоять */
      pt.draw(c); fl.draw(c);
      c.fillStyle = 'rgba(244,239,228,.7)'; c.font = G.font(13); c.textAlign = 'center';
      c.fillText('Нажимай в любом месте экрана', W / 2, H - BOT - 20);
    };
    return g;
  };

  /* ================= ТРЕПАНИЕ ================= */
  G.Scutch = function (opts) {
    var g = { done: false, score: 0, hint: '', errors: 0 };
    /* У каждого участка пучка — счётная загрязнённость: 0 (чисто) … 3 (много костры). Один точный удар снимает одну ступень. */
    var Z = 6, zones, bi = 0, scores = [], start = null, blade = null, wait = 0, L = {}, hurtB = 0, total = 0;
    var fl = new G.Floaters(), pt = new G.Particles();
    var FIB = ['#e8d9a8', '#c4a974', '#a2865e', '#7d6446'];
    function newBundle() {
      zones = []; hurtB = 0; total = 0;
      for (var i = 0; i < Z; i++) {
        var lv = Math.random() < 0.15 ? 0 : 1 + Math.floor(Math.random() * 3);
        zones.push({ lv: lv, d: 0, glow: 0 }); total += lv;
      }
      if (total < 5) { zones[2].lv = 3; zones[3].lv = Math.max(zones[3].lv, 2); total = zones.reduce(function (a, z) { return a + z.lv; }, 0); }
    }
    function left() { return zones.reduce(function (a, z) { return a + z.lv; }, 0); }
    newBundle();
    g.layout = function (W, H) {
      L = { W: W, px: W * 0.5 - 70, pw: 24, y0: TOP + 70, y1: H - BOT - 36, bx: W * 0.5, bw: 76 };
      L.zh = (L.y1 - L.y0) / Z;
    };
    g.progress = function () { return (bi + (total ? 1 - left() / total : 1)) / opts.count; };
    g.down = function (p) { start = p; };
    g.move = function () { };
    g.up = function (p) {
      if (!start || wait > 0) { start = null; return; }
      var s = start; start = null;
      var dx = p.x - s.x, dy = p.y - s.y;
      if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.9) { fl.add(G.clamp(p.x, 90, L.W - 90), p.y, 'Бей поперёк, вбок', C.straw2); return; }
      var minX = Math.min(s.x, p.x), maxX = Math.max(s.x, p.x);
      if (minX > L.bx || maxX < L.bx) { fl.add(G.clamp(p.x, 90, L.W - 90), p.y, 'Мимо пучка', C.linen2); return; }
      var t = (L.bx - s.x) / dx, y = s.y + dy * t;
      if (y < L.y0 - 10 || y > L.y1 + 10) { fl.add(L.bx, G.clamp(y, L.y0, L.y1), 'Мимо пучка', C.linen2); return; }
      var zf = G.clamp((y - L.y0) / L.zh, 0, Z - 0.001), z = Math.floor(zf), fr = zf - z;
      /* удар у самой границы чистого участка засчитываем соседнему грязному */
      if (!zones[z].lv) {
        if (fr < 0.3 && z > 0 && zones[z - 1].lv) z--;
        else if (fr > 0.7 && z < Z - 1 && zones[z + 1].lv) z++;
      }
      var zn = zones[z], zy = L.y0 + (z + 0.5) * L.zh;
      blade = { y: zy, dir: dx > 0 ? 1 : -1, t: 0 };
      G.sfx('swish', 0.9);
      if (zn.lv > 0) {
        zn.lv--;
        var n = 10 + zn.lv * 4;
        for (var k = 0; k < n; k++) pt.add(L.bx + G.rand(-30, 30), zy + G.rand(-L.zh / 2, L.zh / 2), dx * G.rand(0.6, 1.8), G.rand(-200, 20), 1, k % 2 ? '#6b4f33' : '#9a7a50', G.rand(2, 4));
        if (!zn.lv) { zn.glow = 1; G.sfx('click', 0.5); }
      } else {
        zn.d++; hurtB++; g.errors++;
        fl.add(L.bx, zy, 'Тут уже чисто — рвёшь волокно', C.madder2); G.buzz(30);
        for (var m = 0; m < 8; m++) pt.add(L.bx + G.rand(-20, 20), zy, dx * 0.6, -80, 0.8, C.linen2, 2);
      }
      if (!left()) {
        var sc = G.clamp(1 - 0.15 * hurtB, 0.2, 1);
        scores.push(sc);
        fl.add(L.bx, L.y0 - 34, hurtB ? 'Отрёпан, но с очёсом' : 'Чисто, без порчи!', C.white); G.sfx('good', 0.6);
        wait = 0.8;
      }
    };
    g.update = function (dt) {
      fl.update(dt); pt.update(dt);
      zones.forEach(function (z) { if (z.glow > 0) z.glow = Math.max(0, z.glow - dt * 1.6); });
      if (blade) { blade.t += dt; if (blade.t > 0.18) blade = null; }
      if (wait > 0) {
        wait -= dt;
        if (wait <= 0) {
          bi++;
          if (bi >= opts.count) { g.score = scores.reduce(function (a, b) { return a + b; }, 0) / scores.length; g.done = true; bi = opts.count - 1; }
          else newBundle();
        }
      }
      var r = left();
      g.hint = 'Пучок ' + Math.min(bi + 1, opts.count) + ' из ' + opts.count + '. ' + (r ? 'Осталось ударов: ' + r + ' — сколько тёмных точек справа от пучка.' : 'Пучок чистый.');
    };
    g.draw = function (c, W, H) {
      woodBg(c, W, H);
      /* стойка-доска */
      c.fillStyle = C.wood3; c.fillRect(L.px, L.y0 - 30, L.pw, H - L.y0);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(L.px + L.pw - 5, L.y0 - 30, 5, H - L.y0);
      /* пучок по участкам */
      var strands = 24;
      for (var zi = 0; zi < Z; zi++) {
        var zn = zones[zi], ya = L.y0 + zi * L.zh, yb = ya + L.zh;
        c.lineWidth = 1.8;
        for (var s = 0; s < strands; s++) {
          var ox = (s / (strands - 1) - 0.5) * L.bw;
          c.strokeStyle = s % 3 ? FIB[zn.lv] : hexMix(FIB[zn.lv], '#000000', 0.12);
          c.beginPath();
          c.moveTo(L.bx + ox + Math.sin(ya * 0.05 + s) * 2, ya);
          c.lineTo(L.bx + ox + Math.sin(yb * 0.05 + s) * 2, yb);
          c.stroke();
        }
        if (!zn.lv) {
          /* чистое волокно блестит */
          c.strokeStyle = 'rgba(255,255,240,.55)'; c.lineWidth = 1.2;
          for (var h = 0; h < 4; h++) {
            var hx = L.bx + (h / 3 - 0.5) * L.bw * 0.7;
            c.beginPath(); c.moveTo(hx, ya + 4); c.lineTo(hx + 2, yb - 4); c.stroke();
          }
        }
        if (zn.glow > 0) { c.fillStyle = 'rgba(255,240,190,' + zn.glow * 0.5 + ')'; c.fillRect(L.bx - L.bw / 2 - 4, ya, L.bw + 8, L.zh); }
        /* костра: чем выше ступень, тем больше и крупнее крошки */
        var ns = [0, 7, 15, 26][zn.lv];
        c.fillStyle = '#3e2c1d';
        for (var k = 0; k < ns; k++) {
          var kx = L.bx + (hash(zi * 97 + k) - 0.5) * L.bw * 0.9, ky = ya + 3 + hash(zi * 13 + k * 7) * (L.zh - 8);
          c.fillRect(kx, ky, 2 + zn.lv, 4 + zn.lv);
        }
        /* порванное волокно */
        c.strokeStyle = 'rgba(230,221,203,.7)'; c.lineWidth = 1;
        for (var m = 0; m < zn.d * 5; m++) {
          var fx = L.bx + (hash(zi * 5 + m) > 0.5 ? 1 : -1) * L.bw / 2, fy = ya + hash(m * 3 + zi) * L.zh;
          c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + (fx > L.bx ? 16 : -16), fy + 7); c.stroke();
        }
        /* метка справа: тёмные точки — сколько ударов нужно; галочка — чисто */
        var mx = L.bx + L.bw / 2 + 26, my = ya + L.zh / 2;
        c.fillStyle = zn.lv ? 'rgba(230,221,203,.92)' : 'rgba(230,221,203,.35)'; G.rr(c, mx - 12, my - 13, 50, 26, 13); c.fill();
        if (zn.lv) {
          for (var q = 0; q < zn.lv; q++) { c.fillStyle = '#4a2f1c'; c.beginPath(); c.arc(mx + q * 13, my, 5, 0, Math.PI * 2); c.fill(); }
        } else {
          c.strokeStyle = '#9fd06a'; c.lineWidth = 3.5; c.lineCap = 'round';
          c.beginPath(); c.moveTo(mx + 2, my); c.lineTo(mx + 8, my + 6); c.lineTo(mx + 20, my - 6); c.stroke(); c.lineCap = 'butt';
        }
        if (zi) { c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(L.bx - L.bw / 2 - 6, ya); c.lineTo(L.bx + L.bw / 2 + 6, ya); c.stroke(); c.setLineDash([]); }
      }
      c.strokeStyle = '#cdb67e'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(L.bx - L.bw / 2, L.y0); c.quadraticCurveTo(L.px + L.pw / 2, L.y0 - 44, L.px - 8, L.y0 + 10); c.stroke();
      /* трепало */
      if (blade) {
        var tt = blade.t / 0.18, x = blade.dir > 0 ? lerp(L.bx - 140, L.bx + 140, tt) : lerp(L.bx + 140, L.bx - 140, tt);
        c.save(); c.translate(x, blade.y); c.rotate(blade.dir * 0.08);
        c.fillStyle = C.wood4; G.rr(c, -60, -9, 120, 18, 8); c.fill();
        c.fillStyle = C.wood2; c.fillRect(blade.dir > 0 ? -90 : 60, -5, 30, 10);
        c.restore();
      }
      pt.draw(c); fl.draw(c);
    };
    return g;
  };

  /* ================= ЧЕСАНИЕ ================= */
  G.Hackle = function (opts) {
    var g = { done: false, score: 0, hint: '', tears: 0, goods: 0, pulls: 0 };
    var bi = 0, prog = 0, drag = null, off = 0, tow = 0, wait = 0, L = {};
    var fl = new G.Floaters(), pt = new G.Particles();
    g.layout = function (W, H) {
      L = { combY: H * 0.58, cx0: W * 0.18, cx1: W * 0.82, handY: TOP + 40, len: H * 0.34, W: W, H: H };
    };
    g.progress = function () { return (bi + Math.min(1, prog)) / opts.count; };
    g.down = function (p) { if (wait <= 0) drag = { y0: p.y, t0: p.t, y: p.y, x: p.x }; };
    g.move = function (p) { if (drag) { drag.y = p.y; off = G.clamp(p.y - drag.y0, 0, L.H * 0.5); } };
    g.up = function (p) {
      if (!drag) return;
      var d = drag; drag = null;
      var dist = p.y - d.y0, dt = Math.max(0.05, (p.t - d.t0) / 1000);
      if (d.y0 > L.combY - 20) { fl.add(p.x, p.y, 'Начинай выше гребня', C.straw2); return; }
      if (p.y < L.combY + 30) { fl.add(p.x, p.y, 'Протяни сквозь гребень', C.straw2); return; }
      var sp = dist / dt / L.H;
      g.pulls++;
      G.sfx('comb', 0.8);
      var tx = (L.cx0 + L.cx1) / 2;
      if (sp < 0.8) { prog += 0.07; fl.add(tx, L.combY - 50, 'Медленно — увереннее', C.straw2); tow += 0.4; }
      else if (sp <= 2.9) { prog += 0.17; g.goods++; fl.add(tx, L.combY - 50, 'Ровно', C.white); tow += 0.5; }
      else { prog += 0.09; g.tears++; tow += 1.3; fl.add(tx, L.combY - 50, 'Резко! Рвёшь волокно', C.madder2); G.buzz(30); }
      for (var k = 0; k < 8; k++) pt.add(G.rand(L.cx0 + 40, L.cx1 - 40), L.combY + 6, G.rand(-40, 40), G.rand(-30, 60), 1.2, '#b9a274', 3, 200);
      if (prog >= 1) { wait = 0.7; fl.add(tx, L.handY + 60, 'Кудель!', C.gold); G.sfx('good', 0.6); }
    };
    g.update = function (dt) {
      fl.update(dt); pt.update(dt);
      if (!drag) off *= Math.pow(0.0005, dt);
      if (wait > 0) {
        wait -= dt;
        if (wait <= 0) {
          bi++; prog = 0;
          if (bi >= opts.count) {
            bi = opts.count;
            g.score = g.pulls ? G.clamp(g.goods / g.pulls - g.tears * 0.03, 0, 1) : 0;
            g.done = true;
          }
        }
      }
      g.hint = 'Горсть ' + Math.min(bi + 1, opts.count) + ' из ' + opts.count + '. Веди пальцем сверху вниз сквозь гребень — плавно и уверенно.';
    };
    g.draw = function (c, W, H) {
      woodBg(c, W, H);
      var p = Math.min(1, prog), hy = L.handY + off;
      /* пряди */
      var n = 30;
      for (var i = 0; i < n; i++) {
        var x0 = W / 2 + (i / (n - 1) - 0.5) * 70;
        var spread = (i / (n - 1) - 0.5) * (90 - p * 40);
        var amp = (1 - p) * 9 + 1.5;
        c.strokeStyle = hexMix('#9c8256', '#ead9a8', p * 0.9 + hash(i) * 0.1);
        c.lineWidth = 1.3;
        c.beginPath(); c.moveTo(x0, hy + 18);
        for (var s = 1; s <= 10; s++) {
          var t = s / 10, y = hy + 18 + L.len * t;
          c.lineTo(x0 + spread * t + Math.sin(i * 1.7 + s * 1.3) * amp * t, y);
        }
        c.stroke();
      }
      if (p > 0.6) { c.strokeStyle = 'rgba(255,250,230,' + (p - 0.6) + ')'; c.lineWidth = 2; c.beginPath(); c.moveTo(W / 2 - 4, hy + 30); c.lineTo(W / 2 - 4 + 10, hy + L.len * 0.8); c.stroke(); }
      /* кулак */
      c.fillStyle = '#c99b78'; G.rr(c, W / 2 - 44, hy - 10, 88, 34, 14); c.fill();
      c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(W / 2 - 40, hy + 8, 80, 3);
      /* гребень */
      c.fillStyle = C.wood3; G.rr(c, L.cx0 - 14, L.combY, L.cx1 - L.cx0 + 28, 22, 4); c.fill();
      c.fillStyle = '#9fa3a8';
      var step = opts.fine ? 6 : 9;
      for (var x = L.cx0; x <= L.cx1; x += step) c.fillRect(x, L.combY - 26, 2, 27);
      /* очёс на полу */
      var r = Math.min(70, 14 + tow * 4);
      c.fillStyle = '#b9a274';
      for (var k = 0; k < 7; k++) { c.beginPath(); c.ellipse(W * 0.22 + k * 6, H - BOT - 14, r * 0.5, r * 0.22, 0, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = 'rgba(244,239,228,.6)'; c.font = G.font(12); c.textAlign = 'left';
      c.fillText('очёс', W * 0.22 - 10, H - BOT - 30 - r * 0.2);
      pt.draw(c); fl.draw(c);
    };
    return g;
  };

  /* ================= ПРЯДЕНИЕ ================= */
  G.Spin = function (opts) {
    var wheel = !!opts.wheel, coarse = opts.material === 'ochyos';
    var zlo = coarse ? 0.35 : 0.42, zhi = coarse ? 0.86 : 0.78;
    var g = { done: false, score: 0, hint: '', breaks: 0 };
    var s = 0.25, D = 0.5, v = 0, acc = 0, len = 0, TARGET = wheel ? 24 : 26, rate = wheel ? 1.35 : 1;
    var good = 0, tot = 0, brk = 0, pause = 0, phase = 0, drafter = null, spinner = null, L = {}, warnT = 0, time = 0;
    var fl = new G.Floaters(), hum = null;
    g.layout = function (W, H) {
      L = { W: W, H: H, zoneY: H * 0.6, sx: W * 0.68, sy: H * 0.24, sh: H * 0.3, mx: W - 26, my0: TOP + 30, my1: H * 0.44 };
    };
    g.begin = function () { hum = G.hum(); };
    g.dispose = function () { if (hum) hum.stop(); };
    g.progress = function () { return len / TARGET; };
    g.down = function (p) {
      if (p.x < L.W * 0.5 && p.y > L.zoneY - 40) { drafter = { id: p.id, x: p.x, y: p.y, t: p.t }; }
      else if (p.x >= L.W * 0.5) {
        spinner = { id: p.id, x: p.x };
        if (wheel) { s = Math.min(1.15, s + 0.2); G.sfx('click', 0.4); }
      }
    };
    g.move = function (p) {
      if (drafter && p.id === drafter.id) {
        var d = Math.abs(p.y - drafter.y) + Math.abs(p.x - drafter.x) * 0.5;
        acc += d / (L.H * 0.5);
        drafter.x = p.x; drafter.y = p.y;
      } else if (spinner && p.id === spinner.id && !wheel) {
        var dx = Math.abs(p.x - spinner.x);
        s = Math.min(1.15, s + dx / L.W * 0.9);
        spinner.x = p.x;
      }
    };
    g.up = function (p) {
      if (drafter && p.id === drafter.id) drafter = null;
      if (spinner && p.id === spinner.id) spinner = null;
    };
    g.update = function (dt, ended) {
      fl.update(dt);
      time += dt;
      if (ended) { if (hum) hum.set(0); return; }
      var vRaw = acc / Math.max(dt, 0.001); acc = 0;
      v += (vRaw - v) * Math.min(1, dt * 7);
      if (!drafter) v *= Math.pow(0.02, dt);
      s = Math.max(0, s - (wheel ? 0.06 : 0.17) * dt);
      phase += s * dt * 28;
      if (hum) hum.set(Math.min(1, s));
      if (pause > 0) { pause -= dt; v = 0; return; }
      D += (0.6 * s - 0.42 * v - 0.02) * dt;
      D = G.clamp(D, 0, 1.4);
      if (v > 0.2) {
        len += v * dt * rate;
        tot += v * dt;
        if (D >= zlo && D <= zhi) good += v * dt;
        else if (D >= zlo - 0.1 && D <= zhi + 0.1) good += 0.5 * v * dt;
        if (D < 0.2) {
          brk += dt;
          if (brk > 0.25) {
            brk = 0; g.breaks++; pause = 1; D = 0.48; len = Math.max(0, len - 0.8);
            fl.add(L.W * 0.4, L.H * 0.38, 'Обрыв! Нить слабая', C.madder2); G.sfx('bad'); G.buzz(60);
          }
        } else brk = 0;
        if (D > 0.97) { warnT -= dt; if (warnT <= 0) { warnT = 2; fl.add(L.W * 0.4, L.H * 0.38, 'Перекрутила', C.straw2); } }
      }
      if (s < 0.22) g.hint = wheel ? 'Нажимай подножку справа — колесо крутит веретено.' : 'Раскрути веретено: проводи пальцем вбок по правой половине.';
      else if (D > zhi) g.hint = 'Нить перекручена — тяни прядь быстрее (левая половина).';
      else if (D < zlo && v > 0.2) g.hint = 'Нить слабая — тяни медленнее или крути сильнее.';
      else if (v < 0.2) g.hint = 'Вытягивай прядь: води пальцем вверх-вниз по левой половине.';
      else g.hint = 'Хорошо! Держи крутку в синей полосе.';
      if (len >= TARGET) {
        g.score = tot ? G.clamp(good / tot - g.breaks * 0.05, 0, 1) : 0;
        g.done = true;
      }
    };
    g.draw = function (c, W, H) {
      woodBg(c, W, H);
      /* окно с лучиной — тёплый свет */
      var glow = c.createRadialGradient(W * 0.3, H * 0.22, 10, W * 0.3, H * 0.22, H * 0.5);
      glow.addColorStop(0, 'rgba(232,194,90,.22)'); glow.addColorStop(1, 'rgba(232,194,90,0)');
      c.fillStyle = glow; c.fillRect(0, 0, W, H);
      /* прялка: лопасть с резьбой */
      var lx = W * 0.16, ly = TOP + 16, lw = 58, lh = H * 0.3;
      c.fillStyle = C.wood4; G.rr(c, lx - lw / 2, ly, lw, lh, 10); c.fill();
      c.strokeStyle = C.madder; c.lineWidth = 2;
      for (var k = 0; k < 3; k++) { var yy = ly + lh * 0.62 + k * 12; c.beginPath(); c.moveTo(lx - 18, yy); c.lineTo(lx, yy - 6); c.lineTo(lx + 18, yy); c.stroke(); }
      c.fillStyle = C.wood3; c.fillRect(lx - 7, ly + lh, 14, H * 0.6 - ly - lh);
      /* кудель */
      c.fillStyle = coarse ? '#a8956c' : '#ddcb98';
      for (var b = 0; b < 9; b++) { c.beginPath(); c.ellipse(lx + Math.sin(b) * 12, ly + 18 + b * 7, 30 - b, 10, 0, 0, Math.PI * 2); c.fill(); }
      /* прядь и нить */
      var fx = lx + 26, fy = ly + 66, tx = L.sx, ty = L.sy;
      c.fillStyle = coarse ? 'rgba(168,149,108,.8)' : 'rgba(221,203,152,.85)';
      c.beginPath(); c.moveTo(fx - 4, fy - 14); c.lineTo(fx + 34, fy + 6); c.lineTo(fx - 4, fy + 14); c.fill();
      if (pause <= 0) {
        var kinks = D > 0.97;
        c.strokeStyle = coarse ? '#c2ad80' : '#efe3bf'; c.lineWidth = coarse ? 2.4 : 1.6;
        c.beginPath(); c.moveTo(fx + 30, fy + 4);
        for (var i = 1; i <= 20; i++) {
          var t = i / 20, x = lerp(fx + 30, tx, t), y = lerp(fy + 4, ty, t) + Math.sin(t * Math.PI) * 18;
          if (kinks && i % 5 === 0) { c.arc(x, y, 3, 0, Math.PI * 2); c.moveTo(x, y); }
          else c.lineTo(x + Math.sin(time * 20 * s + i) * (D < zlo ? 1.5 : 0.3), y);
        }
        c.stroke();
      } else {
        c.strokeStyle = '#efe3bf'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(fx + 30, fy + 4); c.lineTo(fx + 70, fy + 40); c.stroke();
      }
      /* веретено */
      var sh = L.sh, cop = Math.min(1, len / TARGET);
      c.save(); c.translate(tx, ty);
      c.fillStyle = C.wood4;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(10, sh * 0.6, 3, sh); c.lineTo(-3, sh); c.quadraticCurveTo(-10, sh * 0.6, 0, 0); c.fill();
      c.fillStyle = coarse ? '#b8a37a' : '#e7dcbd';
      c.beginPath(); c.ellipse(0, sh * 0.42, 5 + cop * 16, sh * 0.2 * (0.4 + cop * 0.6), 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(80,60,40,.45)'; c.lineWidth = 1;
      for (var st = 0; st < 6; st++) {
        var yy2 = ((st * 12 + phase * 6) % 72) - 36;
        c.beginPath(); c.moveTo(-5 - cop * 15, sh * 0.42 + yy2 * 0.5 * cop); c.lineTo(5 + cop * 15, sh * 0.42 + yy2 * 0.5 * cop + 6); c.stroke();
      }
      c.restore();
      /* шкала крутки */
      var mx = L.mx, my0 = L.my0, my1 = L.my1, mh = my1 - my0;
      function my(val) { return my1 - G.clamp(val / 1.2, 0, 1) * mh; }
      c.fillStyle = 'rgba(0,0,0,.35)'; G.rr(c, mx - 9, my0, 18, mh, 9); c.fill();
      c.fillStyle = 'rgba(79,114,184,.85)'; c.fillRect(mx - 9, my(zhi), 18, my(zlo) - my(zhi));
      c.fillStyle = C.white; c.fillRect(mx - 13, my(D) - 2, 26, 4);
      c.save(); c.translate(mx - 18, (my0 + my1) / 2); c.rotate(-Math.PI / 2);
      c.font = G.font(12); c.textAlign = 'center'; c.fillStyle = 'rgba(244,239,228,.75)'; c.fillText('крутка', 0, 0); c.restore();
      /* зоны управления */
      var zy = L.zoneY;
      c.fillStyle = drafter ? 'rgba(226,195,117,.18)' : 'rgba(226,195,117,.08)';
      G.rr(c, 10, zy, W / 2 - 16, H - BOT - zy - 6, 14); c.fill();
      c.fillStyle = spinner ? 'rgba(79,114,184,.25)' : 'rgba(79,114,184,.1)';
      G.rr(c, W / 2 + 6, zy, W / 2 - 16, H - BOT - zy - 6, 14); c.fill();
      c.fillStyle = 'rgba(244,239,228,.8)'; c.font = G.font(15, 700); c.textAlign = 'center';
      c.fillText('тяни прядь', W * 0.25, zy + 28);
      c.fillText(wheel ? 'подножка' : 'крути веретено', W * 0.75, zy + 28);
      c.font = G.font(12);
      c.fillText('води пальцем вверх-вниз', W * 0.25, zy + 48);
      c.fillText(wheel ? 'нажимай в ритм' : 'проводи вбок', W * 0.75, zy + 48);
      /* вращение */
      c.fillStyle = 'rgba(0,0,0,.35)'; G.rr(c, W / 2 + 22, H - BOT - 34, W / 2 - 48, 10, 5); c.fill();
      c.fillStyle = C.flax2; G.rr(c, W / 2 + 22, H - BOT - 34, (W / 2 - 48) * Math.min(1, s), 10, 5); c.fill();
      fl.draw(c);
    };
    return g;
  };

  /* ================= ТКАЦКИЙ СТАН: общая часть ================= */
  /* Проборка «в ёлку» 1-2-3-4-3-2 на четырёх нитченках; подножки А, Б — полотняное, 1–4 — саржевые (по две нитченки). */
  G.LOOM = {
    thread: function (four, i) { return four ? [0, 1, 2, 3, 2, 1][i % 6] : i % 2; },
    tread: function (four) {
      return four
        ? [{ l: 'А', lift: [0, 2] }, { l: 'Б', lift: [1, 3] }, { l: '1', lift: [0, 1] }, { l: '2', lift: [1, 2] }, { l: '3', lift: [2, 3] }, { l: '4', lift: [3, 0] }]
        : [{ l: 'А', lift: [0] }, { l: 'Б', lift: [1] }];
    },
    /* узорная вещь: фон, кайма, узорная полоса из мотива, кайма, фон */
    draft: function (motif, band) {
      var d = [[[0, 1, 0], 0], [[1, 0], 2]], b = [];
      for (var i = 0; i < band; i++) b.push(motif[i % motif.length]);
      d.push([b, 1]); d.push([[0, 1], 2]); d.push([[0, 1, 0], 0]);
      return d;
    }
  };
  /* Нарисовать кусок ткани: rows — [{t, col}], снизу вверх. */
  G.drawCloth = function (c, x0, yBottom, w, warpN, rowH, rows, four, warpCol) {
    var tread = G.LOOM.tread(four), cw = w / warpN, wa = Array.isArray(warpCol);
    c.fillStyle = '#3a2d22'; c.fillRect(x0, yBottom - rows.length * rowH, w, rows.length * rowH);
    rows.forEach(function (r, ri) {
      var ry = yBottom - (ri + 1) * rowH, lift = tread[r.t].lift;
      for (var j = 0; j < warpN; j++) {
        var xj = x0 + j * cw;
        if (lift.indexOf(G.LOOM.thread(four, j)) >= 0) { c.fillStyle = wa ? warpCol[j] : warpCol; c.fillRect(xj + cw * 0.12, ry, cw * 0.76, rowH); }
        else { c.fillStyle = r.col; c.fillRect(xj, ry + rowH * 0.14, cw, rowH * 0.72); }
      }
    });
  };

  /* ================= ТКАЧЕСТВО ================= */
  G.Weave = function (opts) {
    var cfg = G.CLOTH[opts.type];
    var four = cfg.shafts === 4;
    var tread = G.LOOM.tread(four);
    var seq = [], red = [];
    if (opts.draft) {
      opts.draft.forEach(function (part) { part[0].forEach(function (t) { seq.push(t); red.push(part[1]); }); });
    } else {
      for (var r = 0; r < cfg.rows; r++) { seq.push(r % 2); red.push(0); }
    }
    var rows = seq.length;
    var warpCol = opts.type === 'holst' ? '#bfae8c' : '#ebe4d4';
    var weftCol = opts.type === 'holst' ? '#a8966f' : (opts.type === 'polotno' ? '#ddd3bd' : '#efe9dc');
    var cols = opts.colors || { 1: C.madder, 2: C.madder };
    if (opts.warpCols) warpCol = opts.warpCols;
    function colOf(flag, r) { return opts.rowCols ? opts.rowCols[r] : flag ? cols[flag] : weftCol; }
    var g = { done: false, score: 0, hint: '', errors: 0 };
    var row = 0, phase = 'treadle', chosen = -1, cloth = [], shuttle = null, beatT = 0, rowStart = 0, time = 0, rhythm = 0, start = null, L = {};
    var fl = new G.Floaters();

    g.layout = function (W, H) {
      L = { W: W, H: H, x0: 22, x1: W - 22, top: TOP + 52, yC: H * 0.64, ty: H * 0.72, th: H - BOT - H * 0.72 - 6 };
      L.cw = (L.x1 - L.x0) / cfg.warp;
      L.rowH = Math.min(12, (L.yC - L.top - 70) / rows);
    };
    g.progress = function () { return row / rows; };
    function lifted(t, i) { return tread[t].lift.indexOf(G.LOOM.thread(four, i)) >= 0; }
    function fell() { return L.yC - row * L.rowH; }
    function dirRight() { return row % 2 === 0; }

    g.down = function (p) {
      start = p;
      if (p.y >= L.ty - 6) {
        var n = tread.length, w = (L.W - 32) / n;
        var idx = Math.floor((p.x - 16) / w);
        if (idx >= 0 && idx < n && (phase === 'treadle' || phase === 'shuttle')) {
          chosen = idx; phase = 'shuttle'; G.sfx('click', 0.6); start = null;
        }
        return;
      }
      if (phase === 'beat') {
        start = null;
        beatT = 0.14; G.sfx('thud', 0.7);
        cloth.push({ t: chosen, col: colOf(red[row], row) });
        if (chosen !== seq[row]) { g.errors++; fl.add(L.W / 2, fell() - 20, 'Ошибка в узоре', C.madder2); G.sfx('bad', 0.5); G.buzz(40); }
        if (time - rowStart < 4.5) rhythm++;
        row++; phase = 'treadle'; chosen = -1; rowStart = time;
        if (row >= rows) {
          var acc = G.clamp(1 - g.errors / rows * 2, 0, 1);
          g.score = acc * 0.8 + 0.2 * (rhythm / rows);
          g.done = true;
        }
      }
    };
    g.up = function (p) {
      if (!start) return;
      var s = start; start = null;
      if (phase !== 'shuttle') return;
      var dx = p.x - s.x;
      if (Math.abs(dx) < L.W * 0.28) { if (Math.abs(dx) > 10) fl.add(p.x, p.y, 'Шире — через весь зев', C.straw2); return; }
      if ((dx > 0) !== dirRight()) { fl.add(p.x, p.y, 'Челнок идёт в другую сторону', C.straw2); return; }
      shuttle = { t: 0, right: dx > 0 };
      phase = 'flying'; G.sfx('swish', 0.7);
    };
    g.update = function (dt) {
      time += dt; fl.update(dt);
      if (beatT > 0) beatT = Math.max(0, beatT - dt);
      if (shuttle) { shuttle.t += dt; if (shuttle.t > 0.28) { shuttle = null; phase = 'beat'; } }
      var want = tread[seq[Math.min(row, rows - 1)]].l;
      if (phase === 'treadle') g.hint = 'Ряд ' + (row + 1) + ' из ' + rows + ': нажми подножку «' + want + '».';
      else if (phase === 'shuttle') g.hint = 'Зев открыт. Проведи челнок ' + (dirRight() ? 'слева направо' : 'справа налево') + '.';
      else if (phase === 'beat') g.hint = 'Прибей уток бёрдом — нажми на стан.';
    };
    g.draw = function (c, W, H) {
      woodBg(c, W, H);
      /* схема заправки: ближайшие ряды */
      var cellW = Math.min(40, (W - 40) / 8);
      c.font = G.font(14, 700); c.textAlign = 'center';
      for (var k = -1; k < 7; k++) {
        var r = row + k; if (r < 0 || r >= rows) continue;
        var x = 20 + (k + 1) * cellW, y = TOP + 6;
        c.fillStyle = k === 0 ? C.linen : 'rgba(230,221,203,.18)';
        G.rr(c, x, y, cellW - 4, 34, 6); c.fill();
        c.fillStyle = red[r] ? cols[red[r]] : (k === 0 ? C.ink : C.linen2);
        if (r < row) c.fillStyle = 'rgba(230,221,203,.4)';
        c.fillText(tread[seq[r]].l, x + (cellW - 4) / 2, y + 23);
        if (red[r]) { c.fillStyle = cols[red[r]]; c.fillRect(x + 4, y + 28, cellW - 12, 3); }
      }
      /* нити основы */
      var fy = fell(), open = phase === 'shuttle' || phase === 'flying';
      var bY = beatT > 0 ? lerp(fy - 6, fy - 46, 1 - Math.sin(beatT / 0.14 * Math.PI)) : fy - 46;
      for (var i = 0; i < cfg.warp; i++) {
        var xi = L.x0 + (i + 0.5) * L.cw, up = open && chosen >= 0 && lifted(chosen, i);
        var wc = Array.isArray(warpCol) ? warpCol[i] : warpCol;
        c.strokeStyle = up ? (Array.isArray(warpCol) ? wc : '#fbf6ea') : (open ? 'rgba(200,188,160,.45)' : wc);
        c.lineWidth = up ? 2.2 : 1.3;
        c.beginPath(); c.moveTo(xi, L.top); c.lineTo(xi + (up ? 0 : 0), fy); c.stroke();
      }
      /* навой */
      c.fillStyle = C.wood3; G.rr(c, 10, L.top - 16, W - 20, 16, 6); c.fill();
      /* полотно */
      G.drawCloth(c, L.x0, L.yC, L.x1 - L.x0, cfg.warp, L.rowH, cloth, four, warpCol);
      /* грудница */
      c.fillStyle = C.wood4; G.rr(c, 10, L.yC, W - 20, 18, 6); c.fill();
      /* бёрдо */
      c.fillStyle = C.wood2; G.rr(c, 14, bY - 7, W - 28, 14, 4); c.fill();
      c.fillStyle = 'rgba(244,239,228,.25)'; c.fillRect(14, bY - 2, W - 28, 2);
      if (phase === 'beat') { c.strokeStyle = C.gold; c.lineWidth = 2; G.rr(c, 12, bY - 9, W - 24, 18, 5); c.stroke(); }
      /* челнок */
      var shY = fy - 22;
      var sx;
      if (shuttle) sx = shuttle.right ? lerp(-10, W + 10, shuttle.t / 0.28) : lerp(W + 10, -10, shuttle.t / 0.28);
      else if (phase === 'shuttle' || phase === 'treadle') sx = dirRight() ? 30 : W - 30;
      if (sx !== undefined) {
        if (shuttle) { c.strokeStyle = colOf(red[row], row); c.lineWidth = 2; c.beginPath(); c.moveTo(shuttle.right ? 0 : W, shY); c.lineTo(sx, shY); c.stroke(); }
        c.fillStyle = '#8c6a46'; c.beginPath(); c.ellipse(sx, shY, 24, 7, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = opts.rowCols ? opts.rowCols[Math.min(row, rows - 1)] : red[row] ? cols[red[row]] : '#e9dfc6'; c.fillRect(sx - 9, shY - 2.5, 18, 5);
        if (phase === 'shuttle') {
          c.strokeStyle = 'rgba(232,194,90,.8)'; c.lineWidth = 2; c.beginPath();
          var ax = dirRight() ? 60 : W - 60, d = dirRight() ? 1 : -1;
          c.moveTo(ax, shY); c.lineTo(ax + d * 60, shY); c.moveTo(ax + d * 60, shY); c.lineTo(ax + d * 50, shY - 7); c.moveTo(ax + d * 60, shY); c.lineTo(ax + d * 50, shY + 7); c.stroke();
        }
      }
      /* подножки */
      var n = tread.length, w = (W - 32) / n;
      for (var t = 0; t < n; t++) {
        var tx = 16 + t * w, pressed = t === chosen && phase !== 'treadle';
        var hl = phase === 'treadle';
        c.fillStyle = pressed ? C.wood2 : C.wood3;
        G.rr(c, tx + 3, L.ty + (pressed ? 8 : 0), w - 6, L.th - 8, 8); c.fill();
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(tx + 3, L.ty + L.th - 14 + (pressed ? 8 : 0), w - 6, 6);
        c.fillStyle = hl ? C.white : C.linen2; c.font = G.font(22, 700); c.textAlign = 'center';
        c.fillText(tread[t].l, tx + w / 2, L.ty + L.th / 2 + (pressed ? 14 : 6));
      }
      fl.draw(c);
    };
    return g;
  };

  /* ================= КРАШЕНИЕ ================= */
  G.Dye = function (opts) {
    var col = G.RES[opts.yarn].dyed, TARGET = 0.7;
    var g = { done: false, score: 0, hint: '', depth: 0 };
    var f = 0.55, T = 0.3, E = 1, D = 0, eAcc = 0, dAcc = 0, over = 0, time = 0, stir = null, L = {}, bubbles = [], lifted = false, liftT = 0;
    var fl = new G.Floaters(), pt = new G.Particles();
    var speed = opts.speed * (opts.mordant ? 1 : 0.85);
    var base0 = opts.base || C.linen;
    function shade(d) { return hexMix(base0, col, G.clamp(d / 1.05, 0, 1)); }
    g.layout = function (W, H) {
      L = { W: W, H: H, px: W / 2, py: H * 0.5, pr: Math.min(W * 0.38, H * 0.2), by: H - BOT - 70, bh: 58 };
    };
    g.progress = function () { return G.clamp(D / TARGET, 0, 1); };
    function inPot(p) { return Math.hypot(p.x - L.px, (p.y - L.py) * 1.6) < L.pr * 1.15 && p.y < L.by - 10; }
    g.down = function (p) {
      if (lifted) return;
      if (p.y >= L.by) {
        if (p.x < L.W / 2) {
          f = Math.min(1.25, f + 0.2); G.sfx('thud', 0.4);
          for (var k = 0; k < 8; k++) pt.add(L.px + G.rand(-30, 30), L.py + L.pr * 0.95, G.rand(-40, 40), G.rand(-160, -60), 0.7, k % 2 ? '#f0a03a' : '#e8c25a', 3, -50);
        } else finish();
        return;
      }
      if (inPot(p)) stir = { x: p.x, y: p.y };
    };
    g.move = function (p) {
      if (!stir) return;
      var d = Math.hypot(p.x - stir.x, p.y - stir.y);
      E = Math.min(1, E + d / L.W * 0.35);
      stir.x = p.x; stir.y = p.y;
    };
    g.up = function () { stir = null; };
    function finish() {
      if (lifted) return;
      lifted = true; liftT = 0;
      var sh = 1 - Math.min(1, Math.abs(D - TARGET) * 3);
      var even = dAcc ? eAcc / dAcc : E;
      g.depth = D;
      g.score = G.clamp(0.55 * sh + 0.3 * even + 0.15 * (1 - Math.min(1, over / 4)), 0, 1);
      fl.add(L.px, L.py - L.pr - 20, D < TARGET - 0.1 ? 'Бледновато' : D > TARGET + 0.1 ? 'Темновато' : 'В самый раз!', C.white);
      G.sfx('swish', 0.6);
    }
    g.update = function (dt) {
      time += dt; fl.update(dt); pt.update(dt);
      if (lifted) { liftT += dt; if (liftT > 0.9) g.done = true; return; }
      f = Math.max(0, f - 0.085 * dt);
      T += (f - T) * 0.55 * dt;
      var zone = T >= 0.55 && T <= 0.85;
      if (T > 0.9) over += dt;
      var rate = speed * (T < 0.35 ? 0.1 : zone ? 1 : 0.6);
      D += rate * dt; eAcc += E * rate * dt; dAcc += rate * dt;
      E = Math.max(0, E - 0.075 * dt);
      if (T > 0.5 && Math.random() < T * 0.4) bubbles.push({ x: G.rand(-0.8, 0.8), t: 0 });
      bubbles.forEach(function (b) { b.t += dt; }); bubbles = bubbles.filter(function (b) { return b.t < 0.6; });
      if (D >= 1.25) finish();
      if (T < 0.45) g.hint = 'Котёл остывает — подкинь дров. Краска берётся только в горячем отваре.';
      else if (T > 0.9) g.hint = 'Кипит ключом — нить грубеет. Не подкидывай дров.';
      else if (E < 0.5) g.hint = 'Пряжа красится пятнами — помешай в котле пальцем.';
      else if (D >= TARGET - 0.04) g.hint = 'Цвет как на образце — вынимай!';
      else g.hint = 'Держи жар в синей полосе, помешивай и следи за цветом.';
    };
    g.draw = function (c, W, H) {
      woodBg(c, W, H);
      var px = L.px, py = L.py, r = L.pr;
      /* огонь */
      var fh = 20 + Math.min(1.2, f) * 40;
      for (var k = 0; k < 7; k++) {
        var fx = px - r * 0.6 + k * r * 0.2, ff = fh * (0.6 + 0.4 * Math.sin(time * 9 + k * 2));
        c.fillStyle = k % 2 ? 'rgba(240,160,58,.85)' : 'rgba(232,194,90,.9)';
        c.beginPath(); c.moveTo(fx - 12, py + r * 1.05); c.quadraticCurveTo(fx, py + r * 1.05 - ff * 2, fx + 12, py + r * 1.05); c.fill();
      }
      c.fillStyle = '#4a3020'; c.fillRect(px - r * 0.8, py + r * 1.05, r * 1.6, 10);
      /* котёл */
      c.fillStyle = '#3d3a37'; c.beginPath(); c.ellipse(px, py + r * 0.15, r, r * 0.85, 0, 0, Math.PI); c.fill();
      c.fillRect(px - r, py - r * 0.1, r * 2, r * 0.26);
      var liq = hexMix('#8a7a5a', opts.bath || col, G.clamp(0.4 + D * 0.5, 0, 1));
      c.fillStyle = liq; c.beginPath(); c.ellipse(px, py - r * 0.1, r * 0.95, r * 0.28, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,.25)';
      bubbles.forEach(function (b) { c.beginPath(); c.arc(px + b.x * r * 0.8, py - r * 0.1 + Math.sin(b.x * 9) * r * 0.1, 2 + b.t * 6, 0, Math.PI * 2); c.fill(); });
      c.strokeStyle = '#2a2724'; c.lineWidth = 5; c.beginPath(); c.ellipse(px, py - r * 0.1, r, r * 0.3, 0, 0, Math.PI * 2); c.stroke();
      /* мотки на палке */
      var up = lifted ? Math.min(1, liftT * 2) * r * 0.9 : 0;
      c.fillStyle = C.wood4; c.fillRect(px - r * 1.2, py - r * 0.75 - up, r * 2.4, 8);
      var sk = opts.count;
      for (var i = 0; i < sk; i++) {
        var sx = px + (i - (sk - 1) / 2) * r * 0.5, top = py - r * 0.7 - up, len = r * 0.75;
        var base = shade(D);
        c.fillStyle = base; G.rr(c, sx - 14, top, 28, len, 12); c.fill();
        if (E < 0.85) {
          c.fillStyle = 'rgba(244,239,228,' + (0.85 - E) * 0.8 + ')';
          for (var m = 0; m < 5; m++) { c.beginPath(); c.ellipse(sx + (hash(i * 9 + m) - 0.5) * 18, top + hash(m * 5 + i) * len, 5, 9, 0, 0, Math.PI * 2); c.fill(); }
        }
        c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1;
        for (var q = 1; q < 6; q++) { c.beginPath(); c.moveTo(sx - 12, top + q * len / 6); c.lineTo(sx + 12, top + q * len / 6 + 3); c.stroke(); }
      }
      /* образец и текущий цвет */
      c.font = G.font(13); c.textAlign = 'center'; c.fillStyle = 'rgba(244,239,228,.85)';
      c.fillStyle = shade(TARGET); G.rr(c, W - 128, TOP + 14, 50, 40, 6); c.fill();
      c.fillStyle = shade(D); G.rr(c, W - 70, TOP + 14, 50, 40, 6); c.fill();
      c.fillStyle = 'rgba(244,239,228,.85)';
      c.fillText('образец', W - 103, TOP + 72); c.fillText('сейчас', W - 45, TOP + 72);
      /* жар */
      var mx = 26, my0 = TOP + 20, my1 = py + r * 0.6, mh = my1 - my0;
      function my(v) { return my1 - G.clamp(v / 1.1, 0, 1) * mh; }
      c.fillStyle = 'rgba(0,0,0,.35)'; G.rr(c, mx - 9, my0, 18, mh, 9); c.fill();
      c.fillStyle = 'rgba(79,114,184,.85)'; c.fillRect(mx - 9, my(0.85), 18, my(0.55) - my(0.85));
      c.fillStyle = T > 0.9 ? C.madder2 : C.white; c.fillRect(mx - 13, my(T) - 2, 26, 4);
      c.save(); c.translate(mx + 20, (my0 + my1) / 2); c.rotate(-Math.PI / 2); c.fillStyle = 'rgba(244,239,228,.75)'; c.fillText('жар', 0, 0); c.restore();
      /* ровность */
      var ex = px - r, ey = py + r * 1.05 + 24;
      c.fillStyle = 'rgba(0,0,0,.35)'; G.rr(c, ex, ey, r * 2, 8, 4); c.fill();
      c.fillStyle = C.straw; G.rr(c, ex, ey, r * 2 * E, 8, 4); c.fill();
      c.fillStyle = 'rgba(244,239,228,.75)'; c.fillText('ровность — мешай в котле', px, ey + 24);
      /* кнопки */
      c.fillStyle = C.wood3; G.rr(c, 16, L.by, W / 2 - 24, L.bh, 10); c.fill();
      c.fillStyle = C.madder; G.rr(c, W / 2 + 8, L.by, W / 2 - 24, L.bh, 10); c.fill();
      c.fillStyle = C.white; c.font = G.font(16, 700);
      c.fillText('Подкинуть дров', W / 4 + 4, L.by + L.bh / 2 + 6);
      c.fillText('Вынуть пряжу', W * 0.75 - 4, L.by + L.bh / 2 + 6);
      pt.draw(c); fl.draw(c);
    };
    return g;
  };

  /* ================= ВЫШИВКА ================= */
  /* крестик: нижний стежок темнее, верхний — с бликом */
  function cross(c, x, y, s, col, alpha) {
    var m = s * 0.17;
    c.save(); c.globalAlpha = alpha === undefined ? 1 : alpha; c.lineCap = 'round';
    c.lineWidth = Math.max(2, s * 0.22);
    c.strokeStyle = hexMix(col, '#000000', 0.25);
    c.beginPath(); c.moveTo(x + m, y + m); c.lineTo(x + s - m, y + s - m); c.stroke();
    c.strokeStyle = col;
    c.beginPath(); c.moveTo(x + s - m, y + m); c.lineTo(x + m, y + s - m); c.stroke();
    if (s > 10) {
      c.lineWidth = Math.max(1, s * 0.06); c.strokeStyle = 'rgba(255,255,255,.28)';
      c.beginPath(); c.moveTo(x + s - m - 1, y + m + 2); c.lineTo(x + m + 2, y + s - m - 1); c.stroke();
    }
    c.restore();
  }
  function fabric(c, x, y, w, h, s) {
    c.fillStyle = '#efe8d8'; c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(120,100,70,.13)'; c.lineWidth = 1;
    for (var gx = x; gx <= x + w + 0.5; gx += s / 2) { c.beginPath(); c.moveTo(gx, y); c.lineTo(gx, y + h); c.stroke(); }
    for (var gy = y; gy <= y + h + 0.5; gy += s / 2) { c.beginPath(); c.moveTo(x, gy); c.lineTo(x + w, gy); c.stroke(); }
  }
  /* предпросмотр вышивки в окне выбора */
  G.drawEmb = function (c, W, H, rows, cx, co) {
    var nc = rows[0].length, nr = rows.length, s = Math.floor(Math.min((W - 12) / nc, (H - 12) / nr));
    var x0 = Math.round((W - nc * s) / 2), y0 = Math.round((H - nr * s) / 2);
    fabric(c, 0, 0, W, H, s);
    rows.forEach(function (row, r) {
      for (var k = 0; k < nc; k++) { var ch = row[k]; if (ch !== '.') cross(c, x0 + k * s, y0 + r * s, s, ch === 'x' ? cx : co); }
    });
  };

  G.Stitch = function (opts) {
    var rows = opts.rows, nr = rows.length, nc = rows[0].length;
    var cols = { x: opts.cx, o: opts.co };
    var g = { done: false, score: 0, hint: '', errors: 0 };
    var st = [], total = 0, good = 0, stray = 0, wrongCol = 0, unpicks = 0;
    for (var r = 0; r < nr; r++) { st.push([]); for (var k = 0; k < nc; k++) { st[r].push(null); if (rows[r][k] !== '.') total++; } }
    var limit = Math.round(total * 0.85 + 14), time = 0, endT = -1, cur = 'x', drag = false, last = null, lastMiss = -9, L = {};
    var fl = new G.Floaters(), pt = new G.Particles();
    var twoCols = rows.some(function (row) { return row.indexOf('o') >= 0; });
    g.layout = function (W, H) {
      var by = H - BOT - 78, top = TOP + 40;
      var s = Math.floor(Math.min((W - 40) / (nc + 2), (by - top - 30) / (nr + 2), 34));
      L = { W: W, H: H, s: s, x0: Math.round((W - nc * s) / 2), y0: Math.round(top + (by - top - 30 - nr * s) / 2), by: by, bh: 62 };
    };
    g.progress = function () { return total ? good / total : 1; };
    function cellAt(p) {
      var k = Math.floor((p.x - L.x0) / L.s), r = Math.floor((p.y - L.y0) / L.s);
      if (k < 0 || r < 0 || k >= nc || r >= nr) return null;
      return { r: r, k: k, cx: (p.x - L.x0) / L.s - k - 0.5, cy: (p.y - L.y0) / L.s - r - 0.5 };
    }
    function place(c) {
      if (endT >= 0 || st[c.r][c.k]) return;
      var want = rows[c.r][c.k];
      st[c.r][c.k] = cur;
      var x = L.x0 + (c.k + 0.5) * L.s, y = L.y0 + (c.r + 0.5) * L.s;
      if (want === cur) {
        good++; G.sfx('click', 0.25);
        if (good === total) { endT = time; fl.add(L.W / 2, L.y0 - 14, 'Узор вышит!', C.white); G.sfx('good', 0.7); }
      } else {
        if (want === '.') stray++; else wrongCol++;
        g.errors++; lastMiss = time; G.buzz && G.buzz(20);
        fl.add(G.clamp(x, 80, L.W - 80), y - L.s, want === '.' ? 'мимо узора' : 'не тот цвет', C.madder2);
      }
    }
    g.down = function (p) {
      if (endT >= 0) return;
      if (p.y >= L.by) {
        if (twoCols) { cur = p.x < L.W / 2 ? 'x' : 'o'; G.sfx('swish', 0.3); }
        return;
      }
      var c = cellAt(p);
      if (!c) return;
      var have = st[c.r][c.k];
      if (have && have !== rows[c.r][c.k]) {
        /* распороть ошибочный крестик */
        st[c.r][c.k] = null; unpicks++;
        if (rows[c.r][c.k] === '.') stray--; else wrongCol--;
        time += 1.2; fl.add(G.clamp(L.x0 + (c.k + 0.5) * L.s, 80, L.W - 80), L.y0 + c.r * L.s, 'распорола', C.straw2);
        return;
      }
      drag = true; last = c.r + ':' + c.k; place(c);
    };
    g.move = function (p) {
      if (!drag) return;
      var c = cellAt(p);
      if (!c) return;
      var id = c.r + ':' + c.k;
      if (id === last || Math.abs(c.cx) > 0.36 || Math.abs(c.cy) > 0.36) return;
      last = id; place(c);
    };
    g.up = function () { drag = false; last = null; };
    function finish() {
      var t = G.clamp(1 - time / limit, 0, 1);
      var acc = G.clamp(good / total - 0.6 * (stray + wrongCol) / total - 0.1 * unpicks / total, 0, 1);
      g.score = G.clamp(acc * 0.88 + 0.12 * (good === total ? 0.4 + 0.6 * t : 0), 0, 1);
      g.done = true;
    }
    g.update = function (dt) {
      fl.update(dt); pt.update(dt);
      if (endT >= 0) { if (time - endT > 1.1) finish(); time += dt; return; }
      time += dt;
      if (time >= limit) { endT = time; fl.add(L.W / 2, L.y0 - 14, 'Лучина догорела', C.white); }
      var bad = stray + wrongCol;
      if (time - lastMiss < 2.5) g.hint = 'Ошибочный крестик можно распороть — коснись его.';
      else if (limit - time < limit * 0.2) g.hint = 'Лучина догорает — поторопись.';
      else if (!good) g.hint = 'Веди пальцем по наметке: каждая клетка — один крестик.' + (twoCols ? ' Цвет — катушкой внизу.' : '');
      else if (bad) g.hint = 'Ошибок: ' + bad + '. Коснись лишнего крестика, чтобы распороть.';
      else g.hint = 'Крестик к крестику, считай клетки.';
    };
    g.draw = function (c, W, H) {
      woodBg(c, W, H);
      var s = L.s, x0 = L.x0, y0 = L.y0;
      /* пяльцы и полотно */
      fabric(c, x0 - s, y0 - s, (nc + 2) * s, (nr + 2) * s, s);
      c.strokeStyle = C.wood4; c.lineWidth = 6; G.rr(c, x0 - s - 3, y0 - s - 3, (nc + 2) * s + 6, (nr + 2) * s + 6, 8); c.stroke();
      for (var r = 0; r < nr; r++) for (var k = 0; k < nc; k++) {
        var want = rows[r][k], have = st[r][k], x = x0 + k * s, y = y0 + r * s;
        if (have) {
          cross(c, x, y, s, cols[have]);
          if (have !== want) { c.strokeStyle = 'rgba(168,35,29,.75)'; c.lineWidth = 1.5; c.strokeRect(x + 1, y + 1, s - 2, s - 2); }
        } else if (want !== '.') {
          c.fillStyle = cols[want]; c.globalAlpha = 0.35;
          c.beginPath(); c.arc(x + s / 2, y + s / 2, Math.max(2, s * 0.14), 0, Math.PI * 2); c.fill();
          c.globalAlpha = 1;
        }
      }
      /* лучина — оставшееся время */
      var tf = G.clamp(1 - time / limit, 0, 1), ty = y0 + (nr + 1) * s + 18;
      c.fillStyle = 'rgba(0,0,0,.35)'; G.rr(c, x0, ty, nc * s, 8, 4); c.fill();
      c.fillStyle = tf < 0.2 ? C.madder2 : C.gold; G.rr(c, x0, ty, nc * s * tf, 8, 4); c.fill();
      c.fillStyle = 'rgba(244,239,228,.75)'; c.font = G.font(13); c.textAlign = 'center';
      c.fillText('лучина', x0 + nc * s / 2, ty + 24);
      /* катушки */
      var keys = twoCols ? ['x', 'o'] : ['x'];
      keys.forEach(function (key, i) {
        var bw = twoCols ? W / 2 - 24 : W - 32, bx = twoCols ? (i ? W / 2 + 8 : 16) : 16;
        c.fillStyle = key === cur ? C.linen : C.wood3; G.rr(c, bx, L.by, bw, L.bh, 10); c.fill();
        if (key === cur) { c.strokeStyle = C.gold; c.lineWidth = 3; G.rr(c, bx, L.by, bw, L.bh, 10); c.stroke(); }
        var sx = bx + 34, sy = L.by + L.bh / 2;
        c.fillStyle = C.wood4; c.fillRect(sx - 14, sy - 18, 28, 5); c.fillRect(sx - 14, sy + 13, 28, 5);
        c.fillStyle = cols[key]; c.fillRect(sx - 10, sy - 13, 20, 26);
        c.fillStyle = 'rgba(255,255,255,.2)'; for (var q = 0; q < 4; q++) c.fillRect(sx - 10, sy - 11 + q * 6, 20, 1.5);
        c.fillStyle = key === cur ? C.ink : C.white; c.font = G.font(16, 700); c.textAlign = 'left';
        c.fillText(opts.names[key], sx + 24, sy + 6);
      });
      pt.draw(c); fl.draw(c);
    };
    return g;
  };

  /* ================= БУЧЕНИЕ ================= */
  G.Buck = function (opts) {
    var g = { done: false, score: 0, hint: '' };
    var T = 0.45, P = 0, inZone = 0, total = 0, over = 0, time = 0, pockets = [], handled = 0, missed = 0, nextP = 2.5, L = {}, endT = -1;
    var fl = new G.Floaters(), pt = new G.Particles(), stones = [];
    g.layout = function (W, H) {
      L = { W: W, H: H, cx: W / 2, cy: H * 0.46, rw: Math.min(W * 0.4, 170), rh: H * 0.2, by: H - BOT - 72, bh: 60 };
    };
    g.progress = function () { return G.clamp(P, 0, 1); };
    g.down = function (p) {
      if (endT >= 0) return;
      if (p.y >= L.by) {
        T = Math.min(1.2, T + 0.17); G.sfx('thud', 0.5);
        stones.push({ x: L.cx + G.rand(-L.rw * 0.5, L.rw * 0.5), t: 0 });
        for (var k = 0; k < 10; k++) pt.add(L.cx + G.rand(-40, 40), L.cy - L.rh * 0.2, G.rand(-60, 60), G.rand(-220, -90), 0.6, 'rgba(240,240,235,.8)', 3, 300);
        return;
      }
      for (var i = 0; i < pockets.length; i++) {
        var q = pockets[i];
        if (Math.hypot(p.x - q.x, p.y - q.y) < 34) { pockets.splice(i, 1); handled++; G.sfx('click', 0.5); fl.add(q.x, q.y - 20, 'прижала', C.straw2); return; }
      }
    };
    g.move = function () { }; g.up = function () { };
    g.update = function (dt) {
      time += dt; fl.update(dt); pt.update(dt);
      stones.forEach(function (st) { st.t += dt; }); stones = stones.filter(function (st) { return st.t < 0.8; });
      if (endT >= 0) { if (time - endT > 0.9) g.done = true; return; }
      T = Math.max(0, T - 0.07 * dt);
      total += dt;
      var zone = T >= 0.6 && T <= 0.9;
      if (zone) { inZone += dt; P += dt / 18; }
      else if (T > 0.9) { P += dt / 30; over += dt; }
      else P += dt / 70;
      nextP -= dt;
      if (nextP <= 0 && T > 0.45) {
        nextP = G.rand(1.6, 3);
        pockets.push({ x: L.cx + G.rand(-L.rw * 0.6, L.rw * 0.6), y: L.cy + G.rand(-L.rh * 0.15, L.rh * 0.15), t: 0 });
      }
      for (var i = pockets.length - 1; i >= 0; i--) {
        pockets[i].t += dt;
        if (pockets[i].t > 3) { missed++; fl.add(pockets[i].x, pockets[i].y - 16, 'пузырь — недобучено', C.madder2); pockets.splice(i, 1); }
      }
      if (P >= 1) {
        endT = time;
        var even = (handled + missed) ? handled / (handled + missed) : 1;
        g.score = G.clamp(0.5 * even + 0.4 * (inZone / total) + 0.1 * (1 - Math.min(1, over / 5)), 0, 1);
        fl.add(L.cx, L.cy - L.rh - 30, 'Холст выбучен', C.white); G.sfx('good', 0.6);
      }
      if (T < 0.55) g.hint = 'Щёлок остывает — брось в кадку раскалённый камень.';
      else if (T > 0.95) g.hint = 'Через край кипит! Не бросай камни, пусть уймётся.';
      else if (pockets.length) g.hint = 'Холст вздувается пузырём — прижми его пальцем ко дну.';
      else g.hint = 'Держи щёлок на кипу в синей полосе.';
    };
    g.draw = function (c, W, H) {
      woodBg(c, W, H);
      var cx = L.cx, cy = L.cy, rw = L.rw, rh = L.rh;
      /* кадка */
      c.fillStyle = '#6b4a30';
      c.beginPath(); c.moveTo(cx - rw, cy - rh * 0.3); c.lineTo(cx + rw, cy - rh * 0.3); c.lineTo(cx + rw * 0.82, cy + rh * 1.6); c.lineTo(cx - rw * 0.82, cy + rh * 1.6); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1;
      for (var k = -4; k <= 4; k++) { c.beginPath(); c.moveTo(cx + k * rw * 0.22, cy - rh * 0.3); c.lineTo(cx + k * rw * 0.18, cy + rh * 1.6); c.stroke(); }
      c.fillStyle = '#3d3a37'; c.fillRect(cx - rw * 0.97, cy + rh * 0.2, rw * 1.94, 7); c.fillRect(cx - rw * 0.86, cy + rh * 1.25, rw * 1.72, 7);
      /* щёлок и холст */
      c.fillStyle = hexMix('#8f8466', '#c9c2a8', G.clamp(P, 0, 1));
      c.beginPath(); c.ellipse(cx, cy - rh * 0.3, rw * 0.97, rh * 0.32, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = hexMix('#7d7258', '#e6e0cc', P); c.lineWidth = 3;
      for (var f = 0; f < 4; f++) { c.beginPath(); c.ellipse(cx + (f - 1.5) * 14, cy - rh * 0.3, rw * (0.7 - f * 0.12), rh * 0.16, 0, 0.3, Math.PI * 1.6); c.stroke(); }
      if (T > 0.55) { c.fillStyle = 'rgba(255,255,255,.3)'; for (var b = 0; b < 8; b++) { var bt = (time * 1.7 + b * 0.37) % 1; c.beginPath(); c.arc(cx + Math.sin(b * 7) * rw * 0.7, cy - rh * 0.3 + Math.cos(b * 3) * rh * 0.15, 2 + bt * 5, 0, Math.PI * 2); c.fill(); } }
      /* пар */
      c.fillStyle = 'rgba(230,230,225,' + G.clamp(T - 0.4, 0, 0.5) * 0.6 + ')';
      for (var s2 = 0; s2 < 5; s2++) { var st = (time * 0.4 + s2 * 0.2) % 1; c.beginPath(); c.arc(cx + (s2 - 2) * rw * 0.35 + Math.sin(time + s2) * 10, cy - rh * 0.5 - st * 90, 12 + st * 18, 0, Math.PI * 2); c.fill(); }
      /* пузыри холста */
      pockets.forEach(function (q) {
        var a = Math.min(1, q.t * 3), warn = q.t > 2;
        c.fillStyle = warn ? '#d8cfb4' : '#e2dac2'; c.beginPath(); c.ellipse(q.x, q.y - 6 * a, 26 * a, 16 * a, 0, Math.PI, 0); c.fill();
        c.strokeStyle = warn ? C.madder2 : 'rgba(0,0,0,.25)'; c.lineWidth = warn ? 2.5 : 1.2; c.stroke();
      });
      /* летящие камни */
      stones.forEach(function (st) { var y = lerp(L.by, cy - rh * 0.3, Math.min(1, st.t * 3)); c.fillStyle = st.t < 0.33 ? '#e0703a' : '#5a5550'; c.beginPath(); c.arc(st.x, y, 9, 0, Math.PI * 2); c.fill(); });
      /* жар */
      var mx = 26, my0 = TOP + 20, my1 = cy + rh * 1.4, mh = my1 - my0;
      function my(v) { return my1 - G.clamp(v / 1.2, 0, 1) * mh; }
      c.fillStyle = 'rgba(0,0,0,.35)'; G.rr(c, mx - 9, my0, 18, mh, 9); c.fill();
      c.fillStyle = 'rgba(79,114,184,.85)'; c.fillRect(mx - 9, my(0.9), 18, my(0.6) - my(0.9));
      c.fillStyle = T > 0.95 ? C.madder2 : C.white; c.fillRect(mx - 13, my(T) - 2, 26, 4);
      /* кнопка */
      c.fillStyle = C.wood3; G.rr(c, 16, L.by, W - 32, L.bh, 10); c.fill();
      c.fillStyle = '#e0703a'; c.beginPath(); c.arc(56, L.by + L.bh / 2, 11, 0, Math.PI * 2); c.fill();
      c.fillStyle = C.white; c.font = G.font(16, 700); c.textAlign = 'center';
      c.fillText('Бросить камень из печи', W / 2 + 14, L.by + L.bh / 2 + 6);
      pt.draw(c); fl.draw(c);
    };
    return g;
  };

  /* ================= ВЕРЁВКИ ================= */
  G.Rope = function (opts) {
    var g = { done: false, score: 0, hint: '' };
    var PH = [{ name: 'Сучить пряди', dir: 1, btn: 'Хватит — пряди готовы' }, { name: 'Свивать верёвку', dir: -1, btn: 'Хватит — верёвка готова' }];
    var rope = 0, ph = 0, G0 = 0, scores = [], L = {}, last = null, wait = 0, time = 0, kink = false;
    var fl = new G.Floaters();
    g.layout = function (W, H) { L = { W: W, H: H, cx: W / 2, cy: H * 0.62, R: Math.min(W * 0.3, 120), by: H - BOT - 70, bh: 56 }; };
    g.progress = function () { return (rope * 2 + ph + Math.min(1, G0 / 0.85) * 0.9) / (opts.count * 2); };
    function finishPhase() {
      var sc = kink ? 0.25 : G.clamp(1 - Math.abs(G0 - 0.85) * 4.5, 0, 1);
      scores.push(sc);
      fl.add(L.cx, L.cy - L.R - 30, kink ? 'Перекрутила — заломы' : sc > 0.8 ? 'Крутка в самый раз' : G0 < 0.85 ? 'Рыхловато' : 'Туговато', C.white);
      G.sfx(sc > 0.6 ? 'good' : 'bad', 0.5);
      wait = 0.8;
    }
    g.down = function (p) {
      if (wait > 0) return;
      if (p.y >= L.by) { if (G0 > 0.1) finishPhase(); return; }
      last = Math.atan2(p.y - L.cy, p.x - L.cx);
    };
    g.move = function (p) {
      if (last === null || wait > 0) return;
      var a = Math.atan2(p.y - L.cy, p.x - L.cx), d = a - last;
      if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      last = a;
      if (Math.hypot(p.x - L.cx, p.y - L.cy) < 25) return;
      var want = PH[ph].dir;
      if (d * want > 0) G0 += Math.abs(d) / (Math.PI * 2) * 0.12;
      else G0 = Math.max(0, G0 - Math.abs(d) / (Math.PI * 2) * 0.12);
      if (G0 > 1.15 && !kink) { kink = true; finishPhase(); }
    };
    g.up = function () { last = null; };
    g.update = function (dt) {
      time += dt; fl.update(dt);
      if (wait > 0) {
        wait -= dt;
        if (wait <= 0) {
          ph++; G0 = 0; kink = false;
          if (ph > 1) { ph = 0; rope++; }
          if (rope >= opts.count) { g.score = scores.reduce(function (a, b) { return a + b; }, 0) / scores.length; g.done = true; rope = opts.count - 1; ph = 1; }
        }
        return;
      }
      var d = PH[ph].dir > 0 ? 'по часовой стрелке' : 'против часовой стрелки';
      g.hint = 'Верёвка ' + (rope + 1) + ' из ' + opts.count + '. ' + PH[ph].name + ': крути рукоять ' + d + '. ' + (G0 >= 0.72 && G0 <= 0.98 ? 'Крутка в норме — жми «Хватит».' : G0 > 0.98 ? 'Перекручиваешь!' : '');
    };
    g.draw = function (c, W, H) {
      woodBg(c, W, H);
      var y0 = TOP + 40, n = 3, cx = L.cx, cy = L.cy, R = L.R;
      /* пряди от рогульки к колесу */
      for (var i = 0; i < n; i++) {
        var x = cx + (i - 1) * (ph === 0 ? 34 : 34 * (1 - Math.min(1, G0)) + 2);
        c.strokeStyle = '#b79c64'; c.lineWidth = ph === 0 ? 8 : 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx + (i - 1) * 34, y0); c.lineTo(x, cy - R * 0.2); c.stroke();
        var turns = (ph === 0 ? G0 : 0.85) * 16;
        c.strokeStyle = 'rgba(60,40,20,.5)'; c.lineWidth = 1.5;
        for (var k = 0; k < turns; k++) {
          var t = (k + 0.5) / turns, xx = lerp(cx + (i - 1) * 34, x, t), yy = lerp(y0, cy - R * 0.2, t);
          c.beginPath(); c.moveTo(xx - 4, yy - 3); c.lineTo(xx + 4, yy + 3); c.stroke();
        }
      }
      if (ph === 1) {
        var lay = G0 * 14;
        c.strokeStyle = 'rgba(40,25,10,.55)'; c.lineWidth = 2;
        for (k = 0; k < lay; k++) { var ty = lerp(y0 + 20, cy - R * 0.25, (k + 0.5) / lay); c.beginPath(); c.moveTo(cx - 20, ty + 6); c.lineTo(cx + 20, ty - 6); c.stroke(); }
      }
      c.lineCap = 'butt';
      c.fillStyle = C.wood4; G.rr(c, cx - 70, y0 - 16, 140, 16, 5); c.fill();
      /* колесо с рукоятью */
      c.strokeStyle = C.wood4; c.lineWidth = 10; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 5; for (k = 0; k < 6; k++) { var a = k * Math.PI / 3 + G0 * 20 * PH[ph].dir; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.stroke(); }
      var ha = G0 * 20 * PH[ph].dir; c.fillStyle = C.wood2; c.beginPath(); c.arc(cx + Math.cos(ha) * R, cy + Math.sin(ha) * R, 16, 0, Math.PI * 2); c.fill();
      c.fillStyle = C.gold; c.beginPath(); c.arc(cx, cy, 10, 0, Math.PI * 2); c.fill();
      /* стрелка направления */
      c.strokeStyle = 'rgba(232,194,90,.8)'; c.lineWidth = 3;
      c.beginPath(); var a0 = -2.4, a1 = -0.8; if (PH[ph].dir < 0) { a0 = -0.8; a1 = -2.4; }
      c.arc(cx, cy, R + 24, Math.min(a0, a1), Math.max(a0, a1)); c.stroke();
      var ae = a1, ex = cx + Math.cos(ae) * (R + 24), ey = cy + Math.sin(ae) * (R + 24), dd = PH[ph].dir;
      c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex - 10 * dd * Math.sin(ae) - 8 * Math.cos(ae), ey + 10 * dd * Math.cos(ae) - 8 * Math.sin(ae)); c.stroke();
      /* шкала крутки */
      var gx = W - 34, gy0 = TOP + 40, gy1 = cy + R, gh = gy1 - gy0;
      function gy(v) { return gy1 - G.clamp(v / 1.2, 0, 1) * gh; }
      c.fillStyle = 'rgba(0,0,0,.35)'; G.rr(c, gx - 9, gy0, 18, gh, 9); c.fill();
      c.fillStyle = 'rgba(79,114,184,.85)'; c.fillRect(gx - 9, gy(0.98), 18, gy(0.72) - gy(0.98));
      c.fillStyle = G0 > 0.98 ? C.madder2 : C.white; c.fillRect(gx - 13, gy(G0) - 2, 26, 4);
      c.save(); c.translate(gx - 20, (gy0 + gy1) / 2); c.rotate(-Math.PI / 2); c.fillStyle = 'rgba(244,239,228,.75)'; c.font = G.font(13); c.textAlign = 'center'; c.fillText('крутка', 0, 0); c.restore();
      c.fillStyle = C.wood3; G.rr(c, 16, L.by, W - 32, L.bh, 10); c.fill();
      c.fillStyle = C.white; c.font = G.font(16, 700); c.textAlign = 'center'; c.fillText(PH[ph].btn, W / 2, L.by + L.bh / 2 + 6);
      fl.draw(c);
    };
    return g;
  };

  /* ================= КРУЖЕВО ================= */
  /* один элемент кружева: x — полотнянка (частая решётка в ромбе), o — сетка (ажурное колечко) */
  G.drawLaceEl = function (c, x, y, s, t, col) {
    var cx = x + s / 2, cy = y + s / 2;
    c.strokeStyle = col; c.lineWidth = Math.max(1, s / 30);
    c.beginPath(); c.moveTo(cx, y + 2); c.lineTo(x + s - 2, cy); c.lineTo(cx, y + s - 2); c.lineTo(x + 2, cy); c.closePath(); c.stroke();
    if (t === 'x') {
      for (var q = 1; q < 6; q++) { var tq = q / 6; c.beginPath(); c.moveTo(lerp(cx, x + s - 2, tq), lerp(y + 2, cy, tq)); c.lineTo(lerp(x + 2, cx, tq), lerp(cy, y + s - 2, tq)); c.stroke(); c.beginPath(); c.moveTo(lerp(cx, x + 2, tq), lerp(y + 2, cy, tq)); c.lineTo(lerp(x + s - 2, cx, tq), lerp(cy, y + s - 2, tq)); c.stroke(); }
    } else {
      c.beginPath(); c.arc(cx, cy, s * 0.14, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(cx, y + 2); c.lineTo(cx, y + s - 2); c.moveTo(x + 2, cy); c.lineTo(x + s - 2, cy); c.stroke();
    }
  };
  G.Lace = function (opts) {
    var C1 = opts.c1 || '#f6f1e4', C2 = opts.c2 || '#f6f1e4';
    var rows = opts.rows, nr = rows.length, nc = rows[0].length;
    var els = [];
    for (var r = 0; r < nr; r++) for (var k = 0; k < nc; k++) els.push({ r: r, k: k, t: rows[r][k] });
    var moves = [];
    els.forEach(function (e, i) { G.LACE_MOVES[e.t].forEach(function (m) { moves.push({ m: m, e: i }); }); });
    var g = { done: false, score: 0, hint: '', errors: 0 };
    var mi = 0, L = {}, start = null, time = 0, lastT = 0, rhythm = 0, endT = -1, swing = 0;
    var fl = new G.Floaters();
    var NAME = { K: 'крест', T: 'перевить', P: 'булавка' };
    g.layout = function (W, H) {
      var top = TOP + 74, cell = Math.min((W - 60) / nc, (H * 0.46) / nr, 64);
      L = { W: W, H: H, cell: cell, x0: (W - cell * nc) / 2, y0: top, by: H - BOT - 150, bh: 140 };
    };
    g.progress = function () { return mi / moves.length; };
    function pinPos(e) { return { x: L.x0 + (e.k + 0.5) * L.cell, y: L.y0 + (e.r + 1) * L.cell - 4 }; }
    function act(m, p) {
      if (endT >= 0) return;
      var want = moves[mi];
      if (m === 'P') {
        var pp = pinPos(els[want.e]);
        if (want.m === 'P' && Math.hypot(p.x - pp.x, p.y - pp.y) > 46) { fl.add(pp.x, pp.y - 24, 'булавку — сюда', C.straw2); return; }
      }
      if (m !== want.m) { g.errors++; fl.add(L.W / 2, L.by - 20, 'Нужен ход: ' + NAME[want.m], C.madder2); G.sfx('bad', 0.4); G.buzz(25); return; }
      if (time - lastT < 3) rhythm++;
      lastT = time; mi++; swing = 1;
      G.sfx(m === 'P' ? 'click' : 'swish', 0.4);
      if (mi >= moves.length) {
        endT = time;
        var acc = G.clamp(1 - g.errors / moves.length * 1.5, 0, 1);
        g.score = G.clamp(acc * 0.85 + 0.15 * rhythm / moves.length, 0, 1);
        fl.add(L.W / 2, L.y0 - 20, 'Кружево снято с валика', C.white); G.sfx('good', 0.7);
      }
    }
    g.down = function (p) { start = p; };
    g.move = function () { };
    g.up = function (p) {
      if (!start) return;
      var s = start; start = null;
      var dx = p.x - s.x, dy = p.y - s.y;
      if (Math.abs(dx) < 14 && Math.abs(dy) < 14) { act('P', p); return; }
      if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) { act('K', p); return; }
      if (dy < -35 && Math.abs(dy) > Math.abs(dx)) { act('T', p); return; }
    };
    g.update = function (dt) {
      time += dt; fl.update(dt); swing = Math.max(0, swing - dt * 3);
      if (endT >= 0) { if (time - endT > 1) g.done = true; return; }
      var m = moves[mi].m;
      g.hint = m === 'K' ? 'Крест: проведи пальцем вбок по коклюшкам.' : m === 'T' ? 'Перевить: проведи пальцем вверх по коклюшкам.' : 'Булавка: коснись мигающего прокола на сколке.';
    };
    g.draw = function (c, W, H) {
      woodBg(c, W, H);
      /* валик */
      c.fillStyle = '#7b8a6a'; G.rr(c, 12, L.y0 - 30, W - 24, L.cell * nr + 60, 20); c.fill();
      c.fillStyle = '#c9a874'; c.fillRect(L.x0 - 10, L.y0 - 10, L.cell * nc + 20, L.cell * nr + 20);
      var cur = mi < moves.length ? moves[mi].e : -1;
      els.forEach(function (e, i) {
        var x = L.x0 + e.k * L.cell, y = L.y0 + e.r * L.cell, s = L.cell, cx = x + s / 2, cy = y + s / 2;
        var done = i < cur || cur < 0, now = i === cur;
        /* проколы сколка */
        c.fillStyle = 'rgba(60,40,20,.5)'; c.beginPath(); c.arc(cx, y + s - 4, 2, 0, Math.PI * 2); c.fill();
        if (done || now) {
          var part = now ? (mi - moves.findIndex(function (m) { return m.e === i; })) / 3 : 1;
          c.save(); c.globalAlpha = now ? 0.4 + 0.6 * part : 1;
          G.drawLaceEl(c, x, y, s, e.t, e.t === 'x' ? C1 : C2);
          c.restore();
        }
        if (done) { c.fillStyle = '#b8b8b8'; c.beginPath(); c.arc(cx, y + s - 4, 3.5, 0, Math.PI * 2); c.fill(); }
        if (now) { c.strokeStyle = C.gold; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, s - 2, s - 2); }
      });
      /* мигающий прокол для булавки */
      if (cur >= 0 && moves[mi].m === 'P') {
        var pp = pinPos(els[cur]), bl = 0.5 + 0.5 * Math.sin(time * 8);
        c.fillStyle = 'rgba(232,194,90,' + (0.4 + 0.5 * bl) + ')'; c.beginPath(); c.arc(pp.x, pp.y, 9, 0, Math.PI * 2); c.fill();
      }
      /* нити к коклюшкам */
      var nb = 8, bw = (W - 40) / nb, wp = cur >= 0 ? pinPos(els[cur]) : { x: W / 2, y: L.y0 + L.cell * nr };
      for (var b = 0; b < nb; b++) {
        var bx = 20 + (b + 0.5) * bw + (b % 2 ? -1 : 1) * swing * 8, by = L.by + 20;
        var tc = b % 2 ? C2 : C1;
        c.strokeStyle = tc; c.globalAlpha = 0.75; c.lineWidth = 1;
        c.beginPath(); c.moveTo(wp.x + (b - 3.5) * 3, wp.y); c.lineTo(bx, by); c.stroke(); c.globalAlpha = 1;
        c.fillStyle = C.wood4; G.rr(c, bx - 6, by, 12, 58, 5); c.fill();
        c.fillStyle = tc; c.fillRect(bx - 6, by + 6, 12, 12);
        c.fillStyle = C.wood2; c.beginPath(); c.arc(bx, by + 62, 7, 0, Math.PI * 2); c.fill();
      }
      /* очередь ходов */
      c.font = G.font(14, 700); c.textAlign = 'center';
      for (var j = 0; j < 5; j++) {
        var m = moves[mi + j]; if (!m) break;
        var cw = (W - 32) / 5, x = 16 + j * cw;
        c.fillStyle = j === 0 ? C.linen : 'rgba(230,221,203,.18)'; G.rr(c, x + 2, TOP + 10, cw - 4, 36, 8); c.fill();
        c.fillStyle = j === 0 ? C.ink : C.linen2; c.fillText(NAME[m.m], x + cw / 2, TOP + 33);
      }
      fl.draw(c);
    };
    return g;
  };

  /* ================= НАБОЙКА ================= */
  G.Print = function (opts) {
    var stamp = opts.rows, COLS = 3, ROWS = 4, total = COLS * ROWS;
    var g = { done: false, score: 0, hint: '' };
    var placed = [], filled = {}, cur = 0, time = 0, L = {}, dye = -1, endT = -1, phase = 0, flash = 0;
    var fl = new G.Floaters();
    g.layout = function (W, H) {
      var cw = W - 48, s = Math.min(cw / COLS, (H - TOP - BOT - 200) / ROWS);
      L = { W: W, H: H, s: s, x0: (W - s * COLS) / 2, y0: TOP + 90 };
    };
    g.progress = function () { return dye >= 0 ? 1 : cur / total; };
    function curRow() { return Math.floor(cur / COLS); }
    /* доска ходит над всей шириной ряда: её край может доходить до края крайних меток */
    function boardX() { return L.x0 + L.s * COLS / 2 + Math.sin(phase) * L.s * (COLS - 1) / 2 * 1.08; }
    /* ближайшая ещё пустая метка текущего ряда */
    function nearest(bx) {
      var row = curRow(), best = -1, bd = 1e9;
      for (var k = 0; k < COLS; k++) {
        if (filled[row * COLS + k]) continue;
        var d = Math.abs(bx - (L.x0 + (k + 0.5) * L.s));
        if (d < bd) { bd = d; best = k; }
      }
      return best;
    }
    g.down = function () {
      if (dye >= 0 || cur >= total) return;
      var row = curRow(), bx = boardX(), col = nearest(bx);
      var tx = L.x0 + (col + 0.5) * L.s, err = (bx - tx) / L.s;
      placed.push({ col: col, row: row, dx: err });
      filled[row * COLS + col] = true;
      flash = 0.15; G.sfx('thud', 0.7);
      var a = Math.abs(err);
      fl.add(bx, L.y0 + row * L.s - 10, a < 0.07 ? 'точно в метку' : a < 0.18 ? 'чуть мимо' : 'мимо метки', a < 0.07 ? C.white : a < 0.18 ? C.straw2 : C.madder2);
      cur++;
      if (cur >= total) { dye = 0; G.sfx('swish', 0.7); }
    };
    g.move = function () { }; g.up = function () { };
    g.update = function (dt) {
      time += dt; fl.update(dt); flash = Math.max(0, flash - dt);
      phase += dt * (1.1 + cur * 0.05);
      if (dye >= 0) {
        dye += dt;
        if (dye > 2.4 && endT < 0) {
          endT = time;
          g.score = placed.reduce(function (a, p) { return a + G.clamp(1 - Math.max(0, Math.abs(p.dx) - 0.03) * 2.4, 0, 1); }, 0) / total;
          fl.add(L.W / 2, L.y0 - 30, 'Состав смыт — узор белый на синем', C.white); G.sfx('good', 0.6);
        }
        if (endT >= 0 && time - endT > 1.2) g.done = true;
        g.hint = 'Холст опущен в куб с индиго…';
        return;
      }
      g.hint = 'Нажми, когда рамка доски совпадёт с белым квадратом. Ряд ' + (curRow() + 1) + ' из ' + ROWS + ', оттиск ' + (cur + 1) + ' из ' + total + '.';
    };
    function drawStamp(c, x, y, s, col) {
      var cs = s * 0.8 / 7, ox = x - s * 0.4, oy = y - s * 0.4;
      c.fillStyle = col;
      stamp.forEach(function (row, r) { for (var k = 0; k < 7; k++) if (row[k] === 'x') c.fillRect(ox + k * cs, oy + r * cs, cs + 0.5, cs + 0.5); });
    }
    g.draw = function (c, W, H) {
      woodBg(c, W, H);
      var s = L.s, x0 = L.x0, y0 = L.y0, dT = dye >= 0 ? G.clamp((dye - 0.4) / 1.4, 0, 1) : 0;
      var cloth = hexMix('#e2d8c0', '#2e4a8c', dT);
      c.fillStyle = cloth; c.fillRect(x0 - 12, y0 - 12, s * COLS + 24, s * ROWS + 24);
      /* меловые метки: в текущем ряду — яркие белые квадраты, в остальных — бледные */
      if (dye < 0) {
        var cr = curRow();
        for (var r = 0; r < ROWS; r++) for (var k = 0; k < COLS; k++) {
          if (filled[r * COLS + k]) continue;
          var on = r === cr;
          c.strokeStyle = on ? '#ffffff' : 'rgba(255,255,255,.45)'; c.lineWidth = on ? 3 : 1.2; c.setLineDash(on ? [] : [4, 4]);
          c.strokeRect(x0 + k * s + s * 0.1, y0 + r * s + s * 0.1, s * 0.8, s * 0.8);
        }
        c.setLineDash([]);
      }
      /* оттиски состава: до крашения — серые, после — белые; за край холста не выходят */
      c.save(); c.beginPath(); c.rect(x0 - 12, y0 - 12, s * COLS + 24, s * ROWS + 24); c.clip();
      placed.forEach(function (p) {
        drawStamp(c, x0 + (p.col + 0.5 + p.dx) * s, y0 + (p.row + 0.5) * s, s, dye >= 0 && dT > 0.5 ? '#f4efe4' : '#9c9585');
      });
      c.restore();
      /* доска висит прямо над рядом; её резная часть обведена рамкой того же размера, что и меловой квадрат */
      if (dye < 0 && cur < total) {
        var bx = boardX(), by = y0 + (curRow() + 0.5) * s, lift = flash > 0 ? 0 : 4;
        var tx = L.x0 + (nearest(bx) + 0.5) * s, hit = Math.abs(bx - tx) / s < 0.07;
        c.globalAlpha = 0.82;
        c.fillStyle = '#b58a52'; G.rr(c, bx - s * 0.45, by - s * 0.45 - lift, s * 0.9, s * 0.9, 6); c.fill();
        drawStamp(c, bx, by - lift, s, '#6a4a2a');
        c.globalAlpha = 1;
        c.strokeStyle = hit ? '#7fd07a' : C.gold; c.lineWidth = 2.5;
        c.strokeRect(bx - s * 0.4, by - s * 0.4 - lift, s * 0.8, s * 0.8);
        c.fillStyle = C.wood2; c.fillRect(bx - 10, by - s * 0.45 - lift - 22, 20, 22);
      }
      if (dye >= 0 && dye < 1.6) {
        c.fillStyle = 'rgba(46,74,140,' + Math.min(0.6, dye * 0.6) + ')'; c.fillRect(0, H * 0.75, W, H * 0.25);
      }
      fl.draw(c);
    };
    return g;
  };
})();
