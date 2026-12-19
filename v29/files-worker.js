// Read only the main document and bound actual decompressed size, including for malformed archives.
async function docx(bytes) {
  const view = new DataView(bytes),
    u16 = (n) => view.getUint16(n, true),
    u32 = (n) => view.getUint32(n, true);
  const decode = (b) => new TextDecoder().decode(b);
  let end = bytes.byteLength - 22;
  while (end >= 0 && u32(end) !== 0x06054b50) end--;
  if (end < 0 || u16(end + 10) > 5000) throw Error("DOCX");
  let offset = u32(end + 16);
  for (let i = 0; i < u16(end + 10); i++) {
    if (u32(offset) !== 0x02014b50) throw Error("DOCX");
    const nameSize = u16(offset + 28);
    if (
      decode(bytes.slice(offset + 46, offset + 46 + nameSize)) ===
      "word/document.xml"
    ) {
      const local = u32(offset + 42),
        start = local + 30 + u16(local + 26) + u16(local + 28),
        type = u16(offset + 10);
      if (u32(local) !== 0x04034b50 || u16(offset + 8) & 1) throw Error("DOCX");
      const data = bytes.slice(start, start + u32(offset + 20));
      if (type === 0) return decode(data);
      if (type !== 8) throw Error("DOCX");
      const stream = new Blob([data])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      const reader = stream.getReader(),
        parts = [];
      try {
        let size = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 6000000) throw Error("DOCX > 6 MB");
          parts.push(value);
        }
        return new Blob(parts).text();
      } finally {
        await reader.cancel();
      }
    }
    offset += 46 + nameSize + u16(offset + 30) + u16(offset + 32);
  }
  throw Error("DOCX");
}
function csv(text) {
  const separator = text.split(/\r?\n/)[0].includes(";") ? ";" : ",";
  const rows = [];
  let row = [],
    v = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        v += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === separator || c === "\n")) {
      row.push(v.trim());
      v = "";
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
    } else v += c;
  }
  if (row.length || v) rows.push([...row, v.trim()]);
  const header = rows.shift() || [];
  const stats = ["Σ · " + rows.length + " rows"];
  if (header.length > 100 || rows.length > 30000)
    throw Error("CSV > 100 × 30000");
  header.forEach((name, i) => {
    const values = rows
      .map((r) => r[i])
      .filter(Boolean)
      .map((v) => Number(v.replace(",", ".")));
    if (values.length && values.every(Number.isFinite)) {
      const sum = values.reduce((a, b) => a + b, 0);
      stats.push(
        name +
          " · Σ " +
          sum +
          " · avg " +
          sum / values.length +
          " · min " +
          Math.min(...values) +
          " · max " +
          Math.max(...values),
      );
    }
  });
  return (
    stats.join("\n") +
    "\n" +
    header.join(" | ") +
    "\n" +
    rows.map((r, i) => i + 2 + " · " + r.join(" | ")).join("\n")
  );
}
onmessage = async ({ data: { ext, bytes } }) => {
  try {
    if (ext === "docx") {
      postMessage({ xml: await docx(bytes) });
      return;
    }
    let text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (ext === "csv") text = csv(text);
    if (ext === "json") text = JSON.stringify(JSON.parse(text), null, 2);
    postMessage({ text });
  } catch (e) {
    postMessage({ error: e.message.slice(0, 90) });
  }
};
