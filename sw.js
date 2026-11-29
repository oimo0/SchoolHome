// Network-first for freshness; the cached shell remains available offline.
// A cache version change makes deploy-time asset upgrades predictable.
const CACHE_NAME = "schoolhome-static-v5";
const ASSETS = [
  "./", "./index.html", "./styles.css", "./experience.css", "./calm.css", "./curriculum.css", "./src/app.js",
  "./src/engine.js", "./src/curriculum.js", "./src/curriculum-core.js", "./src/curriculum-subjects.js", "./src/curriculum-shared.js", "./src/curriculum-catalog.js", "./src/content.js", "./src/math-bank.js", "./src/subject-bank.js", "./src/scratchpad.js", "./manifest.webmanifest", "./assets/icon.svg"
];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all([
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("schoolhome-") && key !== CACHE_NAME).map((key) => caches.delete(key)))),
    self.clients.claim()
  ]));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const inScope = new URL(request.url).pathname.startsWith(new URL(self.registration.scope).pathname);
  if (!inScope) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === "navigate") {
        const fallback = await caches.match("./index.html");
        if (fallback) return fallback;
      }
      return Response.error();
    }
  })());
});
