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
  var COLS = ['#2563eb', '#16a34a', '#6d28d9', '#ffd800', '#f1861b', '#be163a'];
  var QUIZ = [{ k: 'A', ans: true, e: '🧠' }, { k: 'B', ans: false, e: '🦠' }, { k: 1, ans: false, e: '👧👦' }, { k: 'C', ans: true, e: '📒' }, { k: 4, ans: true, e: '📝' }];
  var CARDS = [{ k: 2, e: '🧠', c: '#2563eb' }, { k: 1, e: '🧬', c: '#6d28d9' }, { k: 3, e: '🩸', c: '#15803d' }, { k: 4, e: '🩹', c: '#be163a' }];

  var state = { screen: 'attract', lang: 'fr', q: 0, answered: false, lastOk: true, res: [], flipped: 0, returnTo: null, litCount: 6, age: 0, carnet: '' };
  var lastActivity = performance.now();
  var feedbackTimer = null;
  var lock = { x: 0, y: 0, t0: 0, active: false };

  /* ---------- Textes ---------- */
  function T(k, lang) {
    var s = window.STR[lang || state.lang] || window.STR.fr;
    return s[k] !== undefined ? s[k] : window.STR.fr[k];
  }
  function isRtl(l) { return window.LANG_RTL.indexOf(l) > -1; }
  var TEXT_IDS = { cardsTitle: 'cardsTitle', cardsHint: 'cardsHint', cardsDone: 'cardsDone', lblCardsCont: 'cont', lblCont: 'cont', lblTrue: 't', lblFalse: 'f',
    quizTitle: 'quizTitle', carnetQ: 'carnetQ', carnetYes: 'carnetYes', carnetMaybe: 'carnetMaybe', carnetNo: 'carnetNo', carnetOk: 'carnetOk',
    carnetL1: 'carnetL1', carnetL2: 'carnetL2', carnetL3: 'carnetL3', lblCarnetCont: 'cont', lblAgeCont: 'cont', ageTitle: 'ageQ',
    endTitle: 'endTitle', endThanks: 'endThanks', endTeam: 'endTeam', endC1: 'carnetL1', endC2: 'carnetL2', lblRestart: 'restart', qrText: 'endQr',
    lblSkip: 'skip', lblShieldCont: 'cont', shieldTitle: 'shieldTitle', shieldDone: 'shieldDone' };
  function setTexts() {
    for (var id in TEXT_IDS) { var el = $(id); if (el) el.textContent = T(TEXT_IDS[id]); }
    /* parties dynamiques */
    var dir = isRtl(state.lang) ? 'rtl' : 'ltr';
    Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), function (el) { el.textContent = T(el.getAttribute('data-t')); });
    Array.prototype.forEach.call(document.querySelectorAll('.face'), function (el) { el.setAttribute('dir', dir); });
    if (state.screen === 'quiz') textsQuiz();
    if (state.screen === 'age') { Array.prototype.forEach.call(document.querySelectorAll('.ageTile small'), function (s) { s.textContent = T('years'); }); if (state.age) textsDose(); }
    if (state.screen === 'cards') $('cardsCount').textContent = state.flipped + ' / 4';
  }

  /* ---------- Éventail de progression ---------- */
  var PET = [
    ['', 'M0 0 C-150 -40 -170 -170 -95 -210 C-40 -170 -20 -80 0 0Z'],
    ['rotate(-10)', 'M0 0 C-80 -90 -70 -240 0 -270 C60 -220 40 -90 0 0Z'],
    ['rotate(9)', 'M0 0 C-80 -90 -70 -240 0 -270 C60 -220 40 -90 0 0Z'],
    ['', 'M0 0 C-10 -120 60 -250 140 -240 C160 -170 90 -70 0 0Z'],
    ['', 'M0 0 C50 -90 170 -160 225 -110 C215 -40 110 -10 0 0Z'],
    ['', 'M0 -20 C80 -60 190 -50 200 10 C160 50 70 30 0 -20Z']
  ];
  var petals = [];
  PET.forEach(function (d, i) {
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d[1]); if (d[0]) p.setAttribute('transform', d[0]);
    p.style.setProperty('--c', COLS[i]); p.style.transformOrigin = '0 0'; p.style.transformBox = 'view-box';
    $('fanG').appendChild(p); petals.push(p);
  });
  function setPetals(n) {
    state.litCount = n;
    petals.forEach(function (p, i) {
      var was = p.classList.contains('on'), on = i < n;
      p.classList.toggle('on', on);
      if (on && !was) { p.classList.remove('pulse'); void p.getBoundingClientRect(); p.classList.add('pulse'); }
    });
    $('miniFan').classList.toggle('lit', n > 0);
  }

  /* ---------- Fond : emojis flottants ---------- */
  (function () {
    var list = ['💉', '🛡️', '🩺', '⭐', '🧬', '🌈', '💙', '✨', '🩹', '😊', '🧑‍⚕️', '💚'], f = $('floaters');
    for (var i = 0; i < 14; i++) {
      var s = document.createElement('span');
      s.textContent = list[i % list.length];
      s.style.left = (3 + (i * 7.1) % 94) + '%';
      s.style.fontSize = (1.6 + (i * 37 % 18) / 10) + 'rem';
      s.style.animationDuration = (16 + (i * 13 % 14)) + 's';
      s.style.animationDelay = (-(i * 3.7) % 24) + 's';
      f.appendChild(s);
    }
  })();

  function center(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

  /* ---------- Écrans ---------- */
  function show(name, keep) { dzT = -1e9;
    clearTimeout(feedbackTimer);
    state.screen = name;
    body.setAttribute('data-screen', name);
    lastActivity = performance.now();
    $('langChip').hidden = (name === 'attract' || name === 'lang' || name === 'shield');
    sh.on = (name === 'shield');
    if (name === 'attract') {
      var av = $('attVideo');
      if (stream && av.srcObject !== stream) av.srcObject = stream;
      try { var pa = av.play(); if (pa && pa.catch) pa.catch(function () {}); } catch (e) {}
      window.Crowd.start();
    } else window.Crowd.stop();
    if (hands) { try { hands.setOptions({ maxNumHands: name === 'shield' ? 6 : 2 }); } catch (e) {} }
    Snd.whoosh();
    shock();
    startLock();
    if (keep) { setTexts(); return; }
    if (name === 'lang') renderLangTexts(tickLang());
    if (name === 'shield') renderShield();
    if (name === 'cards') renderCards();
    if (name === 'quiz') renderQuiz();
    if (name === 'carnet') renderCarnet();
    if (name === 'age') renderAge();
    if (name === 'end') renderEnd();
    setTexts();
  }

  function shock() {
    var s = document.createElement('div'); s.className = 'shock';
    var x = (typeof disp !== 'undefined' && disp.x > 0) ? disp.x : window.innerWidth / 2, y = (typeof disp !== 'undefined' && disp.x > 0) ? disp.y : window.innerHeight / 2;
    s.style.left = x + 'px'; s.style.top = y + 'px';
    document.body.appendChild(s); setTimeout(function () { s.remove(); }, 1000);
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
    setTexts();
  }

  function startGame() {
    setPetals(0);
    state.q = 0; state.answered = false; state.returnTo = null; state.age = 0; state.carnet = ''; state.res = []; state.flipped = 0;
    Snd.start();
    var c = center($('preview')); FX.burst(c.x, c.y, { count: 40, power: 1.4 }); FX.ring(c.x, c.y, '#6d28d9');
    show('lang');
  }

  function resetAll() {
    setLang('fr');
    setPetals(6);
    state.q = 0; state.answered = false; state.returnTo = null; state.age = 0; state.carnet = ''; state.res = []; state.flipped = 0;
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
      b.className = 'tile' + (i === 12 ? ' row3first' : '') + (window.LANG_LABEL[l].length > 9 ? ' long' : '');
      b.style.setProperty('--a', COLS[i % 6] === '#ffd800' ? '#e6b800' : COLS[i % 6]);
      b.style.setProperty('--i', i);
      b.setAttribute('data-dwell', ''); b.setAttribute('data-act', 'lang'); b.setAttribute('data-lang', l);
      b.setAttribute('lang', l);
      var img = document.createElement('img'); img.src = 'flags/' + window.LANG_FLAG[l] + '.png'; img.alt = '';
      var sp = document.createElement('span'); sp.textContent = window.LANG_LABEL[l];
      b.appendChild(img); b.appendChild(sp);
      g.appendChild(b);
    });
  }

  /* ---------- Les 4 cartes ---------- */
  function renderCards() {
    state.flipped = 0;
    var row = $('cardsRow'); row.innerHTML = '';
    CARDS.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'card';
      b.setAttribute('data-dwell', ''); b.setAttribute('data-act', 'flip');
      b.style.setProperty('--a', c.c); b.style.setProperty('--i', i);
      b.innerHTML = '<div class="face front"><span class="bigE">' + c.e + '</span><span class="fname" data-t="c' + c.k + 't"></span><span class="tapHint">👆</span><span class="prog"></span></div>' +
        '<div class="face back"><span class="sE">' + c.e + '</span><h3 data-t="c' + c.k + 't"></h3><p data-t="c' + c.k + 'a"></p><p class="who" data-t="c' + c.k + 'b"></p></div>';
      row.appendChild(b);
    });
    $('cardsCount').textContent = '0 / 4';
    $('cardsDone').hidden = true; $('btnCardsCont').hidden = true;
  }
  function flip(el) {
    if (el.classList.contains('flipped')) return;
    el.classList.add('flipped'); el.removeAttribute('data-dwell'); el.classList.remove('aim'); el.style.removeProperty('--p');
    state.flipped++;
    Snd.flip();
    $('cardsCount').textContent = state.flipped + ' / 4';
    var c = center(el), col = el.style.getPropertyValue('--a');
    FX.burst(c.x, c.y, { count: 26, colors: [col, '#ffd800', '#fff'], power: 1.1 });
    setTimeout(function () { FX.ring(c.x, c.y, col); }, 300);
    if (state.flipped === 4) {
      setTimeout(function () {
        $('cardsDone').hidden = false; $('btnCardsCont').hidden = false; Snd.good();
        var r = $('cardsRow').getBoundingClientRect();
        FX.confetti(r.left + r.width / 2, r.top + r.height * 0.9, 90, 1.3);
        FX.emojis(r.left + r.width / 2, r.top + r.height * 0.8, ['⭐', '🎉', '🛡️', '💙'], 10);
        startLock();
        clearTimeout(feedbackTimer);
        feedbackTimer = setTimeout(function () { toQuiz(); }, 20000);
      }, 900);
    } else startLock();
  }
  function toQuiz() { setPetals(3); state.q = 0; state.res = []; show('quiz'); }

  /* ---------- Mythe ou réalité ---------- */
  function renderQuiz() {
    var q = QUIZ[state.q], card = $('statementCard');
    state.answered = false;
    card.classList.remove('ok', 'ko'); card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
    $('qEmoji').textContent = q.e;
    var st = $('stars'); st.innerHTML = '';
    for (var i = 0; i < QUIZ.length; i++) { var s = document.createElement('span'); s.textContent = '⭐'; if (state.res[i]) s.className = 'on'; st.appendChild(s); }
    $('answers').classList.remove('done');
    $('btnTrue').classList.remove('correct'); $('btnFalse').classList.remove('correct');
    $('feedback').hidden = true;
    $('react').classList.remove('show');
  }
  function textsQuiz() {
    var q = QUIZ[state.q];
    $('quizCount').textContent = (state.q + 1) + ' / ' + QUIZ.length;
    $('statement').textContent = T('q' + q.k);
    if (state.answered) { $('fbVerdict').textContent = T(state.lastOk ? 'good' : 'bad'); $('fbExplain').textContent = T('a' + q.k); }
  }
  function answer(val) {
    if (state.answered) return;
    state.answered = true;
    var q = QUIZ[state.q], ok = (val === q.ans);
    state.lastOk = ok; state.res[state.q] = ok;
    $('answers').classList.add('done');
    (q.ans ? $('btnTrue') : $('btnFalse')).classList.add('correct');
    var ic = $('fbIcon'); ic.className = 'fbIcon ' + (ok ? 'good' : 'bad'); ic.textContent = ok ? '🎉' : '💡';
    $('fbVerdict').textContent = T(ok ? 'good' : 'bad');
    $('fbExplain').textContent = T('a' + q.k);
    $('feedback').hidden = false;
    var card = $('statementCard'), c = center(card);
    card.classList.remove('ok', 'ko'); void card.offsetWidth; card.classList.add(ok ? 'ok' : 'ko');
    var rc = $('react'); rc.textContent = ok ? '🎉' : '🤔'; rc.classList.remove('show'); void rc.offsetWidth; rc.classList.add('show');
    var starEl = $('stars').children[state.q];
    if (ok) {
      Snd.good();
      FX.confetti(c.x, c.y, 80, 1.4); FX.emojis(c.x, c.y, ['⭐', '🎉', '👏', '💙'], 8);
      if (starEl) { starEl.classList.add('on'); var sc = center(starEl); FX.burst(sc.x, sc.y, { count: 20, colors: ['#ffd800', '#f1861b'] }); }
    } else {
      Snd.bad();
      FX.emojis(c.x, c.y, ['💡', '📘', '✨'], 6);
    }
    startLock();
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(nextQuestion, C.feedbackAutoMs);
  }
  function nextQuestion() {
    clearTimeout(feedbackTimer);
    if (state.q < QUIZ.length - 1) { state.q++; renderQuiz(); textsQuiz(); startLock(); }
    else { setPetals(4); show('carnet'); }
  }

  /* ---------- Carnet de santé ---------- */
  function renderCarnet() {
    state.carnet = '';
    $('s-carnet').classList.remove('picked');
    $('carnetOkBox').hidden = true;
    $('carnetBtns').hidden = false;
  }
  function pickCarnet(el) {
    state.carnet = el.getAttribute('data-v'); Snd.good();
    var c = center(el);
    FX.burst(c.x, c.y, { count: 30 });
    $('s-carnet').classList.add('picked');
    $('carnetOkBox').hidden = false;
    setPetals(5);
    var r = $('carnetOkBox').getBoundingClientRect();
    setTimeout(function () { FX.confetti(window.innerWidth / 2, r.top + 40, 60, 1.6); FX.emojis(window.innerWidth / 2, r.top + 60, ['💙', '✨', '📒', '🩺'], 8); }, 250);
    startLock();
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(function () { show('age'); }, C.feedbackAutoMs + 8000);
  }

  /* ---------- Âge ---------- */
  var AGES = [11, 12, 13, 14, 15];
  function renderAge() {
    state.age = 0;
    var row = $('ageRow'); row.innerHTML = ''; row.classList.remove('done');
    AGES.forEach(function (a, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ageTile';
      b.style.setProperty('--a', COLS[i] === '#ffd800' ? '#e6b800' : COLS[i]); b.style.setProperty('--i', i);
      b.setAttribute('data-dwell', ''); b.setAttribute('data-act', 'age'); b.setAttribute('data-age', a);
      b.appendChild(document.createTextNode(a === 15 ? '15+' : String(a)));
      var s = document.createElement('small'); s.textContent = T('years'); b.appendChild(s);
      row.appendChild(b);
    });
    $('ageResult').hidden = true;
  }
  function textsDose() {
    var doses = state.age <= 14 ? 2 : 3;
    $('doseCount').textContent = T(doses === 2 ? 'doses2' : 'doses3');
    $('doseExplain').textContent = T(doses === 2 ? 'ageExp2' : 'ageExp3');
  }
  function chooseAge(a, el) {
    state.age = a; Snd.select();
    var doses = a <= 14 ? 2 : 3;
    Array.prototype.forEach.call($('ageRow').children, function (b) {
      b.classList.toggle('sel', parseInt(b.getAttribute('data-age'), 10) === a);
    });
    $('ageRow').classList.add('done');
    var dots = $('doseDots'); dots.innerHTML = '';
    for (var i = 0; i < doses; i++) { var d = document.createElement('i'); d.textContent = '💉'; d.style.setProperty('--i', i); dots.appendChild(d); }
    textsDose();
    $('ageResult').hidden = false;
    setPetals(6);
    var c = center(el); FX.burst(c.x, c.y, { count: 30 });
    setTimeout(function () { var r = dots.getBoundingClientRect(); for (var k = 0; k < doses; k++) (function (k) { setTimeout(function () { FX.burst(r.left + (k + 0.5) * r.width / doses, r.top + r.height / 2, { count: 14, colors: ['#2563eb', '#16a34a', '#ffd800'] }); }, 200 + k * 350); })(k); }, 0);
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
    var url = formLink();
    try {
      var qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
      $('qrBox').innerHTML = qr.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
    } catch (e) { $('qrBox').textContent = ''; }
    try { var u = new URL(C.formUrl); $('qrUrl').textContent = u.host; } catch (e) { $('qrUrl').textContent = ''; }
    Snd.fanfare();
    var W = window.innerWidth, H = window.innerHeight;
    FX.confetti(W * 0.2, H * 0.85, 90, 1.2); FX.confetti(W * 0.8, H * 0.85, 90, 1.2);
    setTimeout(function () { if (state.screen === 'end') FX.rain(80); }, 900);
    setTimeout(function () { if (state.screen === 'end') { FX.confetti(W * 0.5, H * 0.9, 80, 1.6); FX.emojis(W * 0.5, H * 0.8, ['🎉', '⭐', '💙', '🛡️'], 10); } }, 2600);
  }

  /* ---------- Actions ---------- */
  function act(a, el) {
    if (a === 'lang') {
      Snd.select();
      var c = center(el); FX.burst(c.x, c.y, { count: 34 }); FX.ring(c.x, c.y, el.style.getPropertyValue('--a'));
      setLang(el.getAttribute('data-lang'));
      if (state.returnTo) { var r = state.returnTo; state.returnTo = null; show(r, true); }
      else { setPetals(1); state.q = 0; show('shield'); }
    } else if (a === 'changeLang') { state.returnTo = state.screen; show('lang'); }
    else if (a === 'skip') leaveShield();
    else if (a === 'flip') flip(el);
    else if (a === 'cardsNext') toQuiz();
    else if (a === 'true') answer(true);
    else if (a === 'false') answer(false);
    else if (a === 'next') nextQuestion();
    else if (a === 'carnet') pickCarnet(el);
    else if (a === 'carnetNext') show('age');
    else if (a === 'age') chooseAge(parseInt(el.getAttribute('data-age'), 10), el);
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
  var dwell = { el: null, t0: 0, locked: null, lockedAt: 0 };
  var handSince = 0;
  var cursor = $('cursor'), cProg = $('cProg');
  var RING = 163.4;

  function clearDwell() {
    if (dwell.el) { dwell.el.classList.remove('aim'); dwell.el.style.removeProperty('--p'); dwell.el.style.removeProperty('--rx'); dwell.el.style.removeProperty('--ry'); }
    dwell.el = null; cProg.style.strokeDashoffset = RING;
  }

  var disp = { x: -200, y: -200 }, lastT = 0, wasActive = false;
  var spot = $('spot'), rootStyle = document.documentElement.style;
  var _rem = 0, _remT = 0;
  function remPx() { var n = performance.now(); if (!_rem || n - _remT > 1000) { _rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; _remT = n; } return _rem; }
  /* Zones des boutons mises en cache (évite de relire la mise en page à chaque image) */
  var dz = [], dzT = -1e9;
  function zones(now) {
    if (now - dzT < 150) return dz;
    dzT = now; dz = [];
    var els = document.querySelectorAll('[data-dwell]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest('[hidden]')) continue;
      var scr = el.closest('.screen'); if (scr && scr.offsetParent === null && getComputedStyle(scr).display === 'none') continue;
      var r = el.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
      dz.push({ el: el, l: r.left, t: r.top, r: r.right, b: r.bottom });
    }
    return dz;
  }
  function magnetTarget() {
    if (state.screen === 'attract' || state.screen === 'shield' || lock.active) return null;
    var R = remPx() * 6, best = null, bd = 1e9, Z = zones(performance.now());
    for (var i = 0; i < Z.length; i++) {
      var r = Z[i];
      var dx = Math.max(r.l - ptr.x, 0, ptr.x - r.r), dy = Math.max(r.t - ptr.y, 0, ptr.y - r.b), d = Math.hypot(dx, dy);
      if (d < R && d < bd) { bd = d; best = { x: (r.l + r.r) / 2, y: (r.t + r.b) / 2, d: d, inside: d === 0 }; }
    }
    if (!best) return null;
    var s = best.inside ? 0.4 : 0.4 * (1 - best.d / R);
    return { x: ptr.x + (best.x - ptr.x) * s, y: ptr.y + (best.y - ptr.y) * s };
  }
  /* Détection par rectangle : un bouton qui vient d'apparaître (animation, calque) est pris en compte même sans mouvement de la main */
  function rectHit(x, y) {
    var pad = remPx() * 0.5, best = null, ba = 1e12, Z = zones(performance.now());
    for (var i = 0; i < Z.length; i++) {
      var r = Z[i];
      if (x >= r.l - pad && x <= r.r + pad && y >= r.t - pad && y <= r.b + pad) {
        if (r.el.classList.contains('ans') && r.el.closest('.answers.done')) continue;
        var ar = (r.r - r.l) * (r.b - r.t); if (ar < ba) { ba = ar; best = r.el; }
      }
    }
    return best;
  }
  /* Mode allégé automatique si l'ordinateur n'arrive pas à suivre */
  var fpsN = 0, fpsT = 0, liteChecks = 0, slowRuns = 0;
  function watchFps(now) {
    if (document.body.classList.contains('lite')) return;
    if (!fpsT) { fpsT = now; fpsN = 0; return; }
    fpsN++;
    if (now - fpsT >= 2500) {
      var fps = fpsN * 1000 / (now - fpsT); fpsT = now; fpsN = 0; liteChecks++;
      if (state.screen === 'attract' || state.screen === 'shield') return;
      if (fps < 40) { slowRuns++; if (slowRuns >= 2) document.body.classList.add('lite'); } else slowRuns = 0;
    }
  }
  function tick(now) {
    requestAnimationFrame(tick);
    watchFps(now);
    if (C.mouseAsHand && ptr.src === 'mouse') ptr.seen = now;
    var active = ptr.has && (now - ptr.seen) < C.handLostMs;
    cursor.classList.toggle('on', active);
    spot.classList.toggle('on', active && state.screen !== 'shield');
    if (active) {
      lastActivity = now;
      if (!handSince) handSince = now;
      var dtm = Math.min(0.05, (now - (lastT || now)) / 1000);
      var m = magnetTarget(), tx = m ? m.x : ptr.x, ty = m ? m.y : ptr.y;
      if (!wasActive) { disp.x = ptr.x; disp.y = ptr.y; }
      var kk = 1 - Math.exp(-dtm * (m ? 13 : 24));
      disp.x += (tx - disp.x) * kk; disp.y += (ty - disp.y) * kk;
      cursor.style.transform = 'translate3d(' + disp.x.toFixed(1) + 'px,' + disp.y.toFixed(1) + 'px,0)';
      spot.style.transform = 'translate3d(' + disp.x.toFixed(1) + 'px,' + disp.y.toFixed(1) + 'px,0)';
      FX.trail(disp.x, disp.y);
    } else { handSince = 0; clearDwell(); dwell.locked = null; }
    lastT = now; wasActive = active;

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
      if (age < 900) { clearDwell(); return; }
      lock.active = false; dwell.locked = null;
    }

    if (dwell.locked && now - dwell.lockedAt > 1500) dwell.locked = null;
    var under = document.elementFromPoint(disp.x, disp.y);
    var target = under && under.closest ? under.closest('[data-dwell]') : null;
    if (target && target.closest('[hidden]')) target = null;
    if (!target) target = rectHit(disp.x, disp.y);
    if (target !== dwell.el) {
      clearDwell();
      if (target && target !== dwell.locked) { dwell.el = target; dwell.t0 = now; target.classList.add('aim'); Snd.tick(); }
      if (!target) dwell.locked = null;
    }
    if (dwell.el) {
      var dur = parseInt(dwell.el.getAttribute('data-dwell-ms'), 10) || C.dwellMs;
      var pr = Math.min(1, (now - dwell.t0) / dur);
      dwell.el.style.setProperty('--p', pr);
      var br = dwell.el.getBoundingClientRect();
      dwell.el.style.setProperty('--rx', Math.max(-0.5, Math.min(0.5, (disp.x - br.left) / br.width - 0.5)).toFixed(3));
      dwell.el.style.setProperty('--ry', Math.max(-0.5, Math.min(0.5, (disp.y - br.top) / br.height - 0.5)).toFixed(3));
      cProg.style.strokeDashoffset = RING * (1 - pr);
      if (pr >= 1) { var el = dwell.el; clearDwell(); dwell.locked = el; dwell.lockedAt = now; el.click(); }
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
    if (e.code === 'KeyN') { Snd.toggle(); }
    else if (e.code === 'KeyS') { toggleStaff(); }
    else if (e.code === 'KeyB') { window.Crowd.relearn(); }
    else if (e.code === 'KeyV') { window.__hideReal = (window.__hideReal === false); window.Crowd.setHide(window.__hideReal); }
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
    var nw = performance.now(); if (nw - (camLoop.t || 0) < 30) return; camLoop.t = nw;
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
    }).then(function () {
      setMsg(''); populateCams();
      if (state.screen === 'attract') { var av = $('attVideo'); av.srcObject = stream; try { av.play().catch(function () {}); } catch (e) {} window.Crowd.start(); }
    }).catch(function (err) {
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
  var GOAL = 24, PER = 4;
  var sh = { on: false, t0: 0, last: 0, spawn: 0, bubbles: [], fx: [], pops: 0, litAt: [0, 0, 0, 0, 0, 0], doneAt: 0, W: 0, H: 0, dpr: 1, mouse: { x: -999, y: -999, t: 0 }, test: null };
  var shCanvas = $('shieldCanvas'), shCtx = shCanvas.getContext('2d'), shVideo = $('shieldVideo');
  var EMO_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

  var spriteCache = {};
  function sprite(ch, size) {
    var k = ch + size; if (spriteCache[k]) return spriteCache[k];
    var cv = document.createElement('canvas'); cv.width = cv.height = size;
    var x = cv.getContext('2d'); x.font = Math.round(size * 0.78) + 'px ' + EMO_FONT;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000'; x.fillText(ch, size / 2, size / 2 + size * 0.04);
    spriteCache[k] = cv; return cv;
  }
  function renderShield() {
    $('shieldDone').hidden = true; $('shieldTitle').hidden = false; $('btnShieldCont').hidden = true;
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
  function leaveShield() { sh.on = false; setPetals(2); state.q = 0; show('cards'); }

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

  function shieldLoop(now) {
    if (!sh.on || state.screen !== 'shield') return;
    requestAnimationFrame(shieldLoop);
    var dt = Math.min(0.12, Math.max(0, (now - sh.last) / 1000)); sh.last = now;
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    var W = sh.W, H = sh.H, cx = W / 2, cy = H * 0.57, R = Math.min(W, H) * 0.33;
    var done = sh.pops >= GOAL;
    var sr = $('stage').getBoundingClientRect();

    sh.spawn -= dt;
    if (now - sh.t0 > 1500 && (sh.spawn <= 0 || sh.bubbles.length < 3) && sh.bubbles.length < 18) {
      sh.spawn = 0.7;
      var r = rem * (1.9 + Math.random() * 0.9);
      sh.bubbles.push({ x: W * (0.12 + Math.random() * 0.76), y: -r * 1.6, vx: (Math.random() - 0.5) * rem * 2.5, vy: rem * (6 + Math.random() * 5), r: r, rot: (Math.random() - 0.5) * 0.6, vr: (Math.random() - 0.5) * 1.4, ph: Math.random() * 6 });
    }
    var pts = handPoints(now), hitR = rem * 1.7;
    for (var i = sh.bubbles.length - 1; i >= 0; i--) {
      var b = sh.bubbles[i];
      b.x += b.vx * dt + Math.sin(now / 400 + b.ph) * rem * 0.3 * dt * 6; b.y += b.vy * dt; b.rot += b.vr * dt;
      var popped = false, batted = false;
      for (var k = 0; k < pts.length; k++) {
        if (Math.hypot(pts[k].x - b.x, pts[k].y - b.y) < b.r + hitR) { popped = true; batted = true; break; }
      }
      if (!popped && done && Math.hypot(b.x - cx, b.y - cy) < R + b.r * 0.6 && Math.hypot(b.x - cx, b.y - cy) > R - b.r * 1.5) popped = true;
      if (popped) {
        sh.fx.push({ x: b.x, y: b.y, r: b.r, t: now });
        sh.bubbles.splice(i, 1);
        var litIdx = Math.min(Math.floor(sh.pops / PER), 5);
        FX.burst(b.x + sr.left, b.y + sr.top, { count: 16, colors: batted && sh.pops < GOAL ? [COLS[litIdx], '#fff', '#ffd800'] : ['#6d28d9', '#a78bfa', '#fff'], size: 0.9 });
        if (batted && sh.pops < GOAL) {
          sh.pops++; if (sh.pops % PER === 0) { sh.litAt[Math.min(5, sh.pops / PER - 1)] = now; } Snd.pop(Math.min(6, Math.ceil(sh.pops / PER)));
          FX.ring(b.x + sr.left, b.y + sr.top, COLS[litIdx]);
          if (sh.pops === GOAL) {
            sh.doneAt = now; Snd.shield(); $('shieldTitle').hidden = true; $('shieldDone').hidden = false; $('btnShieldCont').hidden = false; startLock();
            FX.confetti(cx + sr.left, cy + sr.top, 100, 1.6); FX.emojis(cx + sr.left, cy + sr.top, ['🛡️', '⭐', '✨', '💙'], 12);
          }
        }
      } else if (b.y > H + b.r * 2) sh.bubbles.splice(i, 1);
    }

    try {
    var c = shCtx; c.setTransform(sh.dpr, 0, 0, sh.dpr, 0, 0); c.clearRect(0, 0, W, H); c.globalAlpha = 1; c.shadowBlur = 0; c.fillStyle = '#000';
    /* halo derrière l'anneau */
    if (sh.pops) {
      var g = c.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.25);
      g.addColorStop(0, 'rgba(255,255,255,' + (0.12 + Math.min(6, sh.pops / PER) * 0.05) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.save(); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R * 1.25, 0, 6.3); c.fill(); c.restore();
    }
    for (var j = 0; j < 6; j++) {
      var frac = Math.max(0, Math.min(1, (sh.pops - j * PER) / PER)), lit = frac >= 1, a0 = -Math.PI / 2 + j * Math.PI / 3 + 0.06, a1 = a0 + Math.PI / 3 - 0.12;
      var pulse = lit ? Math.max(0, 1 - (now - sh.litAt[j]) / 450) : 0;
      c.lineCap = 'round';
      c.beginPath(); c.arc(cx, cy, R, a0, a1);
      c.lineWidth = rem * 0.6; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke();
      c.lineWidth = rem * 0.18; c.strokeStyle = 'rgba(90,102,117,.5)'; c.stroke();
      if (frac > 0) {
        c.beginPath(); c.arc(cx, cy, R, a0, a0 + (a1 - a0) * frac);
        if (lit) { c.shadowColor = COLS[j]; c.shadowBlur = rem * (0.9 + pulse * 1.6); }
        c.lineWidth = rem * (lit ? 1 + pulse * 0.7 : 0.9); c.strokeStyle = COLS[j]; c.stroke(); c.shadowBlur = 0;
      }
    }
    if (!done) {
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 ' + Math.round(rem * 3.4) + 'px ' + EMO_FONT.replace(/.*/, 'Helvetica, Arial, sans-serif');
      c.fillStyle = 'rgba(255,255,255,.92)'; c.fillText(sh.pops + ' / ' + GOAL, cx, cy); c.restore();
    }
    /* un curseur coloré par main, pour que chaque joueur se repère */
    if (lastHands.length && now - lastHandsT < 350) {
      var vw2 = video.videoWidth || 640, vh2 = video.videoHeight || 480, sc3 = Math.max(W / vw2, H / vh2), dw3 = vw2 * sc3, dh3 = vh2 * sc3;
      lastHands.forEach(function (lm, hi) {
        var hx = (1 - lm[8].x) * dw3 + (W - dw3) / 2, hy = lm[8].y * dh3 + (H - dh3) / 2;
        c.beginPath(); c.arc(hx, hy, rem * 1.3, 0, 6.3); c.lineWidth = rem * 0.3; c.strokeStyle = COLS[hi % 6]; c.stroke();
        c.beginPath(); c.arc(hx, hy, rem * 0.4, 0, 6.3); c.fillStyle = '#fff'; c.fill();
      });
    }
    if (done) {
      var sp = Math.min(1, (now - sh.doneAt) / 500), sc2 = 1 + Math.sin(sp * 3.14) * 0.25 - (1 - sp) * 0.6;
      c.save(); c.translate(cx, cy); c.scale(sc2, sc2); c.globalAlpha = sp;
      var ds = R * 1.1; c.drawImage(sprite('🛡️', 256), -ds / 2, -ds / 2, ds, ds); c.restore();
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    sh.bubbles.forEach(function (b) {
      c.save(); c.translate(b.x, b.y); c.rotate(b.rot);
      c.shadowColor = 'rgba(80,20,140,.35)'; c.shadowBlur = rem * 0.8; c.shadowOffsetY = rem * 0.3;
      var dv = b.r * 2.6; c.drawImage(sprite('🦠', 192), -dv / 2, -dv / 2, dv, dv); c.restore();
    });
    for (var f = sh.fx.length - 1; f >= 0; f--) {
      var e = sh.fx[f], p = (now - e.t) / 450;
      if (p >= 1) { sh.fx.splice(f, 1); continue; }
      c.beginPath(); c.arc(e.x, e.y, e.r * (1 + p * 1.4), 0, 6.3);
      c.lineWidth = rem * 0.22 * (1 - p); c.strokeStyle = 'rgba(109,40,217,' + (0.8 * (1 - p)) + ')'; c.stroke();
    }
    } catch (err) { if (window.console) console.error(err); }
    if ((done && now - sh.doneAt > 10000) || now - sh.t0 > 100000) leaveShield();
  }

  /* ---------- Démarrage ---------- */
  FX.init();
  window.Crowd.init($('attVideo'), $('crowd'));
  window.addEventListener('resize', function () { window.Crowd.resize(); });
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
