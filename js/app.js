/* Jeu interactif HPV à gestes. Tout tourne dans le navigateur, la caméra n'enregistre rien. */
(function () {
  'use strict';

  /* ---------- Réglages ---------- */
  var C = {};
  (function () {
    var d = window.CONFIG, k;
    for (k in d) C[k] = d[k];
    try {
      var s = JSON.parse(localStorage.getItem('geste.cfg') || '{}');
      for (k in s) C[k] = s[k];
    } catch (e) {}
  })();

  function $(id) { return document.getElementById(id); }
  var body = document.body;
  var ALL_LANGS = window.LANG_ORDER_MAIN.concat(window.LANG_ORDER_MORE);
  var QUIZ = [{ k: 1, ans: false }, { k: 2, ans: true }, { k: 3, ans: false }, { k: 4, ans: true }];

  var state = { screen: 'attract', lang: 'fr', q: 0, answered: false, returnTo: null, ageDone: false, litCount: 6 };
  var lastActivity = performance.now();
  var feedbackTimer = null;
  var lock = { x: 0, y: 0, t0: 0, active: false };

  /* ---------- Textes ---------- */
  function T(k, lang) {
    var s = window.STR[lang || state.lang] || window.STR.fr;
    return s[k] !== undefined ? s[k] : window.STR.fr[k];
  }
  function isRtl(l) { return window.LANG_RTL.indexOf(l) > -1; }

  /* ---------- Éventail ---------- */
  var petals = [];
  for (var i = 0; i < 6; i++) { var p = $('petal' + i); p.style.setProperty('--c', p.getAttribute('data-c')); petals.push(p); }
  function setPetals(n) {
    state.litCount = n;
    petals.forEach(function (p, i) { p.classList.toggle('on', i < n); });
  }

  /* ---------- Écrans ---------- */
  function show(name) {
    clearTimeout(feedbackTimer);
    state.screen = name;
    body.setAttribute('data-screen', name);
    lastActivity = performance.now();
    $('langChip').hidden = (name === 'attract' || name === 'lang' || name === 'shield');
    sh.on = (name === 'shield');
    startLock();
    if (name === 'lang') renderLangTexts(tickLang());
    if (name === 'shield') renderShield();
    if (name === 'quiz') renderQuiz();
    if (name === 'age') renderAge();
    if (name === 'end') renderEnd();
  }

  function startLock() {
    lock.active = true; lock.t0 = performance.now();
    lock.x = ptr.x; lock.y = ptr.y;
    clearDwell();
  }

  function setLang(l) {
    state.lang = l;
    document.documentElement.lang = l;
    $('stage').setAttribute('dir', isRtl(l) ? 'rtl' : 'ltr');
    $('langChipFlag').src = 'flags/' + window.LANG_FLAG[l] + '.png';
    $('langChipName').textContent = window.LANG_LABEL[l];
    $('unitName').textContent = window.UNIT_NAME[l] || window.UNIT_NAME.fr;
  }

  function startGame() {
    setPetals(0);
    state.q = 0; state.answered = false; state.returnTo = null; state.ageDone = false;
    show('lang');
  }

  function resetAll() {
    setLang('fr');
    setPetals(6);
    state.q = 0; state.answered = false; state.returnTo = null; state.ageDone = false;
    show('attract');
  }

  /* ---------- Accroche et langues : rotation des langues ---------- */
  var tickIdx = 0;
  function tickLang() { return ALL_LANGS[tickIdx % ALL_LANGS.length]; }
  function renderAttractTexts(l) {
    var t = $('attractTitle'), s = $('attractSub');
    t.setAttribute('dir', isRtl(l) ? 'rtl' : 'ltr'); s.setAttribute('dir', isRtl(l) ? 'rtl' : 'ltr');
    t.textContent = T('attract', l); s.textContent = T('attractSub', l);
  }
  function renderLangTexts(l) {
    var t = $('langTitle'), h = $('langHowto');
    t.setAttribute('dir', isRtl(l) ? 'rtl' : 'ltr'); h.setAttribute('dir', isRtl(l) ? 'rtl' : 'ltr');
    t.textContent = window.LANG_SELF[l]; h.textContent = T('howto', l);
  }
  setInterval(function () {
    if (state.screen !== 'attract' && state.screen !== 'lang') return;
    var els = state.screen === 'attract' ? [$('attractTitle'), $('attractSub')] : [$('langTitle'), $('langHowto')];
    els.forEach(function (e) { e.classList.add('fading'); });
    setTimeout(function () {
      tickIdx++;
      var l = tickLang();
      if (state.screen === 'attract') renderAttractTexts(l); else renderLangTexts(l);
      els.forEach(function (e) { e.classList.remove('fading'); });
    }, 350);
  }, 2800);

  function buildLangGrid() {
    var g = $('langGrid');
    ALL_LANGS.forEach(function (l, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tile' + (i === 12 ? ' row3first' : '');
      b.setAttribute('data-dwell', ''); b.setAttribute('data-act', 'lang'); b.setAttribute('data-lang', l);
      b.setAttribute('lang', l);
      var img = document.createElement('img'); img.src = 'flags/' + window.LANG_FLAG[l] + '.png'; img.alt = '';
      var sp = document.createElement('span'); sp.textContent = window.LANG_LABEL[l];
      b.appendChild(img); b.appendChild(sp);
      g.appendChild(b);
    });
  }

  /* ---------- Vrai ou faux ---------- */
  function renderQuiz() {
    var q = QUIZ[state.q];
    state.answered = false;
    $('quizTitle').textContent = T('quizTitle');
    $('quizCount').textContent = (state.q + 1) + ' / ' + QUIZ.length;
    $('statement').textContent = T('q' + q.k);
    $('lblTrue').textContent = T('t'); $('lblFalse').textContent = T('f');
    $('lblCont').textContent = T('cont');
    var a = $('answers'); a.classList.remove('done');
    $('btnTrue').classList.remove('correct'); $('btnFalse').classList.remove('correct');
    $('feedback').hidden = true;
  }
  function answer(val) {
    if (state.answered) return;
    state.answered = true;
    var q = QUIZ[state.q], ok = (val === q.ans);
    $('answers').classList.add('done');
    (q.ans ? $('btnTrue') : $('btnFalse')).classList.add('correct');
    var ic = $('fbIcon'); ic.className = 'fbIcon ' + (ok ? 'good' : 'bad'); ic.textContent = ok ? '✓' : '!';
    $('fbVerdict').textContent = T(ok ? 'good' : 'bad');
    $('fbExplain').textContent = T('a' + q.k);
    $('feedback').hidden = false;
    setPetals(Math.max(state.litCount, state.q + 2));
    startLock();
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(nextQuestion, C.feedbackAutoMs);
  }
  function nextQuestion() {
    clearTimeout(feedbackTimer);
    if (state.q < QUIZ.length - 1) { state.q++; renderQuiz(); startLock(); }
    else show('age');
  }

  /* ---------- Âge ---------- */
  var AGES = [11, 12, 13, 14, 15];
  function renderAge() {
    $('ageTitle').textContent = T('ageQ');
    $('lblAgeCont').textContent = T('cont');
    var row = $('ageRow'); row.innerHTML = ''; row.classList.remove('done');
    AGES.forEach(function (a) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ageTile';
      b.setAttribute('data-dwell', ''); b.setAttribute('data-act', 'age'); b.setAttribute('data-age', a);
      b.appendChild(document.createTextNode(a === 15 ? '15+' : String(a)));
      var s = document.createElement('small'); s.textContent = T('years'); b.appendChild(s);
      row.appendChild(b);
    });
    $('ageResult').hidden = true;
  }
  function chooseAge(a) {
    var doses = a <= 14 ? 2 : 3;
    Array.prototype.forEach.call($('ageRow').children, function (b) {
      b.classList.toggle('sel', parseInt(b.getAttribute('data-age'), 10) === a);
    });
    $('ageRow').classList.add('done');
    var dots = $('doseDots'); dots.innerHTML = '';
    for (var i = 0; i < doses; i++) dots.appendChild(document.createElement('i'));
    $('doseCount').textContent = T(doses === 2 ? 'doses2' : 'doses3');
    $('doseExplain').textContent = T(doses === 2 ? 'ageExp2' : 'ageExp3');
    $('ageResult').hidden = false;
    setPetals(6);
    startLock();
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(function () { show('end'); }, C.feedbackAutoMs + 4000);
  }

  /* ---------- Fin et QR ---------- */
  function formLink() {
    var u = C.formUrl || '';
    return u + (u.indexOf('?') > -1 ? '&' : '?') + 'lang=' + encodeURIComponent(state.lang);
  }
  function renderEnd() {
    setPetals(6);
    $('endTitle').textContent = T('endTitle');
    $('endThanks').textContent = T('endThanks');
    $('endTeam').textContent = T('endTeam');
    $('endCarnet').textContent = T('endCarnet');
    $('lblRestart').textContent = T('restart');
    $('qrText').textContent = T('endQr');
    var url = formLink();
    try {
      var qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
      $('qrBox').innerHTML = qr.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
    } catch (e) { $('qrBox').textContent = ''; }
    try { var u = new URL(C.formUrl); $('qrUrl').textContent = u.host; } catch (e) { $('qrUrl').textContent = ''; }
  }

  /* ---------- Actions ---------- */
  function act(a, el) {
    if (a === 'lang') {
      setLang(el.getAttribute('data-lang'));
      if (state.returnTo) { var r = state.returnTo; state.returnTo = null; show(r); if (r === 'quiz') { /* garde la même question */ } }
      else { setPetals(1); state.q = 0; show('shield'); }
    } else if (a === 'changeLang') { state.returnTo = state.screen === 'end' ? 'end' : state.screen; show('lang'); }
    else if (a === 'skip') leaveShield();
    else if (a === 'true') answer(true);
    else if (a === 'false') answer(false);
    else if (a === 'next') nextQuestion();
    else if (a === 'age') chooseAge(parseInt(el.getAttribute('data-age'), 10));
    else if (a === 'finish') show('end');
    else if (a === 'restart') resetAll();
  }
  document.addEventListener('click', function (e) {
    if (state.screen === 'attract' && !e.target.closest('.staff')) { startGame(); return; }
    var el = e.target.closest('[data-act]');
    if (el) act(el.getAttribute('data-act'), el);
  });

  /* ---------- Pointeur et maintien ---------- */
  var ptr = { x: -200, y: -200, has: false, seen: 0, src: '' };
  var dwell = { el: null, t0: 0, locked: null };
  var handSince = 0;
  var cursor = $('cursor'), cProg = $('cProg');
  var RING = 163.4;

  function clearDwell() {
    if (dwell.el) { dwell.el.classList.remove('aim'); dwell.el.style.removeProperty('--p'); }
    dwell.el = null; cProg.style.strokeDashoffset = RING;
  }

  function tick(now) {
    requestAnimationFrame(tick);
    if (C.mouseAsHand && ptr.src === 'mouse') ptr.seen = now;
    var active = ptr.has && (now - ptr.seen) < C.handLostMs;
    cursor.classList.toggle('on', active && state.screen !== 'shield');
    if (active) {
      lastActivity = now;
      if (!handSince) handSince = now;
      cursor.style.transform = 'translate(' + ptr.x + 'px,' + ptr.y + 'px)';
    } else { handSince = 0; clearDwell(); dwell.locked = null; }

    /* accueil : une main présente démarre le jeu */
    if (state.screen === 'attract') {
      if (active && handSince && now - handSince >= C.attractToStartMs) startGame();
      return;
    }
    /* retour automatique à l'accueil */
    var limit = state.screen === 'end' ? C.endResetMs : C.idleResetMs;
    if (now - lastActivity > limit) { resetAll(); return; }
    if (!active) return;

    /* verrou après un changement d'écran : on attend que la main bouge */
    if (lock.active) {
      var moved = Math.hypot(ptr.x - lock.x, ptr.y - lock.y) > 150;
      var age = now - lock.t0;
      if (age < 700 || (!moved && age < 4000)) { clearDwell(); return; }
      lock.active = false;
    }

    var under = document.elementFromPoint(ptr.x, ptr.y);
    var target = under && under.closest ? under.closest('[data-dwell]') : null;
    if (target && target.closest('[hidden]')) target = null;
    if (target !== dwell.el) {
      clearDwell();
      if (target && target !== dwell.locked) { dwell.el = target; dwell.t0 = now; target.classList.add('aim'); }
      if (!target) dwell.locked = null;
    }
    if (dwell.el) {
      var dur = parseInt(dwell.el.getAttribute('data-dwell-ms'), 10) || C.dwellMs;
      var pr = Math.min(1, (now - dwell.t0) / dur);
      dwell.el.style.setProperty('--p', pr);
      cProg.style.strokeDashoffset = RING * (1 - pr);
      if (pr >= 1) { var el = dwell.el; clearDwell(); dwell.locked = el; el.click(); }
    }
  }

  document.addEventListener('mousemove', function (e) {
    lastActivity = performance.now();
    var sr = $('stage').getBoundingClientRect();
    sh.mouse.x = e.clientX - sr.left; sh.mouse.y = e.clientY - sr.top; sh.mouse.t = performance.now();
    if (C.mouseAsHand) { ptr.x = e.clientX; ptr.y = e.clientY; ptr.has = true; ptr.seen = performance.now(); ptr.src = 'mouse'; }
  });
  document.addEventListener('keydown', function (e) {
    lastActivity = performance.now();
    if (e.code === 'KeyS') { toggleStaff(); }
    else if (e.code === 'KeyF') { toggleFull(); }
    else if (e.code === 'KeyM') { C.mouseAsHand = !C.mouseAsHand; if (!C.mouseAsHand) ptr.has = false; }
    else if (e.code === 'Escape') { resetAll(); }
    else if ((e.code === 'Enter' || e.code === 'Space') && state.screen === 'attract') { startGame(); }
  });
  function toggleFull() {
    try {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen();
    } catch (e) {}
  }

  /* ---------- Caméra et détection des mains ---------- */
  var video = $('cam'), cv = $('camCanvas'), cx = cv.getContext('2d');
  var lastHands = [], lastHandsT = 0;
  var hands = null, sending = false, lastVT = -1, frames = 0, fps = 0, nHands = 0, stream = null;

  function setMsg(m) { $('camMsg').textContent = m || ''; }

  function initHands() {
    if (typeof window.Hands === 'undefined') { setMsg('Bibliothèque de détection introuvable'); return; }
    hands = new window.Hands({ locateFile: function (f) { return 'vendor/hands/' + f; } });
    hands.setOptions({ maxNumHands: 2, modelComplexity: 0, minDetectionConfidence: 0.6, minTrackingConfidence: 0.5 });
    hands.onResults(onResults);
  }

  function onResults(res) {
    frames++;
    cx.clearRect(0, 0, cv.width, cv.height);
    var hs = res.multiHandLandmarks || [];
    nHands = hs.length;
    lastHands = hs; lastHandsT = performance.now();
    if (!hs.length) return;
    var best = null, bs = 0;
    hs.forEach(function (lm) {
      var s = Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y);
      if (s > bs) { bs = s; best = lm; }
      cx.fillStyle = '#fff';
      lm.forEach(function (pt) { cx.beginPath(); cx.arc(pt.x * cv.width, pt.y * cv.height, 3, 0, 6.3); cx.fill(); });
    });
    cx.fillStyle = '#2563eb'; cx.beginPath(); cx.arc(best[8].x * cv.width, best[8].y * cv.height, 8, 0, 6.3); cx.fill();
    if (bs < 0.04) return;
    var z = C.zone, tip = best[8], now = performance.now();
    var nx = ((1 - tip.x) - z.x0) / (z.x1 - z.x0), ny = (tip.y - z.y0) / (z.y1 - z.y0);
    nx = Math.max(0, Math.min(1, nx)); ny = Math.max(0, Math.min(1, ny));
    var tx = nx * window.innerWidth, ty = ny * window.innerHeight;
    if (!ptr.has || ptr.src !== 'hand' || now - ptr.seen > C.handLostMs) { ptr.x = tx; ptr.y = ty; }
    else { ptr.x += (tx - ptr.x) * C.smoothing; ptr.y += (ty - ptr.y) * C.smoothing; }
    ptr.has = true; ptr.seen = now; ptr.src = 'hand';
  }

  function camLoop() {
    requestAnimationFrame(camLoop);
    if (!hands || sending || video.readyState < 2 || video.currentTime === lastVT) return;
    lastVT = video.currentTime; sending = true;
    hands.send({ image: video }).then(function () { sending = false; }, function () { sending = false; });
  }

  function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setMsg('Caméra indisponible (adresse en https requise)'); return; }
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    var v = { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' };
    if (C.cameraId) v.deviceId = { exact: C.cameraId };
    setMsg('Démarrage de la caméra…');
    navigator.mediaDevices.getUserMedia({ audio: false, video: v }).then(function (s) {
      stream = s; video.srcObject = s; return video.play();
    }).then(function () { setMsg(''); populateCams(); }).catch(function (err) {
      setMsg(err && err.name === 'NotAllowedError' ? 'Caméra refusée. Autorisez-la dans le navigateur.' : 'Caméra introuvable. Souris et clavier restent utilisables.');
    });
  }

  /* ---------- Panneau équipe ---------- */
  var staff = $('staff');
  function populateCams() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    navigator.mediaDevices.enumerateDevices().then(function (ds) {
      var sel = $('stCam'); sel.innerHTML = '';
      ds.filter(function (d) { return d.kind === 'videoinput'; }).forEach(function (d, i) {
        var o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || ('Caméra ' + (i + 1));
        if (C.cameraId === d.deviceId) o.selected = true; sel.appendChild(o);
      });
    }).catch(function () {});
  }
  function toggleStaff() {
    staff.hidden = !staff.hidden;
    if (!staff.hidden) {
      $('stDwell').value = C.dwellMs; $('stDwellVal').textContent = C.dwellMs + ' ms';
      $('stPreview').checked = !!C.showPreview; $('stForm').value = C.formUrl; populateCams();
    }
  }
  $('stDwell').addEventListener('input', function () { $('stDwellVal').textContent = this.value + ' ms'; });
  $('stFull').addEventListener('click', toggleFull);
  $('stReset').addEventListener('click', function () { resetAll(); });
  $('stClose').addEventListener('click', function () { staff.hidden = true; });
  $('stSave').addEventListener('click', function () {
    var cam = $('stCam').value, changed = cam && cam !== C.cameraId;
    C.dwellMs = parseInt($('stDwell').value, 10); C.showPreview = $('stPreview').checked; C.formUrl = $('stForm').value.trim();
    if (cam) C.cameraId = cam;
    try { localStorage.setItem('geste.cfg', JSON.stringify({ dwellMs: C.dwellMs, showPreview: C.showPreview, formUrl: C.formUrl, cameraId: C.cameraId })); } catch (e) {}
    $('preview').classList.toggle('hidden', !C.showPreview);
    if (changed) startCamera();
    if (state.screen === 'end') renderEnd();
    staff.hidden = true;
  });
  setInterval(function () {
    fps = frames; frames = 0;
    if (!staff.hidden) $('stStatus').textContent = 'Détection ' + fps + ' images par seconde. Mains vues ' + nHands + '. Écran ' + state.screen + '.';
  }, 1000);


  /* ---------- Bouclier anti-virus ---------- */
  var SHIELD_COLORS = ['#2563eb', '#16a34a', '#6d28d9', '#ffd800', '#f1861b', '#be163a'];
  var sh = { on: false, t0: 0, last: 0, spawn: 0, bubbles: [], fx: [], pops: 0, litAt: [0, 0, 0, 0, 0, 0], doneAt: 0, W: 0, H: 0, dpr: 1, mouse: { x: -999, y: -999, t: 0 }, test: null };
  var shCanvas = $('shieldCanvas'), shCtx = shCanvas.getContext('2d'), shVideo = $('shieldVideo');

  function renderShield() {
    $('shieldTitle').textContent = T('shieldTitle');
    $('shieldDone').textContent = T('shieldDone'); $('shieldDone').hidden = true; $('shieldTitle').hidden = false;
    $('lblSkip').textContent = T('skip');
    var st = $('stage');
    sh.dpr = Math.min(window.devicePixelRatio || 1, 2);
    sh.W = st.clientWidth; sh.H = st.clientHeight;
    shCanvas.width = Math.round(sh.W * sh.dpr); shCanvas.height = Math.round(sh.H * sh.dpr);
    sh.bubbles = []; sh.fx = []; sh.pops = 0; sh.litAt = [0, 0, 0, 0, 0, 0]; sh.doneAt = 0; sh.spawn = 0;
    sh.t0 = sh.last = performance.now();
    if (stream && shVideo.srcObject !== stream) shVideo.srcObject = stream;
    try { var pr = shVideo.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    requestAnimationFrame(shieldLoop);
  }
  function leaveShield() { sh.on = false; state.q = 0; show('quiz'); }

  function handPoints(now) {
    if (sh.test) return sh.test;
    var pts = [];
    if (lastHands.length && now - lastHandsT < 350) {
      var vw = video.videoWidth || 640, vh = video.videoHeight || 480;
      var sc = Math.max(sh.W / vw, sh.H / vh), dw = vw * sc, dh = vh * sc, ox = (sh.W - dw) / 2, oy = (sh.H - dh) / 2;
      lastHands.forEach(function (lm) {
        [0, 4, 5, 8, 9, 12, 13, 16, 17, 20].forEach(function (i) { pts.push({ x: (1 - lm[i].x) * dw + ox, y: lm[i].y * dh + oy }); });
      });
    }
    if (now - sh.mouse.t < 2000) pts.push({ x: sh.mouse.x, y: sh.mouse.y });
    return pts;
  }

  function drawVirus(c, b) {
    c.save(); c.translate(b.x, b.y); c.rotate(b.rot);
    c.strokeStyle = '#6d28d9'; c.fillStyle = '#6d28d9'; c.lineWidth = Math.max(2, b.r * 0.09);
    for (var i = 0; i < 12; i++) {
      var a = i * Math.PI / 6, cs = Math.cos(a), sn = Math.sin(a);
      c.beginPath(); c.moveTo(cs * b.r, sn * b.r); c.lineTo(cs * (b.r * 1.28), sn * (b.r * 1.28)); c.stroke();
      c.beginPath(); c.arc(cs * (b.r * 1.34), sn * (b.r * 1.34), b.r * 0.1, 0, 6.3); c.fill();
    }
    c.beginPath(); c.arc(0, 0, b.r, 0, 6.3); c.fill();
    c.fillStyle = '#a78bfa';
    c.beginPath(); c.arc(-b.r * 0.3, -b.r * 0.25, b.r * 0.16, 0, 6.3); c.fill();
    c.beginPath(); c.arc(b.r * 0.25, b.r * 0.2, b.r * 0.11, 0, 6.3); c.fill();
    c.restore();
  }

  function shieldLoop(now) {
    if (!sh.on || state.screen !== 'shield') return;
    requestAnimationFrame(shieldLoop);
    var dt = Math.min(0.05, (now - sh.last) / 1000); sh.last = now;
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    var W = sh.W, H = sh.H, cx = W / 2, cy = H * 0.57, R = Math.min(W, H) * 0.33;
    var done = sh.pops >= 6;

    /* apparition des virus */
    sh.spawn -= dt;
    if (sh.spawn <= 0 && sh.bubbles.length < 14 && (!done || now - sh.doneAt < 2600)) {
      sh.spawn = 0.62;
      var r = rem * (1.7 + Math.random() * 0.8);
      sh.bubbles.push({ x: W * (0.12 + Math.random() * 0.76), y: -r * 1.6, vx: (Math.random() - 0.5) * rem * 2.5, vy: rem * (6 + Math.random() * 5), r: r, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 1.2 });
    }
    var pts = handPoints(now), hitR = rem * 1.7;
    for (var i = sh.bubbles.length - 1; i >= 0; i--) {
      var b = sh.bubbles[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
      var popped = false, batted = false;
      for (var k = 0; k < pts.length; k++) {
        if (Math.hypot(pts[k].x - b.x, pts[k].y - b.y) < b.r + hitR) { popped = true; batted = true; break; }
      }
      if (!popped && done && Math.hypot(b.x - cx, b.y - cy) < R + b.r * 0.6 && Math.hypot(b.x - cx, b.y - cy) > R - b.r * 1.5) popped = true;
      if (popped) {
        sh.fx.push({ x: b.x, y: b.y, r: b.r, t: now });
        sh.bubbles.splice(i, 1);
        if (batted && sh.pops < 6) {
          sh.litAt[sh.pops] = now; sh.pops++;
          if (sh.pops === 6) { sh.doneAt = now; $('shieldTitle').hidden = true; $('shieldDone').hidden = false; }
        }
      } else if (b.y > H + b.r * 2) sh.bubbles.splice(i, 1);
    }

    /* dessin */
    var c = shCtx; c.setTransform(sh.dpr, 0, 0, sh.dpr, 0, 0); c.clearRect(0, 0, W, H);
    for (var j = 0; j < 6; j++) {
      var lit = j < sh.pops, a0 = -Math.PI / 2 + j * Math.PI / 3 + 0.06, a1 = a0 + Math.PI / 3 - 0.12;
      var pulse = lit ? Math.max(0, 1 - (now - sh.litAt[j]) / 350) : 0;
      c.beginPath(); c.arc(cx, cy, R, a0, a1);
      c.lineCap = 'round';
      c.lineWidth = rem * (lit ? 0.9 + pulse * 0.6 : 0.55);
      c.strokeStyle = lit ? SHIELD_COLORS[j] : 'rgba(255,255,255,.85)';
      c.stroke();
      if (!lit) { c.lineWidth = rem * 0.18; c.strokeStyle = 'rgba(90,102,117,.55)'; c.stroke(); }
    }
    sh.bubbles.forEach(function (b) { drawVirus(c, b); });
    for (var f = sh.fx.length - 1; f >= 0; f--) {
      var e = sh.fx[f], p = (now - e.t) / 450;
      if (p >= 1) { sh.fx.splice(f, 1); continue; }
      c.beginPath(); c.arc(e.x, e.y, e.r * (1 + p * 1.4), 0, 6.3);
      c.lineWidth = rem * 0.22 * (1 - p); c.strokeStyle = 'rgba(109,40,217,' + (0.8 * (1 - p)) + ')'; c.stroke();
    }
    /* fin de l'étape */
    if ((done && now - sh.doneAt > 3400) || now - sh.t0 > 32000) leaveShield();
  }

  /* ---------- Démarrage ---------- */
  buildLangGrid();
  setLang('fr');
  setPetals(6);
  renderAttractTexts('fr');
  $('preview').classList.toggle('hidden', !C.showPreview);
  initHands();
  startCamera();
  requestAnimationFrame(tick);
  requestAnimationFrame(camLoop);

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  /* Accès pour les tests */
  window.__geste = {
    state: state, show: show, startGame: startGame, act: act, sh: sh,
    setPointer: function (x, y) { ptr.x = x; ptr.y = y; ptr.has = true; ptr.seen = performance.now(); ptr.src = 'hand'; }
  };
})();
