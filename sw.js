// Kestrel offline helper: keeps the website on this device so it opens with no internet.
// The AI model itself is saved separately by the AI library, the first time it downloads.
const VERSION = "kestrel-site-v29";
const CORE = ["./v29/intelligence.js", "./v29/answer.js", "./v29/open.js", "./v29/evidence.js", "./v29/plan.js", "./v29/files.js", "./v29/ui.js", "./v29/research.js", "./v29/files-worker.js", "./v29/style.css", "./", "./index.html", "./icon.png", "./game-engine.js", "./three.min.js", "./model-maker.js", "./solver.js", "./ultra4.js", "./hand/orbit.js", "./hand/typing.js", "./hand/keyboard.css"];
// Saved too when possible, so hand control works offline (about 23 MB).
const EXTRA = ["./v29/pdf/pdf.min.mjs","./v29/pdf/pdf.worker.min.mjs","./hand/hand.js", "./hand/vision_bundle.mjs", "./hand/vision_wasm_internal.js", "./hand/vision_wasm_internal.wasm", "./hand/hand_landmarker.task", "./hand/face_landmarker.task", "./hand/see.js", "./hand/efficientnet_lite0.tflite", "./hand/efficientdet_lite0.tflite",
  "./ocr/tesseract.min.js", "./ocr/worker.min.js", "./ocr/core/tesseract-core-simd-lstm.wasm.js", "./ocr/lang/rus.traineddata.gz", "./ocr/lang/eng.traineddata.gz", "./export/USDZExporter.js", "./export/GLTFExporter.js", "./export/fflate.module.js"];
const LIB = "./web-llm.js";
const SAVE_HOSTS = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(async c => {
    await c.addAll(CORE);
    // Save the AI library right away, so offline mode works after the very first visit.
    try { await c.add(new Request(LIB, { cache: "no-cache" })); } catch (err) {}
    for (const f of EXTRA) { try { await c.add(new Request(f, { cache: "no-cache" })); } catch (err) {} }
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
  if (url.origin === location.origin && url.pathname.includes("/models/")) {
    if (url.pathname.endsWith(".bin")) e.respondWith(modelFile(req.url));
    return;
  }
  if (url.origin === location.origin) {
    if (req.mode === "navigate") {
      // Newest page when online, saved page when offline.
      e.respondWith(
        fetch(req.url, { cache: "no-store", credentials: "same-origin" }).then(res => {
          if (res.ok) { const copy=res.clone(); caches.open(VERSION).then(c => c.put("./index.html", copy)); }
          return res;
        }).catch(() => caches.match("./index.html"))
      );
    } else {
      // Newest file when online (cheap check with the server), saved copy when offline.
      e.respondWith(
        fetch(req.url, { cache: "no-cache" }).then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req.url.split("?")[0], copy)); }
          return res;
        }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match(req.url.split("?")[0])))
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
