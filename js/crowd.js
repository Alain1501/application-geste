/* Écran d'accueil « miroir des animaux » :
   la caméra repère chaque personne qui bouge devant l'écran et lui associe un animal
   qui suit ses mouvements, avec des petites étincelles d'emojis sur les zones en mouvement.
   Détection par différence avec le fond (aucun modèle à charger, très léger). */
window.Crowd = (function () {
  var GW = 96, GH = 72, MAXT = 15;
  var ANIMALS = ['🐼', '🦊', '🐸', '🐵', '🦁', '🐯', '🐰', '🐨', '🦄', '🐙', '🐧', '🦉', '🐶', '🐱', '🐷', '🐥'];
  var SPARKS = ['✨', '💙', '⭐', '💉', '🛡️', '💜'];
  var video, canvas, ctx, off, octx, W = 0, H = 0, on = false, rafId = 0;
  var bg = null, bgRGB = null, patch = null, pctx = null, hideReal = true, bgN = 0, tracks = [], sparks = [], lastAn = 0, nextAnimal = 0, nextId = 1, spr = {};
  var EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

  function sprite(ch, size) {
    var k = ch + size; if (spr[k]) return spr[k];
    var c = document.createElement('canvas'); c.width = c.height = size;
    var x = c.getContext('2d'); x.font = Math.round(size * 0.78) + 'px ' + EMO;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, size / 2, size / 2 + size * 0.04);
    return (spr[k] = c);
  }

  /* Costumes aléatoires (personnages originaux) : tête emoji, couleur du costume, cape, queue... */
  var COSTUMES = [
    { head: '🦸', suit: '#2563eb', acc: '#ffd800', cape: '#be163a', emblem: '⚡' },
    { head: '🦸‍♀️', suit: '#be163a', acc: '#ffd800', cape: '#6d28d9', emblem: '⭐' },
    { head: '🦹', suit: '#6d28d9', acc: '#4ade80', cape: '#16213a', emblem: '🛡️' },
    { head: '🐯', suit: '#f1861b', acc: '#16213a', tail: true, emblem: '🐾' },
    { head: '🐼', suit: '#eef3ff', acc: '#16213a', tail: true, emblem: '🎋' },
    { head: '🦊', suit: '#e8590c', acc: '#fff', tail: true, emblem: '🍂' },
    { head: '🐸', suit: '#16a34a', acc: '#bbf7d0', emblem: '🪷' },
    { head: '🦁', suit: '#d99a1f', acc: '#7c2d12', tail: true, emblem: '👑' },
    { head: '🤖', suit: '#64748b', acc: '#22d3ee', emblem: '⚙️' },
    { head: '👽', suit: '#4ade80', acc: '#a78bfa', emblem: '🛸' },
    { head: '🦖', suit: '#15803d', acc: '#facc15', tail: true, emblem: '🦴' },
    { head: '🦄', suit: '#f0abfc', acc: '#60a5fa', tail: true, cape: '#c084fc', emblem: '🌈' },
    { head: '🐵', suit: '#a16207', acc: '#fde68a', tail: true, emblem: '🍌' },
    { head: '👻', suit: '#e2e8f0', acc: '#94a3b8', emblem: '💫' },
    { head: '🐧', suit: '#1e293b', acc: '#fff', emblem: '❄️' },
    { head: '🐙', suit: '#db2777', acc: '#fbcfe8', emblem: '🫧' }
  ];
  function limb(x1, y1, x2, y2, w, col) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  /* corps complet qui marche : jambes et bras balancés selon la vitesse de la personne */
  function puppet(t, x, feet, h, now) {
    var c = t.cos, sp = Math.min(1, Math.abs(t.vx) / 420), ph = t.phase, amp = 0.15 + sp * 0.75;
    var u = h / 100, dir = t.face;
    var hipY = feet - 42 * u, shY = feet - 72 * u, headY = feet - 86 * u;
    var bob = Math.abs(Math.sin(ph)) * 3 * u * sp + Math.sin(now / 300 + t.id) * 0.8 * u * (1 - sp);
    ctx.save(); ctx.translate(x, -bob);
    var sw = Math.sin(ph) * amp, sw2 = Math.sin(ph + Math.PI) * amp, armLift = t.hands;
    /* queue */
    if (c.tail) { ctx.strokeStyle = c.suit; ctx.lineWidth = 7 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-dir * 6 * u, hipY); ctx.quadraticCurveTo(-dir * (26 + sp * 8) * u, hipY + 4 * u + Math.sin(now / 150) * 6 * u, -dir * 34 * u, hipY - 12 * u + Math.sin(now / 130) * 8 * u); ctx.stroke(); }
    /* cape */
    if (c.cape) {
      var fl = 6 * u + sp * 20 * u + Math.sin(now / 110) * 4 * u * (0.4 + sp);
      ctx.fillStyle = c.cape; ctx.beginPath(); ctx.moveTo(-11 * u, shY); ctx.lineTo(11 * u, shY);
      ctx.quadraticCurveTo(-dir * (22 + fl) * u * 0.9 + 11 * u * dir, feet - 20 * u, -dir * (28 + fl) * u, feet - 12 * u + Math.sin(now / 90) * 3 * u);
      ctx.quadraticCurveTo(-dir * 8 * u, feet - 40 * u, -11 * u, shY); ctx.fill();
    }
    /* jambes */
    var legL = 42 * u, lx = 8.5 * u;
    limb(-lx, hipY, -lx + Math.sin(sw) * legL * 0.6, hipY + Math.cos(sw) * legL, 9 * u, c.suit);
    limb(lx, hipY, lx + Math.sin(sw2) * legL * 0.6, hipY + Math.cos(sw2) * legL, 9 * u, c.suit);
    ctx.fillStyle = c.acc;
    ctx.beginPath(); ctx.ellipse(-lx + Math.sin(sw) * legL * 0.6 + dir * 3 * u, hipY + Math.cos(sw) * legL, 8 * u, 5 * u, 0, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.ellipse(lx + Math.sin(sw2) * legL * 0.6 + dir * 3 * u, hipY + Math.cos(sw2) * legL, 8 * u, 5 * u, 0, 0, 6.3); ctx.fill();
    /* torse */
    ctx.fillStyle = c.suit; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-13 * u, shY, 26 * u, 34 * u, 9 * u); else ctx.rect(-13 * u, shY, 26 * u, 34 * u);
    ctx.fill();
    ctx.fillStyle = c.acc; ctx.fillRect(-13 * u, hipY - 5 * u, 26 * u, 4 * u);
    ctx.globalAlpha = 0.95; ctx.drawImage(sprite(c.emblem, 96), -8 * u, shY + 6 * u, 16 * u, 16 * u); ctx.globalAlpha = 1;
    /* bras (levés quand une main est détectée) */
    var armL = 34 * u, a1 = Math.sin(sw2) * 0.9 * (1 - armLift) + armLift * -2.6, a2 = Math.sin(sw) * 0.9 * (1 - armLift) + armLift * 2.6 * 0 + armLift * -2.9;
    var h1x = -15 * u + Math.sin(a1) * armL, h1y = shY + 4 * u + Math.cos(a1) * armL;
    var h2x = 15 * u + Math.sin(-a2) * armL, h2y = shY + 4 * u + Math.cos(a2) * armL;
    limb(-15 * u, shY + 4 * u, h1x, h1y, 8 * u, c.suit); limb(15 * u, shY + 4 * u, h2x, h2y, 8 * u, c.suit);
    ctx.fillStyle = c.acc; ctx.beginPath(); ctx.arc(h1x, h1y, 5.5 * u, 0, 6.3); ctx.arc(h2x, h2y, 5.5 * u, 0, 6.3); ctx.fill();
    /* tête */
    var hs = 34 * u; ctx.save(); ctx.translate(0, headY - hs * 0.1); ctx.rotate(Math.sin(ph / 2) * 0.08 * sp + Math.sin(now / 400 + t.id) * 0.03); ctx.scale(dir, 1);
    ctx.drawImage(sprite(c.head, 256), -hs / 2, -hs / 2, hs, hs); ctx.restore();
    ctx.restore();
  }

  function init(v, c) {
    video = v; canvas = c; ctx = c.getContext('2d');
    off = document.createElement('canvas'); off.width = GW; off.height = GH;
    octx = off.getContext('2d', { willReadFrequently: true });
    patch = document.createElement('canvas'); patch.width = GW; patch.height = GH; pctx = patch.getContext('2d');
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
    if (!bg) { bg = cur.slice(); bgRGB = new Float32Array(n * 3); for (i = 0; i < n * 3; i++) bgRGB[i] = d[((i / 3) | 0) * 4 + i % 3]; bgN = 1; return; }
    if (bgN < 6) { for (i = 0; i < n; i++) { bg[i] += (cur[i] - bg[i]) * 0.3; for (var ch = 0; ch < 3; ch++) bgRGB[i * 3 + ch] += (d[i * 4 + ch] - bgRGB[i * 3 + ch]) * 0.3; } bgN++; return; }
    var mask = new Uint8Array(n), cnt = 0, T = 30;
    for (i = 0; i < n; i++) {
      var df = Math.abs(cur[i] - bg[i]);
      var rt = df > T ? 0.004 : 0.05;
      if (df > T) { mask[i] = 1; cnt++; }
      bg[i] += (cur[i] - bg[i]) * rt;
      for (var ch2 = 0; ch2 < 3; ch2++) bgRGB[i * 3 + ch2] += (d[i * 4 + ch2] - bgRGB[i * 3 + ch2]) * rt;
    }
    if (cnt > n * 0.55) { bg = cur.slice(); for (i = 0; i < n * 3; i++) bgRGB[i] = d[((i / 3) | 0) * 4 + i % 3]; return; }       /* changement de lumière global */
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
      if (a >= 50) blobs.push({ a: a, cx: sx / a, cy: sy / a, x0: x0, x1: x1, y0: y0, y1: y1, cells: cells });
    }
    /* on regroupe les morceaux proches (tête, bras, jambes d'une même personne) */
    var merged = true;
    while (merged) {
      merged = false;
      outer: for (var u = 0; u < blobs.length; u++) for (var w = u + 1; w < blobs.length; w++) {
        var A = blobs[u], B = blobs[w];
        if (A.x0 - 8 <= B.x1 && B.x0 - 8 <= A.x1 && A.y0 - 8 <= B.y1 && B.y0 - 8 <= A.y1) {
          var na = A.a + B.a;
          A.cx = (A.cx * A.a + B.cx * B.a) / na; A.cy = (A.cy * A.a + B.cy * B.a) / na; A.a = na;
          A.x0 = Math.min(A.x0, B.x0); A.x1 = Math.max(A.x1, B.x1); A.y0 = Math.min(A.y0, B.y0); A.y1 = Math.max(A.y1, B.y1);
          A.cells = A.cells.concat(B.cells); blobs.splice(w, 1); merged = true; break outer;
        }
      }
    }
    blobs = blobs.filter(function (b) { return b.a >= 90; });
    /* un groupe qui marche ensemble forme une seule tache : on la coupe en autant de personnages que sa largeur le laisse penser */
    var split = [];
    blobs.forEach(function (b) {
      var bw = b.x1 - b.x0 + 1, bh2 = b.y1 - b.y0 + 1, k = Math.max(1, Math.min(8, Math.round(bw / (bh2 * 0.5))));
      if (k === 1) { split.push(b); return; }
      for (var q2 = 0; q2 < k; q2++) {
        var xa = b.x0 + bw * q2 / k, xb = b.x0 + bw * (q2 + 1) / k;
        split.push({ a: b.a / k, cx: (xa + xb) / 2, cy: b.cy, x0: xa, x1: xb, y0: b.y0, y1: b.y1, cells: b.cells.filter(function (c) { var cx = c % GW; return cx >= xa && cx < xb; }) });
      }
    });
    blobs = split;
    blobs.sort(function (p, q) { return q.a - p.a; }); blobs = blobs.slice(0, MAXT);
    /* zone à recouvrir avec le fond : la personne réelle disparaît derrière son personnage */
    if (hideReal) {
      var pd = pctx.createImageData(GW, GH), pm = new Uint8Array(n);
      blobs.forEach(function (b) { b.cells.forEach(function (c) { pm[c] = 1; }); });
      for (y = 1; y < GH - 1; y++) for (x = 1; x < GW - 1; x++) {
        i = y * GW + x;
        if (pm[i] || pm[i - 1] || pm[i + 1] || pm[i - GW] || pm[i + GW] || pm[i - 2] || pm[i + 2] || pm[i - 2 * GW] || pm[i + 2 * GW]) {
          pd.data[i * 4] = bgRGB[i * 3]; pd.data[i * 4 + 1] = bgRGB[i * 3 + 1]; pd.data[i * 4 + 2] = bgRGB[i * 3 + 2]; pd.data[i * 4 + 3] = 255;
        }
      }
      pctx.putImageData(pd, 0, 0);
    }
    /* suivi : on associe chaque forme à l'animal le plus proche */
    var used = {};
    blobs.forEach(function (b) {
      var best = null, bd = 1e9;
      tracks.forEach(function (t) {
        if (used[t.id]) return;
        var dd = Math.hypot(t.gx - b.cx, t.gy - b.cy); if (dd < bd) { bd = dd; best = t; }
      });
      if (best && bd < 24) { used[best.id] = 1; best.gx = b.cx; best.gy = b.cy; best.b = b; best.seen = now; }
      else {
        var t = { id: nextId++, cos: COSTUMES[(nextAnimal++ * 5 + ((Math.random() * COSTUMES.length) | 0)) % COSTUMES.length], phase: 0, hands: 0, gx: b.cx, gy: b.cy, b: b, seen: now, born: now, x: null, y: 0, sz: 0, vx: 0, face: 1 };
        used[t.id] = 1; tracks.push(t);
      }
    });
    /* étincelles d'emojis sur les zones en mouvement */
    blobs.forEach(function (b) {
      for (var k = 0; k < 2 && sparks.length < 40; k++) {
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
    if (hideReal && patch && bg) {
      var vw0 = video.videoWidth || 640, vh0 = video.videoHeight || 480, sc0 = Math.max(W / vw0, H / vh0), dw0 = vw0 * sc0, dh0 = vh0 * sc0;
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.translate(W - (W - dw0) / 2, (H - dh0) / 2); ctx.scale(-1, 1);
      ctx.drawImage(patch, 0, 0, dw0, dh0); ctx.restore();
    }
    for (i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i]; s.age += dt;
      if (s.age >= s.life) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      ctx.globalAlpha = 1 - s.age / s.life;
      var sz = s.s; ctx.drawImage(sprite(s.e, 64), s.x - sz / 2, s.y - sz / 2, sz, sz);
    }
    tracks.sort(function (p, q) { return p.y - q.y; });
    for (i = tracks.length - 1; i >= 0; i--) {
      var t = tracks[i], lost = now - t.seen; t.face = t.face || 1;
      if (lost > 1200) { tracks.splice(i, 1); continue; }
      var b = t.b, nx = (t.gx + 0.5) / GW, bh = (b.y1 - b.y0 + 1) / GH;
      var bot = map(nx, (b.y1 + 1) / GH), top = map(nx, b.y0 / GH);
      var hh = Math.max(H * 0.28, Math.min(H * 0.92, (bot.y - top.y) * 1.08));
      var fy = Math.min(H * 0.97, Math.max(bot.y, top.y + hh * 0.6));
      if (t.x === null) { t.x = bot.x; t.y = fy; t.sz = 0; }
      var ox = t.x; t.x += (bot.x - t.x) * Math.min(1, dt * 8); t.y += (fy - t.y) * Math.min(1, dt * 8);
      t.vx += ((t.x - ox) / Math.max(dt, 0.001) - t.vx) * Math.min(1, dt * 6);
      if (Math.abs(t.vx) > 40) t.face = t.vx > 0 ? 1 : -1;
      t.phase += dt * (4 + Math.min(1, Math.abs(t.vx) / 420) * 9);
      t.sz += (hh - t.sz) * Math.min(1, dt * 8);
      var grow = Math.min(1, (now - t.born) / 350), fade = lost > 300 ? Math.max(0, 1 - (lost - 300) / 900) : 1;
      ctx.globalAlpha = fade;
      var pop = grow < 1 ? 0.6 + 0.4 * grow : 1;
      ctx.save(); ctx.translate(t.x, t.y); ctx.scale(pop, pop); ctx.translate(-t.x, -t.y);
      puppet(t, t.x, t.y, t.sz, now);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function relearn() { bg = null; bgRGB = null; bgN = 0; tracks = []; }
  function setHide(v) { hideReal = !!v; }
  return { relearn: relearn, setHide: setHide, init: init, start: start, stop: stop, resize: resize, count: function () { return tracks.length; } };
})();
