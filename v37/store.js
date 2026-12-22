// Kestrel V37 chat storage. Chats live in IndexedDB (room for thousands, with pictures).
// localStorage keeps only a light copy of the newest chats, so the page opens instantly.
const NAME = "kestrel-v37", STORE = "chats";
let db = null, opening = null; const known = new Set(), sigs = new Map();
function open() {
  return opening ??= new Promise(res => {
    try { const q = indexedDB.open(NAME, 1); q.onupgradeneeded = () => { if (!q.result.objectStoreNames.contains(STORE)) q.result.createObjectStore(STORE, { keyPath: "id" }); }; q.onsuccess = () => { db = q.result; db.onversionchange = () => { db.close(); db = null; opening = null; }; res(db); }; q.onerror = () => res(null); q.onblocked = () => res(null); } catch { res(null); }
  });
}
const run = (mode, fn) => new Promise((res, rej) => { try { const tx = db.transaction(STORE, mode), out = fn(tx.objectStore(STORE)); tx.oncomplete = () => res(out && out.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || Error("aborted")); } catch (e) { rej(e); } });
export const lite = c => ({ ...c, msgs: c.msgs.map(m => { const o = { ...m }; delete o.streaming; for (const k of ["images", "cards"]) if (o[k]) o[k] = o[k].map(i => { const q = { ...i }; for (const f of ["src", "thumb"]) if (String(q[f] || "").startsWith("data:")) { q[f] = ""; q.stored = true; } return q; }); return o; }) });
// A light copy that is newer than the stored chat wins, but its pictures come back from the stored one.
export function merge(light, full) {
  const map = new Map(full.map(c => [c.id, c])); for (const c of light) { const f = map.get(c.id); if (!f) { map.set(c.id, c); continue; } if ((c.updated || 0) > (f.updated || 0)) { const msgs = c.msgs.map((m, i) => { const o = f.msgs[i]; if (!o || o.role !== m.role) return m; const q = { ...m }; for (const k of ["images", "cards"]) if (q[k] && o[k]) q[k] = q[k].map((x, j) => x.stored && o[k][j] ? o[k][j] : x); return q; }); map.set(c.id, { ...c, msgs }); } } return [...map.values()];
}
const sig = c => c.updated + "|" + c.msgs.length + "|" + !!c.pinned + "|" + c.title + "|" + (c.docs ? c.docs.length : 0);
export async function loadChats(light) { await open(); if (!db) return null; const full = (await run("readonly", s => s.getAll())) || []; for (const c of full) { known.add(c.id); sigs.set(c.id, sig(c)); } return merge(light, full); }
export const ready = () => !!db;
export async function saveChats(chats, current) {
  if (!db) return false; const live = new Set(chats.map(c => c.id)), put = chats.filter(c => c.id === current || sigs.get(c.id) !== sig(c)), drop = [...known].filter(id => !live.has(id)); if (!put.length && !drop.length) return true;
  await run("readwrite", s => { for (const c of put) s.put(JSON.parse(JSON.stringify(c, (k, v) => k === "streaming" ? undefined : v))); for (const id of drop) s.delete(id); }); for (const c of put) { known.add(c.id); sigs.set(c.id, sig(c)); } for (const id of drop) { known.delete(id); sigs.delete(id); } return true;
}
export async function replaceAll(chats) { await open(); if (!db) return false; await run("readwrite", s => { s.clear(); for (const c of chats) s.put(c); }); return true; }
export function destroy() { return new Promise(r => { try { if (db) db.close(); const q = indexedDB.deleteDatabase(NAME); q.onsuccess = q.onerror = q.onblocked = () => r(); setTimeout(r, 1500); } catch { r(); } }); }
