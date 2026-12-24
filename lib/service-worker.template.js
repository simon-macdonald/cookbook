// Written by the build from lib/service-worker.template.js.
const CACHE = "kitchen-__VERSION__";
const URLS = __URLS__;
const NETWORK_WAIT_MS = 2000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(URLS.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("kitchen-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Try the network briefly for fresh pages, then use the saved copy. The wait is
// capped because a weak signal leaves requests hanging instead of failing.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith(respond(request));
});

async function respond(request) {
  const saved = await caches.match(request, { ignoreSearch: true });
  if (!saved) return fetch(request);
  // These only change with a new build, which saves its own copies. Waiting would make the page flicker.
  if (["font", "image"].includes(request.destination)) return saved;
  try {
    const fresh = await fetch(request, { signal: AbortSignal.timeout(NETWORK_WAIT_MS) });
    return fresh.ok ? fresh : saved;
  } catch {
    return saved;
  }
}
