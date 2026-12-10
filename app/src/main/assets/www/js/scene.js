/* Лён — пейзаж двора: поле, стлище, изба. Перерисовывается при смене состояния. */
(function () {
  var G = window.G, C = G.C;
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  var SKY = [
    ['#b6cbe0', '#efe6cf'], ['#8fb3d9', '#f3e7c4'], ['#a7b0b5', '#e2d6bd'], ['#b9c4cf', '#eef0ee']
  ];
  var FLAX = {
    sprout: ['#9cbf62', 0.15], yolochka: ['#86ad4d', 0.3], bud: ['#6f9a3e', 0.6], bloom: ['#6f9a3e', 0.8],
    green: ['#8ea844', 0.85], early: ['#bdb24e', 0.9], yellow: ['#d3b04e', 0.9], brown: ['#9a7444', 0.82]
  };

  G.drawScene = function (cv) {
    var S = G.S, r = cv.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var W = Math.max(200, Math.round(r.width)), H = Math.max(120, Math.round(r.height));
    cv.width = W * dpr; cv.height = H * dpr;
    var c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var winter = S.season === 3, wet = S.weather === 'rain' || S.weather === 'cloud' || S.weather === 'snow';
    var hy = H * 0.42;

    /* небо */
    var sky = c.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, wet ? '#9aa3aa' : SKY[S.season][0]); sky.addColorStop(1, SKY[S.season][1]);
    c.fillStyle = sky; c.fillRect(0, 0, W, hy + 2);
    if (!wet) {
      c.fillStyle = winter ? 'rgba(255,240,210,.8)' : 'rgba(255,236,180,.95)';
      c.beginPath(); c.arc(W * 0.16, H * 0.16, 15, 0, Math.PI * 2); c.fill();
    } else {
      c.fillStyle = 'rgba(240,240,240,.55)';
      for (var k = 0; k < 4; k++) { c.beginPath(); c.ellipse(W * (0.15 + k * 0.24), H * 0.12 + (k % 2) * 10, 46, 13, 0, 0, Math.PI * 2); c.fill(); }
    }

    /* дальний ельник */
    c.fillStyle = winter ? '#5d6b6a' : '#3f5a40';
    c.beginPath(); c.moveTo(0, hy);
    for (var x = 0; x <= W; x += 9) {
      var h = 14 + hash(x * 0.37) * 22;
      c.lineTo(x, hy - h); c.lineTo(x + 4.5, hy - h * 0.55);
    }
    c.lineTo(W, hy); c.closePath(); c.fill();
    if (winter) {
      c.fillStyle = 'rgba(255,255,255,.35)';
      for (x = 0; x <= W; x += 9) { var hh = 14 + hash(x * 0.37) * 22; c.fillRect(x - 1, hy - hh + 2, 3, 2); }
    }

    /* земля */
    c.fillStyle = winter ? '#eceeea' : (S.season === 2 ? '#8b8a55' : '#7f9a4c');
    c.fillRect(0, hy, W, H - hy);

    /* поле в перспективе */
    var fy0 = hy + 6, fy1 = H, fxL0 = W * 0.02, fxR0 = W * 0.5, fxL1 = -W * 0.1, fxR1 = W * 0.64;
    c.fillStyle = winter ? '#e3e6e2' : '#6a4a34';
    c.beginPath(); c.moveTo(fxL0, fy0); c.lineTo(fxR0, fy0); c.lineTo(fxR1, fy1); c.lineTo(fxL1, fy1); c.closePath(); c.fill();
    var f = S.field, st = G.stage();
    var rows = 12;
    for (var i = 0; i < rows; i++) {
      var t = Math.pow(i / (rows - 1), 1.4), y = lerp(fy0 + 3, fy1 - 2, t);
      var xa = lerp(fxL0, fxL1, t), xb = lerp(fxR0, fxR1, t), sc = lerp(0.35, 1.25, t);
      if (winter) {
        c.strokeStyle = 'rgba(180,190,200,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(xa, y); c.lineTo(xb, y); c.stroke();
        continue;
      }
      if (st && !f.lost) {
        var fx = FLAX[st.key], hgt = fx[1] * 26 * sc;
        c.strokeStyle = fx[0]; c.lineWidth = Math.max(1, sc);
        c.beginPath();
        for (var xx = xa + 2; xx < xb; xx += 3.2 * sc) {
          var j = hash(xx * 3 + i);
          c.moveTo(xx, y); c.lineTo(xx + (j - 0.5) * 2, y - hgt * (0.8 + j * 0.3));
        }
        c.stroke();
        if (st.key === 'bloom') {
          c.fillStyle = '#5b80c6';
          for (xx = xa + 3; xx < xb; xx += 5 * sc) { var j2 = hash(xx * 7 + i); if (j2 > 0.35) c.fillRect(xx, y - hgt - 2 * sc, 2.2 * sc, 2.2 * sc); }
        }
        if (st.key === 'yellow' || st.key === 'brown' || st.key === 'early') {
          c.fillStyle = st.key === 'brown' ? '#6e4f2c' : '#a9903e';
          for (xx = xa + 3; xx < xb; xx += 6 * sc) c.fillRect(xx, y - hgt - 1.5 * sc, 1.8 * sc, 1.8 * sc);
        }
      } else if (f.pulled) {
        c.strokeStyle = 'rgba(200,170,110,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(xa, y); c.lineTo(xb, y); c.stroke();
        if (i % 3 === 1) {
          for (xx = xa + 12 * sc; xx < xb - 6; xx += 26 * sc) {
            c.fillStyle = '#c9a24a';
            c.beginPath(); c.moveTo(xx - 6 * sc, y); c.lineTo(xx, y - 16 * sc); c.lineTo(xx + 6 * sc, y); c.fill();
            c.fillStyle = '#8a6a32'; c.fillRect(xx - 4 * sc, y - 8 * sc, 8 * sc, 1.5 * sc);
          }
        }
      } else if (f.lost) {
        c.strokeStyle = '#7a5a36'; c.lineWidth = 1;
        c.beginPath(); for (xx = xa; xx < xb; xx += 4 * sc) { c.moveTo(xx, y); c.lineTo(xx + 6 * sc, y - 3 * sc); } c.stroke();
      } else {
        c.fillStyle = i % 2 ? 'rgba(0,0,0,.16)' : 'rgba(255,220,180,.06)';
        c.fillRect(xa, y - 2 * sc, xb - xa, 3 * sc);
      }
    }

    /* стлище */
    var sx0 = W * 0.6, sy0 = H * 0.78;
    if (S.stlan) {
      var p = S.stlan.prog;
      var col = p < 0.5 ? '#b9a25a' : (p < 0.85 ? '#a59a7e' : (p <= 1.15 ? '#b8b8b2' : '#7a756a'));
      for (var s = 0; s < 4; s++) {
        var yy = sy0 + s * 11;
        c.fillStyle = winter ? '#dfe2df' : col;
        c.fillRect(sx0 + s * 4, yy, W * 0.36 - s * 6, 6);
        c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(sx0 + s * 4, yy + 5, W * 0.36 - s * 6, 1.5);
      }
    }

    /* изба */
    var bx = W * 0.66, by = hy + H * 0.2, bw = Math.min(W * 0.3, 150), bh = bw * 0.62;
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(bx + 4, by + 2, bw, 6);
    c.fillStyle = '#6b4a30'; c.fillRect(bx, by - bh, bw, bh);
    c.strokeStyle = 'rgba(30,18,10,.45)'; c.lineWidth = 1;
    for (var l = 1; l < 7; l++) { var ly = by - bh + l * bh / 7; c.beginPath(); c.moveTo(bx, ly); c.lineTo(bx + bw, ly); c.stroke(); }
    c.fillStyle = winter ? '#e9ecea' : '#3b2a1e';
    c.beginPath(); c.moveTo(bx - 10, by - bh); c.lineTo(bx + bw / 2, by - bh - bw * 0.42); c.lineTo(bx + bw + 10, by - bh); c.closePath(); c.fill();
    c.strokeStyle = C.madder; c.lineWidth = 2;
    c.beginPath(); c.moveTo(bx - 10, by - bh); c.lineTo(bx + bw / 2, by - bh - bw * 0.42); c.lineTo(bx + bw + 10, by - bh); c.stroke();
    /* окно с наличником */
    var wx = bx + bw * 0.38, wy = by - bh * 0.72, ww = bw * 0.24, wh = bh * 0.38;
    var lit = S.season === 3 || S.season === 2;
    c.fillStyle = '#f4efe4'; c.fillRect(wx - 4, wy - 8, ww + 8, wh + 12);
    c.fillStyle = lit ? '#f1c768' : '#8fa4b8'; c.fillRect(wx, wy, ww, wh);
    c.fillStyle = '#6b4a30'; c.fillRect(wx + ww / 2 - 1, wy, 2, wh); c.fillRect(wx, wy + wh / 2 - 1, ww, 2);
    c.fillStyle = C.madder;
    c.beginPath(); c.moveTo(wx - 6, wy - 8); c.lineTo(wx + ww / 2, wy - 16); c.lineTo(wx + ww + 6, wy - 8); c.fill();
    if (lit) {
      var gl = c.createRadialGradient(wx + ww / 2, wy + wh / 2, 2, wx + ww / 2, wy + wh / 2, 40);
      gl.addColorStop(0, 'rgba(241,199,104,.35)'); gl.addColorStop(1, 'rgba(241,199,104,0)');
      c.fillStyle = gl; c.fillRect(wx - 40, wy - 40, ww + 80, wh + 80);
      /* дым из трубы */
      c.fillStyle = 'rgba(220,220,220,.5)';
      for (var d = 0; d < 5; d++) { c.beginPath(); c.arc(bx + bw * 0.75 + d * 6, by - bh - bw * 0.3 - d * 9, 4 + d * 1.6, 0, Math.PI * 2); c.fill(); }
    }
    c.fillStyle = '#3b2a1e'; c.fillRect(bx + bw * 0.72, by - bh - bw * 0.32, 8, 14);

    /* погода */
    if (S.weather === 'rain') {
      c.strokeStyle = 'rgba(220,230,240,.55)'; c.lineWidth = 1; c.beginPath();
      for (var q = 0; q < 70; q++) { var rx = hash(q) * W, ry = hash(q * 3.3) * H; c.moveTo(rx, ry); c.lineTo(rx - 3, ry + 9); }
      c.stroke();
    } else if (S.weather === 'snow') {
      c.fillStyle = 'rgba(255,255,255,.85)';
      for (q = 0; q < 60; q++) c.fillRect(hash(q) * W, hash(q * 3.3) * H, 2, 2);
    } else if (S.weather === 'dew') {
      c.fillStyle = 'rgba(255,255,255,.8)';
      for (q = 0; q < 26; q++) c.fillRect(hash(q * 1.7) * W, hy + hash(q * 5.1) * (H - hy), 1.5, 1.5);
    }
  };
})();
