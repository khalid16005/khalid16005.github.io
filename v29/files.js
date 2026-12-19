import { tokens, overlap } from "./evidence.js";
export async function pdf(bytes, signal) {
  const lib = await import("./pdf/pdf.min.mjs");
  lib.GlobalWorkerOptions.workerSrc = new URL(
    "./pdf/pdf.worker.min.mjs",
    import.meta.url,
  ).href;
  const job = lib.getDocument({
    data: bytes,
    isEvalSupported: false,
    useWorkerFetch: false,
    disableFontFace: true,
  });
  const stop = () => job.destroy();
  signal?.addEventListener("abort", stop, { once: true });
  try {
    const doc = await job.promise,
      pages = [];
    if (doc.numPages > 120) throw Error("PDF > 120");
    let size = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const text = (await page.getTextContent()).items
        .map((x) => x.str)
        .join(" ");
      size += text.length;
      if (size > 1200000) throw Error("PDF > 1.2M");
      pages.push(text);
      page.cleanup();
    }
    if (!pages.join("").trim()) throw Error("PDF · нет текста / no text");
    return pages;
  } finally {
    signal?.removeEventListener("abort", stop);
    await job.destroy();
  }
}
export async function filePages(file, signal) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (
    !["pdf", "docx", "csv", "txt", "json"].includes(ext) ||
    file.size > (ext === "pdf" ? 10000000 : 2000000)
  )
    throw Error("PDF ≤ 10 MB · TXT, JSON, CSV, DOCX ≤ 2 MB");
  const bytes = await file.arrayBuffer();
  if (ext === "pdf") return pdf(bytes, signal);
  const worker = new Worker(new URL("./files-worker.js", import.meta.url), {
    type: "module",
  });
  let timer;
  try {
    const data = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error("Timeout")), 15000);
      signal.addEventListener("abort", () => reject(Error("Stop")), {
        once: true,
      });
      worker.onmessage = (e) => resolve(e.data);
      worker.onerror = () => reject(Error(ext));
      worker.postMessage({ ext, bytes }, [bytes]);
    });
    if (data.error) throw Error(data.error);
    if (data.xml) {
      const doc = new DOMParser().parseFromString(data.xml, "application/xml");
      data.text = Array.from(
        doc.getElementsByTagNameNS("*", "p"),
        (p) => p.textContent,
      ).join("\n");
    }
    if (!data.text?.trim() || data.text.length > 2200000) throw Error("0–2.2M");
    return [data.text];
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}
export function excerpts(docs, q) {
  const query = tokens(q);
  const groups = docs.map((doc) => {
    const rows = [];
    doc.pages.forEach((text, p) => {
      for (let i = 0; i < text.length; i += 850) {
        const chunk = text.slice(i, i + 950);
        rows.push({
          title:
            doc.name +
            " · " +
            (doc.pages.length > 1 ? "p. " + (p + 1) + " · " : "") +
            "§" +
            (1 + i / 850),
          text: chunk,
          score: overlap(query, tokens(chunk)),
          kind: "File",
          local: true,
        });
      }
    });
    return rows.sort((a, b) => b.score - a.score);
  });
  return [0, 1, 2, 3]
    .flatMap((i) => groups.map((g) => g[i]))
    .filter(Boolean)
    .slice(0, 8);
}
async function dbAction(mode, fn) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open("kestrel-v29", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("files", mode);
      const r = fn(tx.objectStore("files"));
      tx.oncomplete = () => resolve(r.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export const filesFor = (id) =>
  dbAction("readonly", (s) => s.get(id)).then((d) => d || []);
export const putFiles = (id, docs) =>
  dbAction("readwrite", (s) => (docs.length ? s.put(docs, id) : s.delete(id)));
export const clearFiles = () => dbAction("readwrite", (s) => s.clear());
