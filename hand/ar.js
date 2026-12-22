import { fit, map, unit, valid, css, cover, surface } from "./plane.js";
import { layout, lookup, fingers, suggestions } from "./taps.js";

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
  let calibration,
    adjustment,
    drag,
    attempt = 0,
    staleAt = 0;
  const handles = [],
    dots = [];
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
  // Cut the projected layer around the palm and five finger chains.
  // Keep the video as a single native layer, without copying its pixels.
  const masks = [...root.querySelectorAll("#arCut path")];
  function occlude(hands) {
    $("arPlane").classList.toggle("masked", hands.length > 0);
    masks.forEach((path, i) => {
      const hand = hands[i];
      if (!hand) {
        if (path.hasAttribute("d")) path.removeAttribute("d");
        return;
      }
      const p = hand.map((point) => {
        const [x, y] = cover(
          point,
          width,
          height,
          video.videoWidth,
          video.videoHeight,
        );
        return [Math.round(x * width), Math.round(y * height)];
      });
      const distance = (a, b) =>
        Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]);
      const size = Math.max(distance(0, 9), distance(5, 17), distance(5, 8));
      const line = (indices) =>
        "M" + indices.map((j) => p[j].join(",")).join("L");
      let d = line([0, 1, 2, 5, 9, 13, 17]) + "Z";
      for (const j of [1, 5, 9, 13, 17])
        d += line([j, j + 1, j + 2, j + 3, j + 2, j + 1, j]);
      path.setAttribute("d", d);
      path.setAttribute("stroke-width", Math.max(7, Math.round(size * 0.24)));
    });
  }
  function resetHands() {
    occlude([]);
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
    info("Paused", text, "Retry", start);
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
    if (k === "Shift") {
      upper = !upper;
      render();
      return;
    }
    const el = keys.find((x) => x.key === k)?.el;
    el?.animate?.(
      [
        { background: "#fff", color: "#223", boxShadow: "0 0 25px white" },
        { background: "transparent" },
      ],
      { duration: 215 },
    );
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
    else v += upper ? shift[+(lang === "ru")][k] || k.toUpperCase() : k;
    edit(v);
    if (upper && k.length === 1) {
      upper = false;
      render();
    }
  }
  function render() {
    const ru = +(lang === "ru"),
      r = rows[ru];
    keys = layout([
      r[0],
      r[1].slice(1),
      r[2].slice(1),
      r[3],
      ["Lang", "Space"],
    ]);
    {
      const scale = 1178 / Math.max(...keys.map((k) => k.x + k.w));
      for (const k of keys) {
        k.x *= scale;
        k.w *= scale;
      }
    }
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
          Lang: ru ? "EN" : "RU",
          Space: "",
          Shift: upper ? "⇧ ON" : "Shift",
        }[k.key] ?? (upper ? alt || k.key.toUpperCase() : k.key),
      );
      if (k.key.length > 1) b.className = "wide";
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
    $("arFixed").hidden = false;
    phase = "place";
    target = null;
    width = root.clientWidth;
    height = root.clientHeight;
    for (const node of [$("arCut"), $("arCut").querySelector("rect")]) {
      node.setAttribute("width", width);
      node.setAttribute("height", height);
    }
    options.hidden = true;
    board.hidden = false;
    board.style.opacity = 1;
    $("arHandles").hidden = false;
    resetHands();
    project();
    info(
      "01  ·  Surface",
      "Drag corners onto the table. Anchor with hands clear, or choose Fixed for a steady phone.",
      "Anchor",
      anchor,
    );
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
    };
  });
  on(root, "pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId || phase !== "place") return;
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
  on($("arReset"), "click", place);
  on($("arSend"), "click", () => {
    if (input.value.trim()) sendMessage();
  });
  on($("arTune"), "click", () => {
    options.hidden = !options.hidden;
    resetHands();
    adjustment = corners;
    $("arScale").value = 100;
    $("arAngle").value = 0;
  });
  for (const id of ["arScale", "arAngle"])
    on($(id), "input", () => {
      if (!stream) return;
      if (phase !== "place") {
        place();
        options.hidden = false;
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
  const sense = $("arSense");
  sense.value = store.get("arSense", 5);
  on(sense, "input", () => store.set("arSense", +sense.value));
  on($("arMotion"), "click", async () => {
    const b = $("arMotion");
    try {
      const D = window.DeviceOrientationEvent;
      if (
        !D ||
        (D.requestPermission && (await D.requestPermission()) !== "granted")
      )
        throw Error();
      b.textContent = "Waiting for motion…";
      on(window, "deviceorientation", (e) => {
        if (e.gamma == null || e.beta == null) return;
        roll =
          ((Math.abs(screen.orientation?.angle || window.orientation) === 90
            ? e.beta
            : e.gamma) *
            Math.PI) /
          180;
        b.textContent = "Motion assist enabled";
      });
      b.disabled = true;
    } catch {
      b.textContent = "Motion unavailable";
    }
  });
  $("arMotion").disabled = false;
  $("arMotion").textContent = "Enable motion assist";
  function typing() {
    resetHands();
    phase = "typing";
    info(fixed ? "Fixed" : "Anchored");
  }
  function calibrate() {
    if (!locked || !detector) return;
    options.hidden = true;
    resetHands();
    phase = "calibrate";
    calibration = { peak: 0 };
    info(
      "02  ·  Tap",
      "Hold one index finger above a key, tap the table and lift.",
      "Use default",
      typing,
    );
  }
  on($("arCal"), "click", () => {
    if (locked) calibrate();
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
    $("arFixed").hidden = true;
    $("arHandles").hidden = true;
    options.hidden = true;
    if (phase === "typing" || phase === "lostTyping") typing();
    else if (detector) calibrate();
    else {
      phase = "anchor";
      info("Fixed", "Loading hand tracking…");
    }
  }
  on($("arFixed"), "click", useFixed);
  function pauseTracking() {
    if (fixed || phase === "lost" || phase === "lostTyping") return;
    phase = phase === "typing" ? "lostTyping" : "lost";
    locked = false;
    stable = 0;
    target = null;
    aims = [];
    $("arFixed").hidden = true;
    info(
      "Table lost",
      "Keep phone still to use the current position.",
      "Use fixed",
      useFixed,
    );
  }
  function result({ quad, count }) {
    pending = false;
    if (count < 9) {
      place();
      info(
        "Low texture",
        "Use Fixed with a steady phone, or add a patterned mat and anchor again.",
        "Anchor",
        anchor,
      );
      return;
    }
    const now = performance.now();
    if (!quad) {
      stable = 0;
      if (++misses >= 3) pauseTracking();
      return;
    }
    misses = 0;
    lastGood = now;
    lastRoll = roll;
    target = quad;
    if (!locked && ++stable >= 2) {
      locked = true;
      board.style.opacity = 1;
      if (phase === "typing" || phase === "lostTyping") typing();
      else if (detector) calibrate();
      else info("Surface anchored", "Loading local finger tracking…");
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
    info("Locking surface", "Keep the phone steady…");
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
    const threshold = 0.245 - sense.value * 0.021;
    const points = track(landmarks, now, threshold);
    occlude(landmarks);
    const count = String(landmarks.length);
    if ($("arCount").textContent !== count) $("arCount").textContent = count;
    const hover = new Set();
    const present = new Set();
    for (const { point, id, travel, hit, down } of points) {
      present.add(id);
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
        presses.set(old.key, now);
        press(old.key);
      }
      if (!down && travel < threshold * 0.55)
        aims[id] = key
          ? { key, start: key === old?.key ? old.start : now, time: now, pos }
          : null;
      if (down) aims[id] = null;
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
      if (latency < 240 && options.hidden) hands(data.landmarks, data.time);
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
      const image = await createImageBitmap(video);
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
      error("Hand tracking unavailable. Check Safari and your connection.");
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
    if (video.readyState < 2 || video.currentTime === lastVideo) {
      if (now - staleAt > 4500) error("Camera interrupted.");
      return;
    }
    staleAt = now;
    lastVideo = video.currentTime;
    if (!options.hidden) return;
    if (!fixed && phase !== "place") {
      if (locked && now - lastGood > 750) pauseTracking();
      if (pending && now - pendingAt > 2500) {
        place();
        info(
          "Tracker interrupted",
          "Place the keyboard again.",
          "Anchor",
          anchor,
        );
        return;
      }
      if (!pending && now - lastFlow > (locked ? (worker ? 90 : 160) : 220)) {
        lastFlow = now;
        try {
          sample();
        } catch {
          error("Could not read the camera frame.");
          return;
        }
      }
    }
    if (waiting && now - sentAt > 1800) detector?.fallback?.();
    if (!detector || waiting || now - lastInfer < interval) return;
    if (inference) {
      lastInfer = now;
      submit(now);
      return;
    }
    lastInfer = now;
    const t = performance.now();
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
      } else error("Hand tracking stopped.");
      return;
    }
    hands(prediction.landmarks || [], now);
    const cost = performance.now() - t;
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
      "AR Keyboard",
      "Allow the rear camera, then point it at a flat table.",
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
        error("A rear camera is required.");
        return;
      }
      on(camera, "ended", () => {
        if (id === attempt) error("Camera disconnected.");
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
            ? "Camera access denied. Allow Camera in Safari website settings."
            : "Camera unavailable. Close other camera apps and retry.",
        );
    }
  }
  render();
  sync();
  await start();
}
