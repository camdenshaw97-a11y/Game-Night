/* Game Night: the app's helper (a service worker).
   It is what lets phones install the hub as an app, and it keeps a copy of the hub's own files
   so the app opens straight away, even on bad party Wi-Fi. It only ever touches the hub's own
   files: the games, their wake-up knocks and their room lists go straight to the network, untouched.

   Newest first: the page, the script and the styles always come from the network when it answers
   (within a few seconds), so a new version shows up on the next open. The copy is the fallback.
   Pictures and lettering rarely change, so the copy is used first for those. */

var V = new URL(self.location).searchParams.get('v') || 'dev';
var CACHE = 'game-night-' + V;
var CORE = ['./', 'style.css?v=' + V, 'games.js?v=' + V, 'hub.js?v=' + V, 'profiles-config.js?v=' + V, 'profiles.js?v=' + V, 'manifest.webmanifest',
  'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'share-qr.svg', 'fonts/bricolage.woff2', 'fonts/anton.woff2'];
var WAIT_MS = 4000;

// The box pictures and lettering are named in games.js and style.css, so they are read from
// there: a new game's picture is picked up without touching this file.
function named(c, file, pattern) {
  return c.match(file).then(function (r) { return r ? r.text() : ''; }).then(function (text) {
    var found = text.match(pattern) || [];
    return Promise.all(found.filter(function (u, i) { return found.indexOf(u) === i; }).map(function (u) {
      return c.add(u).catch(function () {});
    }));
  });
}

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(CORE).then(function () {
      return Promise.all([named(c, 'games.js?v=' + V, /art\/[\w-]+\.svg/g), named(c, 'style.css?v=' + V, /fonts\/[\w-]+\.woff2/g)]);
    });
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('game-night-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function keep(req, res) {
  if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
  return res;
}

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // games, knocks, rooms: hands off

  var page = req.mode === 'navigate';
  var lasting = /\/(fonts|art)\/|\.(png|svg|woff2)$/.test(url.pathname);

  if (lasting) {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) { return keep(req, res); });
    }));
    return;
  }

  e.respondWith(new Promise(function (resolve) {
    var done = false;
    var fallback = function () {
      if (done) return; done = true;
      caches.match(page ? './' : req, { ignoreSearch: page }).then(function (hit) {
        resolve(hit || fetch(req));
      });
    };
    var t = setTimeout(fallback, WAIT_MS);
    fetch(req).then(function (res) {
      keep(page ? new Request('./') : req, res.clone());
      if (!done) { done = true; clearTimeout(t); resolve(res); }
    }).catch(function () { clearTimeout(t); fallback(); });
  }));
});
