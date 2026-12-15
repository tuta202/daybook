// Copies of the main screens stay on this device only and are deleted at sign-out.
const VERSION = "daybook-v2";
const PAGES = "daybook-screens-v2";
const STATIC = ["/offline", "/icon-192.png", "/icon-512.png"];
const SCREENS = ["/today", "/goals", "/review"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(STATIC)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== PAGES).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

// Saves a screen, and the scripts and styles it names: without them a saved page opens as an empty shell when there is no network.
async function keepScreen(path, forPages, forReading) {
  const html = await forReading.text();
  // A screen whose data could not be read still answers 200 (it is streamed): React marks the failed part with a $RX call.
  // Keeping it would replace the last good copy with the error page.
  if (html.includes('$RX("')) return;
  await (await caches.open(PAGES)).put(path, forPages);
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
  const files = await caches.open(VERSION);
  await Promise.all(
    assets.map(async (a) => {
      try {
        if (await files.match(a)) return;
        const res = await fetch(a);
        if (res.ok) await files.put(a, res);
      } catch {
        /* the page will still open; that file just is not saved */
      }
    }),
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // Signing out: forget the saved screens (the request itself goes on to the server as usual).
  if (url.pathname === "/auth/signout") event.waitUntil(caches.delete(PAGES));
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    const screen = SCREENS.includes(url.pathname);
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Keep the newest good copy of a main screen; a redirect (to the sign-in page) or an error is not worth keeping.
          if (screen && res.ok && !res.redirected) event.waitUntil(keepScreen(url.pathname, res.clone(), res.clone()));
          return res;
        })
        .catch(async () => (screen ? await caches.match(url.pathname, { cacheName: PAGES }) : undefined) || caches.match("/offline")),
    );
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|woff2?)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
        return res;
      })),
    );
  }
});
