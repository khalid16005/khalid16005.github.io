import { fit, map, unit, valid, css, cover, surface } from "./plane.js";
import { layout, lookup, fingers, suggestions } from "./taps.js";
import {
  DEFAULT_UP,
  upVector,
  facing,
  flat,
  angleBetween,
  clearShare,
} from "./level.js";
import { createCutout } from "./cutout.js";
import { steady, tuner, guard } from "./steady.js";

const $ = (id) => document.getElementById(id);
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const initial = () =>
  innerWidth < innerHeight
    ? [
        [0.065, 0.43],
        [0.935, 0.43],
        [0.968, 0.68],
        [0.032, 0.68],
      ]
    : [
        [0.085, 0.31],
        [0.915, 0.31],
        [0.97, 0.78],
        [0.03, 0.78],
      ];

export async function createDetector(delegate) {
  const { HandLandmarker, FilesetResolver } =
    await import("./vision_bundle.mjs");
  const path = new URL(".", import.meta.url).href;
  const files = await FilesetResolver.forVisionTasks(path.slice(0, -1));
  return HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: path + "hand_landmarker.task", delegate },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.43,
    minHandPresenceConfidence: 0.45,
    minTrackingConfidence: 0.44,
  });
}

export async function mount({
  signal,
  store,
  input,
  lang,
  rows,
  shift,
  saveLang,
  sendMessage,
  t = (en) => en,
  motion = null,
}) {
  const root = $("lens"),
    board = $("arBoard"),
    video = $("arVideo"),
    options = $("arOptions"),
    next = $("arNext");
  const on = (el, name, fn) => el.addEventListener(name, fn, { signal });
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  let stream,
    detector,
    worker,
    local,
    frame,
    phase = "opening",
    pending = false,
    locked = false,
    delegate = "GPU";
  let corners = initial(),
    inverse,
    keys,
    upper = false,
    caps = false,
    track = fingers(),
    aims = [],
    presses = new Map();
  let width,
    height,
    roll = 0,
    lastRoll = 0,
    lastFlow = 0,
    lastGood = 0,
    lastInfer = 0,
    lastVideo = -1,
    interval = 42,
    slow = 0,
    reduced = false,
    stable = 0;
  // Software WebGL may block the main thread longer than WASM inference.
  const probe = document.createElement("canvas").getContext("webgl2");
  if (!probe) delegate = "CPU";
  else {
    const debug = probe.getExtension("WEBGL_debug_renderer_info");
    if (
      debug &&
      /swiftshader|llvmpipe|software/i.test(
        probe.getParameter(debug.UNMASKED_RENDERER_WEBGL),
      )
    )
      delegate = "CPU";
    probe.getExtension("WEBGL_lose_context")?.loseContext();
  }
  let fixed = false,
    misses = 0,
    inference = null,
    waiting = false,
    sentAt = 0,
    highlighted = new Set();
  let target = null,
    lastDraw = 0,
    pendingAt = 0;
  // Automatic placement: gravity keeps the board flat on the table until it is placed.
  let auto = true,
    up = null,
    rawUp = null,
    aim = [0.5, 0.52],
    lastScan = 0,
    calm = 0,
    clear = 0,
    placedUp = null,
    bumped = false;
  let recent = [],
    before = [],
    recentAt = 0,
    beforeAt = 0,
    lastCut = 0;
  let calibration,
    adjustment,
    drag,
    attempt = 0,
    staleAt = 0;
  const handles = [],
    dots = [];
  // V42: a still board, taps that adapt to the person, and a new scan by itself when the table was lost.
  const smooth = steady(),
    tune2 = tuner(store.get("arPeaks", null)),
    allow = guard(),
    peaks = [];
  let again = false,
    readySince = 0,
    lostAt = 0,
    stillSince = 0,
    handSeen = 0;
  function rescan() {
    place();
    again = true;
  }
  function info(title, text = "", action = "", fn = null) {
    if ($("arState").textContent !== title) $("arState").textContent = title;
    if ($("arHint").textContent !== text) $("arHint").textContent = text;
    $("arGuide").hidden = !text && !action;
    next.hidden = !action;
    next.textContent = action;
    next.onclick = fn;
  }
  function highlight(next) {
    for (const el of highlighted) if (!next.has(el)) el.classList.remove("aim");
    for (const el of next) if (!highlighted.has(el)) el.classList.add("aim");
    highlighted = next;
  }
  // The hands are drawn from the live video above the keyboard, so keys never cover them.
  const cutout = createCutout($("arHand"));
  function occlude(hands, now = performance.now()) {
    const points = hands.map((hand) =>
      hand.map((p) =>
        cover(p, width, height, video.videoWidth, video.videoHeight),
      ),
    );
    if (!points.length && now - recentAt < 260) return; // one missed frame is not a lifted hand
    before = recent;
    beforeAt = recentAt;
    recent = points;
    recentAt = now;
  }
  // Tracking answers a little late: move the skeleton on to where the hand is now.
  function expected(now) {
    if (now - recentAt > 1100) return [];
    const gap = recentAt - beforeAt;
    if (gap < 15 || gap > 500) return recent;
    const k = Math.min(1, (now - recentAt) / gap);
    return recent.map((hand) => {
      const old = before.find(
        (o) => Math.hypot(o[0][0] - hand[0][0], o[0][1] - hand[0][1]) < 0.15,
      );
      return old
        ? hand.map(([x, y], i) => [x + (x - old[i][0]) * k, y + (y - old[i][1]) * k])
        : hand;
    });
  }
  function cut(now) {
    if (phase === "place" || phase === "opening" || board.hidden) return;
    const shown = expected(now);
    if (!shown.length && now - lastCut < 160) return; // idle: only refresh the table picture
    lastCut = now;
    cutout.draw(video, shown, width, height, fixed || !target);
  }
  let small = true, // the hand model works at 224 px, a smaller copy costs less
    audio;
  function wake() {
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
    } catch {}
  }
  // Two short sounds, like a real key: the click and the bottom of the case.
  function click(big) {
    if (!audio || !$("arSound").checked) return;
    const at = audio.currentTime,
      n = Math.floor(audio.sampleRate * 0.03),
      buffer = audio.createBuffer(1, n, audio.sampleRate),
      data = buffer.getChannelData(0);
    for (let i = 0; i < n; i++)
      data[i] = (Math.random() * 2 - 1) * Math.exp((-i / n) * 7);
    const noise = audio.createBufferSource(),
      band = audio.createBiquadFilter(),
      g = audio.createGain();
    noise.buffer = buffer;
    band.type = "bandpass";
    band.frequency.value = (big ? 1500 : 2600) * (0.92 + Math.random() * 0.16);
    band.Q.value = 0.8;
    g.gain.value = 0.5;
    noise.connect(band).connect(g).connect(audio.destination);
    noise.start(at);
    const thud = audio.createOscillator(),
      tg = audio.createGain();
    thud.frequency.setValueAtTime(big ? 120 : 175, at);
    thud.frequency.exponentialRampToValueAtTime(70, at + 0.05);
    tg.gain.setValueAtTime(0.25, at);
    tg.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
    thud.connect(tg).connect(audio.destination);
    thud.start(at);
    thud.stop(at + 0.07);
  }
  function resetHands() {
    recent = before = [];
    recentAt = beforeAt = 0;
    cutout.clear();
    highlight(new Set());
    $("arCount").textContent = "–";

    track = fingers();
    aims = [];
    dots.forEach((d) => (d.hidden = true));
  }
  function release() {
    attempt++;
    cancelAnimationFrame(frame);
    worker?.terminate();
    worker = local = null;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    video.pause();
    video.srcObject = null;
    inference?.terminate();
    inference = null;
    waiting = false;
    detector?.close();
    detector = null;
    canvas.width = canvas.height = 1;
    resetHands();
    pending = false;
    locked = false;
    $("arFixed").hidden = true;
    board.hidden = true;
    $("arHandles").hidden = true;
  }
  signal.addEventListener("abort", () => {
    release();
    store.set("arPeaks", tune2.save());
    audio?.close().catch(() => {});
    next.onclick = null;
    options.hidden = true;
    board.replaceChildren();
    $("arDots").replaceChildren();
    $("arHandles").replaceChildren();
    $("arWords").replaceChildren();
  });
  function error(text) {
    if (signal.aborted) return;
    phase = "error";
    release();
    info(t("Paused", "Пауза"), text, t("Retry", "Ещё раз"), start);
  }
  function edit(value) {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    sync();
  }
  function sync() {
    $("arText").textContent = input.value;
    $("arText").scrollLeft = $("arText").scrollWidth;
    $("arSend").disabled = !input.value.trim();
    $("arWords").replaceChildren();
    if ($("arSuggest").checked)
      for (const word of suggestions(input.value, false)) {
        const b = document.createElement("button");
        b.textContent = word;
        b.onclick = () => edit(input.value.replace(/[а-яёa-z]+$/i, word + " "));
        $("arWords").append(b);
      }
  }
  function press(k) {
    if (phase !== "typing" || !locked || !options.hidden) return;
    if (k === "Lang") {
      lang = lang === "ru" ? "en" : "ru";
      saveLang(lang);
      render();
      return;
    }
    const el = keys.find((x) => x.key === k)?.el;
    click(k.length > 1);
    if (k === "Shift" || k === "Caps") {
      if (k === "Shift") upper = !upper;
      else caps = !caps;
      render();
      return;
    }
    if (el) {
      clearTimeout(el.up);
      el.classList.add("down");
      el.up = setTimeout(() => el.classList.remove("down"), 130);
    }
    if (k === "Enter" && !upper) {
      if (input.value.trim()) setTimeout(() => signal.aborted || sendMessage(), 140);
      return;
    }
    let v = input.value;
    if (k === "Backspace") v = Array.from(v).slice(0, -1).join("");
    else if (k === "Space") {
      if ($("arCorrect").checked) {
        const word = suggestions(v, true).filter(
          (w) => w.length === v.match(/[а-яёa-z]+$/i)?.[0].length,
        );
        if (word.length === 1) v = v.replace(/[а-яёa-z]+$/i, word[0]);
      }
      v += " ";
    } else if (k === "Enter") v += "\n";
    else if (k === "Tab") v += "\t";
    else if (k === "Clear") v = "";
    else {
      const alt = shift[+(lang === "ru")][k];
      v += alt ? (upper ? alt : k) : upper !== caps ? k.toUpperCase() : k;
    }
    edit(v);
    if (upper && k.length === 1) {
      upper = false;
      render();
    }
  }
  function render() {
    const ru = +(lang === "ru"),
      r = rows[ru];
    keys = layout([r[0], r[1], r[2], r[3], ["Lang", "Space", "Clear"]]);
    board.replaceChildren();
    for (const k of keys) {
      const b = (k.el = document.createElement("button"));
      b.dataset.key = k.key;
      b.setAttribute("aria-label", k.key);
      b.style.cssText =
        "left:" +
        k.x +
        "px;top:" +
        k.y +
        "px;width:" +
        k.w +
        "px;height:" +
        k.h +
        "px";
      const alt = shift[ru][k.key];
      if (alt) {
        const small = document.createElement("small");
        small.textContent = alt;
        b.append(small);
      }
      b.append(
        {
          Backspace: "⌫",
          Lang: ru ? "RU → EN" : "EN → RU",
          Space: "",
          Shift: "⇧ Shift",
          Enter: t("Send ↵", "Отпр. ↵"),
          Clear: t("Clear", "Стереть"),
        }[k.key] ??
          (k.key.length > 1
            ? k.key
            : alt
              ? k.key
              : k.key.toUpperCase()),
      );
      if (k.key.length > 1) b.className = "wide";
      if (k.key === "Enter") b.classList.add("send");
      if ((k.key === "Shift" && upper) || (k.key === "Caps" && caps))
        b.classList.add("on");
      if (k.key === "f" || k.key === "j" || k.key === "а" || k.key === "о")
        b.classList.add("home");
      board.append(b);
    }
  }
  function project() {
    inverse = fit(corners, unit);
    board.style.transform = css(corners, width, height);
    handles.forEach((b, i) => {
      b.style.left = corners[i][0] * width + "px";
      b.style.top = corners[i][1] * height + "px";
    });
  }
  function place() {
    if (!stream) return;
    worker?.terminate();
    worker = local = null;
    pending = locked = false;
    stable = 0;
    fixed = false;
    misses = 0;
    $("arFixed").hidden = true; // chosen by itself when the table has no pattern
    phase = "place";
    again = false;
    readySince = 0;
    lostAt = 0;
    smooth.reset();
    auto = true;
    calm = 0;
    bumped = false;
    placedUp = null;
    target = null;
    cutout.forget();
    width = root.clientWidth;
    height = root.clientHeight;
    options.hidden = true;
    board.hidden = false;
    board.style.opacity = 1;
    $("arHandles").hidden = false;
    resetHands();
    root.classList.add("scan");
    lastScan = 0;
    scan(performance.now());
    project();
    if (innerWidth < innerHeight)
      info(
        t("Scanning", "Сканирую"),
        t(
          "Point at the table. Turn the phone sideways for bigger keys.",
          "Наведи на стол. Поверни телефон боком: клавиши будут больше.",
        ),
        t("Place", "Положить"),
        lay,
      );
  }
  // While scanning, the board lies flat on the table and follows the phone.
  function scan(now) {
    if (!auto) return;
    if (rawUp) {
      const old = up;
      up = up ? up.map((v, i) => v + (rawUp[i] - v) * 0.25) : rawUp;
      if (old) calm = angleBetween(old, rawUp) < 0.02 ? calm + 1 : 0;
    } else calm++;
    const q = flat(
      up || DEFAULT_UP,
      { width, height, videoWidth: video.videoWidth || 640, videoHeight: video.videoHeight || 480 },
      {
        scale: $("arScale").value / 100,
        yaw: (-$("arAngle").value * Math.PI) / 180,
        aim,
      },
    );
    if (q && valid(q)) {
      corners = q;
      project();
    }
    if (now - lastScan < 320 || video.readyState < 2) return;
    lastScan = now;
    const w = 96,
      h = Math.max(24, Math.round((96 * height) / width)),
      s = Math.max(w / video.videoWidth, h / video.videoHeight);
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(
      video,
      (w - video.videoWidth * s) / 2,
      (h - video.videoHeight * s) / 2,
      video.videoWidth * s,
      video.videoHeight * s,
    );
    clear = clearShare(ctx.getImageData(0, 0, w, h).data, w, h, corners);
    const low = up && facing(up) < 0.3,
      ready = !low && clear > 0.55 && calm > 6;
    root.classList.toggle("ready", ready);
    if (!ready) readySince = 0;
    else if (!readySince) readySince = now;
    if (again && ready && now - readySince > 1100) {
      // Automatic recalibration: the same person is typing, the phone is still, the table is free.
      again = false;
      lay();
      return;
    }
    info(
      ready ? t("Table found", "Стол найден") : t("Scanning", "Сканирую"),
      low
        ? t("Tilt the phone down at the table.", "Наклони телефон вниз, на стол.")
        : clear <= 0.55
          ? t("Clear some space on the table, or place anyway.", "Освободи место на столе или положи так.")
          : ready
            ? t("Take your hands away and place the keyboard.", "Убери руки и положи клавиатуру.")
            : t("Hold the phone still…", "Держи телефон ровно…"),
      t("Place", "Положить"),
      lay,
    );
  }
  function lay() {
    wake();
    anchor();
  }
  for (let i = 0; i < 4; i++) {
    const h = document.createElement("button");
    h.className = "arHandle";
    h.dataset.corner = i;
    h.setAttribute("aria-label", "Corner " + (i + 1));
    $("arHandles").append(h);
    handles.push(h);
  }
  for (let i = 0; i < 10; i++) {
    const dot = document.createElement("i");
    $("arDots").append(dot);
    dots.push(dot);
    dot.hidden = true;
  }
  on(root, "pointerdown", (e) => {
    if (phase !== "place" || !e.target.closest("#arBoard,.arHandle")) return;
    e.preventDefault();
    root.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      i: e.target.dataset.corner,
      base: corners,
      aim,
    };
  });
  on(root, "pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId || phase !== "place") return;
    // Moving the whole board keeps it flat. Moving a corner switches to manual.
    if (auto && drag.i == null) {
      aim = [
        clamp(drag.aim[0] + (e.clientX - drag.x) / width, 0.2, 0.8),
        clamp(drag.aim[1] + (e.clientY - drag.y) / height, 0.3, 0.75),
      ];
      return;
    }
    if (auto) {
      auto = false;
      root.classList.remove("ready");
      info(
        t("By hand", "Вручную"),
        t("Drag the corners onto the table.", "Поставь углы на стол."),
        t("Place", "Положить"),
        lay,
      );
    }
    const q = drag.base.map(([x, y], i) =>
      drag.i == null || +drag.i === i
        ? [
            clamp(x + (e.clientX - drag.x) / width, 0.025, 0.975),
            clamp(y + (e.clientY - drag.y) / height, 0.1, 0.91),
          ]
        : [x, y],
    );
    if (valid(q)) {
      corners = q;
      project();
    }
  });
  on(root, "lostpointercapture", () => (drag = null));
  on(board, "click", (e) => {
    const b = e.target.closest("button");
    if (b) press(b.dataset.key);
  });
  on($("arReset"), "click", () => place());
  on($("arSend"), "click", () => {
    if (input.value.trim()) sendMessage();
  });
  on($("arTune"), "click", () => {
    options.hidden = !options.hidden;
    resetHands();
    adjustment = corners;
    if (!auto) {
      $("arScale").value = 100;
      $("arAngle").value = 0;
    }
  });
  for (const id of ["arScale", "arAngle"])
    on($(id), "input", () => {
      if (!stream) return;
      if (phase !== "place") {
        place();
        options.hidden = false;
      }
      if (auto) {
        scan(performance.now());
        return;
      }
      const k = $("arScale").value / 100,
        a = ($("arAngle").value * Math.PI) / 180;
      const cx = adjustment.reduce((s, p) => s + p[0], 0) / 4,
        cy = adjustment.reduce((s, p) => s + p[1], 0) / 4;
      const q = adjustment.map(([x, y]) => [
        cx +
          k *
            ((x - cx) * Math.cos(a) -
              (((y - cy) * height) / width) * Math.sin(a)),
        cy +
          k *
            ((y - cy) * Math.cos(a) +
              (((x - cx) * width) / height) * Math.sin(a)),
      ]);
      if (valid(q) && q.every((p) => p.every((v) => v > 0.015 && v < 0.985))) {
        corners = q;
        project();
      }
    });
  for (const id of ["arSuggest", "arCorrect"]) {
    $(id).checked = store.get(id, false);
    on($(id), "change", () => {
      store.set(id, $(id).checked);
      sync();
    });
  }
  $("arText").dataset.empty = t("Message Kestrel", "Сообщение для Kestrel");
  $("arSound").checked = store.get("arSound", true);
  on($("arSound"), "change", () => {
    store.set("arSound", $("arSound").checked);
    wake();
    click();
  });
  on(root, "pointerdown", wake);
  $("arScale").value = 100;
  $("arAngle").value = 0;
  const sense = $("arSense");
  sense.value = store.get("arSense", 5);
  on(sense, "input", () => store.set("arSense", +sense.value));
  let listening = false,
    motionUp = null;
  function listen() {
    if (listening || signal.aborted) return;
    listening = true;
    on(window, "deviceorientation", (e) => {
      if (e.gamma == null || e.beta == null) return;
      const side = screen.orientation?.angle ?? window.orientation ?? 0;
      roll =
        ((Math.abs(side) % 180 === 90 ? e.beta : e.gamma) * Math.PI) / 180;
      rawUp = upVector(e.beta, e.gamma, side);
      $("arMotion").hidden = true;
      // A phone on a stand should not move. If it does, the board is in the wrong place.
      if (
        fixed &&
        placedUp &&
        !bumped &&
        phase === "typing" &&
        angleBetween(placedUp, rawUp) > 0.06
      ) {
        bumped = true;
        stillSince = 0;
        info(
          t("Phone moved", "Телефон сдвинулся"),
          t("Hold still: the keyboard will be placed again.", "Держи ровно: клавиатура встанет заново."),
          t("Scan now", "Сканировать"),
          rescan,
        );
      }
      if (bumped && phase === "typing") {
        const now = performance.now();
        if (!motionUp || angleBetween(motionUp, rawUp) > 0.012) {
          motionUp = rawUp;
          stillSince = now;
        } else if (stillSince && now - stillSince > 1300) rescan();
      }
    });
  }
  const D = window.DeviceOrientationEvent;
  if (D && !D.requestPermission) listen();
  else motion?.then((ok) => ok === "granted" && listen());
  $("arMotion").hidden = !D?.requestPermission;
  on($("arMotion"), "click", async () => {
    try {
      if ((await D.requestPermission()) !== "granted") throw Error();
      listen();
    } catch {
      $("arMotion").textContent = t("Motion is blocked", "Датчик заблокирован");
    }
  });
  function typing() {
    resetHands();
    phase = "typing";
    info(t("Ready", "Готово"));
  }
  function calibrate(again) {
    if (!locked || !detector) return;
    if (again !== true && store.get("arTuned", false)) return typing();
    options.hidden = true;
    resetHands();
    phase = "calibrate";
    calibration = { peak: 0 };
    info(
      t("One test tap", "Пробный удар"),
      t(
        "Hold one index finger above a key, tap the table and lift.",
        "Подержи указательный палец над клавишей, стукни по столу и подними.",
      ),
      t("Skip", "Пропустить"),
      () => {
        store.set("arTuned", true);
        typing();
      },
    );
  }
  on($("arCal"), "click", () => {
    if (locked) calibrate(true);
    else place();
  });
  function useFixed() {
    if (!stream) return;
    worker?.terminate();
    worker = local = null;
    target = null;
    pending = false;
    misses = 0;
    fixed = locked = true;
    root.classList.remove("scan", "ready");
    placedUp = rawUp;
    bumped = false;
    $("arFixed").hidden = true;
    $("arHandles").hidden = true;
    options.hidden = true;
    if (phase === "typing" || phase === "lostTyping") typing();
    else if (detector) calibrate();
    else {
      phase = "anchor";
      info(
        t("Placed", "На месте"),
        t("Loading hand tracking…", "Загружаю распознавание рук…"),
      );
    }
  }
  on($("arFixed"), "click", useFixed);
  function pauseTracking() {
    if (fixed || phase === "lost" || phase === "lostTyping") return;
    phase = phase === "typing" ? "lostTyping" : "lost";
    locked = false;
    stable = 0;
    lostAt = performance.now();
    target = null;
    aims = [];
    $("arFixed").hidden = true;
    info(
      t("Table lost", "Стол потерян"),
      t(
        "Point back at the table, or keep the phone still and continue.",
        "Наведи обратно на стол или держи телефон ровно и продолжай.",
      ),
      t("Continue", "Продолжить"),
      useFixed,
    );
  }
  function result({ quad, count }) {
    pending = false;
    if (count < 9) {
      // A plain table has nothing to follow, so rely on a phone that stays still.
      useFixed();
      return;
    }
    const now = performance.now();
    if (!quad) {
      stable = 0;
      if (locked && now - recentAt < 600 && recent.length) {
        // Hands hide the table. That is typing, not a lost table.
        lastGood = now;
        return;
      }
      if (!locked && phase === "anchor" && ++misses >= 4) return useFixed();
      if (locked && ++misses >= 3) pauseTracking();
      return;
    }
    misses = 0;
    lastGood = now;
    lastRoll = roll;
    lostAt = 0;
    target = smooth.push(quad, now);
    if (!locked && ++stable >= 2) {
      locked = true;
      root.classList.remove("scan", "ready");
      board.style.opacity = 1;
      if (phase === "typing" || phase === "lostTyping") typing();
      else if (detector) calibrate();
      else
        info(
          t("Placed", "На месте"),
          t("Loading hand tracking…", "Загружаю распознавание рук…"),
        );
    }
  }
  function sample(init = false) {
    const w = canvas.width,
      h = canvas.height,
      s = Math.max(w / video.videoWidth, h / video.videoHeight);
    ctx.drawImage(
      video,
      (w - video.videoWidth * s) / 2,
      (h - video.videoHeight * s) / 2,
      video.videoWidth * s,
      video.videoHeight * s,
    );
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const data = {
      w,
      h,
      pixels,
      corners: init ? corners : null,
      roll: roll - lastRoll,
    };
    if (worker) {
      pendingAt = performance.now();
      pending = true;
      worker.postMessage(data, [pixels.buffer]);
      return;
    }
    const gray = new Uint8Array(w * h);
    for (let i = 0; i < gray.length; i++)
      gray[i] =
        (pixels[4 * i] + 2 * pixels[4 * i + 1] + pixels[4 * i + 2]) >> 2;
    if (init) local = surface(gray, w, h, corners);
    result({
      quad: init ? corners : local.track(gray, data.roll),
      count: local.count,
    });
  }
  function anchor() {
    if (phase !== "place" || video.readyState < 2) return;
    $("arFixed").hidden = true;
    phase = "anchor";
    $("arHandles").hidden = true;
    options.hidden = true;
    stable = 0;
    lastRoll = roll;
    info(t("Placing", "Кладу"), t("Keep the phone still…", "Держи телефон ровно…"));
    canvas.width = Math.round((320 * width) / Math.max(width, height));
    canvas.height = Math.round((320 * height) / Math.max(width, height));
    try {
      const current = (worker = new Worker(
        new URL("./flow.js", import.meta.url),
        { type: "module" },
      ));
      current.onmessage = (e) => {
        if (worker === current) result(e.data);
      };
      current.onerror = () => {
        if (worker !== current) return;
        current.terminate();
        worker = null;
        pending = false;
        sample(true);
      };
    } catch {
      worker = null;
    }
    sample(true);
  }
  function hands(landmarks, now) {
    const threshold = tune2.threshold(0.245 - sense.value * 0.021);
    if (landmarks.length) handSeen = now;
    const points = track(landmarks, now, threshold);
    occlude(landmarks, now);
    const struck = [];
    const count = String(landmarks.length);
    if ($("arCount").textContent !== count) $("arCount").textContent = count;
    const hover = new Set();
    const present = new Set(),
      every = [],
      wrists = [null, null];
    for (const { point, id, travel, hit, down } of points) {
      present.add(id);
      every.push({ hand: Math.floor(id / 5), finger: id % 5, travel });
      if (id % 5 === 0) wrists[Math.floor(id / 5)] = points.wrists?.[Math.floor(id / 5)] || null;
      // Remember how deep each accepted tap went.
      if (peaks[id] != null) {
        if (down) peaks[id] = Math.max(peaks[id], travel);
        else {
          tune2.peak(peaks[id]);
          peaks[id] = null;
        }
      }
      const pos = cover(
        point,
        width,
        height,
        video.videoWidth,
        video.videoHeight,
      );
      const dot = dots[id];
      if (dot.hidden) dot.hidden = false;
      dot.style.transform =
        "translate3d(" + pos[0] * width + "px," + pos[1] * height + "px,0)";
      const key = lookup(keys, inverse, pos),
        old = aims[id];
      if (key && id % 5 === 1) hover.add(keys.find((k) => k.key === key).el);
      if (!locked || misses >= 2) {
        aims[id] = null;
        continue;
      }
      if (phase === "calibrate" && id % 5 === 1 && key) {
        calibration.peak = Math.max(calibration.peak, travel);
        if (calibration.peak > 0.085 && travel < calibration.peak * 0.32) {
          sense.value = clamp(
            Math.round((0.245 - calibration.peak * 0.6) / 0.021),
            1,
            9,
          );
          store.set("arSense", +sense.value);
          store.set("arTuned", true);
          typing();
          return;
        }
      }
      if (phase !== "typing") continue;
      if (
        hit &&
        old &&
        now - old.start >= 55 &&
        now - old.time < 210 &&
        Math.hypot(
          (pos[0] - old.pos[0]) * width,
          (pos[1] - old.pos[1]) * height,
        ) <
          width * 0.065 &&
        now - (presses.get(old.key) ?? -Infinity) > 120
      ) {
        struck.push({ hand: Math.floor(id / 5), finger: id % 5, id, key: old.key, travel });
      }
      if (!down && travel < threshold * 0.55)
        aims[id] = key
          ? { key, start: key === old?.key ? old.start : now, time: now, pos }
          : null;
      if (down) aims[id] = null;
    }
    // Neighbour fingers dip together, and a resting hand puts every finger down: neither is typing.
    for (const best of allow(struck, every, wrists, now)) {
      presses.set(best.key, now);
      peaks[best.id] = best.travel;
      if (best.key === "Backspace") tune2.erase(now);
      else tune2.hit(now);
      press(best.key);
    }
    highlight(hover);
    dots.forEach((d, i) => {
      if (!present.has(i) && !d.hidden) d.hidden = true;
    });
    aims.forEach((_, i) => {
      if (!present.has(i)) aims[i] = null;
    });
  }
  function background(id) {
    if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap)
      return loadModel(id);
    let w;
    try {
      w = new Worker(new URL("./inference.js", import.meta.url));
    } catch {
      return loadModel(id);
    }
    inference = w;
    const timeout = setTimeout(fallback, 18000);
    function fallback() {
      clearTimeout(timeout);
      if (inference !== w || id !== attempt) return;
      w.terminate();
      inference = null;
      waiting = false;
      detector = null;
      resetHands();
      loadModel(id);
    }
    w.onerror = (e) => {
      e.preventDefault();
      fallback();
    };
    w.onmessage = ({ data }) => {
      if (inference !== w || id !== attempt) return;
      if (data.failed) return fallback();
      if (data.ready) {
        clearTimeout(timeout);
        detector = {
          close() {
            w.terminate();
            clearTimeout(timeout);
          },
          fallback,
        };
        if (locked && phase !== "typing") calibrate();
        return;
      }
      waiting = false;
      const latency = performance.now() - data.time;
      interval = clamp(latency * 1.1, 34, 90);
      // A slow phone still gets its hands shown, only a little later.
      if (latency < 900 && options.hidden) hands(data.landmarks, data.time);
      else resetHands();
      tune(latency);
    };
    signal.addEventListener("abort", () => clearTimeout(timeout), {
      once: true,
    });
  }
  async function submit(now) {
    const w = inference;
    waiting = true;
    sentAt = now;
    try {
      const image = await (video.videoWidth > 520 && small
        ? createImageBitmap(video, { resizeWidth: 448, resizeHeight: Math.round((448 * video.videoHeight) / video.videoWidth), resizeQuality: "low" }).catch(() => {
            small = false;
            return createImageBitmap(video);
          })
        : createImageBitmap(video));
      if (w !== inference) {
        image.close();
        return;
      }
      try {
        w.postMessage({ image, time: now }, [image]);
      } catch (e) {
        image.close();
        throw e;
      }
    } catch {
      if (w === inference) detector.fallback();
    }
  }
  async function loadModel(id) {
    try {
      const lm = await createDetector(delegate);
      if (id !== attempt || signal.aborted) {
        lm.close();
        return;
      }
      detector = lm;
      if (locked && phase !== "typing") calibrate();
    } catch {
      if (id !== attempt) return;
      if (delegate === "GPU") {
        delegate = "CPU";
        return loadModel(id);
      }
      error(
        t(
          "Hand tracking could not load. Check your connection.",
          "Распознавание рук не загрузилось. Проверь интернет.",
        ),
      );
    }
  }
  function tick(now) {
    if (!stream || signal.aborted) return;
    frame = requestAnimationFrame(tick);
    if (target) {
      const dt = clamp(now - lastDraw, 1, 80);
      let moving = false;
      const nextCorners = target.map(([x, y], i) => {
        const [u, v] = corners[i],
          d = Math.hypot((x - u) * width, (y - v) * height);
        if (d < 0.6) return corners[i];
        moving = true;
        const k = 1 - Math.exp(-dt / (d > 8 ? 22 : 58));
        return [u + (x - u) * k, v + (y - v) * k];
      });
      if (moving && valid(nextCorners)) {
        corners = nextCorners;
        project();
      } else target = null;
    }
    lastDraw = now;
    if (phase === "place") scan(now);
    if (video.readyState < 2 || video.currentTime === lastVideo) {
      if (now - staleAt > 4500) error(t("Camera interrupted.", "Камера прервалась."));
      return;
    }
    staleAt = now;
    lastVideo = video.currentTime;
    cut(now);
    if (!options.hidden) return;
    if (!fixed && phase !== "place") {
      if (locked && now - lastGood > 750) pauseTracking();
      if (lostAt && now - lostAt > 5000 && !recent.length) {
        rescan();
        return;
      }
      if (pending && now - pendingAt > 2500) {
        place();
        info(
          t("Tracking stopped", "Слежение прервалось"),
          t("Place the keyboard again.", "Положи клавиатуру ещё раз."),
          t("Place", "Положить"),
          lay,
        );
        return;
      }
      if (!pending && now - lastFlow > (locked ? (worker ? 90 : 160) : 220)) {
        lastFlow = now;
        try {
          sample();
        } catch {
          error(t("Could not read the camera.", "Не удалось прочитать камеру."));
          return;
        }
      }
    }
    if (waiting && now - sentAt > 1800) detector?.fallback?.();
    // No hands for a while: look for them less often, so the phone stays cool.
    const pace = now - handSeen > 2500 ? Math.max(interval, 110) : interval;
    if (document.hidden || !detector || waiting || now - lastInfer < pace) return;
    if (inference) {
      lastInfer = now;
      submit(now);
      return;
    }
    lastInfer = now;
    const began = performance.now();
    let prediction;
    try {
      prediction = detector.detectForVideo(video, now);
    } catch {
      detector.close();
      detector = null;
      resetHands();
      if (delegate === "GPU") {
        delegate = "CPU";
        loadModel(attempt);
      } else error(t("Hand tracking stopped.", "Распознавание рук остановилось."));
      return;
    }
    hands(prediction.landmarks || [], now);
    const cost = performance.now() - began;
    interval = clamp(interval * 0.85 + cost * 1.65 * 0.15, 34, 105);
    tune(cost);
  }
  function tune(cost) {
    slow = cost > 44 ? slow + 1 : Math.max(0, slow - 1);
    if (!inference && slow >= 6 && cost > 120 && delegate === "GPU") {
      detector.close();
      detector = null;
      delegate = "CPU";
      resetHands();
      loadModel(attempt);
    }
    if (slow >= 12 && !reduced) {
      reduced = true;
      stream
        .getVideoTracks()[0]
        .applyConstraints?.({
          // Preserve calibrated framing when throttling.
          frameRate: { ideal: 20 },
        })
        .catch(() => {});
    }
  }
  on(window, "resize", () => {
    if (stream) {
      aim = [0.5, 0.52];
      corners = initial();
      render();
      place();
    }
  });
  async function start() {
    const id = ++attempt;
    staleAt = lastVideo = lastFlow = lastInfer = 0;
    reduced = false;
    target = null;
    info(
      t("Table keyboard", "Клавиатура на столе"),
      t(
        "Allow the camera, then point it at a table.",
        "Разреши камеру и наведи её на стол.",
      ),
    );
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error();
      const media = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      });
      if (id !== attempt || signal.aborted) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = media;
      const camera = media.getVideoTracks()[0];
      if (camera.getSettings?.().facingMode === "user") {
        error(t("A rear camera is needed.", "Нужна задняя камера."));
        return;
      }
      on(camera, "ended", () => {
        if (id === attempt) error(t("Camera disconnected.", "Камера отключилась."));
      });
      video.srcObject = media;
      await video.play();
      if (id !== attempt) return;
      place();
      staleAt = performance.now();
      frame = requestAnimationFrame(tick);
      background(id);
    } catch (e) {
      if (id === attempt)
        error(
          e.name === "NotAllowedError"
            ? t(
                "Camera access denied. Allow the camera for this site in the browser settings.",
                "Нет доступа к камере. Разреши камеру для сайта в настройках браузера.",
              )
            : t(
                "Camera unavailable. Close other camera apps and retry.",
                "Камера недоступна. Закрой другие приложения с камерой.",
              ),
        );
    }
  }
  render();
  sync();
  await start();
}
