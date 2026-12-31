import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import * as Brain from "../v37/brain.js";
import { merge, lite } from "../v37/store.js";
import { RU37, PAT37 } from "../v37/ru.js";
const ask = (q, o = {}) => (Brain.think(q, { lang: "auto", session: {}, ...o }) || {}).text || "";
test("exact school answers in Russian and English", () => {
  for (const [q, a] of [["столица Канады", "Оттава"], ["what is the capital of Japan", "Tokyo"], ["когда пишется нн", "НН"], ["правило тся и ться", "Что дела"], ["15% от 240", "36"]]) assert.ok(ask(q).includes(a), q + " -> " + ask(q));
});
test("says nothing when it does not know", () => { for (const q of ["кто выиграл чемпионат мира 1986", "абвгд ыыы", "tell me about the history of glass"]) assert.equal(Brain.think(q, { session: {} }), null, q); });
test("someone in danger gets help, not a joke", () => { for (const q of ["я не хочу жить", "i want to die"]) assert.match(ask(q), /112|emergency/); });
test("requests become jobs", () => {
  const j = q => Brain.tasks(q).map(x => x.do).join(",");
  assert.equal(j("сделай игру про кота"), "game"); assert.equal(j("нарисуй дракона"), "image"); assert.equal(j("сделай 3d модель робота"), "model"); assert.equal(j("сделай всё сам"), "all"); assert.equal(j("surprise me"), "all");
  assert.equal(j("игра: рыцарь против скелетов"), "game"); assert.equal(j("картинка: кит в море"), "image"); assert.equal(j("нарисуй кота и сделай игру про рыцаря"), "image,game"); assert.equal(j("как сделать игру в роблоксе?"), "");
});
test("the designer knows every genre", () => { for (const [q, g] of [["tower defense коты против зомби", "tower"], ["футбольный матч", "football"], ["гонка ночью", "racing"], ["обби на платформах", "platformer"], ["кликер про пиццу", "clicker"], ["змейка в лесу", "snake"], ["космический шутер, дракон против пришельцев", "shooter"], ["рыцарь против скелетов", "survivor"], ["собери монеты в пустыне", "collect"]]) assert.equal(Brain.design(q).genre, g, q); });
test("a running language model keeps long questions", () => { assert.equal(Brain.think("напиши рассказ про море", { session: {}, exact: true }), null); assert.ok(ask("столица Франции", { exact: true }).includes("Париж")); });
test("chats: the newer copy wins and pictures come back", () => {
  const full = [{ id: "a", updated: 1, title: "t", msgs: [{ role: "user", content: "q" }, { role: "assistant", content: "x", images: [{ src: "data:image/jpeg;base64,AA" }] }] }], small = full.map(lite); assert.equal(small[0].msgs[1].images[0].src, ""); small[0].updated = 2; small[0].msgs.push({ role: "user", content: "new" });
  const m = merge(small, full); assert.equal(m.length, 1); assert.equal(m[0].msgs.length, 3); assert.equal(m[0].msgs[1].images[0].src, "data:image/jpeg;base64,AA");
});
test("Russian interface texts are really Russian", () => { for (const [k, v] of Object.entries(RU37)) if (k !== "3D-Kestrel" && k !== "Micro") assert.match(v, /[а-яё]/i, k); for (const [re] of PAT37) assert.ok(re instanceof RegExp); });
test("every file saved for offline use exists, and versions match", () => {
  const sw = readFileSync("sw.js", "utf8"), html = readFileSync("index.html", "utf8"); for (const f of JSON.parse(sw.match(/const CORE = (\[[^\]]+\])/)[1])) assert.ok(f === "./" || existsSync(f), f);
  const v = html.match(/APP_VERSION="(\d+)"/)[1]; assert.match(sw, new RegExp(`kestrel-site-v${v}"`)); assert.match(html, new RegExp(`document\\.title=[^;]*V${v}"`)); assert.ok(readFileSync("manifest.webmanifest", "utf8").includes(`?v=${v}`));
});
