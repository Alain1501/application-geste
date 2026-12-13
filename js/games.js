/* Mini-jeux d'action. Chaque jeu reçoit un environnement et rend { update(dt, now), draw(c, now) }.
   env : W, H, base, kids, level(), P (pointeurs), sprite(), hit(x,y), lose(x,y) */
(function () {
  var TAU = Math.PI * 2;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  var G = {};

  /* ---------- Ninja : trancher les virus, éviter les boucliers ---------- */
  G.ninja = function (env) {
    var objs = [], halves = [], trails = {}, spawn = 0.6;
    function launch() {
      var W = env.W, H = env.H, L = env.level(), bad = Math.random() < (env.kids && L > 1 ? 0.2 : 0.12);
      var x = rnd(W * 0.15, W * 0.85), up = H * rnd(1.05, 1.3);
      objs.push({ x: x, y: H + 40, vx: (W / 2 - x) * rnd(0.1, 0.4), vy: -up, bad: bad, rot: 0, vr: rnd(-3, 3), r: env.base * 0.085 });
    }
    return {
      update: function (dt, now) {
        var L = env.level(), W = env.W, H = env.H, g = H * 1.15, i, j;
        spawn -= dt;
        if (spawn <= 0) { spawn = Math.max(0.45, 1.15 - 0.07 * L) * rnd(0.8, 1.2); var n = 1 + (Math.random() < 0.3 + 0.05 * L ? 1 : 0); for (i = 0; i < n; i++) launch(); }
        env.P.forEach(function (p) { var t = trails[p.id] || (trails[p.id] = []); t.push({ x: p.x, y: p.y, t: now }); while (t.length && now - t[0].t > 220) t.shift(); });
        for (i = objs.length - 1; i >= 0; i--) {
          var o = objs[i]; o.vy += g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt;
          var cut = false;
          for (j = 0; j < env.P.length && !cut; j++) {
            var p = env.P[j];
            if (Math.hypot(p.vx, p.vy) > H * 0.35 && segDist(o.x, o.y, p.px, p.py, p.x, p.y) < o.r * 1.15) cut = true;
          }
          if (cut) {
            objs.splice(i, 1);
            if (o.bad) env.lose(o.x, o.y);
            else { env.hit(o.x, o.y); halves.push({ x: o.x, y: o.y, vx: -W * 0.12, vy: o.vy * 0.3, rot: o.rot, vr: -3, r: o.r, s: 0 }, { x: o.x, y: o.y, vx: W * 0.12, vy: o.vy * 0.3, rot: o.rot, vr: 3, r: o.r, s: 1 }); }
          } else if (o.y > H + 80 && o.vy > 0) { objs.splice(i, 1); if (!o.bad) env.miss(o.x, H); }
        }
        for (i = halves.length - 1; i >= 0; i--) { var h = halves[i]; h.vy += g * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; if (h.y > H + 100) halves.splice(i, 1); }
      },
      draw: function (c, now) {
        var i, o, sz;
        for (var id in trails) {
          var t = trails[id]; if (t.length < 2) continue;
          for (var k = 1; k < t.length; k++) {
            var a = 1 - (now - t[k].t) / 220; c.strokeStyle = 'rgba(160,220,255,' + Math.max(0, a) + ')'; c.lineWidth = env.base * 0.03 * a + 2; c.lineCap = 'round';
            c.beginPath(); c.moveTo(t[k - 1].x, t[k - 1].y); c.lineTo(t[k].x, t[k].y); c.stroke();
          }
        }
        for (i = 0; i < objs.length; i++) {
          o = objs[i]; sz = o.r * 2.3; c.save(); c.translate(o.x, o.y); c.rotate(o.rot);
          c.drawImage(env.sprite(o.bad ? '🛡️' : '🦠', 192), -sz / 2, -sz / 2, sz, sz);
          if (o.bad) { c.strokeStyle = 'rgba(255,90,90,.9)'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, sz * 0.55, 0, TAU); c.stroke(); }
          c.restore();
        }
        for (i = 0; i < halves.length; i++) {
          var h = halves[i]; sz = h.r * 2.3; c.save(); c.translate(h.x, h.y); c.rotate(h.rot);
          c.drawImage(env.sprite('🦠', 192), h.s ? 96 : 0, 0, 96, 192, h.s ? 0 : -sz / 2, -sz / 2, sz / 2, sz); c.restore();
        }
      }
    };
  };

  /* ---------- Taupes : virus qui sortent des trous ---------- */
  G.whack = function (env) {
    var holes = [], moles = [], spawn = 0.8, shown = 0;
    function layout() {
      holes = []; var cols = 3, rows = env.kids ? 3 : 2, W = env.W, H = env.H, i, j;
      for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) holes.push({ x: W * (0.22 + i * 0.28), y: H * (rows === 3 ? 0.36 + j * 0.2 : 0.46 + j * 0.27), mole: null });
    }
    layout();
    return {
      update: function (dt, now) {
        var L = env.level(), up = Math.max(0.75, 1.7 - 0.1 * L), i;
        spawn -= dt;
        if (spawn <= 0) {
          spawn = Math.max(0.35, 1 - 0.06 * L) * rnd(0.8, 1.2);
          var free = holes.filter(function (h) { return !h.mole; });
          if (free.length) { var h = free[Math.floor(Math.random() * free.length)]; h.mole = { t: 0, life: up, bad: env.kids && L > 1 && Math.random() < 0.15, hit: false }; }
        }
        holes.forEach(function (h) {
          var m = h.mole; if (!m) return; m.t += dt;
          var r = env.base * 0.11;
          if (!m.hit) {
            for (i = 0; i < env.P.length; i++) { var p = env.P[i]; if (m.t > 0.12 && Math.hypot(p.x - h.x, p.y - (h.y - r * 0.6)) < r * 1.1) { m.hit = true; m.t = Math.max(m.t, m.life - 0.2); if (m.bad) env.lose(h.x, h.y - r * 0.6); else env.hit(h.x, h.y - r * 0.6); break; } }
            if (!m.hit && m.t >= m.life) { if (!m.bad) env.miss(h.x, h.y); }
          }
          if (m.t >= m.life) h.mole = null;
        });
      },
      draw: function (c, now) {
        var r = env.base * 0.11;
        holes.forEach(function (h) {
          c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.ellipse(h.x, h.y, r * 1.25, r * 0.4, 0, 0, TAU); c.fill();
          var m = h.mole;
          if (m) {
            var p = m.t / m.life, rise = m.hit ? Math.max(0, 1 - (m.t - (m.life - 0.2)) / 0.2) : Math.min(1, m.t / 0.15) * (p > 0.8 ? (1 - p) / 0.2 : 1);
            c.save(); c.beginPath(); c.rect(h.x - r * 2, h.y - r * 4, r * 4, r * 4); c.clip();
            var sz = r * 2.1; c.translate(h.x, h.y + sz * 0.55 - rise * sz * 1.05); if (m.hit) c.scale(1.15, 0.8);
            c.drawImage(env.sprite(m.bad ? '🛡️' : '🦠', 192), -sz / 2, -sz / 2, sz, sz); c.restore();
          }
          c.strokeStyle = '#3b2a6b'; c.lineWidth = r * 0.22; c.lineCap = 'round'; c.beginPath(); c.ellipse(h.x, h.y, r * 1.25, r * 0.4, 0, 0.05 * TAU, 0.45 * TAU); c.stroke();
        });
      }
    };
  };

  /* ---------- Casse-briques ---------- */
  G.brick = function (env) {
    var bricks = [], ball = null, pads = {}, bw = 0, bh = 0, COLS = ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6'];
    function build() {
      var W = env.W, H = env.H, cols = 9, rows = 4 + Math.min(2, Math.floor(env.level() / 3)), i, j;
      bw = (W * 0.86) / cols; bh = H * 0.065; bricks = [];
      for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) bricks.push({ x: W * 0.07 + i * bw, y: H * 0.2 + j * bh, c: COLS[j % 6], on: true });
    }
    function serve() { ball = { x: env.W / 2, y: env.H * 0.8, vx: 0, vy: 0, wait: 0.9, r: env.base * 0.022 }; }
    build(); serve();
    return {
      update: function (dt, now) {
        var W = env.W, H = env.H, L = env.level(), sp = H * (0.62 + 0.04 * L);
        env.P.forEach(function (p) { var pd = pads[p.id] || (pads[p.id] = { x: p.x, seen: now }); pd.x += (p.x - pd.x) * Math.min(1, dt * 18); pd.seen = now; });
        for (var id in pads) if (now - pads[id].seen > 1500) delete pads[id];
        var list = Object.keys(pads).map(function (k) { return pads[k]; }); if (!list.length) list = [{ x: W / 2 }];
        var pw = W * (env.kids ? 0.15 : 0.18), py = H * 0.9;
        if (ball.wait > 0) { ball.wait -= dt; ball.x = list[0].x; ball.y = py - pw * 0.15; if (ball.wait <= 0) { ball.vx = sp * rnd(-0.4, 0.4); ball.vy = -sp; } return; }
        var steps = 2;
        for (var s = 0; s < steps; s++) {
          var d = dt / steps; ball.x += ball.vx * d; ball.y += ball.vy * d;
          if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); } if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); }
          if (ball.y < ball.r + H * 0.1) { ball.y = ball.r + H * 0.1; ball.vy = Math.abs(ball.vy); }
          for (var k = 0; k < list.length; k++) {
            var P = list[k];
            if (ball.vy > 0 && ball.y + ball.r > py && ball.y - ball.r < py + H * 0.03 && Math.abs(ball.x - P.x) < pw / 2 + ball.r) {
              var off = Math.max(-1, Math.min(1, (ball.x - P.x) / (pw / 2))), v = Math.hypot(ball.vx, ball.vy);
              ball.vx = v * 0.85 * off; ball.vy = -Math.sqrt(Math.max(v * v - ball.vx * ball.vx, (v * 0.4) * (v * 0.4))); ball.y = py - ball.r; env.bounce(ball.x, py);
            }
          }
          for (var i = 0; i < bricks.length; i++) {
            var b = bricks[i]; if (!b.on) continue;
            if (ball.x + ball.r > b.x && ball.x - ball.r < b.x + bw && ball.y + ball.r > b.y && ball.y - ball.r < b.y + bh) {
              b.on = false; var ox = Math.min(ball.x + ball.r - b.x, b.x + bw - (ball.x - ball.r)), oy = Math.min(ball.y + ball.r - b.y, b.y + bh - (ball.y - ball.r));
              if (ox < oy) ball.vx = -ball.vx; else ball.vy = -ball.vy;
              env.hit(b.x + bw / 2, b.y + bh / 2); break;
            }
          }
        }
        if (!bricks.some(function (b) { return b.on; })) build();
        if (ball.y > H + 30) { env.miss(ball.x, H); serve(); }
      },
      draw: function (c, now) {
        var W = env.W, H = env.H, pw = W * (env.kids ? 0.15 : 0.18), py = H * 0.9, i;
        for (i = 0; i < bricks.length; i++) {
          var b = bricks[i]; if (!b.on) continue;
          c.fillStyle = b.c; rr(c, b.x + 2, b.y + 2, bw - 4, bh - 4, 8); c.fill();
          c.fillStyle = 'rgba(255,255,255,.28)'; rr(c, b.x + 5, b.y + 4, bw - 10, (bh - 8) * 0.38, 6); c.fill();
          c.drawImage(env.sprite('🦠', 96), b.x + bw / 2 - bh * 0.3, b.y + bh * 0.2, bh * 0.6, bh * 0.6);
        }
        var list = Object.keys(pads).map(function (k) { return pads[k]; }); if (!list.length) list = [{ x: W / 2 }];
        list.forEach(function (P) {
          var g = c.createLinearGradient(0, py, 0, py + H * 0.03); g.addColorStop(0, '#e0f2fe'); g.addColorStop(1, '#38bdf8');
          c.fillStyle = g; rr(c, P.x - pw / 2, py, pw, H * 0.03, H * 0.015); c.fill();
          c.drawImage(env.sprite('💉', 96), P.x - H * 0.03, py - H * 0.045, H * 0.06, H * 0.06);
        });
        c.fillStyle = '#fff'; c.beginPath(); c.arc(ball.x, ball.y, ball.r, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(160,220,255,.5)'; c.lineWidth = 4; c.beginPath(); c.arc(ball.x, ball.y, ball.r * 1.6, 0, TAU); c.stroke();
      }
    };
  };

  /* ---------- Vol : passer entre les obstacles ---------- */
  G.flap = function (env) {
    var pil = [], chars = {}, dist = 0, inv = 0;
    return {
      update: function (dt, now) {
        var W = env.W, H = env.H, L = env.level(), sp = W * (0.2 + 0.014 * L), gap = H * Math.max(0.3, 0.44 - 0.016 * L), i;
        env.P.forEach(function (p) { var ch = chars[p.id] || (chars[p.id] = { y: p.y, i: Object.keys(chars).length, seen: now }); ch.y += (p.y - ch.y) * Math.min(1, dt * 9); ch.seen = now; });
        for (var id in chars) if (now - chars[id].seen > 1500) delete chars[id];
        if (!Object.keys(chars).length) chars.idle = { y: H * 0.5, i: 0, seen: now };
        dist -= sp * dt;
        if (dist <= 0) { dist = W * 0.48; pil.push({ x: W + 40, gy: rnd(H * 0.28, H * 0.72) - gap / 2 + gap / 2, gap: gap, passed: false }); }
        inv -= dt;
        for (i = pil.length - 1; i >= 0; i--) {
          var o = pil[i]; o.x -= sp * dt; var pw = W * 0.07;
          Object.keys(chars).forEach(function (k) {
            var ch = chars[k], cx = W * (0.22 + 0.06 * ch.i), r = env.base * 0.05;
            if (!o.passed && o.x + pw < cx - r) { o.passed = true; env.hit(cx, ch.y); }
            if (inv <= 0 && cx + r * 0.7 > o.x && cx - r * 0.7 < o.x + pw && (ch.y - r * 0.7 < o.gy - gap / 2 || ch.y + r * 0.7 > o.gy + gap / 2)) { inv = 1.4; env.lose(cx, ch.y); }
          });
          if (o.x < -W * 0.2) pil.splice(i, 1);
        }
      },
      draw: function (c, now) {
        var W = env.W, H = env.H, pw = W * 0.07;
        pil.forEach(function (o) {
          var top = o.gy - o.gap / 2, bot = o.gy + o.gap / 2, g = c.createLinearGradient(o.x, 0, o.x + pw, 0);
          g.addColorStop(0, '#5b21b6'); g.addColorStop(0.5, '#a78bfa'); g.addColorStop(1, '#5b21b6'); c.fillStyle = g;
          rr(c, o.x, -20, pw, top + 20, 12); c.fill(); rr(c, o.x, bot, pw, H - bot + 20, 12); c.fill();
          c.drawImage(env.sprite('🦠', 128), o.x - pw * 0.15, top - pw * 0.7, pw * 1.3, pw * 1.3); c.drawImage(env.sprite('🦠', 128), o.x - pw * 0.15, bot - pw * 0.6, pw * 1.3, pw * 1.3);
        });
        Object.keys(chars).forEach(function (k) {
          var ch = chars[k], cx = W * (0.22 + 0.06 * ch.i), sz = env.base * 0.12;
          c.save(); c.globalAlpha = inv > 0 && Math.floor(now / 100) % 2 ? 0.35 : 1; c.translate(cx, ch.y); c.rotate(Math.sin(now / 200) * 0.1);
          c.drawImage(env.sprite('🛡️', 192), -sz / 2, -sz / 2, sz, sz); c.restore();
        });
      }
    };
  };


  /* ---------- Pong : une main = une raquette, deux joueurs possibles ---------- */
  G.pong = function (env) {
    var ball = null, pl = { y: 0.5 }, pr = { y: 0.5 }, aiY = 0.5, ph = 0.2;
    function serve(dir) { var sp = env.H * (0.7 + 0.04 * env.level()); ball = { x: env.W / 2, y: env.H * (0.3 + Math.random() * 0.4), vx: dir * sp, vy: sp * rnd(-0.4, 0.4), wait: 0.8, r: env.base * 0.025 }; }
    serve(Math.random() < 0.5 ? -1 : 1);
    return {
      update: function (dt, now) {
        var W = env.W, H = env.H, i, ph2 = H * (env.kids ? 0.22 : 0.26), mx = W * 0.05;
        var left = null, right = null;
        env.P.forEach(function (p) { if (p.x < W / 2) { if (!left || p.x < left.x) left = p; } else if (!right || p.x > right.x) right = p; });
        if (env.P.length === 1) { left = env.P[0]; right = null; }
        if (left) pl.y += (left.y - pl.y) * Math.min(1, dt * 16);
        if (right) pr.y += (right.y - pr.y) * Math.min(1, dt * 16);
        else { var tg = ball.y, sp = H * (0.45 + 0.04 * env.level()); pr.y += Math.max(-sp * dt, Math.min(sp * dt, tg - pr.y)); }
        if (ball.wait > 0) { ball.wait -= dt; return; }
        ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); } if (ball.y > H - ball.r) { ball.y = H - ball.r; ball.vy = -Math.abs(ball.vy); }
        [[pl.y, mx + W * 0.012, -1], [pr.y, W - mx - W * 0.012, 1]].forEach(function (pd) {
          var px = pd[1], dir = pd[2];
          if (ball.vx * dir > 0 && Math.abs(ball.x - px) < ball.r + W * 0.012 && Math.abs(ball.y - pd[0]) < ph2 / 2 + ball.r) {
            var off = (ball.y - pd[0]) / (ph2 / 2), v = Math.min(H * 1.9, Math.hypot(ball.vx, ball.vy) * 1.04);
            ball.vy = v * 0.7 * off; ball.vx = -dir * Math.sqrt(Math.max(v * v - ball.vy * ball.vy, v * v * 0.3)); ball.x = px - dir * (ball.r + W * 0.012);
            if (dir < 0) env.hit(ball.x, ball.y); else if (env.P.length > 1) env.hit(ball.x, ball.y); else env.bounce(ball.x, ball.y);
          }
        });
        if (ball.x < -ball.r) { env.miss(0, ball.y); serve(1); } else if (ball.x > W + ball.r) { if (env.P.length > 1) env.miss(W, ball.y); serve(-1); }
      },
      draw: function (c, now) {
        var W = env.W, H = env.H, ph2 = H * (env.kids ? 0.22 : 0.26), mx = W * 0.05, i;
        c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 4; c.setLineDash([16, 18]); c.beginPath(); c.moveTo(W / 2, H * 0.12); c.lineTo(W / 2, H); c.stroke(); c.setLineDash([]);
        [[pl.y, mx, '#38bdf8'], [pr.y, W - mx - W * 0.024, '#f472b6']].forEach(function (pd) {
          c.fillStyle = pd[2]; rr(c, pd[1], pd[0] - ph2 / 2, W * 0.024, ph2, W * 0.012); c.fill();
        });
        c.drawImage(env.sprite('🦠', 128), ball.x - ball.r * 1.8, ball.y - ball.r * 1.8, ball.r * 3.6, ball.r * 3.6);
      }
    };
  };

  window.Games = G;
  window.GAME_LIST = [{ id: 'space', e: '🚀', k: 'gSpace' }, { id: 'ninja', e: '⚔️', k: 'gNinja' }, { id: 'whack', e: '🔨', k: 'gWhack' }, { id: 'brick', e: '🧱', k: 'gBrick' }, { id: 'flap', e: '🛡️', k: 'gFlap' }, { id: 'pong', e: '🏓', k: 'gPong' }];
})();
