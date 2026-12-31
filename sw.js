// Kestrel offline helper: keeps the website on this device so it opens with no internet.
// The AI model itself is saved separately by the AI library, the first time it downloads.
const VERSION = "kestrel-site-v42";
const CORE = ["./v42/math/exact.mjs","./v42/math/expr.mjs","./v42/math/solve.mjs","./v42/math/calculus.mjs","./v42/math/words.mjs","./v42/math/index.mjs","./v42/mind.mjs","./v42/device.mjs","./v42/lab.mjs","./v42/edit-game.mjs","./v42/ui.css","./v42/models.js","./v42/art.js","./v42/games.js","./v39/ultra59.mjs","./v39/ui.css","./hand/inference.js","./hand/ar.js","./hand/plane.js","./hand/taps.js","./hand/level.js","./hand/cutout.js","./hand/flow.js","./hand/steady.js","./v29/intelligence.js", "./v29/answer.js", "./v29/open.js", "./v29/evidence.js", "./v29/plan.js", "./v29/files.js", "./v29/ui.js", "./v29/research.js", "./v29/files-worker.js", "./v29/style.css", "./", "./index.html", "./icon.png", "./kestrel-v31.svg", "./manifest.webmanifest", "./game-engine.js", "./three.min.js", "./model-maker.js", "./ultra4.js", "./hand/orbit.js", "./hand/typing.js", "./hand/keyboard.css", "./v37/ui.css", "./v37/ru.js", "./v37/brain.js", "./v37/knowledge.js", "./v37/store.js", "./v37/models.js", "./v37/art.js", "./v37/genres.js", "./v37/fonts/onest-latin-wght-normal.woff2", "./v37/fonts/onest-cyrillic-wght-normal.woff2", "./v37/fonts/unbounded-latin-wght-normal.woff2", "./v37/fonts/unbounded-cyrillic-wght-normal.woff2",
  "./katex/katex.min.js", "./katex/katex.min.css", "./katex/fonts/KaTeX_Main-Regular.woff2", "./katex/fonts/KaTeX_Main-Bold.woff2", "./katex/fonts/KaTeX_Math-Italic.woff2", "./katex/fonts/KaTeX_Size1-Regular.woff2", "./katex/fonts/KaTeX_Size2-Regular.woff2", "./katex/fonts/KaTeX_Size3-Regular.woff2", "./katex/fonts/KaTeX_AMS-Regular.woff2"];
// Saved too when possible, so hand control works offline (about 23 MB).
const EXTRA = ["./v29/pdf/pdf.min.mjs","./v29/pdf/pdf.worker.min.mjs","./hand/hand.js", "./hand/vision_bundle.mjs", "./hand/vision_wasm_internal.js", "./hand/vision_wasm_internal.wasm", "./hand/hand_landmarker.task", "./hand/face_landmarker.task", "./hand/see.js", "./hand/efficientnet_lite0.tflite", "./hand/efficientdet_lite0.tflite",
  "./ocr/tesseract.min.js", "./ocr/worker.min.js", "./ocr/core/tesseract-core-simd-lstm.wasm.js", "./ocr/lang/rus.traineddata.gz", "./ocr/lang/eng.traineddata.gz", "./export/USDZExporter.js", "./export/GLTFExporter.js", "./export/fflate.module.js"];
const LIB = "./web-llm.js";
const SAVE_HOSTS = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(async c => {
    // "reload" skips the browser's own cache, so an update never stores an old page next to new files.
    await c.addAll(CORE.map(u => new Request(u, { cache: "reload" })));
    // Large AI, vision, OCR and export assets are cached when first used, not during install.
    // This lets Safari activate the download helper quickly and saves mobile data.
  }).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(async keys => {
      const current = await caches.open(VERSION);
      // Preserve already downloaded optional assets from older versions without re-downloading.
      for (const key of keys.filter(k => k.startsWith("kestrel-site-") && k !== VERSION)) {
        const previous = await caches.open(key);
        for (const asset of [LIB, ...EXTRA]) {
          try { const hit = await previous.match(asset, {ignoreSearch:true}); if(hit && !(await current.match(asset, {ignoreSearch:true}))) await current.put(asset, hit); } catch {}
        }
        await caches.delete(key);
      }
      await self.clients.claim();
    })
  );
});

