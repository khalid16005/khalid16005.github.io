// Browser checks for V42. Start the static site on port 8200, then: CHROMIUM=/path/to/chrome node tests/v42-browser.mjs
// The language model itself needs a real GPU, so its place is taken by a scripted stand-in. That tests Kestrel's own code, not the model.
import { chromium, devices } from "playwright";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const SITE = process.env.SITE || "http://localhost:8200/";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/usr/bin/google-chrome", args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });
const phone = { ...devices["iPhone 13 Pro Max"], deviceScaleFactor: 1, locale: "en-US" };
const errors = [], only = process.argv[2];
let passed = 0, failed = 0;
async function check(name, opt, fn) {
  if (only && !name.includes(only)) return;
  const ctx = await browser.newContext({ ...phone, ...opt }), p = await ctx.newPage(); p.setDefaultTimeout(30000);
  p.on("pageerror", e => errors.push(name + ": " + e.message)); p.on("dialog", d => d.accept());
  try { const note = await fn(p, ctx); passed++; console.log("ok   " + name + (note ? "  (" + note + ")" : "")); } catch (e) { failed++; console.log("FAIL " + name + "\n     " + String(e.stack || e).slice(0, 700)); }
  await ctx.close();
}
const open = async (p, q = "?safe=1") => { await p.goto(SITE + q); await p.waitForSelector(".hello h1"); await p.waitForFunction(() => / · V\d+/.test(document.title)); await p.waitForTimeout(400); };
const ask = async (p, q) => { const n = await p.locator(".ans").count(); await p.fill("#input", q); await p.click("#sendBtn"); await p.waitForFunction(n => document.querySelectorAll(".ans").length > n && !document.querySelector(".m.thinking"), n); await p.waitForTimeout(150); return p.locator(".ans").last().innerText(); };
// The final answer as text, with roots written as √3.
const raw = p => p.locator(".m.a").last().evaluate(el => { const c = el.querySelector(".final").cloneNode(true); for (const r of c.querySelectorAll(".sqrt")) r.textContent = "√" + r.textContent.replace(/\u200b/g, ""); return c.textContent.replace(/[\s\u200b]/g, "").replace(/−/g, "-"); });
const BOX = "A box contains 6 red balls, 5 blue balls and 4 green balls. Five balls are randomly selected without replacement. Calculate the probability that exactly two colors are represented and neither color appears fewer than twice.";
const set = (...v) => s => { const got = (s.match(/\{(.*)\}/) || [])[1]?.split(";") || []; return got.length === v.length && v.every(x => got.includes(x)); };
const FOUR = [
  ["Solve (x²−5x+5)²−5(x²−5x+5)+5=x", set("1", "5", "2-√3", "2+√3")],
  ["Solve x⁶−7x⁴+7x²−1=0", set("1", "-1", "1+√2", "1-√2", "-1+√2", "-1-√2")],
  ["Solve x⁸−10x⁶+35x⁴−50x²+24=0", set("1", "-1", "2", "-2", "√2", "-√2", "√3", "-√3")],
  // KaTeX writes the denominator before the numerator in the page: 30/143 reads "14330".
  [BOX, s => /^Answer:(30143|14330)$/.test(s)],
];
await check("four mandatory questions in one chat, twice, nothing leaks", {}, async p => {
  await open(p); for (let k = 0; k < 2; k++) for (const [q, ok] of FOUR) { await ask(p, q); await p.waitForSelector(".m.a:last-child .katex"); const s = await raw(p); assert.ok(ok(s), q + " -> " + s); }
  assert.equal(await p.locator("#list .item").count(), 2); assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth + 1), "page is wider than the phone");
});
await check("unseen questions, in English and Russian", {}, async p => {
  await open(p); const a = await ask(p, "Реши неравенство x² - 5x + 6 > 0"); assert.match(a, /Ответ/); const b = await ask(p, "derivative of x^3 sin x"); assert.match(b, /Answer/); const c = await ask(p, "What is 3/8 + 5/12?"); assert.match(c, /19/);
});
await check("the model layer: isolation, verification, repair", {}, async (p, ctx) => {
  await ctx.route("**/web-llm.js", r => r.fulfill({ contentType: "text/javascript", body: `
    const ids=["Qwen3.5-0.8B","Qwen3-0.6B","Qwen2.5-0.5B-Instruct","Qwen2.5-1.5B-Instruct","Llama-3.2-1B-Instruct","Llama-3.2-3B-Instruct","SmolLM2-360M-Instruct","Qwen3-1.7B","gemma-2-2b-it"];
    export const prebuiltAppConfig={model_list:ids.flatMap(i=>["q4f16_1","q4f32_1"].map(q=>({model_id:i+"-"+q+"-MLC",model:"",model_lib:"",vram_required_MB:500})))};
    export const hasModelInCache=async()=>false,deleteModelAllInfoInCache=async()=>{};
    window.__calls=[];const say=m=>{const q=m.at(-1).content,s=m.map(x=>typeof x.content==="string"?x.content:"").join("\\n");
      if(/apples cost/i.test(s)&&/draft|calculations/i.test(s))return "Each apple costs 12, so 7 × 12 = 84.";
      if(/apples cost/i.test(q))return "Each apple costs 12, so 7 × 12 = 94.";
      return "Volcanoes form where hot rock rises through the crust."};
    export async function CreateMLCEngine(){return {unload:async()=>{},interruptGenerate(){},resetChat:async()=>{},runtimeStatsText:async()=>"",getMessage:async()=>"",chat:{completions:{create:async r=>{window.__calls.push(JSON.parse(JSON.stringify(r.messages)));const t=say(r.messages);if(!r.stream)return{choices:[{message:{content:t},finish_reason:"stop"}],usage:{}};return (async function*(){for(const w of t.split(/(?<= )/))yield{choices:[{delta:{content:w}}]};yield{choices:[{delta:{},finish_reason:"stop"}],usage:{completion_tokens:9}}})()}}}}}
  ` }));
  await p.addInitScript(() => { Object.defineProperty(navigator, "gpu", { value: { requestAdapter: async () => ({ features: new Set(["shader-f16"]), limits: { maxBufferSize: 1 << 30, maxStorageBufferBindingSize: 1 << 30 }, info: {} }) } }); });
  await open(p, ""); await p.click("#modelBtn,#brainPill"); await p.waitForSelector("#modelDlg[open]"); await p.locator("#modelDlg input[value='ultra-5.9']").evaluate(x => { x.checked = true; x.dispatchEvent(new Event("change", { bubbles: true })); }); await p.click("#loadBtn");
  await p.waitForFunction(() => !document.querySelector("#modelDlg").open, null, { timeout: 20000 });
  await ask(p, "Tell me a long story about how my seven apples cost 12 coins each and what I paid at the market"); const a = await p.locator(".ans").last().innerText();
  assert.match(a, /84/); assert.doesNotMatch(a, /94/);
  await p.evaluate(() => { window.__calls.length = 0; }); const b = await ask(p, "Write three sentences on the way volcanoes are born under the sea floor"); assert.match(b, /Volcanoes/);
  const sent = await p.evaluate(() => JSON.stringify(window.__calls[0])); assert.doesNotMatch(sent, /apples|coins/, "an old question leaked into a new one"); return "wrong 94 corrected to 84";
});
await check("code preview runs in isolation", {}, async p => {
  await open(p); await p.evaluate(() => { const d = document.createElement("div"); d.className = "code"; d.innerHTML = '<header><button data-run="js">Run</button></header><pre><code></code></pre>'; d.querySelector("code").textContent = 'console.log("sum",[1,2,3].reduce((a,b)=>a+b));try{localStorage.x=1;console.log("LEAK")}catch{console.log("sealed")}'; document.querySelector("#col").append(d); d.scrollIntoView(); });
  await p.locator("[data-run]").evaluate(b => b.click()); const f = p.frameLocator(".live iframe"); await f.getByText("sum 6").waitFor(); await f.getByText("sealed").waitFor();
});
await check("picture: draw, change by words", {}, async p => {
  await open(p); await ask(p, "draw a red dragon over a castle at sunset"); await p.waitForSelector(".art-edit", { timeout: 60000 }); const src = await p.locator(".m.a img").last().getAttribute("src");
  await p.locator(".art-edit input").last().fill("make it night and add a whale on the left"); await p.locator(".art-edit button").last().click(); await p.waitForFunction(() => /Changed:/.test([...document.querySelectorAll(".ans")].at(-1)?.innerText) && !document.querySelector(".m.thinking"), null, { timeout: 60000 });
  const t = await p.locator(".ans").last().innerText(); assert.match(t, /night/); assert.match(t, /whale/); assert.notEqual(await p.locator(".m.a img").last().getAttribute("src"), src); return t.split("\n")[0];
});
await check("3D model: build, animate, export for Blender", {}, async p => {
  await open(p); await p.locator("[data-make=model],[data-tile=model],#chips .tile").nth(0).count(); await p.evaluate(() => document.querySelector("#mStudioBtn").click()); await p.fill("#mIdea", "a realistic warrior with a sword"); await p.click("#mMake"); await p.waitForFunction(() => !document.querySelector("#mActions").hidden && document.querySelector("#mActions").children.length, null, { timeout: 60000 });
  const [d] = await Promise.all([p.waitForEvent("download", { timeout: 60000 }), p.locator("#mGLB").evaluate(b => b.click())]); const b = readFileSync(await d.path()); assert.equal(b.toString("latin1", 0, 4), "glTF"); assert.equal(b.readUInt32LE(8), b.length); const j = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
  assert.ok(j.animations?.length >= 1, "no animations"); assert.ok(j.skins?.length, "no skeleton"); assert.ok(j.meshes.length); for (const a of j.accessors) assert.ok(a.count > 0); return `${Math.round(b.length / 1024)} KB, ${j.animations.length} animations, ${j.skins[0].joints.length} bones`;
});
await check("game: make, edit by words, draw a map, export and replay", {}, async (p, ctx) => {
  await open(p); await p.evaluate(() => document.querySelector("[data-open-studio],#studioBtn,#gStudioBtn,.side-make [id]")?.click()); if (!await p.locator("#studio[open]").count()) await p.locator("#chips .tile").nth(1).click();
  await p.waitForSelector("#gIdea", { state: "visible" }); await p.fill("#gIdea", "tower defense in the forest"); await p.click("#gMake"); await p.waitForSelector("#gChangeIn", { state: "visible", timeout: 60000 });
  await p.fill("#gChangeIn", "start with 500 gold and make it night"); await p.click("#gChangeBtn"); await p.waitForFunction(() => /500/.test(document.querySelector("#gSteps").innerText), null, { timeout: 60000 });
  assert.ok(await p.locator("#mapBox").isVisible(), "no map editor"); await p.locator("#mapBox summary").click(); await p.locator("[data-tile=tree]").click(); const box = p.locator("#mapCv"); await box.scrollIntoViewIfNeeded(); const before = await box.evaluate(c => c.toDataURL()); const b = await box.boundingBox(); await box.dispatchEvent("pointerdown", { pointerId: 1, clientX: b.x + 6, clientY: b.y + 6, bubbles: true }).catch(() => {}); await p.touchscreen.tap(b.x + 6, b.y + 6); assert.notEqual(await box.evaluate(c => c.toDataURL()), before, "the tile was not drawn");
  await p.click("#mapApply"); await p.waitForTimeout(2500); const [d] = await Promise.all([p.waitForEvent("download", { timeout: 60000 }), p.locator("#gSave").evaluate(b => b.click())]);
  const html = readFileSync(await d.path(), "utf8"), file = join(mkdtempSync(join(tmpdir(), "kg-")), "game.html"); writeFileSync(file, html); const g = await ctx.newPage(), bad = []; g.on("pageerror", e => bad.push(e.message)); await ctx.setOffline(true); await g.goto("file://" + file); await g.waitForSelector("canvas"); await g.waitForTimeout(2500); assert.deepEqual(bad, []); await ctx.setOffline(false); return Math.round(html.length / 1024) + " KB file, plays offline";
});
await check("projects group chats, history is dated", {}, async p => {
  await open(p); await p.evaluate(() => { localStorage.setItem("kestrel:v31Projects", JSON.stringify([{ id: "p1", name: "Exam", links: [] }])); }); await open(p); await p.evaluate(() => document.querySelector('[data-proj="p1"]').click()); await ask(p, "2+2*5"); assert.match(await p.locator('[data-proj="p1"]').evaluate(b => b.textContent), /1/); assert.match(await p.locator("#list").evaluate(b => b.textContent), /Today/); await p.reload(); await p.waitForSelector("#list .item", { state: "attached" }); assert.equal(await p.locator("#list .item").count(), 1);
});
await check("old chats from earlier versions stay", {}, async p => {
  await p.goto(SITE + "kestrel-v31.svg"); await p.evaluate(() => { localStorage.setItem("kestrel:chats", JSON.stringify([{ id: "old1", title: "My V30 chat", msgs: [{ role: "user", content: "hi" }, { role: "assistant", content: "hello from V30" }], updated: Date.now() - 9e8 }])); }); await open(p, ""); await p.waitForFunction(() => /My V30 chat/.test(document.querySelector("#list").textContent)); await p.reload(); await p.waitForFunction(() => /My V30 chat/.test(document.querySelector("#list").textContent));
});
await check("lab shows measured numbers", {}, async p => { await open(p); await p.evaluate(() => document.querySelector("#labBtn").click()); await p.waitForFunction(() => document.querySelectorAll("#labMaths .lr").length >= 8 && !document.querySelector("#labRun").disabled); return (await p.locator("#labMaths .lr b:not(i b)").allInnerTexts()).filter(Boolean).join(" "); });
await check("offline: the whole site opens and solves without a network", {}, async (p, ctx) => {
  await p.goto(SITE); await p.waitForSelector(".hello h1"); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller); await p.waitForTimeout(1500); await ctx.setOffline(true); await p.reload(); await p.waitForSelector(".hello h1"); await ask(p, "Solve x⁴−10x²+1=0"); await p.waitForSelector(".katex"); assert.match(await raw(p), /√/); await p.evaluate(() => document.fonts.ready); await ask(p, "draw a blue cat in the forest"); await p.waitForSelector(".art-edit", { timeout: 60000 });
  const t = []; for (let i = 0; i < 3; i++) { const s = Date.now(); await p.reload(); await p.waitForSelector(".hello h1, .ans"); t.push(Date.now() - s); } return "offline reload " + Math.min(...t) + " ms";
});
for (const [w, h] of [[320, 640], [430, 932], [932, 430], [820, 1180], [1440, 900]]) await check(`layout ${w}x${h}`, { viewport: { width: w, height: h } }, async p => { await open(p); await ask(p, FOUR[2][0]); const o = await p.evaluate(() => [document.body.scrollWidth - innerWidth, document.querySelector("#sendBtn").getBoundingClientRect().right - innerWidth]); assert.ok(o[0] <= 1 && o[1] <= 0, o.join()); });
console.log(`${passed} passed, ${failed} failed`); if (errors.length) console.log("page errors:", [...new Set(errors)]); await browser.close(); process.exit(failed || errors.length ? 1 : 0);
