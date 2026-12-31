// Start the static site on port 8200, then run node tests/browser.js with Playwright installed.
import { chromium, devices } from "playwright";
import { zipSync, strToU8 } from "../export/fflate.module.js";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const errors = [];
try {
  for (const device of ["Desktop Chrome", "iPhone 13", "Pixel 5"]) {
    const ctx = await browser.newContext({
      ...devices[device],
      locale: "ru-RU",
      serviceWorkers: "block",
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => {
      // Playwright's own "block service workers" script fails inside sandboxed frames.
      if (/serviceWorker' property from 'Navigator/.test(e.message)) return;
      errors.push(e.message);
      console.error(e);
    });
    p.on("dialog", (d) => d.accept());
    let delay = false;
    await p.route("https://api.crossref.org/**", (route) =>
      route.fulfill({ json: { message: { items: [] } } }),
    );
    await p.route("https://ru.wikipedia.org/**", async (route) => {
      if (delay) await new Promise((r) => setTimeout(r, 500));
      await route
        .fulfill({
          json: {
            query: {
              pages: [
                {
                  pageid: 1,
                  title: "Фотосинтез",
                  extract: "Фотосинтез растений использует солнечный свет.",
                },
              ],
            },
          },
        })
        .catch(() => {});
    });
    await p.goto((process.env.SITE || "http://127.0.0.1:8200/") + "?safe=1");
    await p.waitForFunction(() => /V\d+/.test(document.title));
    const send = async (q) => {
      await p.fill("#input", q);
      await p.click("#sendBtn");
    };
    const last = () => p.locator(".ans").last();
    const done = async () =>
      p.waitForFunction(() => !document.querySelector(".m.thinking"));
    for (const width of device === "Desktop Chrome"
      ? [320, 375, 430, 768, 820, 958, 1024, 1101, 1440]
      : [p.viewportSize().width]) {
      await p.setViewportSize({ width, height: 840 });
      await p.waitForTimeout(300);
      assert.ok(
        await p.evaluate(
          () =>
            document.body.scrollWidth <= innerWidth &&
            document.querySelector("#sendBtn").getBoundingClientRect().right <=
              document.querySelector("#form").getBoundingClientRect().right,
        ),
      );
    }
    await p.click("#webBtn");
    await p.selectOption("#searchMode", "auto");
    await p.uncheck("#webAsk");
    await p.click("#webSave");
    await send("/search фотосинтез");
    await last().locator("sup").first().waitFor();
    assert.match(
      await last().locator("a").first().getAttribute("href"),
      /wikipedia.org/,
    );
    if (await p.locator("#deepBtn").isVisible()) await p.click("#deepBtn");
    else {
      await p.click("#toolsBtn");
      await p.click("#shDeep");
    }
    await send("фотосинтез");
    await last().locator("table").waitFor();
    await ctx.setOffline(true);
    await send("/search свежие новости");
    assert.match(await last().innerText(), /Нет интернета/);
    await send("/calc 12*(3+4)");
    assert.match(await last().innerText(), /84/);
    await ctx.setOffline(false);
    delay = true;
    await send("/search стоп");
    await p.click("#sendBtn");
    await done();
    assert.match(await last().innerText(), /Остановлено/);
    await p.click("#toolsBtn");
    await p.click("#tempBtn");
    await send("/calc 1388+155");
    assert.ok(
      !(await p.evaluate(() =>
        localStorage.getItem("kestrel:chats").includes("1388"),
      )),
    );
    await p.click("#exitTemp");
    if (device === "Desktop Chrome") {
      const pdf = await ctx.newPage();
      await pdf.setContent("<p>Solar reference document</p>");
      const bytes = await pdf.pdf();
      await pdf.close();
      const docx = zipSync({
        "word/document.xml": strToU8(
          '<w:document xmlns:w="urn:test"><w:p><w:t>Solar docx</w:t></w:p></w:document>',
        ),
      });
      const files = [
        ["a.txt", "Solar txt"],
        ["b.json", '{"Solar":"json"}'],
        ["c.csv", "Name,value\nSolar,11\nSolar,14"],
        ["d.docx", docx],
        ["e.pdf", bytes],
      ];
      for (const group of [files.slice(0, 4), files.slice(4)]) {
        await p.setInputFiles(
          "#docInput",
          group.map(([name, data]) => ({
            name,
            mimeType: "application/octet-stream",
            buffer: Buffer.from(data),
          })),
        );
        await p.waitForFunction(
          (n) => document.querySelectorAll("[data-remove-doc]").length === n,
          group.length,
        );
        await send("Что сказано про Solar?");
        await done();
        const text = await last().textContent();
        for (const [name] of group)
          assert.ok(text.includes(name), text.slice(0, 180));
        assert.match(text, group.length > 1 ? /Σ 25/ : /Solar reference/);
        await p.click("#newBtn");
      }
      await p.fill("#historySearch", "1388");
      assert.equal(await p.locator("#list .item").count(), 0);
    }
    console.log(device, "OK");
    await ctx.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
