/* Écran d'accueil « miroir des animaux » :
   la caméra repère chaque personne qui bouge devant l'écran et lui associe un animal
   qui suit ses mouvements, avec des petites étincelles d'emojis sur les zones en mouvement.
   Détection par différence avec le fond (aucun modèle à charger, très léger). */
window.Crowd = (function () {
  var GW = 64, GH = 48;
  var ANIMALS = ['🐼', '🦊', '🐸', '🐵', '🦁', '🐯', '🐰', '🐨', '🦄', '🐙', '🐧', '🦉', '🐶', '🐱', '🐷', '🐥'];
  var SPARKS = ['✨', '💙', '⭐', '💉', '🛡️', '💜'];
  var video, canvas, ctx, off, octx, W = 0, H = 0, on = false, rafId = 0;
  var bg = null, bgN = 0, tracks = [], sparks = [], lastAn = 0, nextAnimal = 0, nextId = 1, spr = {};
  var EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

  function sprite(ch, size) {
    var k = ch + size; if (spr[k]) return spr[k];
    var c = document.createElement('canvas'); c.width = c.height = size;
    var x = c.getContext('2d'); x.font = Math.round(size * 0.78) + 'px ' + EMO;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, size / 2, size / 2 + size * 0.04);
    return (spr[k] = c);
  }

  function init(v, c) {
    video = v; canvas = c; ctx = c.getContext('2d');
    off = document.createElement('canvas'); off.width = GW; off.height = GH;
    octx = off.getContext('2d', { willReadFrequently: true });
  }
  function resize() {
    if (!canvas) return;
    var p = canvas.parentNode; W = p.clientWidth; H = p.clientHeight;
    canvas.width = W; canvas.height = H;
  }
  function start() {
    if (on || !video) return; on = true; resize(); bg = null; bgN = 0; tracks = []; sparks = [];
    lastAn = 0; rafId = requestAnimationFrame(loop);
  }
  function stop() { on = false; if (ctx) ctx.clearRect(0, 0, W, H); }

  /* mappe un point de l'image caméra (0..1, non miroir) vers l'écran (même cadrage « cover » que la vidéo) */
  function map(nx, ny) {
    var vw = video.videoWidth || 640, vh = video.videoHeight || 480;
    var sc = Math.max(W / vw, H / vh), dw = vw * sc, dh = vh * sc;
    return { x: (1 - nx) * dw + (W - dw) / 2, y: ny * dh + (H - dh) / 2, s: sc * vh / GH };
  }

  function analyse(now) {
    if (!video || video.readyState < 2) return;
    octx.drawImage(video, 0, 0, GW, GH);
    var d = octx.getImageData(0, 0, GW, GH).data, n = GW * GH, cur = new Float32Array(n), i;
    for (i = 0; i < n; i++) cur[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    if (!bg) { bg = cur.slice(); bgN = 1; return; }
    if (bgN < 6) { for (i = 0; i < n; i++) bg[i] += (cur[i] - bg[i]) * 0.3; bgN++; return; }
    var mask = new Uint8Array(n), cnt = 0, T = 30;
    for (i = 0; i < n; i++) {
      var df = Math.abs(cur[i] - bg[i]);
      if (df > T) { mask[i] = 1; cnt++; bg[i] += (cur[i] - bg[i]) * 0.003; }
      else bg[i] += (cur[i] - bg[i]) * 0.05;
    }
    if (cnt > n * 0.55) { bg = cur.slice(); return; }       /* changement de lumière global */
    /* nettoyage : on retire les points isolés */
    var m2 = new Uint8Array(n), x, y;
    for (y = 1; y < GH - 1; y++) for (x = 1; x < GW - 1; x++) {
      i = y * GW + x;
      if (mask[i] && (mask[i - 1] + mask[i + 1] + mask[i - GW] + mask[i + GW]) >= 2) m2[i] = 1;
    }
    /* composantes connexes */
    var seen = new Uint8Array(n), blobs = [], stack = [];
    for (i = 0; i < n; i++) {
      if (!m2[i] || seen[i]) continue;
      var a = 0, sx = 0, sy = 0, x0 = GW, x1 = 0, y0 = GH, y1 = 0, cells = [];
      stack.length = 0; stack.push(i); seen[i] = 1;
      while (stack.length) {
        var c = stack.pop(), cx = c % GW, cy = (c / GW) | 0;
        a++; sx += cx; sy += cy; cells.push(c);
        if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
        var nb = [c - 1, c + 1, c - GW, c + GW, c - GW - 1, c + GW + 1];
        for (var q = 0; q < 6; q++) { var j = nb[q]; if (j >= 0 && j < n && m2[j] && !seen[j]) { seen[j] = 1; stack.push(j); } }
      }
      if (a >= 22) blobs.push({ a: a, cx: sx / a, cy: sy / a, x0: x0, x1: x1, y0: y0, y1: y1, cells: cells });
    }
    /* on regroupe les morceaux proches (tête, bras, jambes d'une même personne) */
    var merged = true;
    while (merged) {
      merged = false;
      outer: for (var u = 0; u < blobs.length; u++) for (var w = u + 1; w < blobs.length; w++) {
        var A = blobs[u], B = blobs[w];
        if (A.x0 - 7 <= B.x1 && B.x0 - 7 <= A.x1 && A.y0 - 7 <= B.y1 && B.y0 - 7 <= A.y1) {
          var na = A.a + B.a;
          A.cx = (A.cx * A.a + B.cx * B.a) / na; A.cy = (A.cy * A.a + B.cy * B.a) / na; A.a = na;
          A.x0 = Math.min(A.x0, B.x0); A.x1 = Math.max(A.x1, B.x1); A.y0 = Math.min(A.y0, B.y0); A.y1 = Math.max(A.y1, B.y1);
          A.cells = A.cells.concat(B.cells); blobs.splice(w, 1); merged = true; break outer;
        }
      }
    }
    blobs = blobs.filter(function (b) { return b.a >= 40; });
    blobs.sort(function (p, q) { return q.a - p.a; }); blobs = blobs.slice(0, 5);
    /* suivi : on associe chaque forme à l'animal le plus proche */
    var used = {};
    blobs.forEach(function (b) {
      var best = null, bd = 1e9;
      tracks.forEach(function (t) {
        if (used[t.id]) return;
        var dd = Math.hypot(t.gx - b.cx, t.gy - b.cy); if (dd < bd) { bd = dd; best = t; }
      });
      if (best && bd < 16) { used[best.id] = 1; best.gx = b.cx; best.gy = b.cy; best.b = b; best.seen = now; }
      else {
        var t = { id: nextId++, e: ANIMALS[nextAnimal++ % ANIMALS.length], gx: b.cx, gy: b.cy, b: b, seen: now, born: now, x: null, y: 0, sz: 0, vx: 0, face: 1 };
        used[t.id] = 1; tracks.push(t);
      }
    });
    /* étincelles d'emojis sur les zones en mouvement */
    blobs.forEach(function (b) {
      for (var k = 0; k < 2 && sparks.length < 70; k++) {
        var c = b.cells[(Math.random() * b.cells.length) | 0], p = map((c % GW) / GW, ((c / GW) | 0) / GH);
        sparks.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 70, life: 0.8 + Math.random() * 0.7, age: 0, e: SPARKS[(Math.random() * SPARKS.length) | 0], s: 22 + Math.random() * 22 });
      }
    });
  }

  function loop(now) {
    if (!on) return;
    rafId = requestAnimationFrame(loop);
    if (now - lastAn > 66) { lastAn = now; try { analyse(now); } catch (e) {} }
    var dt = Math.min(0.06, (now - (loop.t || now)) / 1000); loop.t = now;
    ctx.clearRect(0, 0, W, H);
    var i;
    for (i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i]; s.age += dt;
      if (s.age >= s.life) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      ctx.globalAlpha = 1 - s.age / s.life;
      var sz = s.s; ctx.drawImage(sprite(s.e, 64), s.x - sz / 2, s.y - sz / 2, sz, sz);
    }
    for (i = tracks.length - 1; i >= 0; i--) {
      var t = tracks[i], lost = now - t.seen;
      if (lost > 1200) { tracks.splice(i, 1); continue; }
      var b = t.b, nx = (t.gx + 0.5) / GW, top = (b.y0) / GH, bh = (b.y1 - b.y0 + 1) / GH;
      var p = map(nx, top + bh * 0.28);
      var target = Math.max(H * 0.14, Math.min(H * 0.34, bh * H * 0.8));
      if (t.x === null) { t.x = p.x; t.y = p.y; t.sz = 0; }
      var ox = t.x; t.x += (p.x - t.x) * Math.min(1, dt * 9); t.y += (p.y - t.y) * Math.min(1, dt * 9);
      t.vx += ((t.x - ox) / Math.max(dt, 0.001) - t.vx) * Math.min(1, dt * 6);
      if (Math.abs(t.vx) > 40) t.face = t.vx > 0 ? 1 : -1;
      var grow = Math.min(1, (now - t.born) / 350), fade = lost > 300 ? Math.max(0, 1 - (lost - 300) / 900) : 1;
      t.sz += (target * grow - t.sz) * Math.min(1, dt * 8);
      var bob = Math.sin(now / 160 + t.id) * t.sz * 0.04, tilt = Math.max(-0.35, Math.min(0.35, t.vx / 1500)) + Math.sin(now / 260 + t.id) * 0.05;
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(t.x, t.y + bob); ctx.rotate(tilt); ctx.scale(t.face, 1);
      ctx.drawImage(sprite(t.e, 256), -t.sz / 2, -t.sz / 2, t.sz, t.sz); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  return { init: init, start: start, stop: stop, resize: resize, count: function () { return tracks.length; } };
})();
