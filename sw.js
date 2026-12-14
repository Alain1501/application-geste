/* Cache hors ligne. Après un premier chargement, le jeu fonctionne sans internet. */
var CACHE = 'geste-hpv-v36';
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(['./', 'index.html', 'css/style.css?v=36', 'js/config.js?v=36', 'js/i18n.js?v=36', 'js/fx.js?v=36', 'js/sound.js?v=36', 'js/i18n2.js?v=36', 'js/i18n3.js?v=36', 'js/i18n4.js?v=36', 'js/i18n5.js?v=36', 'js/i18n6.js?v=36', 'js/i18n7.js?v=36', 'js/games.js?v=36', 'js/app.js?v=36', 'vendor/qrcode.js',
      'vendor/hands/hands.js', 'vendor/hands/hands.binarypb', 'vendor/hands/hand_landmark_full.tflite', 'vendor/hands/hand_landmark_lite.tflite', 'vendor/hands/hands_solution_packed_assets.data', 'vendor/hands/hands_solution_packed_assets_loader.js', 'vendor/hands/hands_solution_simd_wasm_bin.data', 'vendor/hands/hands_solution_simd_wasm_bin.js', 'vendor/hands/hands_solution_simd_wasm_bin.wasm', 'vendor/hands/hands_solution_wasm_bin.js', 'vendor/hands/hands_solution_wasm_bin.wasm', 'img/EMV.png', 'img/ARS.png', 'img/AM.png', 'img/CHMELUN.png', 'img/region.png', 'img/departement.png']).catch(function () {});
  }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(function (res) {
      var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); return res;
    }).catch(function () { return caches.match(e.request).then(function (h) { return h || caches.match('index.html'); }); }));
    return;
  }
  e.respondWith(caches.match(e.request).then(function (hit) {
    if (hit) return hit;
    return fetch(e.request).then(function (res) {
      if (res && res.ok && new URL(e.request.url).origin === location.origin) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      }
      return res;
    });
  }));
});
