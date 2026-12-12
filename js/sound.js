/* Sons de l'interface, générés dans le navigateur (aucun fichier). Touche N pour couper. */
window.Snd = (function () {
  var ctx = null, master = null, on = true, last = {};
  function ensure() {
    if (!on) return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      try { ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5;
        var comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx.state === 'running' ? ctx : null;
  }
  function gate(k, ms) { var n = performance.now(); if (last[k] && n - last[k] < ms) return false; last[k] = n; return true; }
  function tone(f, t0, dur, type, vol, f2) {
    var c = ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, c.currentTime + t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, c.currentTime + t0 + dur);
    g.gain.setValueAtTime(0.0001, c.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, c.currentTime + t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
    o.connect(g); g.connect(master); o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + 0.05);
  }
  function noise(t0, dur, f0, f1, vol) {
    var c = ctx, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    var s = c.createBufferSource(); s.buffer = b;
    var fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = 1.2;
    fl.frequency.setValueAtTime(f0, c.currentTime + t0); fl.frequency.exponentialRampToValueAtTime(f1, c.currentTime + t0 + dur);
    var g = c.createGain(); g.gain.setValueAtTime(0.0001, c.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.15, c.currentTime + t0 + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(c.currentTime + t0);
  }
  var P = {
    tick: function () { if (gate('tick', 70) && ensure()) tone(1320, 0, 0.05, 'sine', 0.07); },
    select: function () { if (ensure()) { tone(660, 0, 0.12, 'triangle', 0.18); tone(990, 0.07, 0.2, 'triangle', 0.18); } },
    whoosh: function () { if (gate('wh', 200) && ensure()) noise(0, 0.38, 300, 2600, 0.12); },
    flip: function () { if (ensure()) { noise(0, 0.25, 500, 3000, 0.1); tone(520, 0.12, 0.18, 'triangle', 0.16, 780); } },
    good: function () { if (ensure()) [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.08, 0.3, 'triangle', 0.18); }); },
    bad: function () { if (ensure()) { tone(330, 0, 0.18, 'sine', 0.18, 260); tone(262, 0.14, 0.25, 'sine', 0.16, 220); } },
    pop: function (n) { if (ensure()) tone(500 + (n || 0) * 110, 0, 0.12, 'sine', 0.2, 900 + (n || 0) * 140); },
    shield: function () { if (ensure()) { [392, 523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.09, 0.45, 'sawtooth', 0.07); tone(f, i * 0.09, 0.45, 'triangle', 0.12); }); } },
    fanfare: function () { if (ensure()) { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.11, 0.4, 'triangle', 0.17); tone(f / 2, i * 0.11, 0.4, 'sine', 0.1); }); noise(0, 0.7, 1500, 6000, 0.06); } },
    start: function () { if (ensure()) { tone(220, 0, 0.5, 'sine', 0.2, 880); noise(0, 0.5, 400, 4000, 0.1); } },
    toggle: function () { on = !on; return on; },
    unlock: function () { ensure(); }
  };
  ['pointerdown', 'keydown', 'click', 'touchstart'].forEach(function (e) { document.addEventListener(e, function () { if (on) ensure(); }, { passive: true }); });
  return P;
})();
