// Puts a flat keyboard on a level table using only the phone's gravity sensor.
// Screen space: x right, y up, z out of the screen towards the user. The rear camera looks along -z.

// Rear cameras see about 67 degrees along the long side of the video.
const FOCAL = 0.755;
// Used when there is no motion sensor: a phone leaning back 40 degrees from straight down.
export const DEFAULT_UP = [0, Math.sin(0.7), Math.cos(0.7)];

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

// Turns deviceorientation angles into "which way is up", as seen on the screen.
export function upVector(beta, gamma, screenAngle = 0) {
  const r = Math.PI / 180,
    b = beta * r,
    g = gamma * r,
    a = screenAngle * r;
  const x = -Math.cos(b) * Math.sin(g),
    y = Math.sin(b),
    z = Math.cos(b) * Math.cos(g);
  return [
    x * Math.cos(a) - y * Math.sin(a),
    x * Math.sin(a) + y * Math.cos(a),
    z,
  ];
}
// 1 = looking straight down at the table, 0 = looking at the horizon.
export const facing = (up) => up[2];

// Corners (0..1 of the screen) of a 1200 x 500 board lying on the table.
export function flat(up, view, { scale = 1, yaw = 0, aim = [0.5, 0.52] } = {}) {
  const { width: w, height: h, videoWidth: vw, videoHeight: vh } = view;
  const f = FOCAL * Math.max(vw, vh) * Math.max(w / vw, h / vh);
  let n = norm(up);
  // Near the horizon the board would stretch to infinity, so limit the tilt.
  const least = 0.42;
  if (n[2] < least) {
    const side = Math.hypot(n[0], n[1]) || 1,
      k = Math.sqrt(1 - least * least) / side;
    n = [n[0] * k, n[1] * k, least];
  }
  const ray = [(aim[0] - 0.5) * w / f, (0.5 - aim[1]) * h / f, -1];
  const x0 = norm([1 - n[0] * n[0], -n[0] * n[1], -n[0] * n[2]]),
    y0 = cross(n, x0);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const right = x0.map((v, i) => v * c - y0[i] * s),
    far = x0.map((v, i) => v * s + y0[i] * c);
  const project = (size) => {
    const out = [];
    for (const [a, b] of [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) {
      const p = ray.map(
        (v, i) => v + right[i] * a * size + far[i] * b * size * (500 / 1200),
      );
      if (p[2] > -0.12) return null;
      out.push([0.5 + (f * p[0]) / -p[2] / w, 0.5 - (f * p[1]) / -p[2] / h]);
    }
    return out;
  };
  // Largest board that stays on the screen, then the user's own size.
  const fits = (q) =>
    q && q.every(([x, y]) => x > 0.03 && x < 0.97 && y > 0.16 && y < 0.845);
  let lo = 0,
    hi = 6;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (fits(project(mid))) lo = mid;
    else hi = mid;
  }
  return lo > 0.05 ? project(lo * Math.min(1, scale)) : null;
}
export const angleBetween = (a, b) =>
  Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b)))));

// Is the area under the board one clear surface? Returns the share (0..1) of similar pixels.
export function clearShare(pixels, w, h, q) {
  const inside = (x, y) =>
    q.every(([ax, ay], i) => {
      const [bx, by] = q[(i + 1) % 4];
      return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0;
    });
  const list = [];
  for (let y = 0; y < h; y += 3)
    for (let x = 0; x < w; x += 3)
      if (inside((x + 0.5) / w, (y + 0.5) / h)) {
        const i = 4 * (y * w + x);
        list.push([pixels[i], pixels[i + 1], pixels[i + 2]]);
      }
  if (list.length < 12) return 0;
  const mid = [0, 1, 2].map(
    (c) => list.map((p) => p[c]).sort((a, b) => a - b)[list.length >> 1],
  );
  return (
    list.filter(
      (p) =>
        Math.abs(p[0] - mid[0]) + Math.abs(p[1] - mid[1]) + Math.abs(p[2] - mid[2]) < 120,
    ).length / list.length
  );
}
