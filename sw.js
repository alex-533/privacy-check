/* Privacy Check service worker.
   Caches the app shell (page + manifest + icons) so the installed app
   opens offline. Live lookups (IP, DNS, geolocation APIs, fonts, globe
   borders) are cross-origin and always go to the network — a privacy
   report is never served stale. */
var CACHE = "privacy-check-v8";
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
    caches.open(CACHE).then(function (c) { return c.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
  );
});
self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  if (e.request.headers.has("range")) return; /* video scrub seeks go to network/cache natively */
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; /* network only */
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
