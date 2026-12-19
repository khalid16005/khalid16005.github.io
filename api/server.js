import http from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { load } from "cheerio";
import { read } from "./reader.js";
import { json, wikipedia, weather, papers } from "../v29/open.js";

const env = process.env;
const origins = (env.ORIGINS || "https://khalid16005.github.io").split(",");
const limit = (name, fallback) =>
  Math.min(10000, Math.max(0, Number(env[name] ?? fallback) || 0));
const buckets = new Map();
let active = 0,
  db;
function requireOK(ok, status = 400) {
  if (!ok) throw Object.assign(Error(), { status });
}
function reserve(name, count, max) {
  db ??= new DatabaseSync(env.QUOTA_FILE || "usage.sqlite");
  db.exec(
    "CREATE TABLE IF NOT EXISTS usage(day TEXT,name TEXT,n INTEGER,PRIMARY KEY(day,name))",
  );
  requireOK(
    max >= count &&
      db
        .prepare(
          "INSERT INTO usage VALUES(?,?,?) ON CONFLICT(day,name) DO UPDATE SET n=n+excluded.n WHERE n+excluded.n<=?",
        )
        .run(new Date().toISOString().slice(0, 10), name, count, max)
        .changes === 1,
    429,
  );
}
async function news(q, lang, signal) {
  const region = lang === "ru" ? "RU" : "US";
  const r = await fetch(
    "https://news.google.com/rss/search?" +
      new URLSearchParams({
        q,
        hl: lang,
        gl: region,
        ceid: region + ":" + lang,
      }),
    { signal },
  );
  requireOK(r.ok, 502);
  const $ = load(await r.text(), { xml: true });
  return $("item")
    .slice(0, 10)
    .map((_, el) => ({
      title: $(el).find("title").text(),
      date: $(el).find("pubDate").text(),
      url: $(el).find("link").text(),
      text: $(el).find("title").text(),
      kind: "Google News",
      snippet: true,
    }))
    .get();
}
export async function search(q, lang, fresh, signal, brave) {
  if (!brave) {
    const sources = [wikipedia(q, lang, signal)];
    if (fresh) sources.push(news(q, lang, signal));
    if (/исслед|наук|research|scien|study/i.test(q))
      sources.push(papers(q, signal));
    const results = await Promise.allSettled(sources);
    requireOK(
      results.some((r) => r.status === "fulfilled"),
      502,
    );
    return results.flatMap((r) => r.value || []);
  }
  const url =
    "https://api.search.brave.com/res/v1/web/search?" +
    new URLSearchParams({
      q,
      search_lang: lang,
      count: 10,
      safesearch: "strict",
      text_decorations: "false",
      ...(fresh ? { freshness: "pw" } : {}),
    });
  const data = await json(url, signal, {
    headers: { "X-Subscription-Token": env.BRAVE_API_KEY },
  });
  return (data.web?.results || []).map((x) => ({
    url: x.url,
    title: x.title,
    text: x.description || "",
    date: x.page_age || "",
    kind: "Brave",
    snippet: true,
  }));
}
async function chat(body, signal, res) {
  const { model, messages } = body;
  requireOK(env.OPENROUTER_API_KEY, 503);
  requireOK(
    typeof model === "string" &&
      model.length <= 160 &&
      JSON.stringify(messages || []).length <= (body.paid ? 50000 : 4500000),
    413,
  );
  const free = /^[a-z0-9._-]+\/[a-z0-9._-]+:free$/i.test(model);
  requireOK(
    free ||
      ((env.PAID_MODELS || "").split(",").includes(model) &&
        model &&
        body.paid === true),
    403,
  );
  requireOK(
    Array.isArray(messages) &&
      messages.length <= 32 &&
      messages.every(
        (m) =>
          ["system", "assistant", "user"].includes(m.role) &&
          (typeof m.content === "string" ||
            (m.role === "user" &&
              Array.isArray(m.content) &&
              m.content.every((p) =>
                p.type === "text"
                  ? typeof p.text === "string"
                  : p.type === "image_url" &&
                    /^data:image\/(?:jpeg|png|webp);base64,/.test(
                      p.image_url?.url,
                    ),
              ))),
      ),
  );
  reserve("chat", 1, limit("CHAT_PER_DAY", 20));
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    signal,
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.OPENROUTER_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      stream: true,
      max_tokens: Math.min(2048, Math.abs(parseInt(body.max_tokens)) || 1200),
      temperature: body.temperature,
      messages: messages.map(({ role, content }) => ({ role, content })),
    }),
  });
  requireOK(r.ok, r.status);
  res.setHeader("Content-Type", "text/event-stream");
  await pipeline(Readable.fromWeb(r.body), res);
}
export const server = http.createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  const send = (data) => res.end(JSON.stringify(data));
  let started = false;
  try {
    requireOK(origins.includes(req.headers.origin), 403);
    res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      return res.end();
    }
    requireOK(
      req.method === "POST" &&
        req.headers["content-type"] === "application/json",
      415,
    );
    const route = req.url;
    const now = Date.now(),
      ip = req.socket.remoteAddress;
    for (const [key, b] of buckets) if (b.until < now) buckets.delete(key);
    const b = buckets.get(ip) || { until: now + 60000, n: 0 };
    buckets.set(ip, b);
    requireOK(++b.n <= 30 && active < 10 && buckets.size <= 5000, 429);
    active++;
    started = true;
    const ctrl = new AbortController();
    res.on("close", () => ctrl.abort());
    const signal = AbortSignal.any([
      ctrl.signal,
      AbortSignal.timeout(route === "/api/chat" ? 90000 : 16000),
    ]);
    const chunks = [];
    let size = 0;
    for await (const part of req) {
      size += part.length;
      requireOK(size <= (route === "/api/chat" ? 4500000 : 12000), 413);
      chunks.push(part);
    }
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks));
    } catch {
      requireOK(false);
    }
    requireOK(body && typeof body === "object");
    const lang = body.lang === "ru" ? "ru" : "en";
    if (route === "/api/chat") return await chat(body, signal, res);
    if (route === "/api/read") {
      requireOK(typeof body.url === "string");
      reserve("read", 1, limit("READ_PER_DAY", 300));
      return send(await read(body.url, signal));
    }
    if (route === "/api/weather") {
      requireOK(typeof body.city === "string" && body.city.length <= 100);
      return send(await weather(body.city, lang, signal));
    }
    requireOK(["/api/search", "/api/research"].includes(route), 404);
    const queries = route === "/api/search" ? [body.q] : body.queries;
    requireOK(
      Array.isArray(queries) &&
        queries.length >= 1 &&
        queries.length <= 3 &&
        queries.every(
          (q) => typeof q === "string" && q.trim() && q.length <= 350,
        ),
    );
    const brave = !!env.BRAVE_API_KEY && body.brave === true;
    reserve("search", queries.length, limit("SEARCH_PER_DAY", 150));
    if (brave) reserve("brave", queries.length, limit("BRAVE_PER_DAY", 0));
    const groups = await Promise.allSettled(
      queries.map((q) => search(q, lang, body.news === true, signal, brave)),
    );
    requireOK(
      groups.some((g) => g.status === "fulfilled"),
      502,
    );
    send({
      groups: groups.map((g) => g.value || []),
      partial: groups.some((g) => g.status === "rejected"),
      brave,
    });
  } catch (e) {
    if (res.headersSent) return res.destroy();
    res.statusCode = e.status || 502;
    send({
      error: res.statusCode === 429 ? "Limit reached" : "Request failed",
    });
  } finally {
    if (started) active--;
  }
});
server.requestTimeout = 15000;
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  server.listen(Number(env.PORT || 8787), env.HOST || "127.0.0.1");
