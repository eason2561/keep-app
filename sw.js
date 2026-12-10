// Caches the app shell so it opens offline. Notes always come from api.github.com
// (never cached here); the app keeps its own copy and an outbox of unsynced edits.
const VERSION = "keep-v17"; // keep in step with APP_VERSION in js/app.js
const SHELL = [
  "./", "index.html", "styles.css", "manifest.webmanifest", "icon.svg", "icon-192.png",
  "js/app.js", "js/github.js", "js/shared-auth.js", "js/store.js", "js/notes.js", "js/icons.js",
  "vendor/js-yaml.min.js",
];

self.addEventListener("install", (e) => {
  // cache: "reload" so a new version never installs files from the browser's HTTP cache.
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Cache first: the app opens without waiting on the network (network-first made every open wait
// on a round trip per file, and on a weak signal for the timeout). The cache only ever holds one
// version's files, installed together, so old and new files never mix. A new VERSION is found by
// the browser's own check of sw.js and used from the next open, which is why every app change
// bumps VERSION. Anything not in the shell is fetched and kept.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match("index.html"))),
  );
});
