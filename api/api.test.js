import test from "node:test";
import assert from "node:assert/strict";
import { target, html } from "./reader.js";
import { server } from "./server.js";

test("Reader requires public DNS, rejects nonstandard authority and mixed results", async () => {
  const resolver = async () => [{ address: "93.184.216.34", family: 4 }];
  for (const s of [
    "file:///etc/hosts",
    "http://[::1]/",
    "http://127.1/",
    "https://example.org:8080",
    "http://user@example.com",
    "http://endpoint.internal",
  ])
    await assert.rejects(target(s, resolver));
  for (const address of [
    "127.0.0.1",
    "169.254.169.254",
    "10.1.1.1",
    "192.168.0.234",
    "0.0.0.0",
    "100.64.9.9",
  ])
    await assert.rejects(
      target("https://example.org", async () => [
        ...(await resolver()),
        { address, family: 4 },
      ]),
    );
  assert.equal(
    (await target("https://example.org", resolver)).address,
    "93.184.216.34",
  );
});
test("HTML extraction strips hidden data", () => {
  const r = html(
    Buffer.from(
      "<title>T</title><nav>ignore</nav><main><script>hidden</script><p>" +
        "public ".repeat(20) +
        "</p></main>",
    ),
    new URL("https://example.org"),
  );
  assert.equal(r.title, "T");
  assert.doesNotMatch(r.text, /hidden|ignore/);
});
test("CORS, request limits, Brave auth and paid model restrictions", async (t) => {
  process.env.QUOTA_FILE = ":memory:";
  process.env.BRAVE_API_KEY = "invalid-test";
  process.env.BRAVE_PER_DAY = "1";
  process.env.OPENROUTER_API_KEY = "invalid-test";
  const client = globalThis.fetch;
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 401 }),
  );
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const call = (route, body, origin = "https://khalid16005.github.io") =>
    client("http://127.0.0.1:" + server.address().port + "/api/" + route, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => r.status);
  assert.equal(await call("search", {}, "https://unknown.example"), 403);
  assert.equal(
    await call("research", { queries: Array(4).fill("topic") }),
    400,
  );
  assert.equal(await call("search", { q: "topic", brave: true }), 502);
  assert.equal(await call("search", { q: "topic", brave: true }), 429);
  assert.equal(await call("chat", { model: "test/paid" }), 403);
  assert.equal(
    await call("chat", {
      model: "org/free:free",
      messages: [{ role: "user", content: "hello" }],
    }),
    401,
  );
});
