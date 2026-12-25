// Maakt de app offline bruikbaar. Verhoog VERSIE bij elke wijziging in de bestanden.
var VERSIE = 'leerrondje-21';
var BESTANDEN = ['./', 'index.html', 'style.css', 'app.js', 'woorden.js', 'dieren.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSIE).then(function (c) { return c.addAll(BESTANDEN); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (namen) {
    return Promise.all(namen.filter(function (n) { return n !== VERSIE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

// Eerst het netwerk (zodat een nieuwe versie meteen binnenkomt), zonder verbinding de opgeslagen kopie.
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(function (antwoord) {
    var kopie = antwoord.clone();
    caches.open(VERSIE).then(function (c) { c.put(e.request, kopie); });
    return antwoord;
  }).catch(function () { return caches.match(e.request); }));
});
