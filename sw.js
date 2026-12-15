// Kestrel offline helper: keeps the website on this device so it opens with no internet.
// The AI model itself is saved separately by the AI library, the first time it downloads.
const VERSION = "kestrel-site-v5";
const CORE = ["./", "./index.html", "./icon.png", "./game-engine.js", "./three.min.js"];
const LIB = "./web-llm.js";
const SAVE_HOSTS = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(async c => {
    await c.addAll(CORE);
    // Save the AI library right away, so offline mode works after the very first visit.
    try { await c.add(new Request(LIB, { cache: "no-cache" })); } catch (err) {}
  }).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("kestrel-site-") && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Model files are big: the AI library saves them itself, so don't save a second copy here.
  if (url.origin === location.origin && url.pathname.includes("/models/")) return;
  if (url.origin === location.origin) {
    if (req.mode === "navigate") {
      // Newest page when online, saved page when offline.
      e.respondWith(
        fetch(req.url, { cache: "no-store", credentials: "same-origin" }).then(res => {
          if (res.ok) caches.open(VERSION).then(c => c.put("./index.html", res.clone()));
          return res;
        }).catch(() => caches.match("./index.html"))
      );
    } else {
      e.respondWith(
        caches.match(req, { ignoreSearch: true }).then(hit => {
          const net = fetch(req.url, { cache: "no-cache" }).then(res => {
            if (res.ok) caches.open(VERSION).then(c => c.put(req, res.clone()));
            return res;
          }).catch(() => hit);
          return hit || net;
        })
      );
    }
    return;
  }

  // Fonts and the AI library: saved the first time, then used from this device.
  if (SAVE_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === "opaque") caches.open(VERSION).then(c => c.put(req, res.clone()));
        return res;
      }))
    );
  }
  // Everything else (the AI model download) is handled by the AI library's own storage.
});
