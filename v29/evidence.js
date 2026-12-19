const stop = new Set(
  "на для или как что его при там нее когда где чтобы чём это этой его или были мне найди какие двух сайт расскажи сравни сегодня главные написал the this and you what for from who find when where which how with about compare".split(
    " ",
  ),
);
const concepts = [
  "погод прогноз weather forecast",
  "роман книг произвед написал book novel wrote",
  "родил рожд born birth",
  "авто машин car vehicle",
  "работ професс job career",
  "живу город местож city location live",
  "учеб школ учеб study education school",
  "любим нрав prefer favorite like",
  "кратк коротк brief short concise",
  "язык language",
  "наук научн scien",
  "код програм code software",
  "цен стоим price cost",
  "телефон смартфон phone mobile",
  "последн свеж новей latest recent",
  "стабильн stable",
  "релиз верси version release",
  "новост news",
  "валют курс exchange currency",
].map((x) => x.split(" "));
export function tokens(s) {
  const out = [];
  for (const w of String(s)
    .replace(/\u0301/g, "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .match(/[\p{L}\d]{2,}/gu) || []) {
    if (stop.has(w)) continue;
    const i = concepts.findIndex((row) => row.some((v) => w.startsWith(v)));
    out.push(
      i >= 0
        ? "#" + i
        : w
            .replace(
              /(иями|ами|ого|ему|ие|ов|ый|ая|ой|ом|ами|ах|[еаыуяи])$/,
              "",
            )
            .slice(0, 8),
    );
  }
  return new Set(out);
}
export function overlap(a, b) {
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return n;
}
export function recall(q, items, n = 3) {
  // Expand the query with context from matching user notes. No model replies enter the index.
  const query = tokens(q),
    rows = items.map((v) => ({ v, set: tokens(v) }));
  const adjacent = new Set();
  for (const { set } of rows)
    if (overlap(query, set)) for (const word of set) adjacent.add(word);
  return rows
    .map(({ v, set }) => ({
      v,
      score:
        (overlap(query, set) + 0.15 * overlap(adjacent, set)) /
        Math.sqrt(set.size || 1),
    }))
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.v);
}
export function safeURL(raw) {
  try {
    const u = new URL(raw);
    if (
      !/^https?:$/.test(u.protocol) ||
      u.username ||
      u.password ||
      raw.length > 2048
    )
      return "";
    if (!/^#P\d+$/.test(u.hash)) u.hash = "";
    for (const k of [...u.searchParams.keys()])
      if (/^(utm_|fbclid|gclid)/i.test(k)) u.searchParams.delete(k);
    return u.href;
  } catch {
    return "";
  }
}
export function rank(items, plan) {
  const keys = tokens(plan.q),
    seen = new Set(),
    hosts = new Set(),
    unique = [],
    rest = [];
  const rows = [];
  for (const item of items) {
    const url = safeURL(item.url);
    if (!url || !item.text) continue;
    const host = new URL(url).hostname.replace(/^www\./, "");
    const title = String(item.title || host).slice(0, 180);
    const text = String(item.text).slice(0, 60000);
    const date = Date.parse(item.date);
    const age = (Date.now() - date) / 86400000;
    const hit = overlap(keys, tokens(title + " " + text.slice(0, 900)));
    if (
      item.kind === "Wikipedia" &&
      plan.topic &&
      /родил|написал|произведен|born|notable works/i.test(plan.q) &&
      overlap(tokens(plan.topic), tokens(title)) <
        Math.min(2, tokens(plan.topic).size)
    )
      continue;
    if (
      !hit &&
      item.kind !== "Europe PMC" &&
      keys.size &&
      plan.kind !== "wiki" &&
      !item.official
    )
      continue;
    if (plan.news && (!Number.isFinite(date) || age > 2 || age < -1)) continue;
    if (
      plan.current &&
      item.kind === "Wikipedia" &&
      plan.product &&
      !title.toLowerCase().includes(plan.product)
    )
      continue;
    if (
      plan.official &&
      !item.official &&
      !["Brave", "HTML"].includes(item.kind)
    )
      continue;
    const primary =
      /\.(gov|edu|gov\.[a-z]{2})$/.test(host) || keys.has(host.split(".")[0]);
    const score =
      (item.kind === "endoflife.date" ? 16 : 0) +
      hit * 2 +
      overlap(keys, tokens(title)) * 2 +
      (primary ? 4 : 0) +
      (item.official ? 22 : 0) +
      (plan.current ? (age >= -1 && age < 8 ? 5 : age > 365 ? -4 : 0) : 0);
    rows.push({
      ...item,
      title,
      url,
      text,
      host,
      score,
      date: Number.isFinite(date)
        ? new Date(date).toISOString().slice(0, 10)
        : "",
    });
  }
  for (const r of rows.sort((a, b) => b.score - a.score)) {
    const key = r.title.toLowerCase().replace(/[^\p{L}\d]/gu, "");
    if (seen.has(r.url) || seen.has(key)) continue;
    seen.add(r.url);
    seen.add(key);
    (hosts.has(r.host) ? rest : unique).push(r);
    hosts.add(r.host);
  }
  return [...unique, ...rest].slice(0, 10);
}
export function fragment(q, text, max = 420) {
  if (text.length <= max) return text;
  if (/родил|born/i.test(q) && /\d{4}/.test(text.slice(0, max)))
    return text.slice(0, max) + "…";
  if (/написал|книг|wrote/i.test(q)) {
    const m = text.search(/«[^»]+»|novels? (?:include|such)|роман[аы]? «/);
    if (m >= 0)
      return "…" + text.slice(Math.max(0, m - 60), m + max - 60) + "…";
  }
  const set = tokens(q);
  let best = 0,
    score = 0;
  const stride = Math.max(100, Math.floor(max * 0.7));
  for (let i = 0; i < text.length; i += stride) {
    const n =
      overlap(set, tokens(text.slice(i, i + max))) + (i === 0 ? 0.4 : 0);
    if (n > score) {
      best = i;
      score = n;
    }
  }
  return (
    (best ? "…" : "") +
    text.slice(best, best + max) +
    (best + max < text.length ? "…" : "")
  );
}
export function compact(items, q, budget, estimate) {
  const rows = [];
  let left = budget;
  for (const [i, r] of items.entries()) {
    const head =
      "[" + (i + 1) + "] " + r.title.slice(0, 70) + " " + (r.date || "") + " ";
    const allowance = Math.max(115, Math.floor(left / (items.length - i)));
    let quote = fragment(q, r.text, Math.min(4000, allowance * 3));
    while (
      estimate(head + quote) > Math.min(left, allowance) &&
      quote.length > 30
    )
      quote = quote.slice(0, Math.floor(quote.length * 0.8));
    if (estimate(head + quote) > left) break;
    rows.push(head + quote);
    left -= estimate(head + quote);
  }
  return rows;
}
export function validate(text, rows) {
  if (!text.trim() || /https?:|www\.|<think>|!\[|\]\(/i.test(text))
    return false;
  let cited = false;
  for (const line of text.split("\n")) {
    if (!line.trim() || /^#{1,4} [^\d]{1,60}$|^\|?[\s:|-]+\|?$/.test(line))
      continue;
    const ids = [...line.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]) - 1);
    if (!ids.length || ids.some((i) => !rows[i])) return false;
    const source = ids.map((i) => rows[i].replace(/^\[\d+\]/, "")).join(" ");
    const claim = line.replace(/\[\d+\]/g, "");
    if (
      (claim.match(/\d+(?:[.,]\d+)?/g) || []).some(
        (n) =>
          !source
            .replaceAll(",", ".")
            .match(
              new RegExp("(?<!\\d)" + n.replace(/[.,]/, "\\.") + "(?!\\d)"),
            ),
      )
    )
      return false;
    if (!overlap(tokens(claim), tokens(source))) return false;
    cited = true;
  }
  return cited;
}
