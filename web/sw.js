/* Service worker mínimo: permite instalar a app e abrir sem rede (shell em cache). */
const CACHE = "filiperemoto-v2";
const SHELL = [
  "./",
  "index.html",
  "agente.html",
  "css/app.css",
  "css/agente.css",
  "js/app.js",
  "js/peer.js",
  "js/agente.js",
  "vendor/peerjs.min.js",
  "manifest.webmanifest",
  "icons/icon.svg"
];

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;

  // navegação: rede primeiro, cache como recurso
  if (req.mode === "navigate") {
    ev.respondWith(fetch(req).catch(() => caches.match("index.html")));
    return;
  }

  ev.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => hit))
  );
});
