import test from "node:test";
import assert from "node:assert/strict";
import { runMaths, toNumber, runModel } from "../v42/lab.mjs";
test("the live maths benchmark is random and solved", async () => { const rows = await runMaths(40); for (const r of rows) assert.equal(r.ok, r.n, r.id + " " + r.miss.join(" | ")); });
test("answers are read without the engine", () => { assert.ok(Math.abs(toNumber("(1 + √5)/2") - 1.618033988) < 1e-8); assert.equal(toNumber("30/143"), 30 / 143); assert.ok(Math.abs(toNumber("2√3") - 3.4641016) < 1e-6); });
test("a model that answers wrongly gets a low score", async () => { const engine = { chat: { completions: { create: async function* () { yield { choices: [{ delta: { content: "I do not know." }, finish_reason: "stop" }] }; } } } }; const r = await runModel(engine); assert.equal(r.ok, 0); assert.equal(r.n, 8); });
