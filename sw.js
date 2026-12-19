// Offline support. The app files are checked online first, so an update shows on the next
// visit. Voice clips never change within one voice folder, so they are served from the cache.
const CACHE = "anglu-34a75ecba6";
const VOICE_CACHE = "anglu-voice";
const VOICE = "voice-be81809a77";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png",
  "pkg/english_learner.js", "pkg/english_learner_bg.wasm"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith("anglu-") && k !== CACHE && k !== VOICE_CACHE) await caches.delete(k);
    }
    // Drop clips from an older voice folder.
    const voice = await caches.open(VOICE_CACHE);
    for (const req of await voice.keys()) {
      if (!new URL(req.url).pathname.includes(`/${VOICE}/`)) await voice.delete(req);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.includes("/voice-")) {
    e.respondWith(caches.open(VOICE_CACHE).then(c => c.match(e.request).then(hit => hit ||
      fetch(e.request).then(r => {
        if (r.ok) c.put(e.request, r.clone());
        return r;
      }))));
    return;
  }
  e.respondWith(fetch(e.request)
    .then(r => {
      if (r.ok) {
        const copy = r.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return r;
    })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
