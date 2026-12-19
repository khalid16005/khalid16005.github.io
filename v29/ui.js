import { safeURL, fragment } from "./evidence.js";
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const link = (r, label) =>
  safeURL(r.url)
    ? '<a href="' +
      esc(safeURL(r.url)) +
      '" rel="noopener noreferrer" target="_blank">' +
      label +
      "</a>"
    : label;
export function answerHTML(m, answer, md) {
  if (!m.refs?.length) return md(answer);
  // Insert links in text nodes only. Never interpret retrieved HTML or model URLs.
  const el = document.createElement("template");
  el.innerHTML = md(answer);
  const walk = document.createTreeWalker(el.content, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walk.nextNode())
    if (/\[\d+\]/.test(walk.currentNode.data)) nodes.push(walk.currentNode);
  for (const node of nodes) {
    const box = document.createElement("span");
    box.innerHTML = esc(node.data).replace(/\[(\d+)\]/g, (tag, n) =>
      m.refs[n - 1] ? link(m.refs[n - 1], "<sup>" + tag + "</sup>") : tag,
    );
    node.replaceWith(...box.childNodes);
  }
  return el.innerHTML;
}
export function sources(m, l) {
  let out = m.status
    ? '<div role="status" class="via"><span class="shim">' +
      esc(m.status) +
      "</span></div>"
    : "";
  if (!m.refs?.length) return out;
  const refs = m.refs;
  if (m.deep) {
    out +=
      '<div class="k-table"><table><thead><tr><th>' +
      l("Source", "Источник") +
      "</th><th>" +
      l("Date", "Дата") +
      "</th><th>" +
      l("Evidence", "Данные") +
      "</th></tr></thead><tbody>" +
      refs
        .map(
          (r, i) =>
            "<tr><td>" +
            link(r, "[" + (i + 1) + "] " + esc(r.host || r.title)) +
            "</td><td>" +
            esc(r.date || "—") +
            "</td><td>" +
            esc(r.quote.slice(0, 170)) +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table></div>";
  }
  const cards = refs
    .map(
      (r, i) =>
        '<div class="k-card"><b aria-hidden="true">' +
        esc((r.host || r.title || "?")[0].toUpperCase()) +
        "</b><div>" +
        link(r, "[" + (i + 1) + "] " + esc(r.title)) +
        "<small>" +
        esc(
          [
            r.host,
            r.date || l("Undated", "Без даты"),
            r.kind,
            r.snippet
              ? l("Snippet", "Фрагмент")
              : r.truncated
                ? l("Partial", "Часть текста")
                : "",
          ]
            .filter(Boolean)
            .join(" · "),
        ) +
        "</small><p>" +
        esc(r.quote) +
        "</p></div></div>",
    )
    .join("");
  out +=
    '<details class="k-sources"><summary>' +
    l("Sources", "Источники") +
    " · " +
    refs.length +
    (m.checkedAt
      ? " · " +
        (m.cached ? l("Cache", "Кэш") : l("Retrieved", "Получено")) +
        " " +
        esc(new Date(m.checkedAt).toLocaleString())
      : "") +
    "</summary>" +
    cards +
    "</details>";
  return out;
}
export function references(items, q) {
  return items.map((r) => ({
    url: safeURL(r.url),
    host: r.url ? new URL(r.url).hostname : "",
    kind: r.kind,
    title: r.title,
    date: r.date?.slice(0, 40),
    snippet: r.snippet,
    truncated: r.truncated,
    quote: fragment(q, r.text, 300),
  }));
}
export function actions(i, l) {
  const button = (act, caption) =>
    '<button type="button" data-action="' +
    act +
    '" data-index="' +
    i +
    '">' +
    caption +
    "</button>";
  return (
    '<details class="k-actions"><summary>' +
    l("Check, expand or export", "Проверка, подробности и экспорт") +
    "</summary><div>" +
    button("check", l("Recheck answer", "Перепроверить ответ")) +
    button("more", l("Find more information", "Найти больше информации")) +
    button("detail", l("Answer in detail", "Ответить подробнее")) +
    button("md", "Markdown") +
    button("pdf", "PDF") +
    "</div></details>"
  );
}
export function exportAnswer(m, answer, type) {
  const data =
    answer +
    "\n\n" +
    (m.refs || [])
      .map(
        (r, i) =>
          "[" +
          (i + 1) +
          "] " +
          r.title +
          " · " +
          (r.date || "") +
          " " +
          (r.url || "") +
          "\n" +
          r.quote,
      )
      .join("\n");
  if (type === "pdf") {
    const w = window.open("", "_blank");
    if (!w) throw Error("Pop-up blocked");
    w.opener = null;
    w.document.title = "Kestrel";
    const pre = w.document.createElement("pre");
    pre.style =
      "white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.6 system-ui";
    pre.textContent = data;
    w.document.body.append(pre);
    w.print();
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: "text/markdown" }));
  a.download = "Kestrel.md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export function serverOrigin(s) {
  if (!s) return "";
  const u = new URL(s);
  if (
    (u.protocol !== "https:" &&
      !(
        u.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(u.hostname)
      )) ||
    u.pathname !== "/" ||
    u.search ||
    u.hash ||
    u.username ||
    u.password
  )
    throw Error("HTTPS · https://api.example.org");
  return u.origin;
}
