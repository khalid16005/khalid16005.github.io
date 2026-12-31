import test from "node:test";
import assert from "node:assert/strict";
import { steady, tuner, guard } from "../hand/steady.js";
import { surface } from "../hand/plane.js";
const q = [[0.13, 0.3], [0.85, 0.32], [0.96, 0.79], [0.06, 0.7]];
function noise(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2; }
test("a still table: the board jitters far less than the measurement", () => {
  const f = steady(), r = noise(7), raw = [], out = [];
  for (let i = 0; i < 200; i++) { const m = q.map(([x, y]) => [x + r() * 0.003, y + r() * 0.003]), o = f.push(m, i * 90); if (i > 20) { raw.push(m[0][0]); out.push(o[0][0]); } }
  const sd = (a) => { const m = a.reduce((x, y) => x + y) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length); };
  console.log("  jitter before", (sd(raw) * 932).toFixed(2), "px, after", (sd(out) * 932).toFixed(2), "px");
  assert.ok(sd(out) < sd(raw) * 0.5); assert.ok(Math.abs(out.at(-1) - q[0][0]) < 0.002);
});
test("a moving phone: the board follows without lagging behind", () => {
  const f = steady(); let o;
  for (let i = 0; i < 40; i++) o = f.push(q.map(([x, y]) => [x + i * 0.012, y]), i * 90);
  assert.ok(q[0][0] + 39 * 0.012 - o[0][0] < 0.012);
});
test("resting hands, dragged neighbours and flying hands do not type", () => {
  const F = (t) => t.map((travel, finger) => ({ hand: 0, finger, travel }));
  const hit = (finger, travel) => ({ hand: 0, finger, key: "k" + finger, travel });
  let g = guard();
  assert.equal(g([hit(1, 0.2)], F([0.02, 0.2, 0.06, 0.03, 0.02]), [[0.5, 0.8]], 0).length, 1);
  assert.equal(g([hit(2, 0.21)], F([0.02, 0.1, 0.21, 0.03, 0.02]), [[0.5, 0.8]], 50).length, 0, "neighbour");
  assert.equal(g([hit(2, 0.21)], F([0.02, 0.05, 0.21, 0.03, 0.02]), [[0.5, 0.8]], 250).length, 1, "a later real press");
  g = guard(); assert.equal(g([hit(1, 0.2), hit(2, 0.19)], F([0.1, 0.2, 0.19, 0.18, 0.18]), [[0.5, 0.8]], 0).length, 0, "resting");
  g = guard(); g([], F([0, 0, 0, 0, 0]), [[0.3, 0.8]], 0); assert.equal(g([hit(1, 0.2)], F([0, 0.2, 0, 0, 0]), [[0.4, 0.8]], 40).length, 0, "flying");
});
test("the tap depth adapts to the person, within limits", () => {
  const base = 0.14, soft = tuner(), hard = tuner();
  for (let i = 0; i < 12; i++) { soft.peak(0.17); hard.peak(0.34); }
  assert.ok(soft.threshold(base) < base); assert.ok(hard.threshold(base) > base); assert.ok(hard.threshold(base) <= base * 1.31);
  const t = tuner(); t.hit(0); t.erase(500); assert.ok(t.threshold(base) > base);
});
test("the table is found again after a big jump", () => {
  const w = 256, h = 150, a = new Uint8Array(w * h), b = new Uint8Array(w * h), r = noise(5);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = 128 + 120 * r();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b[y * w + x] = x >= 32 && y >= 6 ? a[(y - 6) * w + x - 32] : 128;
  const t = surface(a, w, h, q); let got = null, n = 0;
  while (!got && n++ < 8) got = t.track(b);
  assert.ok(got, "never found"); assert.ok(Math.abs(got[0][0] - q[0][0] - 32 / w) < 0.01);
});
