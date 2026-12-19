import { queries, rewrite } from "./plan.js";
import {
  json,
  wikipedia,
  papers,
  weather,
  exchange,
  publicReader,
  releases,
  science,
  notableWorks,
} from "./open.js";
import { rank, safeURL, fragment, tokens, overlap } from "./evidence.js";
import { pdf } from "./files.js";

const cache = new Map();
export function resetCache() {
  cache.clear();
}
export async function collect(
  plan,
  { api, brave, signal, status, nocache = false, docs = [] },
) {
  const { lang, q, kind, deep } = plan;
  const l = (en, ru) => (lang === "ru" ? ru : en);
  const warnings = new Set();
  const used = [],
    done = [],
    attempts = [];
  let checked = Date.now(),
    cached = false;
  const post = (path, data, s) =>
    json(api + "/api/" + path, s, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, lang }),
    });
  async function request(key, fn, ttl = plan.current ? 120000 : 900000) {
    signal.throwIfAborted();
    const id = JSON.stringify([api, brave, lang, key, plan.news]);
    const hit = cache.get(id);
    if (!nocache && hit && Date.now() - hit.time < ttl) {
      checked = Math.min(hit.time, checked);
      cached = true;
      return hit.value;
    }
    const s = AbortSignal.any([signal, AbortSignal.timeout(12500)]);
    attempts.push(key);
    const value = await fn(s);
    s.throwIfAborted();
    if (!nocache && ttl && value?.length) {
      if (cache.size >= 30) cache.delete(cache.keys().next().value);
      cache.set(id, { time: Date.now(), value });
    }
    return value;
  }
  async function fallback(label, fn) {
    try {
      return await fn();
    } catch (e) {
      signal.throwIfAborted();
      warnings.add(
        label +
          " · " +
          (/HTTP \d+/.exec(e.message)?.[0] || l("unavailable", "недоступно")),
      );
      return [];
    }
  }
  async function page(raw) {
    const url = safeURL(raw);
    if (!url) throw Error("URL");
    const u = new URL(url);
    const wiki = u.hostname.match(/^(en|ru)\.wikipedia\.org$/);
    if (wiki && u.pathname.startsWith("/wiki/"))
      return request(
        url,
        (s) =>
          wikipedia(
            "",
            wiki[1],
            s,
            decodeURIComponent(u.pathname.slice(6)).replaceAll("_", " "),
          ),
        0,
      );
    if (!api) return request(url, (s) => publicReader(u, s), 0);
    const obj = await request(url, (s) => post("read", { url }, s), 0);
    if (!safeURL(obj.url)) throw Error("URL");
    if (obj.pdf) {
      const pages = await pdf(
        Uint8Array.from(atob(obj.pdf), (c) => c.charCodeAt(0)),
        signal,
      );
      return pages
        .map((text, i) => ({
          url: obj.url,
          title: u.hostname + " · PDF · p. " + (i + 1),
          text,
          kind: "PDF",
        }))
        .filter((r) => r.text.trim())
        .sort(
          (a, b) =>
            overlap(tokens(q), tokens(b.text)) -
            overlap(tokens(q), tokens(a.text)),
        )
        .slice(0, 3);
    }
    return obj.text ? [{ ...obj, kind: "HTML" }] : [];
  }
  async function search(batch) {
    const list = batch.map((x) => x.slice(0, 345));
    used.push(...list);
    status(
      l("Searching the web…", "Ищу информацию в интернете…") +
        " " +
        used.length +
        " · " +
        list.join(" / "),
    );
    const tasks = [];
    if (api && kind !== "wiki") {
      tasks.push(
        fallback(brave ? "Brave" : "API", () =>
          request(list, async (s) => {
            const data = await post(
              list.length > 1 ? "research" : "search",
              { q: list[0], queries: list, news: plan.news, brave },
              s,
            );
            if (data.partial)
              warnings.add(
                l("Some queries failed", "Часть запросов завершилась ошибкой"),
              );
            if (brave && !data.brave)
              warnings.add("Brave · " + l("not configured", "не настроен"));
            return data.groups.flat();
          }),
        ),
      );
    }
    if ((!api || brave || kind === "wiki") && (!plan.news || kind === "wiki")) {
      for (const term of list)
        tasks.push(
          fallback("Wikipedia", () =>
            request("wiki:" + term, (s) => wikipedia(term, lang, s)),
          ),
        );
      if (
        !api &&
        !deep &&
        kind !== "wiki" &&
        /наук|исслед|scient|science|research/i.test(q)
      )
        tasks.push(
          fallback("Crossref", () =>
            request("papers:" + list[0], (s) => papers(list[0], s)),
          ),
        );
    }
    if (!api && plan.news)
      tasks.push(
        fallback("GDELT", () =>
          request("news:" + list[0], async (s) => {
            const data = await json(
              "https://api.gdeltproject.org/api/v2/doc/doc?" +
                new URLSearchParams({
                  query: list[0],
                  mode: "artlist",
                  format: "json",
                  maxrecords: 10,
                  timespan: "3d",
                }),
              s,
            );
            return (data.articles || []).map((r) => ({
              title: r.title,
              text: r.title,
              url: r.url,
              kind: "GDELT",
              snippet: true,
              date: r.seendate?.replace(/^(\d{4})(\d\d)(\d\d)T.+/, "$1-$2-$3"),
            }));
          }),
        ),
      );
    const rows = (await Promise.all(tasks)).flat();
    if (api && !brave && !plan.news && !rows.length && kind !== "wiki")
      return fallback("Wikipedia", () =>
        request("wiki:" + list[0], (s) => wikipedia(list[0], lang, s)),
      );
    return rows;
  }
  let items = [];
  if (kind === "files") items = docs;
  else if (kind === "read") {
    status(l("Reading pages…", "Читаю страницы…"));

    items = (
      await Promise.all(plan.urls.map((url) => fallback(url, () => page(url))))
    ).flat();
  } else if (kind === "weather" || kind === "currency") {
    status(
      kind === "weather"
        ? "Open-Meteo · " + plan.city
        : "Frankfurter · " + plan.pair.join("/"),
    );
    items =
      kind === "weather"
        ? await fallback("Open-Meteo", () =>
            request(
              "weather:" + plan.city,
              (s) =>
                api
                  ? post("weather", { city: plan.city }, s)
                  : weather(plan.city, lang, s),
              300000,
            ),
          )
        : await fallback("Frankfurter", () =>
            request(
              "currency:" + plan.pair,
              (s) => exchange(plan.pair, s),
              1800000,
            ),
          );
  }
  if (!items.length && !["files", "read"].includes(kind)) {
    const extraTasks = [];
    if (plan.seed)
      extraTasks.push(
        fallback("Primary", async () =>
          (await page(plan.seed)).map((r) => ({ ...r, official: true })),
        ),
      );
    if (deep && !plan.news && !plan.official) {
      const term = plan.seed
        ? new URL(plan.seed).hostname.split(".").slice(-2, -1)[0]
        : plan.topic || q;
      extraTasks.push(
        fallback("Crossref", () =>
          request("papers:" + term, (s) => papers(term, s)),
        ),
      );
    }
    if (
      !plan.official &&
      plan.product &&
      /верси|поколен|release|version|generation/i.test(q)
    ) {
      extraTasks.push(
        fallback("endoflife.date", () =>
          request("version:" + plan.product, (s) => releases(plan.product, s)),
        ),
      );
    }
    if (plan.news && /наук|науч|science/i.test(q)) {
      extraTasks.push(
        fallback("Europe PMC", () => request("science", science)),
      );
    }
    const primary = {
      iphone: "https://www.apple.com/iphone/compare/",
      ipad: "https://www.apple.com/ipad/compare/",
      python: "https://www.python.org/downloads/",
      nodejs: "https://nodejs.org/en/download",
    };
    if (plan.official && Object.hasOwn(primary, plan.product)) {
      extraTasks.push(
        fallback("Official", async () =>
          (await page(primary[plan.product])).map((r) => ({
            ...r,
            official: true,
          })),
        ),
      );
    }
    const rows = (
      await Promise.all([search(deep ? queries(plan) : [q]), ...extraTasks])
    ).flat();
    items = rank(rows, plan);
    if (
      kind !== "wiki" &&
      (items.length < 5 ||
        (deep && new Set(items.map((x) => x.host)).size < 3) ||
        plan.recheck)
    ) {
      const extra = rewrite(plan);
      if (!used.includes(extra)) {
        status(l("Refining the query…", "Уточняю запрос…"));
        rows.push(...(await search([extra])));
        items = rank(rows, plan);
      }
    }
    if (
      kind !== "wiki" &&
      /написал|произведен|книги|wrote|did .+ write|books by|works by/i.test(q)
    ) {
      const bio = items.find((r) => r.kind === "Wikipedia");
      if (bio) {
        status(l("Looking up notable works…", "Проверяю список произведений…"));
        const works = await fallback("Wikidata", () =>
          request("works:" + bio.title, (s) =>
            notableWorks(bio.title, lang, s),
          ),
        );
        items = [...works, ...items].slice(0, 10);
      }
    }
    status(l("Sources found", "Найдено источников") + " · " + items.length);
    if (api) {
      const targets = items
        .filter((x) => x.snippet && x.kind !== "Google News")
        .slice(0, (deep ? 5 : 3) - Number(items.some((x) => x.official)));
      if (targets.length)
        status(l("Reading pages…", "Читаю страницы…") + " 0/" + targets.length);
      await Promise.all(
        targets.map(async (x) => {
          const pages = await fallback(new URL(x.url).hostname, () =>
            page(x.url),
          );
          if (pages.length) {
            Object.assign(x, pages[0], { snippet: false });
            done.push(x.url);
          }
          status(
            l("Pages read", "Прочитано страниц") +
              " · " +
              done.length +
              "/" +
              targets.length,
          );
        }),
      );
      if (targets.length) items = rank(items, plan);
    }
    if (!api || !brave || kind === "wiki")
      warnings.add(
        l(
          "Open sources only. Coverage is limited.",
          "Только открытые источники. Охват ограничен.",
        ),
      );
  }
  if (docs.length && kind !== "files")
    items = [...docs.slice(0, 4), ...items.slice(0, 6)];
  if (items.length) {
    status(l("Comparing evidence…", "Сравниваю данные…"));
    const domains = new Set(
      items.filter((x) => x.url).map((x) => new URL(x.url).hostname),
    );
    if (deep && domains.size >= 3)
      warnings.add(
        l(
          "Different domains do not guarantee independence.",
          "Разные домены не гарантируют независимость источников.",
        ),
      );
    if (deep && domains.size < 3)
      warnings.add(
        l(
          "Fewer than three domains. Independence unconfirmed.",
          "Меньше трёх доменов. Независимость не подтверждена.",
        ),
      );
    if (items.some((x) => x.kind === "Europe PMC"))
      warnings.add(
        l(
          "Europe PMC lists new papers, not a news ranking.",
          "Europe PMC показывает новые публикации без рейтинга новостей.",
        ),
      );
    if (plan.official && !items.some((x) => x.official))
      warnings.add(
        l(
          "Official status not confirmed",
          "Официальный статус источников не подтверждён",
        ),
      );
    if (
      plan.current &&
      !items.some(
        (x) =>
          x.kind === "Open-Meteo" ||
          Date.now() - Date.parse(x.date) < 8 * 86400000,
      )
    )
      warnings.add(l("Recency unconfirmed", "Актуальность не подтверждена"));
  }
  return {
    items,
    warnings: [...warnings],
    checked,
    cached,
    used,
    count: attempts.length,
  };
}
function plain(s) {
  return String(s)
    .replace(/[\u0000-\u0008]/g, " ")
    .replace(/<think>/gi, "‹think›")
    .replace(/\[(\d+)\]/g, "〔$1〕")
    .replaceAll("`", "ˋ");
}
export function extracts(plan, items) {
  const ru = plan.lang === "ru";
  const title = plan.deep
    ? ru
      ? "### Сравнение источников"
      : "### Source comparison"
    : ru
      ? "### Выдержки"
      : "### Excerpts";
  return (
    title +
    "\n\n" +
    items
      .map((r, i) => {
        const text = fragment(
          plan.q,
          r.text,
          r.kind === "Open-Meteo"
            ? 1100
            : plan.detailed
              ? 1200
              : plan.deep
                ? 520
                : 330,
        );
        return (
          "**" + plain(r.title) + "**\n" + plain(text) + " [" + (i + 1) + "]"
        );
      })
      .join("\n\n")
  );
}
