// Shows the real hands in front of the keyboard.
// 1. The hand skeleton says where a hand can be.
// 2. Colours decide which of those pixels are hand and which are table.
// 3. Those pixels of the live video are drawn above the keyboard.
const LONG = 224;
const FINGERS = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
];
const ycc = (r, g, b) => [
  0.299 * r + 0.587 * g + 0.114 * b,
  128 - 0.169 * r - 0.331 * g + 0.5 * b,
  128 + 0.5 * r - 0.419 * g - 0.081 * b,
];

export function createCutout(canvas) {
  const out = canvas.getContext("2d");
  const small = document.createElement("canvas"),
    sctx = small.getContext("2d", { willReadFrequently: true });
  const shape = document.createElement("canvas"),
    gctx = shape.getContext("2d", { willReadFrequently: true });
  const mask = document.createElement("canvas"),
    mctx = mask.getContext("2d");
  let W = 0,
    H = 0,
    w = 0,
    h = 0,
    alpha,
    table,
    known,
    image,
    painted = false;

  function resize(width, height) {
    const s = LONG / Math.max(width, height),
      a = Math.max(8, Math.round(width * s)),
      b = Math.max(8, Math.round(height * s));
    if (a === w && b === h && W === width && H === height) return;
    W = width;
    H = height;
    w = a;
    h = b;
    for (const c of [small, shape, mask]) {
      c.width = w;
      c.height = h;
    }
    const k = Math.min(1.5, window.devicePixelRatio || 1, 1100 / Math.max(W, H));
    canvas.width = Math.round(W * k);
    canvas.height = Math.round(H * k);
    alpha = new Float32Array(w * h);
    table = new Float32Array(w * h * 3);
    known = new Uint8Array(w * h);
    image = mctx.createImageData(w, h);
    painted = false;
  }
  // Same crop as CSS object-fit: cover
  function cover(ctx, video, cw, ch) {
    const s = Math.max(cw / video.videoWidth, ch / video.videoHeight),
      a = video.videoWidth * s,
      b = video.videoHeight * s;
    ctx.drawImage(video, (cw - a) / 2, (ch - b) / 2, a, b);
  }
  // hand = 21 [x, y] points in 0..1 of the screen
  function skeleton(hand, colour, width, palm) {
    const p = hand.map(([x, y]) => [x * w, y * h]);
    const go = (ids) =>
      ids.forEach((id, i) =>
        i ? gctx.lineTo(...p[id]) : gctx.moveTo(...p[id]),
      );
    gctx.strokeStyle = gctx.fillStyle = colour;
    gctx.lineWidth = width;
    gctx.beginPath();
    for (const f of FINGERS) go(f);
    gctx.stroke();
    gctx.beginPath();
    go([0, 1, 5, 9, 13, 17]);
    gctx.closePath();
    gctx.fill();
    gctx.lineWidth = width * palm;
    gctx.stroke();
    // The arm continues from the wrist, away from the fingers.
    const dx = p[0][0] - p[9][0],
      dy = p[0][1] - p[9][1],
      wide = Math.hypot(p[5][0] - p[17][0], p[5][1] - p[17][1]);
    return { dx, dy, wide, wrist: p[0], p };
  }
  const size = (hand) => {
    const d = (a, b) =>
      Math.hypot(
        (hand[a][0] - hand[b][0]) * w,
        (hand[a][1] - hand[b][1]) * h,
      );
    return Math.max(d(0, 9), d(5, 17), d(5, 8), 6);
  };
  function layer(hands, colour, thick, palm, arm) {
    gctx.lineCap = gctx.lineJoin = "round";
    for (const hand of hands) {
      const s = size(hand),
        { dx, dy, wide, wrist } = skeleton(hand, colour, s * thick, palm);
      if (arm) {
        gctx.lineWidth = Math.max(wide, s * 0.55) * arm;
        gctx.beginPath();
        gctx.moveTo(...wrist);
        gctx.lineTo(wrist[0] + dx * 4, wrist[1] + dy * 4);
        gctx.stroke();
      }
    }
  }
  const model = () => ({ n: 0, m: [0, 0, 0], s: [0, 0, 0] });
  function add(o, c) {
    o.n++;
    for (let i = 0; i < 3; i++) {
      o.m[i] += c[i];
      o.s[i] += c[i] * c[i];
    }
  }
  function finish(o, floor) {
    if (o.n < 12) return null;
    const m = o.m.map((v) => v / o.n);
    return {
      m,
      v: o.s.map((v, i) => Math.max(floor[i], v / o.n - m[i] * m[i])),
    };
  }
  const far = (c, o) =>
    ((c[0] - o.m[0]) ** 2 / o.v[0]) * 0.6 +
    (c[1] - o.m[1]) ** 2 / o.v[1] +
    (c[2] - o.m[2]) ** 2 / o.v[2];

  function learn(px, free) {
    for (let i = 0; i < w * h; i++) {
      if (free && !free(i)) continue;
      const k = known[i] ? 0.16 : 1;
      for (let c = 0; c < 3; c++)
        table[3 * i + c] += k * (px[4 * i + c] - table[3 * i + c]);
      known[i] = 1;
    }
  }
  function clear() {
    if (painted) out.clearRect(0, 0, canvas.width, canvas.height);
    painted = false;
    alpha?.fill(0);
  }
  return {
    clear,
    // Call when the phone moved: the remembered table no longer matches.
    forget() {
      known?.fill(0);
    },
    // For tests: how much of the hand mask covers a screen point.
    at: (x, y) =>
      alpha
        ? alpha[Math.min(h - 1, (y * h) | 0) * w + Math.min(w - 1, (x * w) | 0)]
        : 0,
    draw(video, hands, width, height, learnTable = true) {
      if (!video.videoWidth) return;
      resize(width, height);
      cover(sctx, video, w, h);
      const px = sctx.getImageData(0, 0, w, h).data;
      if (!hands.length) {
        if (learnTable) learn(px);
        clear();
        return;
      }
      // red = may be hand, green = normal finger width, blue = surely hand
      gctx.globalCompositeOperation = "source-over";
      gctx.fillStyle = "#000";
      gctx.fillRect(0, 0, w, h);
      gctx.globalCompositeOperation = "lighter";
      const draw = (...a) => layer(hands, ...a);
      // "lighter" would add up inside one colour, but each channel just saturates.
      draw("#f00", 0.46, 1.25, 1.35);
      draw("#0f0", 0.235, 1, 0.95);
      draw("#00f", 0.085, 1, 0.4);
      const g = gctx.getImageData(0, 0, w, h).data;
      const skin = model(),
        ring = model();
      for (let i = 0; i < w * h; i++) {
        const j = 4 * i;
        if (g[j + 2] > 200) add(skin, ycc(px[j], px[j + 1], px[j + 2]));
        else if (g[j] < 20 && i % 3 === 0)
          add(ring, ycc(px[j], px[j + 1], px[j + 2]));
      }
      const hs = finish(skin, [260, 14, 14]),
        ts = finish(ring, [120, 8, 8]);
      for (let i = 0; i < w * h; i++) {
        const j = 4 * i;
        let a = 0;
        if (g[j] > 20) {
          if (g[j + 2] > 200) a = 1;
          else if (!hs) a = g[j + 1] / 255;
          else {
            const c = ycc(px[j], px[j + 1], px[j + 2]);
            let from;
            if (known[i]) {
              const t = ycc(table[3 * i], table[3 * i + 1], table[3 * i + 2]);
              // A hand's shadow is darker but keeps the table's colour.
              const dy = c[0] - t[0],
                light = dy < 0 && dy > -60 ? 0.25 : 1;
              from =
                (dy * dy * light) / 200 +
                (c[1] - t[1]) ** 2 / 14 +
                (c[2] - t[2]) ** 2 / 14;
            } else from = ts ? far(c, ts) : 4;
            const prior = (g[j + 1] / 255) * 3.4 - 2.1;
            const vote = Math.max(-5, Math.min(5, (Math.min(from, 14) - Math.min(far(c, hs), 14)) * 0.55));
            a = 1 / (1 + Math.exp(-(vote + prior) * 1.5));
            a *= Math.min(1, g[j] / 200);
          }
        }
        // Quick to appear, a little slower to go: no flicker.
        alpha[i] += (a > alpha[i] ? 0.85 : 0.6) * (a - alpha[i]);
      }
      if (learnTable) learn(px, (i) => g[4 * i] < 20 && alpha[i] < 0.05);
      const d = image.data;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x,
            l = x ? i - 1 : i,
            r = x < w - 1 ? i + 1 : i,
            u = y ? i - w : i,
            b = y < h - 1 ? i + w : i;
          const v =
            alpha[i] * 0.4 +
            (alpha[l] + alpha[r] + alpha[u] + alpha[b]) * 0.15;
          const e = Math.max(0, Math.min(1, (v - 0.3) / 0.4));
          d[4 * i + 3] = 255 * e * e * (3 - 2 * e);
        }
      mctx.putImageData(image, 0, 0);
      out.globalCompositeOperation = "source-over";
      out.clearRect(0, 0, canvas.width, canvas.height);
      out.imageSmoothingEnabled = true;
      out.imageSmoothingQuality = "high";
      out.drawImage(mask, 0, 0, canvas.width, canvas.height);
      out.globalCompositeOperation = "source-in";
      cover(out, video, canvas.width, canvas.height);
      painted = true;
    },
  };
}