// One version, one set of files. The page and its files come from the device at once, with no network wait,
// and are refreshed quietly in the background. A new version arrives as a new sw.js; then the page offers a reload.
const versionOf = html => (html.match(/APP_VERSION="(\d+)"/) || [])[1];
const MINE = VERSION.replace(/^.*-v/, "");
const plainURL = u => u.split(/[?#]/)[0];
async function page(e) {
  const path = new URL(e.request.url).pathname, root = path === new URL("./", location.href).pathname || /\/index\.html$/.test(path);
  if (!root) return fetch(e.request).catch(() => Response.error());
  const cache = await caches.open(VERSION), saved = await cache.match("./index.html");
  const net = fetch(plainURL(e.request.url), { cache: "no-cache", credentials: "same-origin" }).then(async res => {
    if (res.ok) { const copy = res.clone(); if (versionOf(await res.clone().text()) === MINE) await cache.put("./index.html", copy); else await self.registration.update().catch(() => {}); }
    return res;
  });
  if (saved) { e.waitUntil(net.catch(() => {})); return saved; }
  return net.catch(() => new Response("Kestrel is offline and has not been saved on this device yet.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }));
}
async function asset(e) {
  const key = plainURL(e.request.url), cache = await caches.open(VERSION), refresh = () => fetch(key, { cache: "no-cache" }).then(res => { if (res.ok && res.status === 200) { const copy = res.clone(); e.waitUntil(cache.put(key, copy).catch(() => {})); } return res; });
  const hit = await cache.match(key, { ignoreSearch: true });
  if (hit) { if (!BIG.test(key)) e.waitUntil(refresh().catch(() => {})); return hit; }
  return refresh();
}
const BIG = /\.(?:wasm|task|tflite|gz|woff2)$|web-llm\.js$|three\.min\.js$|vision_|tesseract|pdf\.worker/;

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);

  // Model files are big: the AI library saves them itself, so don't save a second copy here.
  if (url.origin === location.origin && url.pathname.includes("/models/")) {
    if (url.pathname.endsWith(".bin")) e.respondWith(modelFile(req.url));
    return;
  }
  if (url.origin === location.origin) {
    if (url.pathname.startsWith("/api/")) return;
    e.respondWith(req.mode === "navigate" ? page(e) : asset(e));
    return;
  }
  // Fonts and the AI library: saved the first time, then used from this device.
  if (SAVE_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === "opaque") { const copy=res.clone(); e.waitUntil(caches.open(VERSION).then(c => c.put(req, copy)).catch(()=>{})); }
        return res;
      }))
    );
  }
  // Everything else (the AI model download) is handled by the AI library's own storage.
});

// GitHub allows at most 100 MB per file, so big model files are stored in parts.
// When the AI library asks for such a file, join the parts into one download.
async function modelFile(u) {
  const plain = await fetch(u);
  if (plain.status !== 404) return plain;
  const listRes = await fetch(u + ".parts.json", { cache: "no-cache" });
  if (!listRes.ok) return plain;
  const info = await listRes.json();
  const base = u.slice(0, u.lastIndexOf("/") + 1);
  const body = new ReadableStream({
    async start(ctrl) {
      try {
        for (const p of info.parts) {
          const r = await fetch(base + p);
          if (!r.ok) throw new Error("Missing model part " + p);
          const rd = r.body.getReader();
          for (;;) { const { done, value } = await rd.read(); if (done) break; ctrl.enqueue(value); }
        }
        ctrl.close();
      } catch (err) { ctrl.error(err); }
    }
  });
  return new Response(body, { status: 200, headers: { "Content-Type": "application/octet-stream", "Content-Length": String(info.size) } });
}
