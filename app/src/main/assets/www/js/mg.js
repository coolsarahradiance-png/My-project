/* Лён — каркас мини-игр: холст, цикл, касания, вступление и итог. */
(function () {
  var G = window.G;

  /* Палитра холста: цвета самого льняного дела. */
  G.C = {
    wood: '#2b2019', wood2: '#4a3526', wood3: '#7a5a3e', wood4: '#a07a52',
    linen: '#e6ddcb', linen2: '#d2c5aa', linen3: '#b7a684', white: '#f4efe4',
    straw: '#c9a24a', straw2: '#e2c375', green: '#6f8f3a', green2: '#4c6a2a', green3: '#94b25a',
    flax: '#4f72b8', flax2: '#7e9bd6', madder: '#a8231d', madder2: '#c94a3a',
    soil: '#5a4030', soil2: '#3e2b20', soil3: '#74553f', sky: '#9fb7cf', grey: '#9a968c', silver: '#c4c4bd',
    iron: '#5d5f63', ink: '#2b2019', gold: '#e8c25a'
  };

  G.rr = function (c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  };
  G.font = function (size, weight) { return (weight || 400) + ' ' + size + 'px "PT Serif", Georgia, serif'; };

  /* Простые частицы: костра, семена, пыль. */
  G.Particles = function () { this.list = []; };
  G.Particles.prototype.add = function (x, y, vx, vy, life, color, size, grav) {
    if (this.list.length > 600) this.list.shift();
    this.list.push({ x: x, y: y, vx: vx, vy: vy, life: life, max: life, color: color, size: size || 2, g: grav === undefined ? 600 : grav });
  };
  G.Particles.prototype.update = function (dt) {
    var l = this.list;
    for (var i = l.length - 1; i >= 0; i--) {
      var p = l[i];
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) l.splice(i, 1);
    }
  };
  G.Particles.prototype.draw = function (c) {
    this.list.forEach(function (p) {
      c.globalAlpha = G.clamp(p.life / p.max * 1.5, 0, 1);
      c.fillStyle = p.color;
      c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 1.6);
    });
    c.globalAlpha = 1;
  };

  /* Плавающие надписи («Чисто!», «Мимо») */
  G.Floaters = function () { this.list = []; };
  G.Floaters.prototype.add = function (x, y, text, color) {
    this.list.push({ x: x, y: y, text: text, color: color || G.C.white, t: 0 });
  };
  G.Floaters.prototype.update = function (dt) {
    for (var i = this.list.length - 1; i >= 0; i--) {
      this.list[i].t += dt;
      if (this.list[i].t > 1) this.list.splice(i, 1);
    }
  };
  G.Floaters.prototype.draw = function (c) {
    c.textAlign = 'center';
    c.font = G.font(18, 700);
    this.list.forEach(function (f) {
      c.globalAlpha = 1 - f.t;
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.fillText(f.text, f.x + 1, f.y - f.t * 40 + 1);
      c.fillStyle = f.color;
      c.fillText(f.text, f.x, f.y - f.t * 40);
    });
    c.globalAlpha = 1;
  };

  /* ---------- Запуск мини-игры ---------- */
  var cur = null; // { game, opts, raf, last, ended }
  var el = {};

  function $(id) { return document.getElementById(id); }

  G.MG = {
    active: function () { return !!cur; },

    /* game — объект игры, opts: { title, how (html), onFinish(game) -> {title, html}, onClose() } */
    start: function (game, opts) {
      el.root = $('mg'); el.cv = $('mgc'); el.title = $('mg-title'); el.bar = $('mg-bar');
      el.hint = $('mg-hint'); el.intro = $('mg-intro'); el.introBody = $('mg-intro-body');
      el.result = $('mg-result'); el.resultBody = $('mg-result-body');
      cur = { game: game, opts: opts, last: 0, ended: false, running: false, endT: 0, pointers: {} };
      el.title.textContent = opts.title;
      el.bar.style.width = '0%';
      el.hint.textContent = '';
      el.introBody.innerHTML = '<h2>' + G.esc(opts.title) + '</h2>' + opts.how;
      el.intro.hidden = false;
      el.result.hidden = true;
      el.root.hidden = false;
      document.body.classList.add('in-mg');
      resize();
      game.layout(cur.W, cur.H);
      cur.raf = requestAnimationFrame(loop);
    },

    begin: function () {
      if (!cur) return;
      el.intro.hidden = true;
      cur.running = true;
      G.audio();
      if (cur.game.begin) cur.game.begin();
    },

    /* выйти без результата */
    abort: function () {
      if (!cur) return;
      var o = cur.opts;
      stop();
      if (o.onClose) o.onClose(false);
    },

    /* закрыть окно итога */
    closeResult: function () {
      if (!cur) return;
      var o = cur.opts;
      stop();
      if (o.onClose) o.onClose(true);
    },

    resize: function () {
      if (!cur) return;
      resize();
      cur.game.layout(cur.W, cur.H);
    }
  };

  function stop() {
    if (!cur) return;
    cancelAnimationFrame(cur.raf);
    if (cur.game.dispose) cur.game.dispose();
    cur = null;
    el.root.hidden = true;
    document.body.classList.remove('in-mg');
  }

  function resize() {
    var r = el.cv.parentNode.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cur.W = Math.max(280, Math.round(r.width));
    cur.H = Math.max(400, Math.round(r.height));
    cur.dpr = dpr;
    el.cv.width = Math.round(cur.W * dpr);
    el.cv.height = Math.round(cur.H * dpr);
    el.cv.style.width = cur.W + 'px';
    el.cv.style.height = cur.H + 'px';
  }

  function loop(t) {
    if (!cur) return;
    var dt = cur.last ? Math.min(0.05, (t - cur.last) / 1000) : 0.016;
    cur.last = t;
    var g = cur.game;
    if (cur.running && !cur.ended) {
      g.update(dt);
      el.bar.style.width = Math.round(G.clamp(g.progress(), 0, 1) * 100) + '%';
      if (g.hint !== el.hint._last) { el.hint.textContent = g.hint || ''; el.hint._last = g.hint; }
      if (g.done) {
        cur.ended = true;
        cur.endT = 0;
      }
    } else if (cur.ended) {
      if (g.update) g.update(dt, true);
      cur.endT += dt;
      if (cur.endT > 0.7 && el.result.hidden && !cur.shown) {
        cur.shown = true;
        var res = cur.opts.onFinish(g);
        el.resultBody.innerHTML = '<h2>' + G.esc(res.title) + '</h2>' + res.html;
        el.result.hidden = false;
        G.sfx('good');
      }
    }
    var c = el.cv.getContext('2d');
    c.setTransform(cur.dpr, 0, 0, cur.dpr, 0, 0);
    c.clearRect(0, 0, cur.W, cur.H);
    g.draw(c, cur.W, cur.H);
    cur.raf = requestAnimationFrame(loop);
  }

  /* касания: передаём игре в координатах CSS-пикселей */
  function pos(e) {
    var r = el.cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId, t: performance.now() };
  }
  G.MG.bindInput = function () {
    var cv = $('mgc');
    cv.addEventListener('pointerdown', function (e) {
      if (!cur || !cur.running || cur.ended) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (x) { }
      var p = pos(e);
      cur.pointers[e.pointerId] = true;
      if (cur.game.down) cur.game.down(p);
    });
    cv.addEventListener('pointermove', function (e) {
      if (!cur || !cur.running || cur.ended) return;
      if (!cur.pointers[e.pointerId]) return;
      e.preventDefault();
      if (cur.game.move) cur.game.move(pos(e));
    });
    var up = function (e) {
      if (!cur || !cur.pointers[e.pointerId]) return;
      delete cur.pointers[e.pointerId];
      if (cur.running && !cur.ended && cur.game.up) cur.game.up(pos(e));
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
  };
})();
