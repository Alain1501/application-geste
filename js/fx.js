/* Particules : éclats, confettis, traînée du doigt. Dessin sur un canvas plein écran. */
window.FX = (function () {
  var cv, ctx, W = 0, H = 0, dpr = 1, parts = [], running = false, last = 0;
  var COLORS = ['#2563eb', '#16a34a', '#6d28d9', '#ffd800', '#f1861b', '#be163a'];
  var EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

  function init() {
    cv = document.getElementById('fx'); ctx = cv.getContext('2d');
    resize(); window.addEventListener('resize', resize);
  }
  function resize() {
    dpr = 1;
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function add(p) {
    if (parts.length > 260) parts.shift();
    parts.push(p);
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
  }
  function rem() { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }

  function burst(x, y, o) {
    o = o || {}; var n = o.count || 22, cols = o.colors || COLORS, r = rem();
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, s = rnd(0.12, 0.42) * r * 40 * (o.power || 1);
      add({ t: 'dot', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - r * 4, g: r * 30, life: rnd(0.55, 1.05), age: 0, size: rnd(0.25, 0.55) * r * (o.size || 1), c: pick(cols) });
    }
  }
  function confetti(x, y, n, spread) {
    var r = rem(); n = n || 70; spread = spread || 1;
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + rnd(-0.9, 0.9) * spread, s = rnd(18, 48) * r;
      add({ t: 'rect', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: r * 36, drag: 0.6, life: rnd(1.6, 2.8), age: 0, w: rnd(0.35, 0.7) * r, h: rnd(0.2, 0.4) * r, rot: rnd(0, 6), vr: rnd(-9, 9), c: pick(COLORS) });
    }
  }
  function rain(n) {
    var r = rem();
    for (var i = 0; i < n; i++) add({ t: 'rect', x: rnd(0, W), y: -rnd(0, H * 0.4), vx: rnd(-3, 3) * r, vy: rnd(8, 18) * r, g: r * 6, drag: 0.2, life: rnd(2.2, 3.4), age: 0, w: rnd(0.35, 0.7) * r, h: rnd(0.2, 0.4) * r, rot: rnd(0, 6), vr: rnd(-8, 8), c: pick(COLORS) });
  }
  function emojis(x, y, list, n) {
    var r = rem(); n = n || 8;
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + rnd(-1.1, 1.1), s = rnd(10, 26) * r;
      add({ t: 'emo', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: r * 18, life: rnd(1.1, 1.8), age: 0, size: rnd(1.4, 2.4) * r, e: pick(list), rot: rnd(-0.5, 0.5) });
    }
  }
  var trailTick = 0;
  function trail(x, y) {
    trailTick++; if (trailTick % 3 || document.body.classList.contains('lite')) return;
    var r = rem();
    add({ t: 'dot', x: x + rnd(-8, 8), y: y + rnd(-8, 8), vx: rnd(-1.5, 1.5) * r, vy: rnd(-1.5, 1.5) * r, g: 0, life: rnd(0.45, 0.8), age: 0, size: rnd(0.25, 0.5) * r, c: COLORS[(trailTick >> 1) % 6] });
  }
  function ring(x, y, c) { add({ t: 'ring', x: x, y: y, life: 0.6, age: 0, size: rem() * 1.2, c: c || '#2563eb' }); }

  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.age += dt;
      if (p.age >= p.life) { parts.splice(i, 1); continue; }
      var k = p.age / p.life, a = 1 - k * k;
      if (p.t === 'ring') {
        ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = p.c; ctx.lineWidth = 4 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + k * 3), 0, 6.3); ctx.stroke(); continue;
      }
      p.vy += (p.g || 0) * dt;
      if (p.drag) { var d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= (p.t === 'rect' ? 1 - p.drag * 0.4 * dt : d); }
      p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.globalAlpha = Math.max(0, a);
      if (p.t === 'dot') { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - k * 0.5), 0, 6.3); ctx.fill(); }
      else if (p.t === 'rect') { p.rot += (p.vr || 0) * dt; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.abs(Math.cos(p.age * 7 + p.rot))); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); }
      else if (p.t === 'emo') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.font = p.size + 'px ' + EMOJI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.e, 0, 0); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(loop); else { running = false; ctx.clearRect(0, 0, W, H); }
  }

  return { init: init, burst: burst, confetti: confetti, rain: rain, emojis: emojis, trail: trail, ring: ring, colors: COLORS };
})();
