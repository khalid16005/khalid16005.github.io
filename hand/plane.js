// Fit a projective transform by least squares. Coordinates are normalized to the frame.
export const unit = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
export function map(m, [x, y]) {
  const z = m[6] * x + m[7] * y + 1;
  return [(m[0] * x + m[1] * y + m[2]) / z, (m[3] * x + m[4] * y + m[5]) / z];
}
export function fit(src, dst) {
  const a = Array.from({ length: 8 }, () => new Float64Array(9));
  function add(r) {
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 9; j++) a[i][j] += r[i] * r[j];
  }
  src.forEach(([x, y], i) => {
    const [u, v] = dst[i];
    add([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    add([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let i = 0; i < 8; i++) {
    let k = i;
    for (let j = i + 1; j < 8; j++)
      if (Math.abs(a[j][i]) > Math.abs(a[k][i])) k = j;
    [a[i], a[k]] = [a[k], a[i]];
    const pivot = a[i][i];
    if (Math.abs(pivot) < 1e-10) return null;
    for (let j = i; j < 9; j++) a[i][j] /= pivot;
    for (let j = 0; j < 8; j++)
      if (j !== i) {
        const f = a[j][i];
        for (let l = i; l < 9; l++) a[j][l] -= f * a[i][l];
      }
  }
  return a.map((row) => row[8]);
}
export function valid(q) {
  return q.every(([x, y], i) => {
    const [u, v] = q[(i + 1) % 4],
      [r, s] = q[(i + 2) % 4];
    return (
      (u - x) * (s - y) - (v - y) * (r - x) > 0.025 &&
      x >= -0.2 &&
      x <= 1.2 &&
      y >= -0.2 &&
      y <= 1.2
    );
  });
}
export function css(q, w, h) {
  const [a, b, c, d, e, f, g, k] = fit(unit, q);
  return (
    "matrix3d(" +
    [
      (a * w) / 1200,
      (d * h) / 1200,
      0,
      g / 1200,
      (b * w) / 500,
      (e * h) / 500,
      0,
      k / 500,
      0,
      0,
      1,
      0,
      c * w,
      f * h,
      0,
      1,
    ].join(",") +
    ")"
  );
}
export function cover(p, w, h, vw, vh) {
  const scale = Math.max(w / vw, h / vh);
  return [
    0.5 + ((p.x - 0.5) * scale * vw) / w,
    0.5 + ((p.y - 0.5) * scale * vh) / h,
  ];
}

// Distributed texture patches, immutable reference to avoid accumulating flow error.
export function features(img, w, h, q) {
  const invert = fit(q, unit),
    points = [];
  for (let y = 6; y < h - 6; y += 2)
    for (let x = 6; x < w - 6; x += 2) {
      const [a, b] = map(invert, [x / w, y / h]);
      if (a < -0.12 || a > 1.12 || b < -0.22 || b > 1.22) continue;
      let xx = 0,
        yy = 0,
        xy = 0;
      for (let j = -2; j <= 2; j += 2)
        for (let i = -2; i <= 2; i += 2) {
          const k = (y + j) * w + x + i,
            dx = img[k + 1] - img[k - 1],
            dy = img[k + w] - img[k - w];
          xx += dx * dx;
          yy += dy * dy;
          xy += dx * dy;
        }
      const score = xx + yy - Math.hypot(xx - yy, 2 * xy);
      if (score > 600) points.push({ x, y, score });
    }
  const out = [];
  for (const p of points.sort((a, b) => b.score - a.score)) {
    if (out.some((t) => (t.x - p.x) ** 2 + (t.y - p.y) ** 2 < 144)) continue;
    out.push(p);
    if (out.length === 54) break;
  }
  return out;
}
function match(ref, img, w, h, p, guess, radius) {
  const x0 = Math.round(guess[0] * w),
    y0 = Math.round(guess[1] * h);
  let best = Infinity,
    second = Infinity,
    at = null;
  const offset = p.y * w + p.x;
  for (let y = Math.max(4, y0 - radius); y <= Math.min(h - 5, y0 + radius); y++)
    for (
      let x = Math.max(4, x0 - radius);
      x <= Math.min(w - 5, x0 + radius);
      x++
    ) {
      let sum = 0,
        sq = 0;
      for (let j = -4; j <= 4; j += 2)
        for (let i = -4; i <= 4; i += 2) {
          const d = ref[offset + j * w + i] - img[(y + j) * w + x + i];
          sum += d;
          sq += d * d;
        }
      const err = sq - (sum * sum) / 25;
      if (err < best) {
        second = best;
        best = err;
        at = [x / w, y / h];
      } else if (err < second) second = err;
    }
  return best < 8100 && best < second * 0.88 ? at : null;
}
export function surface(ref, w, h, q) {
  const pts = features(ref, w, h, q);
  let last = fit(unit, unit),
    lost = 0;
  return {
    count: pts.length,
    track(img, roll = 0) {
      // Lost for a while: search wide, but only for the clearest patches.
      const wide = lost > 3,
        use = wide ? pts.slice(0, 26) : pts;
      const src = [],
        dst = [],
        angle = Math.max(-0.12, Math.min(0.12, roll));
      for (const p of use) {
        const a = [p.x / w, p.y / h],
          b = map(last, a);
        const guess = [
          b[0] - (angle * (b[1] - 0.5) * h) / w,
          b[1] + (angle * (b[0] - 0.5) * w) / h,
        ];
        const hit = match(ref, img, w, h, p, guess, wide ? 44 : lost ? 19 : 11);
        if (hit) {
          src.push(a);
          dst.push(hit);
        }
      }
      // Robust consensus rejects patches on moving fingers and independently moving objects.
      let best = [];
      for (let n = 0; src.length >= 7 && n < 60; n++) {
        const sample = new Set();
        while (sample.size < 4)
          sample.add(Math.floor(Math.random() * src.length));
        const ids = [...sample],
          m = fit(
            ids.map((i) => src[i]),
            ids.map((i) => dst[i]),
          );
        if (!m) continue;
        const ok = [];
        src.forEach((p, i) => {
          const [x, y] = map(m, p);
          if (Math.hypot((x - dst[i][0]) * w, (y - dst[i][1]) * h) < 2.3)
            ok.push(i);
        });
        if (ok.length > best.length) best = ok;
        if (ok.length === src.length) break;
      }
      if (best.length >= 7 && best.length >= src.length * 0.5) {
        const from = best.map((i) => src[i]),
          m = fit(
            from,
            best.map((i) => dst[i]),
          );
        const span = (k) =>
          Math.max(...from.map((p) => p[k])) -
          Math.min(...from.map((p) => p[k]));
        if (m && span(0) > 0.18 && span(1) > 0.1) {
          const next = q.map((p) => map(m, p));
          if (
            valid(next) &&
            q.every((p, i) => {
              const [x, y] = map(last, p);
              return Math.hypot(next[i][0] - x, next[i][1] - y) < (wide ? 0.34 : 0.18);
            })
          ) {
            last = m;
            lost = 0;
            return next;
          }
        }
      }
      lost++;
      return null;
    },
  };
}
