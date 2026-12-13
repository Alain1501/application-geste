/* Cache hors ligne. Après un premier chargement, le jeu fonctionne sans internet. */
var CACHE = 'geste-hpv-v21';
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(['./', 'index.html', 'css/style.css?v=21', 'js/config.js?v=21', 'js/i18n.js?v=21', 'js/fx.js?v=21', 'js/crowd.js?v=21', 'js/sound.js?v=21', 'js/i18n2.js?v=21', 'js/i18n3.js?v=21', 'js/app.js?v=21', 'vendor/qrcode.js',
      'img/EMV.png', 'img/ARS.png', 'img/AM.png', 'img/CHMELUN.png', 'img/region.png', 'img/departement.png']).catch(function () {});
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
