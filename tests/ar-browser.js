import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({
  viewport: { width: 932, height: 430 },
  serviceWorkers: "block",
});
p.setDefaultTimeout(15000);
const errors = [];
p.on("pageerror", (e) => {
  // Playwright's own "block service workers" script fails inside sandboxed frames.
      if (/serviceWorker' property from 'Navigator/.test(e.message)) return;
      errors.push(e.message);
  console.error(e.message);
});
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 160));
});
try {
  if (process.env.NO_WORKER || !process.env.REAL)
    await p.addInitScript(() => {
      window.Worker = undefined;
    });
  await p.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      if (!window.allow) throw new DOMException("Denied", "NotAllowedError");
      window.constraints = constraints;
      const c = document.createElement("canvas");
      c.width = 932;
      c.height = 430;
      const ctx = c.getContext("2d");
      for (let y = 0; y < 430; y += 6)
        for (let x = 0; x < 932; x += 6) {
          ctx.fillStyle = "hsl(32 40% " + (20 + Math.random() * 50) + "%)";
          ctx.fillRect(x, y, 6, 6);
        }
      const image = ctx.getImageData(0, 0, c.width, c.height);
      window.media = c.captureStream(25);
      const timer = setInterval(() => {
        if (!window.media.active) {
          clearInterval(timer);
          return;
        }
        if (window.obscured) {
          ctx.fillStyle = "black";
          ctx.fillRect(0, 0, 932, 430);
        } else ctx.putImageData(image, 0, 0);
      }, 40);
      return window.media;
    };
  });
  if (!process.env.REAL)
    await p.route("**/hand/vision_bundle.mjs", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: "export const FilesetResolver={forVisionTasks:()=>({})},HandLandmarker={createFromOptions:()=>({detectForVideo:()=>({landmarks:window.simulated||[]}),close(){window.closedDetector=true}})}",
      }),
    );
  await p.goto("http://127.0.0.1:8200/?safe=1");
  await p.evaluate(() => document.querySelector("#lensButton").click());
  await p.waitForFunction(() => arHint.textContent.includes("denied"));
  await p.evaluate(() => (window.allow = true));
  await p.click("#arNext");
  await p.waitForFunction(() => arNext.textContent === "Place");
  assert.equal(
    await p.evaluate(() => constraints.video.facingMode.ideal),
    "environment",
  );
  // The board follows the phone's tilt until it is placed.
  const top = () => p.evaluate(() => +arBoard.style.transform.split(",")[3]);
  const flatDown = await top();
  await p.evaluate(() => dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta: 5, gamma: 0 })));
  await p.waitForTimeout(900);
  assert.notEqual(await top(), flatDown);
  await p.click("#arNext");
  await p.waitForFunction(() => arNext.textContent === "Skip");
  await p.click("#arNext");
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  await p.evaluate(() => (window.obscured = true));
  await p.waitForFunction(() => arState.textContent.includes("Table lost"));
  if (!process.env.REAL) {
    await p.evaluate(
      () =>
        (window.simulated = [
          Array.from({ length: 21 }, (_, i) => ({
            x: 0.5 + (i % 4) * 0.04,
            y: 0.55 + Math.floor(i / 4) * 0.04,
            z: 0,
          })),
        ]),
    );
    await p.waitForFunction(
      () =>
        document.querySelectorAll("#arDots i:not([hidden])").length === 5 &&
        arCount.textContent === "1",
    );
    assert.equal(await p.inputValue("#input"), "");
    if (process.env.SHOT) await p.screenshot({ path: "../loss.png" });
    await p.evaluate(() => (window.simulated = []));
  }
  await p.evaluate(() => (window.obscured = false));
  await p.waitForFunction(() => arState.textContent === "Ready");
  await p.evaluate(() => (window.obscured = true));
  await p.waitForFunction(() => arNext.textContent === "Continue");
  await p.click("#arNext");
  await p.waitForFunction(() => arState.textContent === "Ready" && arFixed.hidden);
  const key = async (k) => {
    await p
      .locator('#arBoard [data-key="' + k + '"]')
      .first()
      .click();
  };
  if (!process.env.REAL) {
    await p.evaluate(() => {
      const box = document
        .querySelector('[data-key="a"]')
        .getBoundingClientRect();
      const x = (box.left + box.width / 2) / 932,
        y = (box.top + box.height / 2) / 430;
      window.simulated = [
        Array.from({ length: 21 }, (_, i) => ({
          x,
          y: i ? y : y + 0.18,
          z: 0,
        })),
      ];
    });
    await p.waitForTimeout(320);
    await p.evaluate(() => (simulated[0][8].z = 0.06));
    await p.waitForFunction(
      () => document.querySelector("#input").value === "a",
    );
    await p.evaluate(() => (window.simulated = []));
    await key("Backspace");
  }
  await key("Shift");
  await key("h");
  await key("i");
  await key("Space");
  assert.equal(await p.inputValue("#input"), "Hi ");
  await key("Enter");
  await p.waitForFunction(() => !lens.open);
  assert.equal(await p.evaluate(() => media.active), false);
  assert.ok(await p.evaluate(() => !arVideo.srcObject && !lens.open));
  if (!process.env.REAL) assert.ok(await p.evaluate(() => closedDetector));
  assert.ok(
    await p
      .locator("#col")
      .innerText()
      .then((x) => x.includes("Hi")),
  );
  await p.evaluate(() => document.querySelector("#lensButton").click());
  await p.waitForFunction(() => arNext.textContent === "Place");
  await p.setViewportSize({ width: 390, height: 770 });
  await p.waitForTimeout(300);
  if (process.env.SHOT) await p.screenshot({ path: "../portrait.png" });
  assert.ok(
    await p.evaluate(
      () =>
        arBoard.getBoundingClientRect().width > 350 &&
        lensClose.getBoundingClientRect().right <= 390,
    ),
  );
  await p.evaluate(() =>
    media.getVideoTracks()[0].dispatchEvent(new Event("ended")),
  );
  await p.waitForFunction(() => arHint.textContent.includes("disconnected"));
  assert.equal(await p.evaluate(() => media.active), false);
  await p.click("#lensClose");
  assert.deepEqual(errors, []);
  console.log("AR camera, tracking, keyboard and cleanup passed");
} finally {
  console.log(
    await p
      .locator("#lens")
      .innerText()
      .then((x) => x.slice(-220)),
  );
  await browser.close();
}
