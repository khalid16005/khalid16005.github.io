// Kestrel V42 device care: what the browser really supports, crash memory, and freeing resources.
export async function probe(nav = navigator, win = globalThis) {
  const r = { webgpu: false, f16: false, maxBufferMB: 0, webgl2: false, simd: false, threads: !!win.crossOriginIsolated, offscreen: typeof win.OffscreenCanvas === "function", memoryGB: nav.deviceMemory || null, cores: nav.hardwareConcurrency || null, standalone: !!(nav.standalone || win.matchMedia?.("(display-mode: standalone)").matches), online: nav.onLine !== false, persisted: null, freeGB: null };
  const ua = nav.userAgent || ""; r.ios = /iPhone|iPad/.test(ua) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1); const v = ua.match(/Version\/(\d+(?:\.\d+)?)/) || ua.match(/OS (\d+)[_.]/); r.version = v ? v[1] : "";
  if (nav.gpu) try { const a = await Promise.race([nav.gpu.requestAdapter(), new Promise((_, n) => setTimeout(() => n(Error("timeout")), 6000))]); if (a) { r.webgpu = true; r.f16 = a.features.has("shader-f16"); r.maxBufferMB = Math.round(a.limits.maxBufferSize / 1048576); r.bindingMB = Math.round(a.limits.maxStorageBufferBindingSize / 1048576); r.gpu = [a.info?.vendor, a.info?.architecture].filter(Boolean).join(" "); } } catch { /* stays false */ }
  try { const c = win.document.createElement("canvas"), g = c.getContext("webgl2"); if (g) { r.webgl2 = true; r.maxTexture = g.getParameter(g.MAX_TEXTURE_SIZE); g.getExtension("WEBGL_lose_context")?.loseContext(); } c.width = c.height = 0; } catch { /* stays false */ }
  try { r.simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { /* stays false */ }
  try { const e = await nav.storage.estimate(); r.freeGB = Math.max(0, (e.quota - e.usage) / 1e9); r.persisted = await nav.storage.persisted(); } catch { /* hidden in private browsing */ }
  return r;
}
// Which local model is a sensible first try. Safari never tells how much memory is left, so this is advice, not a promise.
export function advise(p, phone) {
  if (!p.webgpu) return { model: "kestrel-core", why: ["WebGPU is not available here, so Kestrel uses its CPU brain and tools.", "WebGPU здесь недоступен, поэтому работают встроенный мозг и инструменты на процессоре."] };
  if (p.bindingMB && p.bindingMB < 128) return { model: "kestrel-core", why: ["This GPU allows only small buffers.", "Графический чип разрешает только маленькие буферы."] };
  if (phone) return { model: "ultra-5.9", why: ["The smallest profile leaves the most free memory for Safari.", "Самый лёгкий профиль оставляет Safari больше свободной памяти."] };
  return { model: "ultra-5.9", why: ["Start here; larger models are optional.", "Начни с него, большие модели по желанию."] };
}
/* Crash memory. A heavy task leaves a mark; a mark that survives a page load means Safari killed the page during it. */
export function guard(store, now = Date.now) {
  const KEY = "v42live", LOG = "v42crash", old = store.get(KEY, null); let crash = null; store.set(KEY, null);
  if (old && old.op && now() - old.t < 6 * 3600e3) { crash = old.op; const log = [{ op: old.op, t: now() }, ...store.get(LOG, []).filter(x => now() - x.t < 7 * 864e5)].slice(0, 12); store.set(LOG, log); }
  const active = new Map(); let id = 0; const mark = () => store.set(KEY, active.size ? { op: [...active.values()].at(-1), t: now() } : null);
  return {
    crash,
    level: () => Math.min(2, store.get(LOG, []).filter(x => now() - x.t < 3 * 864e5).length), // 0 normal, 1 light, 2 lightest
    begin(op) { const k = ++id; active.set(k, op); mark(); return () => { if (active.delete(k)) mark(); }; },
    suspend() { store.set(KEY, null); }, resume: mark, reset() { store.set(LOG, []); }, log: () => store.get(LOG, [])
  };
}
// Canvas size for pictures: the largest one that this browser and its recent history allow.
export const artSize = (phone, level, wanted) => { const max = phone ? [1536, 1024, 768][level] : [2560, 2048, 1280][level]; return Math.min(wanted || (phone ? 1024 : 1280), max); };
export const pixelRatio = (phone, saver, level, dpr) => (level > 1 ? 1 : saver ? Math.min(dpr, 1.25) : phone ? Math.min(dpr, level ? 1.25 : 1.75) : Math.min(dpr, 2));
