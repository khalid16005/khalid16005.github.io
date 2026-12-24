import test from "node:test";
import assert from "node:assert/strict";
import { fit, map, unit, valid, cover, css, surface } from "../hand/plane.js";
import { fingers, layout, lookup, suggestions } from "../hand/taps.js";
const q = [
  [0.13, 0.3],
  [0.85, 0.32],
  [0.96, 0.79],
  [0.06, 0.7],
];
test("Perspective, inverse hit targets, CSS projection and rear camera crop", () => {
  assert.ok(valid(q));
  assert.equal(valid([q[0], q[2], q[1], q[3]]), false);
  const forward = fit(unit, q),
    inverse = fit(q, unit),
    keys = layout([["a", "b"]]);
  const matrix = css(q, 932, 430).slice(9, -1).split(",").map(Number);
  for (const key of keys) {
    const x = key.x + 30,
      y = key.y + 30,
      pt = map(forward, [x / 1200, y / 500]);
    assert.equal(lookup(keys, inverse, pt), key.key);
    const z = x * matrix[3] + y * matrix[7] + 1;
    assert.ok(
      Math.abs((x * matrix[0] + y * matrix[4] + matrix[12]) / z - pt[0] * 932) <
        1e-6,
    );
  }
  assert.deepEqual(cover({ x: 0.25, y: 0.5 }, 800, 400, 800, 400), [0.25, 0.5]);
  assert.equal(cover({ x: 0, y: 0.5 }, 400, 400, 800, 400)[0], -0.5);
});
test("Surface follows translated texture, freezes on obstruction and reacquires original", () => {
  const w = 256,
    h = 150,
    a = new Uint8Array(w * h),
    b = new Uint8Array(a.length);
  let seed = 5;
  for (let i = 0; i < a.length; i++) {
    seed = (seed * 16807) % 2147483647;
    a[i] = seed % 256;
    b[i + w * 4 + 5] = a[i];
  }
  const tracker = surface(a, w, h, q);
  assert.ok(tracker.count >= 9);
  const moved = tracker.track(b);
  assert.ok(Math.abs(moved[1][0] - q[1][0] - 5 / w) < 0.001);
  assert.equal(tracker.track(new Uint8Array(a.length)), null);
  assert.ok(tracker.track(a));
  assert.equal(surface(new Uint8Array(a.length), w, h, q).count, 0);
});
function hand(x, active = []) {
  return Array.from({ length: 21 }, (_, i) => ({
    x: x + Math.floor((i - 1) / 4) * 0.03,
    y: i === 0 ? 0.8 : 0.6 - (i % 4) * 0.015,
    z: active.includes(i) ? 0.055 : 0,
  }));
}
test("Both hands, all fingers, order changes, debounce, lift and tracking gap", () => {
  const read = fingers();
  const run = (time, a = [], b = [], swap = false) => {
    const hands = [hand(0.25, a), hand(0.7, b)];
    return read(swap ? hands.reverse() : hands, time, 0.12)
      .filter((s) => s.hit)
      .map((s) => s.id);
  };
  assert.deepEqual(run(0), []);
  run(55);
  assert.deepEqual(run(110, [4, 12, 16], [8, 20], true), [0, 2, 3, 6, 9]);
  assert.deepEqual(run(180, [4, 12, 16], [8, 20]), []);
  run(260);
  run(310);
  assert.deepEqual(run(390, [8, 20], [4, 12, 16]), [1, 4, 5, 7, 8]);
  read([], 420, 0.12);
  assert.deepEqual(run(510, [8]), []);
});
test("Suggestions and single-letter correction", () => {
  assert.ok(suggestions("hel").includes("hello"));
  assert.ok(suggestions("hellp", true).includes("hello"));
});
test("The board lies flat: straight above it is a rectangle, tilted it narrows away, sideways works", async () => {
  const { flat, upVector, facing } = await import("../hand/level.js");
  const view = { width: 844, height: 390, videoWidth: 640, videoHeight: 480 };
  const wide = (q, a, b) => Math.hypot((q[a][0] - q[b][0]) * 844, (q[a][1] - q[b][1]) * 390);
  let up = upVector(0, 0, 90);
  assert.ok(Math.abs(facing(up) - 1) < 1e-9);
  let b = flat(up, view);
  assert.ok(valid(b));
  assert.ok(Math.abs(wide(b, 0, 1) - wide(b, 2, 3)) < 0.01);
  assert.ok(Math.abs(wide(b, 0, 1) / wide(b, 1, 2) - 2.4) < 0.01);
  // Phone on its side, leaning back: the far edge is shorter.
  up = upVector(0, -40, 90);
  assert.ok(up[1] > 0.6);
  b = flat(up, view);
  assert.ok(valid(b) && wide(b, 0, 1) < wide(b, 2, 3) * 0.9);
  assert.ok(upVector(0, 40, 270)[1] > 0.6);
  assert.ok(upVector(40, 0, 0)[1] > 0.6);
  for (const s of [0.6, 1]) assert.ok(flat(upVector(89, 0, 0), view, { scale: s })?.every((p) => p.every(Number.isFinite)));
});
