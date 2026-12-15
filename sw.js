/* Privacy Check service worker — v9.
   HTML is NETWORK-FIRST: a cached page must never shadow a newer
   build (the stale-cache failure mode: the phone kept showing the
   previous version). Static assets are cache-first with background
   refresh. Live lookups (IP, DNS, geolocation APIs, fonts, globe
   borders) are cross-origin and always go to the network — a privacy
   report is never served stale. */
var CACHE = "privacy-check-v9";
var CORE = [
  "privacy-check.html",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png",
  "./observatory-a.webp",
  "./observatory-b.webp",
  "./observatory-arc.mp4"
];
self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return c.add(u).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});
self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE) return caches.delete(k); /* purge every old version */
      }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  if (e.request.headers.has("range")) return; /* video scrub seeks go natively */
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; /* network only */
  var isPage = e.request.mode === "navigate" ||
    /\.html?$/.test(url.pathname) || url.pathname.endsWith("/");
  if (isPage) {
    /* network-first: fresh build wins; cache only as offline fallback */
    e.respondWith(
      fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        return res;
      }).catch(function () {
        return caches.match(e.request, { ignoreSearch: true });
      })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
