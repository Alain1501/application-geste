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
    try { var saved = localStorage.getItem('geste.cfg') || ''; if (saved.indexOf('facing') < 0 && /iPhone|iPad|Android/i.test(navigator.userAgent)) C.facing = 'environment'; } catch (e) {}
  })();

  function $(id) { return document.getElementById(id); }

  /* ---------- Statistiques locales anonymes ---------- */
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function statsLoad() { try { return JSON.parse(localStorage.getItem('geste.stats') || '{}'); } catch (e) { return {}; } }
  function stat(kind, key, val) {
    try {
      var all = statsLoad(), d = all[today()] || (all[today()] = {}), g = d[kind] || (d[kind] = {});
      if (kind === 'best') g[key] = Math.max(g[key] || 0, val); else g[key] = (g[key] || 0) + 1;
      localStorage.setItem('geste.stats', JSON.stringify(all));
    } catch (e) {}
  }
  function bestToday() { var d = statsLoad()[today()]; return d && d.best && d.best.kids || 0; }
  function showRecord() {
    var b = bestToday(), el = $('recordTag'); el.hidden = !b; if (b) el.textContent = '🏆 ' + b;
  }
  function exportStats() {
    var all = statsLoad(), rows = ['date,type,cle,valeur'];
    Object.keys(all).sort().forEach(function (day) { Object.keys(all[day]).forEach(function (k) { Object.keys(all[day][k]).forEach(function (kk) { rows.push([day, k, kk, all[day][k][kk]].join(',')); }); }); });
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\n')], { type: 'text/csv' })); a.download = 'statistiques-jeu.csv'; document.body.appendChild(a); a.click(); a.remove();
  }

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
    lblSkip: 'skip', lblShieldCont: 'cont', shieldTitle: 'menuTitle', shieldDone: 'shieldDone' };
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
    if (hands) { try { hands.setOptions({ maxNumHands: (name === 'shield' && sh.kids) ? 4 : 2 }); } catch (e) {} }
    Snd.whoosh();
    startLock(); updateNav();
    if (keep) { setTexts(); updateNav(); return; }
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
    lock.active = true; lock.t0 = performance.now(); lock.dur = (state.screen === 'lang') ? 2400 : 900;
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
    stat('visites', 'total'); var c = center($('preview')); FX.burst(c.x, c.y, { count: 40, power: 1.4 }); FX.ring(c.x, c.y, '#6d28d9');
    show('lang');
  }

  function resetAll() {
    setLang('fr');
    setPetals(6);
    state.q = 0; state.answered = false; state.returnTo = null; state.age = 0; state.carnet = ''; state.res = []; state.flipped = 0;
    sh.kids = false;
    show('attract'); showRecord();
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
    var ORD = ALL_LANGS.slice(), a0 = ORD.indexOf('fr'), a1 = ORD.indexOf('tr'); ORD[a0] = 'tr'; ORD[a1] = 'fr';
    ORD.forEach(function (l, i) {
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
  /* Synthèse de l'âge : les 4 vaccins, d'après le site (HPV, méningite ACWY, hépatite B, tétanos) */
  function ageLines(a) {
    var hpv = a <= 14 ? 'ageExp2' : 'ageExp3';
    var L = [
      { e: '🧬', c: '#6d28d9', t: 'c1t', h: a <= 14 ? 'doses2' : 'doses3', x: hpv },
      { e: '🧠', c: '#2563eb', t: 'c2t', h: null, x: a <= 14 ? 'c2b' : 'c3b' },
      { e: '🩸', c: '#15803d', t: 'c3t', h: null, x: 'c3a' },
      { e: '🩹', c: '#be163a', t: 'c4t', h: null, x: 'c4b' }
    ];
    if (a >= 15) L.push({ e: '🛡️', c: '#0e7490', t: 'menBt', h: null, x: 'menBx' });
    return L;
  }
  function textsDose() {
    var g = $('ageGrid'); g.innerHTML = '';
    ageLines(state.age).forEach(function (l, i) {
      var d = document.createElement('div'); d.className = 'ageItem'; d.style.setProperty('--c', l.c); d.style.setProperty('--i', i);
      var em = document.createElement('i'); em.textContent = l.e; d.appendChild(em);
      var tx = document.createElement('div'); tx.className = 'ageItemTx';
      var t = document.createElement('b'); t.textContent = T(l.t) + (l.h ? ' · ' + T(l.h) : ''); tx.appendChild(t);
      var x = document.createElement('span'); x.textContent = T(l.x); tx.appendChild(x);
      d.appendChild(tx); g.appendChild(d);
    });
    $('ageNote').textContent = T('carnetL3');
  }
  function chooseAge(a, el) {
    state.age = a; Snd.select();
    Array.prototype.forEach.call($('ageRow').children, function (b) {
      b.classList.toggle('sel', parseInt(b.getAttribute('data-age'), 10) === a);
    });
    $('ageRow').classList.add('done');
    textsDose();
    $('ageResult').hidden = false;
    setPetals(6);
    var c = center(el); FX.burst(c.x, c.y, { count: 30 });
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
    stat('parcours', 'termines'); setPetals(6);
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


  /* ---------- Boutons retour et suivant ---------- */
  var ORDER = ['lang', 'shield', 'cards', 'quiz', 'carnet', 'age', 'end'];
  function goBack() {
    var sc = state.screen;
    if (sc === 'lang') { if (state.returnTo) { var r = state.returnTo; state.returnTo = null; show(r, true); } else resetAll(); return; }
    var i = ORDER.indexOf(sc); if (i <= 0) return;
    var prev = ORDER[i - 1];
    if (prev === 'shield') { sh.on = false; sh.kids = false; setPetals(1); }
    else if (prev === 'cards') setPetals(2); else if (prev === 'quiz') { setPetals(3); state.q = 0; } else if (prev === 'carnet') setPetals(4);
    show(prev);
  }
  function goFwd() {
    var sc = state.screen;
    if (sc === 'lang') { setPetals(1); state.q = 0; show('shield'); }
    else if (sc === 'shield') leaveShield();
    else if (sc === 'cards') toQuiz();
    else if (sc === 'quiz') { setPetals(4); show('carnet'); }
    else if (sc === 'carnet') show('age');
    else if (sc === 'age') show('end');
  }
  function updateNav() {
    var sc = state.screen, nb = $('navBar'), vis = ORDER.indexOf(sc) >= 0 && !sh.kids && !(sc === 'shield' && sh.game !== 'menu' && !sh.doneAt);
    nb.hidden = !vis; if (!vis) return;
    $('navBack').textContent = '← ' + T('navBack'); $('navFwd').textContent = T('navNext') + ' →'; $('navFwd').hidden = (sc === 'end'); dzT = -1e9;
  }
  /* ---------- Conseils de mouvement ---------- */
  var coach = { last: -1e9, hide: 0, msgAt: {}, hist: [], noHand: 0 };
  function coachSay(key, now) {
    if (now - coach.last < 7000 || now - (coach.msgAt[key] || -1e9) < 20000) return;
    coach.last = now; coach.msgAt[key] = now; var el = $('coach'); el.textContent = '💡 ' + T(key); el.setAttribute('dir', isRtl(state.lang) ? 'rtl' : 'ltr'); el.hidden = false; coach.hide = now + 3600;
  }
  function coachUpdate(now, hasHand, x, y) {
    if (coach.hide && now > coach.hide) { $('coach').hidden = true; coach.hide = 0; }
    var sc = state.screen;
    if (sc === 'attract' || (sc === 'shield' && sh.game !== 'menu') || sh.kids || ORDER.indexOf(sc) < 0 || sc === 'end') { coach.hist = []; coach.noHand = 0; return; }
    if (!hasHand) { coach.hist = []; if (!coach.noHand) coach.noHand = now; if (now - coach.noHand > 5000) coachSay('coachRaise', now); return; }
    coach.noHand = 0;
    var h = coach.hist; h.push({ t: now, x: x, y: y }); while (h.length && now - h[0].t > 1500) h.shift();
    var H = window.innerHeight, W = window.innerWidth, i, path = 0, rev = 0, pv = 0, k;
    /* trop vite */
    var rec = h.filter(function (q) { return now - q.t < 500; });
    if (rec.length > 4 && now - rec[0].t > 350) { for (i = 1; i < rec.length; i++) path += Math.hypot(rec[i].x - rec[i - 1].x, rec[i].y - rec[i - 1].y); if (path / ((now - rec[0].t) / 1000) / H > 1.9) coachSay('coachSlow', now); }
    /* va-et-vient sans se poser */
    if (h.length > 20 && now - h[0].t > 1100) {
      var tot = 0; for (i = 1; i < h.length; i++) { var dx = h[i].x - h[i - 1].x; tot += Math.abs(dx); if (Math.abs(dx) > 3) { k = dx > 0 ? 1 : -1; if (pv && k !== pv) rev++; pv = k; } }
      if (rev >= 5 && tot > W * 0.6) coachSay('coachCalm', now);
    }
    /* main trop petite (trop loin) ou au bord de l'image */
    if (lastPalm && lastPalm < 0.05) { if (!smallSince) smallSince = now; if (now - smallSince > 1800) coachSay('coachNear', now); } else smallSince = 0;
    if (edgeAtNow) { if (!edgeSince) edgeSince = now; if (now - edgeSince > 1300) coachSay('coachCenter', now); } else edgeSince = 0;
  }

  /* ---------- Actions ---------- */
  function act(a, el) {
    if (a === 'lang') {
      Snd.select();
      var c = center(el); FX.burst(c.x, c.y, { count: 34 }); FX.ring(c.x, c.y, el.style.getPropertyValue('--a'));
      setLang(el.getAttribute('data-lang')); stat('langues', el.getAttribute('data-lang'));
      if (state.returnTo) { var r = state.returnTo; state.returnTo = null; show(r, true); }
      else { setPetals(1); state.q = 0; show('shield'); }
    } else if (a === 'changeLang') { state.returnTo = state.screen; show('lang'); }
    else if (a === 'game') startGameId(el.getAttribute('data-game'));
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
    else if (a === 'back') goBack();
    else if (a === 'fwd') goFwd();
  }
  document.addEventListener('click', function (e) {
    if (state.screen === 'attract' && !e.target.closest('.staff') && !e.target.closest('#btnKids') && !e.target.closest('#btnCam') && !e.target.closest('#camPanel')) { startGame(); return; }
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
    dwell.el = null; dwellPct = 0; cProg.style.strokeDashoffset = RING;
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

  /* ---------- Curseur main : la main du joueur, doigt par doigt ---------- */
  var hcv = $('handCv'), hcx = hcv.getContext('2d'), dwellPct = 0, primary = null, handDrawn = false;
  var FING = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20], [1, 2, 3, 4]];
  function sizeHandCv() { hcv.width = window.innerWidth; hcv.height = window.innerHeight; }
  sizeHandCv(); window.addEventListener('resize', sizeHandCv);
  function drawHand(lm, ax, ay, fill, pr, isPrimary) {
    var ar = (video && video.videoWidth) ? video.videoWidth / video.videoHeight : 1.33, sgn = C.flip ? 1 : -1;
    var palm = Math.hypot((lm[0].x - lm[9].x) * ar, lm[0].y - lm[9].y) || 0.1, sc = (remPx() * 3.3) * (1 - 0.1 * pr) / palm;
    var P = lm.map(function (q) { return { x: ax + sgn * (q.x - lm[8].x) * ar * sc, y: ay + (q.y - lm[8].y) * sc, z: q.z }; });
    var u = palm * sc, c = hcx, i;
    var W = [0, 0.19, 0.2, 0.19, 0.18, 0, 0.17, 0.165, 0.155, 0.145, 0.18, 0.175, 0.165, 0.15, 0.16, 0.155, 0.145, 0.13, 0.14, 0.135, 0.125, 0.115];
    W = [0.3, 0.26, 0.23, 0.2, 0.18, 0.21, 0.19, 0.17, 0.155, 0.22, 0.2, 0.18, 0.165, 0.2, 0.18, 0.165, 0.15, 0.18, 0.16, 0.145, 0.13];
    var base = fill, dark = '#8d9bd6', edge = '#2e2a7a';
    c.globalAlpha = 0.96; c.lineCap = c.lineJoin = 'round';
    function palmPath(dx, dy) { c.beginPath(); [0, 1, 5, 9, 13, 17].forEach(function (k, j) { j ? c.lineTo(P[k].x + dx, P[k].y + dy) : c.moveTo(P[k].x + dx, P[k].y + dy); }); c.closePath(); }
    /* ombre portée */
    c.fillStyle = c.strokeStyle = 'rgba(8,10,40,.28)'; palmPath(u * 0.06, u * 0.1); c.lineWidth = u * 0.34; c.stroke(); c.fill();
    var bones = [];
    [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]].forEach(function (ch) { for (var k = 0; k < 3; k++) bones.push([ch[k], ch[k + 1]]); });
    bones.push([0, 1]);
    bones.forEach(function (bn) {
      var A = P[bn[0]], B = P[bn[1]], wa = W[bn[0]] * u, wb = W[bn[1]] * u, dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      c.strokeStyle = 'rgba(8,10,40,.28)'; c.lineWidth = (wa + wb) * 1.0; c.beginPath(); c.moveTo(A.x + u * 0.06, A.y + u * 0.1); c.lineTo(B.x + u * 0.06, B.y + u * 0.1); c.stroke();
    });
    /* paume : dégradé doux */
    var g = c.createLinearGradient(P[5].x, P[5].y, P[17].x + u * 0.25, P[0].y);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, dark);
    palmPath(0, 0); c.lineWidth = u * 0.36; c.strokeStyle = edge; c.stroke(); c.lineWidth = u * 0.3; c.strokeStyle = g; c.stroke(); c.fillStyle = g; c.fill();
    /* doigts : segments en capsules ombrées, du plus loin au plus proche */
    bones.sort(function (p, q) { return (q[0] === 0 ? 0 : (lm[q[1]].z + lm[q[0]].z)) - (p[0] === 0 ? 0 : (lm[p[1]].z + lm[p[0]].z)); });
    bones.forEach(function (bn) {
      var A = P[bn[0]], B = P[bn[1]], wa = W[bn[0]] * u, wb = W[bn[1]] * u, dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      function cap(r, ox) {
        c.beginPath(); c.moveTo(A.x + nx * (wa + ox), A.y + ny * (wa + ox)); c.lineTo(B.x + nx * (wb + ox), B.y + ny * (wb + ox));
        c.arc(B.x, B.y, wb + ox, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true);
        c.lineTo(A.x - nx * (wa + ox), A.y - ny * (wa + ox)); c.arc(A.x, A.y, wa + ox, Math.atan2(ny, nx) + Math.PI, Math.atan2(ny, nx), true); c.closePath();
      }
      cap(0, u * 0.045); c.fillStyle = edge; c.fill();
      var gm = (wa + wb) / 2, lg = c.createLinearGradient((A.x + B.x) / 2 - nx * gm, (A.y + B.y) / 2 - ny * gm, (A.x + B.x) / 2 + nx * gm, (A.y + B.y) / 2 + ny * gm);
      lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.45, base); lg.addColorStop(1, dark);
      cap(0, 0); c.fillStyle = lg; c.fill();
      /* reflet */
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = Math.max(1.5, gm * 0.22);
      c.beginPath(); c.moveTo(A.x - nx * gm * 0.45, A.y - ny * gm * 0.45); c.lineTo(B.x - nx * gm * 0.45, B.y - ny * gm * 0.45); c.stroke();
    });
    /* articulations en billes */
    [2, 3, 6, 7, 10, 11, 14, 15, 18, 19].forEach(function (k) {
      var r = W[k] * u * 0.98, rg = c.createRadialGradient(P[k].x - r * 0.3, P[k].y - r * 0.35, r * 0.1, P[k].x, P[k].y, r);
      rg.addColorStop(0, '#ffffff'); rg.addColorStop(1, 'rgba(160,175,225,.0)'); c.fillStyle = rg; c.beginPath(); c.arc(P[k].x, P[k].y, r, 0, 6.3); c.fill();
    });
    /* bout de l'index : point de visée et progression de la sélection */
    var t = P[8], rr = u * 0.36;
    c.beginPath(); c.arc(t.x, t.y, u * 0.09, 0, 6.3); c.fillStyle = '#6d28d9'; c.fill();
    if (isPrimary) {
      c.lineWidth = Math.max(4, u * 0.1); c.strokeStyle = 'rgba(109,40,217,.4)'; c.beginPath(); c.arc(t.x, t.y, rr, 0, 6.3); c.stroke();
      if (pr > 0) { c.strokeStyle = '#ff8a1f'; c.beginPath(); c.arc(t.x, t.y, rr, -Math.PI / 2, -Math.PI / 2 + pr * 6.2832); c.stroke(); }
    }
    c.globalAlpha = 1;
  }
  var HCOL = ['#eef2ff', '#ffe4f1', '#fff6c2', '#dcfce7', '#dbeafe'];
  var HAND_SKIN = false; /* curseur main 3D désactivé : retour au curseur rond */
  function paintHands(now, active, dx, dy) {
    if (!HAND_SKIN) return false;
    var show = active && ptr.src === 'hand' && lastHands.length && now - lastHandsT < 350, k;
    if (!show) { if (handDrawn) { hcx.clearRect(0, 0, hcv.width, hcv.height); handDrawn = false; } return false; }
    hcx.clearRect(0, 0, hcv.width, hcv.height); handDrawn = true;
    var z = C.zone, inGame = state.screen === 'shield' && sh.game !== 'menu', sr = inGame ? $('stage').getBoundingClientRect() : null;
    lastHands.forEach(function (lm, i) {
      var ax, ay, pr = 0, isP = false;
      if (inGame && genv.P[i]) { ax = sr.left + genv.P[i].x; ay = sr.top + genv.P[i].y; }
      else if (lm === primary) { ax = dx; ay = dy; isP = true; pr = dwellPct; }
      else { ax = clamp01((hx(lm[8]) - z.x0) / (z.x1 - z.x0)) * window.innerWidth; ay = clamp01((lm[8].y - z.y0) / (z.y1 - z.y0)) * window.innerHeight; }
      drawHand(lm, ax, ay, HCOL[i % 5], pr, isP || (inGame && i === 0));
    });
    return true;
  }
  var dbgN = 0, dbgT = 0, dbgF0 = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    watchFps(now);
    dbgN++;
    if (now - dbgT >= 1000) {
      if (!$('dbg').hidden) {
        $('dbg').textContent = 'Rendu : ' + Math.round(dbgN * 1000 / (now - dbgT)) + ' img/s\nDétection mains : ' + Math.round((frames - dbgF0) * 1000 / (now - dbgT)) + ' img/s\nMains vues : ' + nHands + (document.body.classList.contains('lite') ? '\nMode allégé : oui' : '');
      }
      dbgN = 0; dbgT = now; dbgF0 = frames;
    }
    if (C.mouseAsHand && ptr.src === 'mouse') ptr.seen = now;
    var active = ptr.has && (now - ptr.seen) < C.handLostMs;
    coachUpdate(now, active && ptr.src === 'hand', disp.x, disp.y);
    var drawn = paintHands(now, active, disp.x, disp.y);
    cursor.classList.toggle('on', active && !drawn);
    spot.classList.toggle('on', active && state.screen !== 'shield');
    if (active) {
      lastActivity = now;
      if (!handSince) handSince = now;
      var dtm = Math.min(0.05, (now - (lastT || now)) / 1000);
      var m = magnetTarget(), tx = m ? m.x : ptr.x, ty = m ? m.y : ptr.y;
      if (!wasActive) { disp.x = ptr.x; disp.y = ptr.y; }
      var kk = 1 - Math.exp(-dtm * (m ? 14 : 34));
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
    var rest = limit - (now - lastActivity), iw = $('idleWarn');
    if (!sh.kids && rest < 8000 && state.screen !== 'end' && state.screen !== 'shield') { iw.hidden = false; iw.textContent = '↩ ' + Math.max(1, Math.ceil(rest / 1000)); } else if (!iw.hidden) iw.hidden = true;
    if (!sh.kids && rest < 0) { iw.hidden = true; resetAll(); return; }
    if (!active) return;

    /* verrou après un changement d'écran : on attend que la main bouge */
    if (lock.active) {
      var moved = Math.hypot(ptr.x - lock.x, ptr.y - lock.y) > 150;
      var age = now - lock.t0;
      if (age < (lock.dur || 900)) { clearDwell(); return; }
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
      cProg.style.strokeDashoffset = RING * (1 - pr); dwellPct = pr;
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
    else if (e.code === 'KeyD') { $('dbg').hidden = !$('dbg').hidden; }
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

  function hx(pt) { return C.flip ? pt.x : 1 - pt.x; }
  var cropCv = document.createElement('canvas'), cropCx = cropCv.getContext('2d'), crop = { x0: 0, y0: 0, w: 1, h: 1 };
  function setMsg(m) { $('camMsg').textContent = m || ''; }

  function initHands() {
    if (typeof window.Hands === 'undefined') { setMsg('Bibliothèque de détection introuvable'); return; }
    hands = new window.Hands({ locateFile: function (f) { return 'vendor/hands/' + f; } });
    hands.setOptions({ maxNumHands: 2, modelComplexity: C.far ? 1 : 0, minDetectionConfidence: C.far ? 0.4 : 0.5, minTrackingConfidence: 0.4 });
    hands.onResults(onResults);
  }

  var edgeAtNow = false;
  var hlock = { pos: null, t: 0 }, lastPalm = 0, edgeSince = 0, smallSince = 0;
  var bootDone = false;
  function hideBoot() { if (bootDone) return; bootDone = true; $('boot').classList.add('off'); setTimeout(function () { $('boot').hidden = true; }, 500); }
  setTimeout(hideBoot, 12000);
  function onResults(res) {
    frames++; hideBoot();
    cx.clearRect(0, 0, cv.width, cv.height);
    var hs = res.multiHandLandmarks || [];
    if (crop.w < 1) hs.forEach(function (lm) { lm.forEach(function (pt) { pt.x = crop.x0 + pt.x * crop.w; pt.y = crop.y0 + pt.y * crop.h; }); });
    /* une même main détectée deux fois : on garde la plus sûre */
    if (hs.length > 1) {
      var sc = res.multiHandedness || [], bx = hs.map(function (lm, i) {
        var x0 = 9, x1 = -9, y0 = 9, y1 = -9; lm.forEach(function (q) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
        return { lm: lm, x0: x0, x1: x1, y0: y0, y1: y1, a: (x1 - x0) * (y1 - y0), s: sc[i] ? sc[i].score : 0 };
      }).sort(function (p, q) { return q.s - p.s; }), keep = [];
      bx.forEach(function (b) {
        var dup = keep.some(function (k) {
          var w = Math.min(k.x1, b.x1) - Math.max(k.x0, b.x0), h = Math.min(k.y1, b.y1) - Math.max(k.y0, b.y0);
          return w > 0 && h > 0 && (w * h) / Math.min(k.a, b.a) > 0.3;
        });
        if (!dup) keep.push(b);
      });
      hs = keep.map(function (k) { return k.lm; });
    }
    nHands = hs.length;
    lastHands = hs; lastHandsT = performance.now();
    if (!hs.length) return;
    var best = null, bs = 0, nowH = performance.now();
    hs.forEach(function (lm) {
      cx.fillStyle = '#fff';
      lm.forEach(function (pt) { cx.beginPath(); cx.arc(pt.x * cv.width, pt.y * cv.height, 3, 0, 6.3); cx.fill(); });
    });
    /* la première main reconnue garde le curseur ; on ne bascule sur une autre qu'une fois la première perdue */
    if (hlock.pos && nowH - hlock.t < 1500) {
      var cd = 0.3; hs.forEach(function (lm) { var d = Math.hypot(lm[9].x - hlock.pos.x, lm[9].y - hlock.pos.y); if (d < cd) { cd = d; best = lm; } });
      if (!best) return;
    } else {
      hs.forEach(function (lm) { var s2 = Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y); if (s2 > bs) { bs = s2; best = lm; } });
    }
    bs = Math.hypot(best[0].x - best[9].x, best[0].y - best[9].y);
    hlock.pos = { x: best[9].x, y: best[9].y }; hlock.t = nowH; lastPalm = bs;
    primary = best; cx.fillStyle = '#2563eb'; cx.beginPath(); cx.arc(best[8].x * cv.width, best[8].y * cv.height, 8, 0, 6.3); cx.fill();
    if (bs < 0.025) return;
    var z = C.zone, tip = best[8], now = performance.now();
    var nx = (hx(tip) - z.x0) / (z.x1 - z.x0), ny = (tip.y - z.y0) / (z.y1 - z.y0);
    edgeAtNow = (nx <= 0 || nx >= 1 || ny <= 0 || ny >= 1);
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
    var src = video;
    if (C.far && video.videoWidth) {
      var vw = video.videoWidth, vh = video.videoHeight, zm = 1.5, cw = vw / zm, ch = vh / zm, x0 = (vw - cw) / 2, y0 = (vh - ch) / 2;
      cropCv.width = 640; cropCv.height = Math.round(640 * ch / cw);
      cropCx.drawImage(video, x0, y0, cw, ch, 0, 0, cropCv.width, cropCv.height);
      crop = { x0: x0 / vw, y0: y0 / vh, w: cw / vw, h: ch / vh }; src = cropCv;
    } else crop = { x0: 0, y0: 0, w: 1, h: 1 };
    hands.send({ image: src }).then(function () { sending = false; }, function () { sending = false; });
  }

  function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setMsg('Caméra indisponible (adresse en https requise)'); return; }
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    var v = C.far ? { width: { ideal: 1280 }, height: { ideal: 720 } } : { width: { ideal: 640 }, height: { ideal: 480 } };
    if (C.cameraId) v.deviceId = { exact: C.cameraId }; else v.facingMode = { ideal: C.facing || 'user' };
    setMsg('Démarrage de la caméra…');
    navigator.mediaDevices.getUserMedia({ audio: false, video: v }).then(function (s) {
      stream = s; video.srcObject = s; return video.play();
    }).then(function () {
      setMsg(''); populateCams();
    }).catch(function (err) {
      hideBoot();
      setMsg(err && err.name === 'NotAllowedError' ? 'Caméra refusée. Autorisez-la dans le navigateur.' : 'Caméra introuvable. Souris et clavier restent utilisables.');
    });
  }


  /* ---------- Choix rapide de la caméra (souris uniquement) ---------- */
  function saveCam() { try { var o = JSON.parse(localStorage.getItem('geste.cfg') || '{}'); o.cameraId = C.cameraId; o.far = C.far; o.flip = C.flip; o.facing = C.facing; localStorage.setItem('geste.cfg', JSON.stringify(o)); } catch (e) {} }
  function applyFlip() { document.body.classList.toggle('flipcam', !!C.flip); }
  function fillCamPanel() {
    populateCams();
    navigator.mediaDevices.enumerateDevices().then(function (ds) {
      var sel = $('cpSel'); sel.innerHTML = '<option value="">Automatique</option>';
      ds.filter(function (d) { return d.kind === 'videoinput'; }).forEach(function (d, i) {
        var o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || ('Caméra ' + (i + 1)); if (C.cameraId === d.deviceId) o.selected = true; sel.appendChild(o);
      });
    }).catch(function () {});
    $('cpFar').checked = !!C.far;
  }
  $('btnCam').addEventListener('click', function (e) { e.stopPropagation(); $('camPanel').hidden = !$('camPanel').hidden; if (!$('camPanel').hidden) fillCamPanel(); });
  $('camPanel').addEventListener('click', function (e) { e.stopPropagation(); });
  $('cpClose').addEventListener('click', function () { $('camPanel').hidden = true; });
  function restartCam(opts) { C.cameraId = opts.id || ''; C.facing = opts.facing || ''; saveCam(); startCamera(); }
  $('cpSel').addEventListener('change', function () { restartCam({ id: this.value }); });
  $('cpFlipCam').addEventListener('click', function () { restartCam({ facing: (C.facing === 'environment') ? 'user' : 'environment' }); });
  $('cpFar').addEventListener('change', function () { C.far = this.checked; saveCam(); if (hands) hands.setOptions({ modelComplexity: C.far ? 1 : 0, minDetectionConfidence: C.far ? 0.4 : 0.5 }); startCamera(); });
  applyFlip(); showRecord();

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
  $('stExport').addEventListener('click', exportStats);
  $('stReset').addEventListener('click', function () { resetAll(); });
  $('stClose').addEventListener('click', function () { staff.hidden = true; });
  $('stSave').addEventListener('click', function () {
    var cam = $('stCam').value, changed = cam && cam !== C.cameraId;
    C.dwellMs = parseInt($('stDwell').value, 10); C.showPreview = $('stPreview').checked; C.formUrl = $('stForm').value.trim();
    if (cam) C.cameraId = cam;
    try { localStorage.setItem('geste.cfg', JSON.stringify({ dwellMs: C.dwellMs, showPreview: C.showPreview, formUrl: C.formUrl, cameraId: C.cameraId, far: C.far, flip: C.flip, facing: C.facing })); } catch (e) {}
    $('preview').classList.toggle('hidden', !C.showPreview);
    if (changed) startCamera();
    if (state.screen === 'end') renderEnd();
    staff.hidden = true;
  });
  setInterval(function () {
    fps = frames; frames = 0;
    if (!staff.hidden) $('stStatus').textContent = 'Détection ' + fps + ' images par seconde. Mains vues ' + nHands + '. Écran ' + state.screen + '.';
  }, 1000);


  /* ---------- Jeu spatial : vaisseau, virus qui arrivent en perspective ---------- */
  var SPACE_GOAL = 12, SHIP_COLS = ['#38bdf8', '#f472b6', '#facc15', '#4ade80', '#fb923c'];
  var sh = { game: 'menu', gobj: null, on: false, kids: false, t0: 0, last: 0, W: 0, H: 0, ships: [], bullets: [], enemies: [], stars: [], fx: [], score: 0, kills: 0, level: 1, lives: 5, spawn: 0, doneAt: 0, overAt: 0, bannerAt: 0, nid: 1, keys: { l: 0, r: 0 }, mouse: { x: -999, y: -999, t: 0 }, test: null };
  var shCanvas = $('shieldCanvas'), shCtx = shCanvas.getContext('2d');
  var EMO_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  var spriteCache = {};
  function sprite(ch, size) {
    var k = ch + size; if (spriteCache[k]) return spriteCache[k];
    var cv = document.createElement('canvas'); cv.width = cv.height = size;
    var x = cv.getContext('2d'); x.font = Math.round(size * 0.78) + 'px ' + EMO_FONT;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000'; x.fillText(ch, size / 2, size / 2 + size * 0.04);
    spriteCache[k] = cv; return cv;
  }
  function resetSpace() {
    sh.ships = []; sh.bullets = []; sh.enemies = []; sh.fx = []; sh.score = 0; sh.kills = 0; sh.level = 1; sh.lives = 5;
    sh.spawn = 1.2; sh.doneAt = 0; sh.overAt = 0; sh.bannerAt = 0;
    sh.t0 = sh.last = performance.now();
  }
  function buildMenu() {
    var g = $('gameGrid'); g.innerHTML = '';
    window.GAME_LIST.forEach(function (it, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'gameTile';
      b.style.setProperty('--a', COLS[i % 6]); b.style.setProperty('--i', i);
      b.setAttribute('data-dwell', ''); b.setAttribute('data-act', 'game'); b.setAttribute('data-game', it.id);
      b.innerHTML = '<i>' + it.e + '</i><span>' + T(it.k) + '</span>'; g.appendChild(b);
    });
    dzT = -1e9;
  }
  function showMenu() {
    sh.game = 'menu'; sh.gobj = null; sh.overAt = 0; sh.doneAt = 0;
    buildMenu(); $('gameMenu').hidden = false; $('shieldDone').hidden = true; $('btnShieldCont').hidden = true;
    $('shieldTitle').hidden = false; $('shieldTitle').textContent = T('menuTitle'); $('shieldTitle').setAttribute('dir', isRtl(state.lang) ? 'rtl' : 'ltr');
    $('btnSkip').hidden = sh.kids; $('btnQuitKids').hidden = !sh.kids; dzT = -1e9; updateNav();
  }

  /* messages d'encouragement et message caché de chaque jeu */
  var HID = { space: 'h1', ninja: 'h3', whack: 'h3', brick: 'h2', flap: 'h1', pong: 'h1' };
  function msgCheck() {
    var k = sh.kills, key = null, gold = false;
    if (sh.kids ? (k % 10 === 0) : (k === 8)) { key = HID[sh.game] || 'h1'; gold = true; }
    else if (k % 5 === 0) key = 'm' + (1 + (Math.floor(k / 5) % 4));
    if (key) sh.msg = { t: performance.now(), text: T(key), gold: gold };
  }
  function drawMsg(c, now) {
    var m = sh.msg; if (!m) return; var a = 1 - (now - m.t) / 2200; if (a <= 0) { sh.msg = null; return; }
    var base = Math.min(sh.W, sh.H), rise = (1 - a) * base * 0.03;
    c.save(); c.globalAlpha = Math.min(1, a * 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = isRtl(state.lang) ? 'rtl' : 'ltr';
    c.font = '900 ' + Math.round(base * (m.gold ? 0.075 : 0.065)) + 'px Helvetica, Arial, sans-serif';
    var tx = (m.gold ? '🛡️ ' : '') + m.text, w = c.measureText(tx).width + base * 0.08, h = base * 0.13, x = sh.W / 2, y = sh.H * 0.22 - rise;
    c.fillStyle = m.gold ? 'rgba(255,216,0,.92)' : 'rgba(6,10,40,.78)'; rr2(c, x - w / 2, y - h / 2, w, h, h / 2); c.fill();
    c.fillStyle = m.gold ? '#1b1340' : '#fff'; c.fillText(tx, x, y + 2); c.restore();
  }
  function rr2(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function showFact() {
    var k = [1, 2, 3, 4][Math.floor(Math.random() * 4)], el = $('shieldFact');
    el.textContent = T('c' + k + 't') + ' : ' + T('c' + k + 'a') + '\n💙 ' + T('h1') + ' · ' + T('h2'); el.setAttribute('dir', isRtl(state.lang) ? 'rtl' : 'ltr'); el.hidden = false;
  }
  function renderShield() {
    $('shieldFact').hidden = true;
    var st = $('stage');
    sh.W = st.clientWidth; sh.H = st.clientHeight;
    shCanvas.width = sh.W; shCanvas.height = sh.H;
    sh.stars = []; for (var i = 0; i < 120; i++) sh.stars.push({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() });
    resetSpace(); showMenu();
    requestAnimationFrame(shieldLoop);
  }
  function startGameId(id) {
    Snd.start(); $('gameMenu').hidden = true; dzT = -1e9;
    stat('jeux', id + (sh.kids ? '_enfants' : '')); sh.game = id; sh.msg = null; resetSpace(); sh.t0 = performance.now();
    $('shieldTitle').hidden = sh.kids || id !== 'space'; $('shieldTitle').textContent = T('spaceTitle');
    $('shieldDone').hidden = true; $('btnShieldCont').hidden = true;
    sh.gobj = null; sh.gt = 0; updateNav();
    if (id !== 'space') sh.gobj = window.Games[id](genv);
  }
  var genv = {
    get W() { return sh.W; }, get H() { return sh.H; }, get base() { return Math.min(sh.W, sh.H); }, get kids() { return sh.kids; },
    level: function () { return sh.kids ? sh.level : 1 + Math.floor(sh.kills / 5); }, P: [], sprite: sprite,
    hit: function (x, y) {
      var sr = $('stage').getBoundingClientRect(); sh.kills++; sh.score += 10 * sh.level;
      FX.burst(x + sr.left, y + sr.top, { count: 14, colors: ['#8ee3ff', '#fff', '#ffd800'], size: 0.8 }); Snd.pop(1 + (sh.kills % 6));
      sh.fx.push({ x: x, y: y, r: Math.min(sh.W, sh.H) * 0.07, t: performance.now(), c: '140,200,255' });
      if (sh.kids && sh.kills % 10 === 0) { sh.level++; sh.bannerAt = performance.now(); Snd.good(); }
      msgCheck();
    },
    bounce: function (x, y) { Snd.select(); },
    lose: function (x, y) {
      Snd.bad(); sh.fx.push({ x: x, y: y, r: Math.min(sh.W, sh.H) * 0.09, t: performance.now(), c: '255,80,80' });
      if (sh.kids && !sh.overAt) { sh.lives--; if (sh.lives <= 0) { sh.lives = 0; sh.overAt = performance.now(); } }
    },
    miss: function (x, y) { if (sh.kids && !sh.overAt) { sh.lives--; Snd.bad(); if (sh.lives <= 0) { sh.lives = 0; sh.overAt = performance.now(); } } }
  };
  /* pointeurs : bout de l'index de chaque main, plus la souris */
  var gptrs = [], gpid = 1;
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function gamePointers(now, dt) {
    var src = [], z = C.zone, W = sh.W, H = sh.H;
    if (sh.test && sh.test.length && typeof sh.test[0] === 'object') sh.test.forEach(function (t) { src.push({ x: t.x * W, y: t.y * H }); });
    else if (!sh.test && lastHands.length && now - lastHandsT < 350) {
      lastHands.slice(0, sh.kids ? 4 : 2).forEach(function (lm) {
        src.push({ x: clamp01((hx(lm[8]) - z.x0) / (z.x1 - z.x0)) * W, y: clamp01((lm[8].y - z.y0) / (z.y1 - z.y0)) * H });
      });
    }
    if ((!src.length && now - sh.mouse.t < 2500) || (sh.kids && now - sh.mouse.t < 700)) src.push({ x: sh.mouse.x, y: sh.mouse.y });
    var used = {}, out = [], k = 1 - Math.exp(-dt * 30);
    src.forEach(function (s0) {
      var best = null, bd = (src.length === 1 && gptrs.length === 1) ? 1e9 : W * 0.3;
      gptrs.forEach(function (g) { if (used[g.id]) return; var d = Math.hypot(g.x - s0.x, g.y - s0.y); if (d < bd) { bd = d; best = g; } });
      var o;
      if (best) { used[best.id] = 1; o = { id: best.id, px: best.x, py: best.y, x: best.x + (s0.x - best.x) * k, y: best.y + (s0.y - best.y) * k }; }
      else o = { id: gpid++, px: s0.x, py: s0.y, x: s0.x, y: s0.y };
      o.vx = (o.x - o.px) / Math.max(dt, 0.001); o.vy = (o.y - o.py) / Math.max(dt, 0.001); out.push(o);
    });
    gptrs = out; genv.P = out;
  }
  function gameFrame(now, dt) {
    var W = sh.W, H = sh.H, base = Math.min(W, H), c = shCtx, i, cx = W / 2;
    var sr = $('stage').getBoundingClientRect();
    gamePointers(now, dt);
    c.setTransform(1, 0, 0, 1, 0, 0);
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#02030f'); g.addColorStop(0.5, '#0b1240'); g.addColorStop(1, '#2a0f55');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (i = 0; i < sh.stars.length; i++) {
      var st = sh.stars[i]; st.z -= dt * 0.04; if (st.z <= 0.02) { st.z = 1; st.x = Math.random() * 2 - 1; st.y = Math.random() * 2 - 1; }
      c.fillStyle = 'rgba(210,225,255,' + (0.9 - st.z * 0.6) + ')'; var q = 1 + (1 - st.z) * 2; c.fillRect(cx + st.x * W * 0.5, H / 2 + st.y * H * 0.5, q, q);
    }
    if (sh.game === 'menu') {
      /* curseurs visibles pour viser les vignettes */
      return;
    }
    var over = sh.kids && sh.overAt, done = !sh.kids && sh.doneAt;
    if (over && now - sh.overAt > 5500) { saveBest(); showMenu(); return; }
    try {
      if (!over && !done) sh.gobj.update(Math.min(dt, 0.05), now);
      sh.gobj.draw(c, now);
      for (i = sh.fx.length - 1; i >= 0; i--) {
        var ef = sh.fx[i], p = (now - ef.t) / 450; if (p >= 1) { sh.fx.splice(i, 1); continue; }
        c.beginPath(); c.arc(ef.x, ef.y, ef.r * (1 + p * 1.8), 0, 6.3); c.lineWidth = base * 0.01 * (1 - p) + 1; c.strokeStyle = 'rgba(' + ef.c + ',' + (0.9 * (1 - p)) + ')'; c.stroke();
      }
      drawMsg(c, now);
      genv.P.forEach(function (pp, k) { if (handDrawn && lastHands[k]) return; c.beginPath(); c.arc(pp.x, pp.y, base * 0.018, 0, 6.3); c.fillStyle = SHIP_COLS[k % 5]; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1; c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); });
      c.textBaseline = 'middle';
      if (sh.kids) {
        c.textAlign = 'left'; c.font = '900 ' + Math.round(base * 0.045) + 'px Helvetica, Arial, sans-serif'; c.fillStyle = '#fff';
        c.fillText('Niveau ' + sh.level + '   ★ ' + sh.score, W * 0.03, H * 0.07);
        c.textAlign = 'right'; c.font = Math.round(base * 0.045) + 'px ' + EMO_FONT; c.fillText('❤️'.repeat(sh.lives), W * 0.97, H * 0.07);
        if (now - sh.bannerAt < 1600) { var ba = 1 - (now - sh.bannerAt) / 1600; c.globalAlpha = Math.min(1, ba * 2); c.textAlign = 'center'; c.font = '900 ' + Math.round(base * 0.12) + 'px Helvetica, Arial, sans-serif'; c.fillStyle = '#ffd800'; c.fillText('NIVEAU ' + sh.level, cx, H * 0.4); c.globalAlpha = 1; }
        if (over) { c.fillStyle = 'rgba(2,3,15,.6)'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '900 ' + Math.round(base * 0.09) + 'px Helvetica, Arial, sans-serif'; c.fillText('Niveau ' + sh.level + '  ·  ★ ' + sh.score, cx, H * 0.45); }
      } else if (!done) {
        var bw = W * 0.34, bx = cx - bw / 2, byy = H * 0.955;
        c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(bx, byy, bw, 10); c.fillStyle = '#4ade80'; c.fillRect(bx, byy, bw * Math.min(1, sh.kills / SPACE_GOAL), 10);
        if (!genv.P.length) { c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = Math.round(base * 0.09) + 'px ' + EMO_FONT; c.fillText('🖐️', cx, H * 0.5); }
      }
    } catch (err) { if (window.console) console.error(err); }
    if (!sh.kids && !sh.doneAt && sh.kills >= SPACE_GOAL) {
      sh.doneAt = now; Snd.shield(); $('shieldTitle').hidden = true; $('shieldDone').hidden = false; $('btnShieldCont').hidden = false; startLock(); showFact();
      FX.confetti(W / 2 + sr.left, H * 0.5 + sr.top, 100, 1.6); FX.emojis(W / 2 + sr.left, H * 0.5 + sr.top, ['🚀', '⭐', '✨', '💙'], 12);
    }
    if (!sh.kids && ((sh.doneAt && now - sh.doneAt > 9000) || now - sh.t0 > 80000)) leaveShield();
  }
  function leaveShield() { sh.on = false; setPetals(2); state.q = 0; show('cards'); }
  function startKids() { sh.kids = true; Snd.start(); show('shield'); }
  function saveBest() { if (sh.kids && sh.score) stat('best', 'kids', sh.score); }
  function quitKids() { saveBest(); sh.kids = false; resetAll(); }

  /* mains détectées -> positions du vaisseau (-1 à 1), une main = un vaisseau */
  function inputXs(now) {
    var xs = [];
    if (sh.test) return sh.test.slice();
    if (lastHands.length && now - lastHandsT < 350) {
      var z = C.zone;
      lastHands.slice(0, sh.kids ? 4 : 2).forEach(function (lm) {
        var nx = (hx(lm[9]) - z.x0) / (z.x1 - z.x0); xs.push(Math.max(0, Math.min(1, nx)) * 2 - 1);
      });
    }
    if (!xs.length && now - sh.mouse.t < 2500) xs.push(Math.max(-1, Math.min(1, (sh.mouse.x / sh.W) * 2 - 1)));
    return xs;
  }
  function updateShips(now, dt) {
    var xs = inputXs(now), used = {};
    if (sh.keys.l || sh.keys.r) {
      var k0 = sh.ships[0] || null; var base = k0 ? k0.tx : 0; xs.push(Math.max(-1, Math.min(1, base + (sh.keys.r - sh.keys.l) * dt * 1.6)));
    }
    xs.forEach(function (x) {
      var best = null, bd = 9;
      sh.ships.forEach(function (sp) { if (used[sp.id]) return; var d = Math.abs(sp.tx - x); if (d < bd) { bd = d; best = sp; } });
      if (!best && xs.length === 1 && sh.ships.length === 1 && !used[sh.ships[0].id]) { best = sh.ships[0]; bd = 0; }
      if (best && bd < 0.7) { best.tx = x; best.seen = now; used[best.id] = 1; }
      else if (sh.ships.length < (sh.kids ? 5 : 2)) {
        var used2 = {}; sh.ships.forEach(function (q) { used2[q.col] = 1; });
        var col = SHIP_COLS.filter(function (c) { return !used2[c]; })[0] || SHIP_COLS[0];
        var ns = { id: sh.nid++, x: x, tx: x, vx: 0, col: col, fire: 0.1, seen: now }; sh.ships.push(ns); used[ns.id] = 1;
      }
    });
    for (var i = sh.ships.length - 1; i >= 0; i--) {
      var sp = sh.ships[i];
      if (now - sp.seen > 1500) { sh.ships.splice(i, 1); continue; }
      var ox = sp.x; sp.x += (sp.tx - sp.x) * Math.min(1, dt * 12); sp.vx += ((sp.x - ox) / Math.max(dt, 0.001) - sp.vx) * Math.min(1, dt * 10);
      sp.fire -= dt;
      if (sp.fire <= 0) { sp.fire = 0.2; sh.bullets.push({ x: sp.x, d: 0.02, col: sp.col }); }
    }
  }
  function px(x, d) { return sh.W / 2 + x * sh.W * 0.46 * (1 - 0.55 * d); }
  function py(d) { var hy = sh.H * 0.3, sy = sh.H * 0.84; return hy + (sy - hy) * Math.pow(1 - d, 1.6); }
  function gs(d) { return 1 - 0.78 * d; }

  function shieldLoop(now) {
    if (!sh.on || state.screen !== 'shield') return;
    requestAnimationFrame(shieldLoop);
    var dt = Math.min(0.06, Math.max(0, (now - sh.last) / 1000)); sh.last = now;
    if (sh.game !== 'space') { gameFrame(now, dt); return; }
    var W = sh.W, H = sh.H, base = Math.min(W, H), sr = $('stage').getBoundingClientRect(), L = sh.level, i, j;
    var over = sh.kids && sh.overAt, done = !sh.kids && sh.doneAt;
    if (over && now - sh.overAt > 5500) { resetSpace(); over = 0; }
    if (!over) updateShips(now, dt);

    /* apparition des virus : de plus en plus nombreux et rapides selon le niveau */
    var nsh = Math.max(1, sh.ships.length);
    var spInt = sh.kids ? Math.max(0.3, 1 - 0.07 * (L - 1)) / (1 + 0.3 * (nsh - 1)) : 0.85;
    var spd = sh.kids ? 0.11 + 0.012 * (L - 1) : 0.12;
    var maxE = sh.kids ? 5 + L + nsh * 2 : 7;
    sh.spawn -= dt;
    if (!over && sh.spawn <= 0 && sh.enemies.length < maxE && (!done || sh.enemies.length < 3)) {
      sh.spawn = spInt * (0.8 + Math.random() * 0.4);
      var big = sh.kids && L >= 3 && Math.random() < 0.25;
      sh.enemies.push({ x: (Math.random() * 1.7 - 0.85), d: 1, vd: spd * (0.85 + Math.random() * 0.3) * (big ? 0.8 : 1), big: big, hp: big ? 2 : 1, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 1.6, ph: Math.random() * 6, sw: L > 2 ? 0.12 : 0.04 });
    }
    for (i = sh.enemies.length - 1; i >= 0; i--) {
      var e = sh.enemies[i];
      e.d -= e.vd * dt; e.x += Math.sin(now / 700 + e.ph) * e.sw * dt; e.x = Math.max(-0.92, Math.min(0.92, e.x)); e.rot += e.vr * dt;
      if (e.d <= 0) {
        sh.enemies.splice(i, 1);
        if (sh.kids && !over) {
          sh.lives--; Snd.bad(); sh.fx.push({ x: px(e.x, 0), y: py(0), r: base * 0.1, t: now, c: '255,80,80' });
          if (sh.lives <= 0) { sh.overAt = now; sh.lives = 0; }
        }
      }
    }
    for (i = sh.bullets.length - 1; i >= 0; i--) {
      var b = sh.bullets[i]; b.d += 1.5 * dt;
      var hit = false;
      for (j = sh.enemies.length - 1; j >= 0; j--) {
        var en = sh.enemies[j];
        if (Math.abs(b.x - en.x) < (en.big ? 0.13 : 0.1) && Math.abs(b.d - en.d) < 0.08) {
          hit = true; en.hp--;
          if (en.hp <= 0) {
            sh.enemies.splice(j, 1); sh.kills++; sh.score += 10 * L;
            var ex = px(en.x, en.d), ey = py(en.d);
            sh.fx.push({ x: ex, y: ey, r: base * 0.08 * gs(en.d), t: now, c: '140,200,255' });
            FX.burst(ex + sr.left, ey + sr.top, { count: 14, colors: [b.col, '#fff', '#ffd800'], size: 0.8 });
            Snd.pop(1 + (sh.kills % 6));
            if (sh.kids && sh.kills % 10 === 0) { sh.level++; sh.bannerAt = now; Snd.good(); }
            msgCheck();
            if (!sh.kids && !sh.doneAt && sh.kills >= SPACE_GOAL) {
              sh.doneAt = now; Snd.shield(); $('shieldTitle').hidden = true; $('shieldDone').hidden = false; $('btnShieldCont').hidden = false; startLock(); showFact();
              FX.confetti(W / 2 + sr.left, H * 0.5 + sr.top, 100, 1.6); FX.emojis(W / 2 + sr.left, H * 0.5 + sr.top, ['🚀', '⭐', '✨', '💙'], 12);
            }
          } else { sh.fx.push({ x: px(en.x, en.d), y: py(en.d), r: base * 0.05, t: now, c: '255,255,255' }); }
          break;
        }
      }
      if (hit || b.d > 1.02) sh.bullets.splice(i, 1);
    }

    try {
      var c = shCtx, cx = W / 2, hy = H * 0.3;
      c.setTransform(1, 0, 0, 1, 0, 0);
      var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#02030f'); g.addColorStop(0.45, '#0b1240'); g.addColorStop(1, '#14083a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      /* planète lointaine */
      var pg = c.createRadialGradient(W * 0.8, hy - base * 0.05, base * 0.02, W * 0.8, hy - base * 0.05, base * 0.2);
      pg.addColorStop(0, '#ff9ec0'); pg.addColorStop(0.6, '#7a3bd6'); pg.addColorStop(1, 'rgba(60,20,120,0)');
      c.fillStyle = pg; c.beginPath(); c.arc(W * 0.8, hy - base * 0.05, base * 0.2, 0, 6.3); c.fill();
      /* étoiles qui foncent vers nous */
      c.lineCap = 'round';
      var sp0 = 0.25 + (sh.kids ? 0.03 * L : 0);
      for (i = 0; i < sh.stars.length; i++) {
        var st = sh.stars[i], z0 = st.z; st.z -= dt * sp0; if (st.z <= 0.03) { st.z = 1; st.x = Math.random() * 2 - 1; st.y = Math.random() * 2 - 1; z0 = 1; }
        var f1 = 1 / (0.35 + 2.2 * st.z), f0 = 1 / (0.35 + 2.2 * z0);
        c.strokeStyle = 'rgba(210,225,255,' + Math.min(1, 1.1 - st.z) + ')'; c.lineWidth = 1 + (1 - st.z) * 2.2;
        c.beginPath(); c.moveTo(cx + st.x * W * 0.5 * f0, hy + st.y * H * 0.5 * f0); c.lineTo(cx + st.x * W * 0.5 * f1, hy + st.y * H * 0.5 * f1); c.stroke();
      }
      /* sol en perspective */
      c.strokeStyle = 'rgba(120,150,255,.22)'; c.lineWidth = 1.5;
      for (i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(cx + i * W * 0.012, hy); c.lineTo(cx + i * W * 0.15, H); c.stroke(); }
      var scroll = (now / 1400) % 1;
      for (i = 0; i < 8; i++) { var t2 = Math.pow((i + scroll) / 8, 2.2), yy = hy + (H - hy) * t2; c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke(); }
      /* virus, du plus loin au plus proche */
      sh.enemies.sort(function (p, q) { return q.d - p.d; });
      for (i = 0; i < sh.enemies.length; i++) {
        var en2 = sh.enemies[i], sz = base * 0.2 * gs(en2.d) * (en2.big ? 1.4 : 1), ex2 = px(en2.x, en2.d), ey2 = py(en2.d) - sz * 0.2;
        c.globalAlpha = Math.min(1, (1 - en2.d) * 6 + 0.3);
        c.save(); c.translate(ex2, ey2); c.rotate(en2.rot); c.drawImage(sprite('🦠', 192), -sz / 2, -sz / 2, sz, sz); c.restore();
        if (en2.big && en2.hp === 1) { c.beginPath(); c.arc(ex2, ey2, sz * 0.55, 0, 6.3); c.strokeStyle = 'rgba(255,90,90,.8)'; c.lineWidth = 3; c.stroke(); }
      }
      c.globalAlpha = 1;
      /* tirs */
      for (i = 0; i < sh.bullets.length; i++) {
        var bb = sh.bullets[i], x1 = px(bb.x, bb.d), y1 = py(bb.d), x2 = px(bb.x, bb.d + 0.07), y2 = py(bb.d + 0.07), wd = base * 0.012 * gs(bb.d) + 1.5;
        c.strokeStyle = bb.col; c.globalAlpha = 0.35; c.lineWidth = wd * 3.2; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
        c.globalAlpha = 1; c.strokeStyle = '#fff'; c.lineWidth = wd; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      }
      /* explosions */
      for (i = sh.fx.length - 1; i >= 0; i--) {
        var ef = sh.fx[i], p = (now - ef.t) / 450;
        if (p >= 1) { sh.fx.splice(i, 1); continue; }
        c.beginPath(); c.arc(ef.x, ef.y, ef.r * (1 + p * 1.8), 0, 6.3); c.lineWidth = base * 0.01 * (1 - p) + 1; c.strokeStyle = 'rgba(' + ef.c + ',' + (0.9 * (1 - p)) + ')'; c.stroke();
      }
      /* vaisseaux */
      for (i = 0; i < sh.ships.length; i++) {
        var s2 = sh.ships[i], sx = px(s2.x, 0), sy = py(0), S = base * 0.075, bank = Math.max(-0.6, Math.min(0.6, s2.vx * 0.5));
        c.save(); c.translate(sx, sy); c.rotate(bank * 0.35);
        var fl = S * (0.6 + Math.random() * 0.5);
        var fg = c.createLinearGradient(0, S * 0.5, 0, S * 0.5 + fl); fg.addColorStop(0, '#fff7c2'); fg.addColorStop(0.4, '#ff9f1c'); fg.addColorStop(1, 'rgba(255,80,0,0)');
        c.fillStyle = fg; c.beginPath(); c.moveTo(-S * 0.22, S * 0.5); c.lineTo(S * 0.22, S * 0.5); c.lineTo(0, S * 0.5 + fl); c.fill();
        var wscale = 1 - Math.abs(bank) * 0.25;
        c.fillStyle = '#1e293b'; c.beginPath(); c.moveTo(0, -S * 0.2); c.lineTo(-S * 1.15 * wscale, S * 0.55); c.lineTo(-S * 0.3, S * 0.4); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(0, -S * 0.2); c.lineTo(S * 1.15 * wscale, S * 0.55); c.lineTo(S * 0.3, S * 0.4); c.closePath(); c.fill();
        c.fillStyle = s2.col; c.beginPath(); c.moveTo(0, -S * 0.95); c.quadraticCurveTo(S * 0.42, -S * 0.1, S * 0.3, S * 0.55); c.lineTo(-S * 0.3, S * 0.55); c.quadraticCurveTo(-S * 0.42, -S * 0.1, 0, -S * 0.95); c.fill();
        c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(0, -S * 0.9); c.quadraticCurveTo(-S * 0.18, -S * 0.1, -S * 0.12, S * 0.5); c.lineTo(-S * 0.02, S * 0.5); c.quadraticCurveTo(-S * 0.06, -S * 0.1, 0, -S * 0.9); c.fill();
        c.fillStyle = '#cffafe'; c.beginPath(); c.ellipse(0, -S * 0.3, S * 0.13, S * 0.26, 0, 0, 6.3); c.fill();
        c.restore();
      }
      drawMsg(c, now);
      /* affichage : progression (ouverture) ou niveau, score, vies (mode enfants) */
      c.textBaseline = 'middle';
      if (sh.kids) {
        c.textAlign = 'left'; c.font = '900 ' + Math.round(base * 0.045) + 'px Helvetica, Arial, sans-serif'; c.fillStyle = '#fff';
        c.fillText('Niveau ' + sh.level + '   ★ ' + sh.score, W * 0.03, H * 0.07);
        c.textAlign = 'right'; c.font = Math.round(base * 0.045) + 'px ' + EMO_FONT; c.fillText('❤️'.repeat(sh.lives), W * 0.97, H * 0.07);
        if (!sh.ships.length) { c.textAlign = 'center'; c.font = Math.round(base * 0.09) + 'px ' + EMO_FONT; c.fillText('🖐️  🖱️', cx, H * 0.5); }
        if (now - sh.bannerAt < 1600) {
          var ba = 1 - (now - sh.bannerAt) / 1600; c.globalAlpha = Math.min(1, ba * 2); c.textAlign = 'center'; c.font = '900 ' + Math.round(base * 0.12) + 'px Helvetica, Arial, sans-serif'; c.fillStyle = '#ffd800'; c.fillText('NIVEAU ' + sh.level, cx, H * 0.4); c.globalAlpha = 1;
        }
        if (over) { c.fillStyle = 'rgba(2,3,15,.6)'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '900 ' + Math.round(base * 0.09) + 'px Helvetica, Arial, sans-serif'; c.fillText('Niveau ' + sh.level + '  ·  ★ ' + sh.score, cx, H * 0.45); c.font = '700 ' + Math.round(base * 0.04) + 'px Helvetica, Arial, sans-serif'; c.fillText('On recommence…', cx, H * 0.55); }
      } else if (!done) {
        var bw = W * 0.34, bx = cx - bw / 2, byy = H * 0.945;
        c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(bx, byy, bw, 10);
        c.fillStyle = '#4ade80'; c.fillRect(bx, byy, bw * Math.min(1, sh.kills / SPACE_GOAL), 10);
        if (!sh.ships.length) { c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = Math.round(base * 0.09) + 'px ' + EMO_FONT; c.fillText('🖐️', cx, H * 0.55); }
      }
    } catch (err) { if (window.console) console.error(err); }
    if (!sh.kids && ((done && now - sh.doneAt > 9000) || now - sh.t0 > 80000)) leaveShield();
  }
  document.addEventListener('keydown', function (e) { if (e.code === 'ArrowLeft') sh.keys.l = 1; if (e.code === 'ArrowRight') sh.keys.r = 1; });
  document.addEventListener('keyup', function (e) { if (e.code === 'ArrowLeft') sh.keys.l = 0; if (e.code === 'ArrowRight') sh.keys.r = 0; });
  $('btnKids').addEventListener('click', function (e) { e.stopPropagation(); startKids(); });
  $('btnQuitKids').addEventListener('click', function (e) { e.stopPropagation(); quitKids(); });

  /* ---------- Démarrage ---------- */
  FX.init();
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
    coach: function () { return coach; },
    setHands: function (arr, x, y) { lastHands = arr; lastHandsT = performance.now(); primary = arr[0]; ptr.x = x; ptr.y = y; ptr.has = true; ptr.seen = performance.now(); ptr.src = 'hand'; },
    setPointer: function (x, y) { ptr.x = x; ptr.y = y; ptr.has = true; ptr.seen = performance.now(); ptr.src = 'hand'; }
  };
})();

