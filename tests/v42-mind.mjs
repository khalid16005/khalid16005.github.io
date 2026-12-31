import test from "node:test";
import assert from "node:assert/strict";
import { topic, isolate, arithmetic, inspect, tidy, repairHint } from "../v42/mind.mjs";
const U = content => ({ role: "user", content }), A = content => ({ role: "assistant", content });
test("new subjects are separated from earlier ones", () => {
  const past = [U("A box contains 6 red balls, 5 blue balls. Find the probability of two reds."), A("The probability is 3/11.")];
  for (const q of ["Solve x^2 - 5x + 6 = 0", "Who wrote War and Peace?", "Расскажи про чёрные дыры", "Write a short poem about the sea", "What is the capital of Australia?"]) assert.equal(isolate([...past, U(q)], q).history.length, 1, q);
  for (const q of ["Why?", "And with replacement?", "Explain it more simply", "А почему так?", "What about blue balls?", "Continue", "переведи это на английский", "Can you check that again?"]) assert.equal(isolate([...past, U(q)], q).history.length, 3, q);
  assert.equal(topic("hello", []).follow, false);
});
test("the same subject keeps its context", () => assert.ok(topic("How heavy are neutron stars compared with black holes?", [U("Tell me about black holes"), A("Black holes are what is left of massive stars. Neutron stars are smaller.")]).follow));
test("false calculations are found, true ones are not", () => {
  assert.equal(arithmetic("So 17 * 24 = 408 and 1/3 + 1/6 = 1/2. Also 10 / 3 ≈ 3.33 and 2^10 = 1024, 15% ").bad.length, 0);
  const r = arithmetic("First 17 × 24 = 398. Then $\\frac{3}{4} + \\frac{1}{8} = \\frac{7}{8}$, and 12 + 30 = 41."); assert.deepEqual(r.bad.map(b => b.right), ["408", "42"]);
  assert.equal(arithmetic("In 2020-2021 = nothing. x = 5. f(2) = 7").bad.length, 0);
});
test("unfinished, repeated, foreign and contradictory answers", () => {
  assert.ok(inspect("q", "Photosynthesis is the process by which plants turn light into food, and it happens in the chloroplasts of the").issues.includes("unfinished"));
  assert.ok(inspect("q", "Here is code:\n```js\nlet a=1").issues.includes("unfinished"));
  assert.ok(inspect("q", "The sky is blue because of light. ".repeat(6)).issues.includes("repeats"));
  assert.ok(inspect("Почему небо синее?", "The sky is blue because short wavelengths scatter more strongly in the air.", { ru: true }).issues.includes("language"));
  assert.ok(inspect("q", "The answer is 12. We check again. Final answer: 14.").issues.includes("contradiction"));
  assert.ok(inspect("q", "The sky looks blue because air scatters short waves more strongly.").ok);
  assert.match(repairHint(inspect("q", "12 + 30 = 41"), false), /12 \+ 30 = 42/);
});
test("tidy removes repeated sentences and keeps code", () => { assert.equal(tidy("Water boils at 100 degrees. Water boils at 100 degrees. That is at sea level."), "Water boils at 100 degrees. That is at sea level."); const c = "```\na();\na();\n```"; assert.equal(tidy(c), c); });
