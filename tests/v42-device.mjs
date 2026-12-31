import test from "node:test";
import assert from "node:assert/strict";
import { guard, artSize, advise, pixelRatio } from "../v42/device.mjs";
const mem = () => { const m = {}; return { get: (k, d) => (m[k] == null ? d : JSON.parse(m[k])), set: (k, v) => { m[k] = JSON.stringify(v); } }; };
test("a page that died during heavy work is remembered", () => { const s = mem(), a = guard(s); assert.equal(a.crash, null); a.begin("game"); const b = guard(s); assert.equal(b.crash, "game"); assert.equal(b.level(), 1); const c = guard(s); assert.equal(c.crash, null); c.begin("art"); assert.equal(guard(s).level(), 2); });
test("finished and hidden work is not a crash", () => { const s = mem(), a = guard(s), end = a.begin("art"); end(); assert.equal(guard(s).crash, null); const b = guard(s); b.begin("game"); b.suspend(); assert.equal(guard(s).crash, null); });
test("sizes shrink after crashes", () => { assert.ok(artSize(true, 0) > artSize(true, 2)); assert.equal(artSize(true, 0, 9999), 1536); assert.equal(pixelRatio(true, false, 2, 3), 1); });
test("advice without WebGPU is the CPU brain", () => { assert.equal(advise({ webgpu: false }, true).model, "kestrel-core"); assert.equal(advise({ webgpu: true, bindingMB: 1024 }, true).model, "ultra-5.9"); });
