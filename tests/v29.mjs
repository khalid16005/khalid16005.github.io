import test from "node:test";
import assert from "node:assert/strict";
import { factPlan, authorTopic, queries, cityName } from "../v29/plan.js";
import { rank, recall, validate, safeURL, compact } from "../v29/evidence.js";
import { collect } from "../v29/research.js";
import { researchAnswer } from "../v29/answer.js";
import { serverOrigin } from "../v29/ui.js";
import { excerpts } from "../v29/files.js";

const prompts = [
  ["Кто такой Пушкин?", "search", "Пушкин"],
  ["А что написал Лев Толстой?", "search", "Лев Толстой"],
  ["А когда он родился?", "search", "Лев Толстой"],
  ["Какие сегодня главные новости науки?", "search", "науки"],
  ["Какая завтра погода в Москве?", "weather", "Москве"],
  ["Найди последнюю стабильную версию Python", "search", "Python"],
  [
    "Сравни два последних поколения iPhone по официальным источникам",
    "search",
    "iPhone",
  ],
  [
    "Прочитай сайт https://www.nasa.gov/ и расскажи, что там нового",
    "read",
    "nasa.gov",
  ],
  ["Найди три независимых источника и сравни их", "research", "nasa.gov"],
  ["Объясни фотосинтез простыми словами", "local"],
  ["Перепроверь свой предыдущий ответ", "search", "фотосинтез"],
];
const hist = prompts.map(([content]) => ({ role: "user", content }));
prompts.forEach(([q, kind, word], i) =>
  test(q, () => {
    const plan = factPlan(q, hist.slice(0, i));
    assert.equal(plan.kind, kind);
    if (word) assert.ok(plan.q.includes(word), plan.q);
    if (i === 2) assert.doesNotMatch(plan.q, /Пушкин/);
    if (i === 4) assert.equal(plan.city, "Москва");
    if (i === 6) assert.equal(plan.official, true);
    if (i === 7) assert.deepEqual(plan.urls, ["https://www.nasa.gov/"]);
    if (i === 8) assert.equal(queries(plan).length, 3);
    if (i === 10) assert.equal(plan.recheck, true);
  }),
);
test("Explicit subject, corrections, English, mode switches", () => {
  assert.equal(
    authorTopic("Нет, я имел в виду Джорджа Оруэлла", hist),
    "Джорджа Оруэлла",
  );
  assert.equal(
    authorTopic("When was she born?", [
      { role: "user", content: "Who was Ada Lovelace?" },
    ]),
    "Ada Lovelace",
  );
  assert.equal(cityName("weather in London tomorrow"), "London");
  assert.equal(factPlan("А когда он родился?").kind, "clarify");
  assert.equal(
    factPlan("Найди три независимых источника и сравни их").kind,
    "clarify",
  );
  assert.equal(factPlan("/search sky", [], { mode: "off" }).kind, "off");
  assert.equal(factPlan("sunflower", [], { mode: "on" }).kind, "search");
  assert.equal(factPlan("курс USD EUR").kind, "currency");
  assert.equal(factPlan("сравни", [], { files: true }).kind, "files");
});
test("Drop unsafe links, duplicates, outdated news and unsupported numbers", () => {
  assert.equal(safeURL("javascript:alert(1)"), "");
  assert.throws(() => serverOrigin("http://bad.example"));
  const src = {
    title: "Green apples",
    text: "Green apples grow on trees",
    url: "https://example.org/a",
  };
  const plan = factPlan("/search apples");
  assert.equal(
    rank(
      [
        src,
        { ...src, url: src.url + "?utm_id=2" },
        { ...src, title: "X", text: "Y", url: "https://other.example" },
      ],
      plan,
    ).length,
    1,
  );
  assert.equal(
    rank([{ ...src, date: "2015-10-12" }, src], { ...plan, news: true }).length,
    0,
  );
  const rows = compact([src], "apple", 200, (s) => s.length);
  assert.ok(validate("Green apples grow on trees [1]", rows));
  for (const line of [
    "Green apples [2]",
    "Green apples 98 [1]",
    "Green apples",
    "Green apples https://lie.com [1]",
    "Not supported [1]",
  ])
    assert.equal(validate(line, rows), false);
});
test("Recall preferences by meaning and retrieve named PDF page", () => {
  assert.equal(
    recall("favorite car", ["любимый автомобиль — синий", "red cup"])[0],
    "любимый автомобиль — синий",
  );
  const doc = { name: "notes.pdf", pages: ["alpha", "beta"] };
  assert.match(excerpts([doc], "beta")[0].title, /p\. 2/);
});
const opts = () => ({
  api: "https://api.example",
  signal: new AbortController().signal,
  status() {},
  nocache: true,
});
test("Budget, cancellation, query refinement, failure, no key and no results", async (t) => {
  let sent = [];
  const f = t.mock.method(globalThis, "fetch", async (url, params) => {
    sent.push([url, params.body]);
    return Response.json(
      url.startsWith("https://api.example")
        ? { groups: [[]] }
        : { query: { pages: [] } },
    );
  });
  const p = factPlan("/research sea level");
  const empty = await collect(p, opts());
  assert.equal(empty.items.length, 0);
  assert.equal(empty.used.length, 4);
  assert.ok(sent.some(([url]) => url.endsWith("/api/research")));
  assert.ok(sent.some(([url]) => url.endsWith("/api/search")));
  f.mock.mockImplementation(async (url) =>
    url.startsWith("https://api.example")
      ? new Response(null, { status: 401 })
      : Response.json({
          query: {
            pages: [
              { title: "sea level", extract: "sea level rise", pageid: 1 },
            ],
          },
        }),
  );
  const result = await collect(p, { ...opts(), brave: true });
  assert.match(result.warnings.join(" "), /401/);
  assert.equal(result.items.length, 1);
  const ctrl = new AbortController();
  f.mock.mockImplementation(async () => {
    ctrl.abort();
    throw Error("abort");
  });
  await assert.rejects(collect(p, { ...opts(), signal: ctrl.signal }), {
    name: "AbortError",
  });
});
test("Stream grounded synthesis and discard fabricated citations", async () => {
  const plan = factPlan("read", [], { files: true });
  for (const n of [1, 9]) {
    const ai = {},
      eng = {
        chat: {
          completions: {
            create: async function* () {
              yield {
                choices: [{ delta: { content: "Green apples [" + n + "]" } }],
              };
            },
          },
        },
      };
    await researchAnswer(plan, ai, {
      ...opts(),
      eng,
      windowSize: 2048,
      model: "test",
      estimate: (s) => s.length / 2,
      answer: (s) => s,
      docs: [{ title: "a", text: "Green apples", kind: "File" }],
    });
    assert.equal(ai.refs.length, 1);
    if (n === 1) assert.equal(ai.content, "Green apples [1]");
    else {
      assert.doesNotMatch(ai.content, /\[9\]/);
      assert.match(ai.content, /excerpts/);
    }
  }
});
